"""Read-only REST-vs-provider-WebSocket kline replay from a captured SQLite artifact.

The SQLite database is opened in read-only mode. REST candles are fetched
sequentially with a conservative pause; neither source is merged or repaired.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import sqlite3
from pathlib import Path
from typing import Any, Mapping

import aiohttp

from scripts.ws_rest_reconciliation import reconcile_closed_candles
from scripts.ws_rest_offset_diagnostics import diagnose_timestamp_offsets

BASE_URL = "https://open-api.bingx.com"
ENDPOINT = "/openApi/swap/v3/quote/klines"
MAX_SYMBOLS = 20
MAX_SPAN_MS = 24 * 60 * 60 * 1000
MAX_ROWS_PER_SYMBOL = 1440
REQUEST_PAUSE_SECONDS = 1.1
CLOSE_GRACE_MS = 2_000
SYMBOL_RE = re.compile(r"^[A-Z0-9]{2,30}-USDT$")


def load_ws_candles(db_path: Path) -> dict[str, list[dict[str, Any]]]:
    """Read closed 1m provider-WebSocket candles without modifying the DB."""
    uri = f"file:{db_path.resolve().as_posix()}?mode=ro"
    connection = sqlite3.connect(uri, uri=True)
    connection.row_factory = sqlite3.Row
    try:
        table = connection.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='minute_candles'"
        ).fetchone()
        if table is None:
            raise ValueError("database has no minute_candles table")
        rows = connection.execute(
            """SELECT symbol, minute_ts, close_ts, open, high, low, close, volume, is_closed
               FROM minute_candles WHERE is_closed=1 ORDER BY symbol, minute_ts"""
        ).fetchall()
    finally:
        connection.close()

    grouped: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        symbol = str(row["symbol"]).upper()
        if not SYMBOL_RE.fullmatch(symbol):
            raise ValueError(f"unexpected symbol in capture: {symbol!r}")
        grouped.setdefault(symbol, []).append({
            "open_time": int(row["minute_ts"]),
            "close_time": int(row["close_ts"]),
            "open": row["open"], "high": row["high"], "low": row["low"],
            "close": row["close"], "volume": row["volume"],
        })
    if not grouped:
        raise ValueError("capture contains no closed candles")
    if len(grouped) > MAX_SYMBOLS:
        raise ValueError(f"capture has more than {MAX_SYMBOLS} symbols")
    for symbol, candles in grouped.items():
        if len(candles) > MAX_ROWS_PER_SYMBOL:
            raise ValueError(f"{symbol} has more than {MAX_ROWS_PER_SYMBOL} candles")
        starts = [int(c["open_time"]) for c in candles]
        if max(starts) - min(starts) > MAX_SPAN_MS:
            raise ValueError(f"{symbol} capture spans more than 24 hours")
    return grouped


def normalize_rest_candles(payload: Any) -> list[dict[str, Any]]:
    """Normalize documented BingX Swap V3 named-field kline rows."""
    if not isinstance(payload, list):
        raise ValueError("BingX kline data must be an array")
    normalized = []
    for index, row in enumerate(payload):
        if not isinstance(row, Mapping):
            raise ValueError(f"REST candle {index} is not an object")
        try:
            open_time = int(row["time"])
            normalized.append({
                "open_time": open_time,
                # Swap V3 klines return the opening time but no closeTime.
                # For a 1m interval, the exclusive boundary is open + 60s.
                "close_time": open_time + 60_000,
                "open": row["open"], "high": row["high"], "low": row["low"],
                "close": row["close"], "volume": row["volume"],
            })
        except (KeyError, TypeError, ValueError, OverflowError) as exc:
            raise ValueError(f"invalid REST candle {index}: {exc}") from exc
    return normalized


async def fetch_rest_candles(
    session: aiohttp.ClientSession,
    symbol: str,
    start_ms: int,
    end_ms: int,
) -> list[dict[str, Any]]:
    params = {
        "symbol": symbol, "interval": "1m",
        "startTime": str(start_ms), "endTime": str(end_ms),
        "limit": str(MAX_ROWS_PER_SYMBOL),
    }
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            async with session.get(
                BASE_URL + ENDPOINT, params=params,
                timeout=aiohttp.ClientTimeout(total=25),
            ) as response:
                if response.status == 429 or response.status >= 500:
                    raise RuntimeError(f"temporary BingX HTTP status {response.status}")
                response.raise_for_status()
                body = await response.json(content_type=None)
            if not isinstance(body, dict) or body.get("code") not in (0, "0", None):
                raise RuntimeError(
                    f"BingX API error: code={body.get('code') if isinstance(body, dict) else 'invalid'}"
                )
            data = body.get("data") if isinstance(body, dict) else None
            candles = normalize_rest_candles(data)
            if len(candles) > MAX_ROWS_PER_SYMBOL:
                raise ValueError(f"BingX returned more than {MAX_ROWS_PER_SYMBOL} candles")
            return candles
        except (aiohttp.ClientError, asyncio.TimeoutError, RuntimeError, ValueError) as exc:
            last_error = exc
            if attempt < 2:
                await asyncio.sleep(2 ** attempt)
    raise RuntimeError(f"REST fetch failed for {symbol}: {last_error}") from last_error


async def build_report(db_path: Path) -> dict[str, Any]:
    ws_by_symbol = load_ws_candles(db_path)
    per_symbol: dict[str, Any] = {}
    async with aiohttp.ClientSession(
        headers={"User-Agent": "gold-bot-readonly-ws-rest-research/1.0"}
    ) as session:
        for index, (symbol, ws_rows) in enumerate(sorted(ws_by_symbol.items())):
            start_ms = min(int(row["open_time"]) for row in ws_rows)
            end_ms = max(int(row["close_time"]) for row in ws_rows)
            if end_ms - start_ms > MAX_SPAN_MS:
                raise ValueError(f"{symbol} capture exceeds the bounded 24h request window")
            rest_rows = await fetch_rest_candles(session, symbol, start_ms, end_ms)
            # All records are historical. Advance the comparator clock beyond
            # the latest candle boundary so its standard 2s close grace applies.
            now_ms = max(
                max(int(row["close_time"]) for row in ws_rows),
                max((int(row["close_time"]) for row in rest_rows), default=0),
            ) + CLOSE_GRACE_MS + 1
            per_symbol[symbol] = reconcile_closed_candles(
                rest_rows, ws_rows, now_ms=now_ms, close_grace_ms=CLOSE_GRACE_MS
            )
            per_symbol[symbol]["timestamp_offset_diagnostics"] = diagnose_timestamp_offsets(
                rest_rows, ws_rows, now_ms=now_ms, close_grace_ms=CLOSE_GRACE_MS
            )
            if index + 1 < len(ws_by_symbol):
                await asyncio.sleep(REQUEST_PAUSE_SECONDS)

    status_counts: dict[str, int] = {}
    totals = {
        "rest_closed_count": 0, "ws_closed_count": 0, "overlap_count": 0,
        "missing_in_ws_count": 0, "missing_in_rest_count": 0,
        "price_mismatch_candles": 0, "volume_mismatch_candles": 0,
    }
    for result in per_symbol.values():
        status = result["status"]
        status_counts[status] = status_counts.get(status, 0) + 1
        for key in totals:
            totals[key] += int(result[key])
    return {
        "source": "historical GitHub Actions artifact; provider BingX @kline_1m vs BingX Swap REST V3 1m klines",
        "symbols": per_symbol,
        "symbol_status_counts": dict(sorted(status_counts.items())),
        "totals": totals,
        "policy": (
            "read-only comparison; WS/REST candles are not blended or repaired; "
            "no strategy or trade authorization"
        ),
        "rest_close_time_note": (
            "REST V3 kline response supplies opening time only; close boundary "
            "is normalized as time + 60000 ms for the 1m interval"
        ),
    }


async def _async_main(args: argparse.Namespace) -> int:
    report = await build_report(args.database)
    if args.output.exists():
        raise FileExistsError(f"refusing to overwrite {args.output}")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "symbols": len(report["symbols"]),
        "status_counts": report["symbol_status_counts"],
        "overlap_count": report["totals"]["overlap_count"],
        "output": str(args.output),
    }, ensure_ascii=False))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    return asyncio.run(_async_main(args))


if __name__ == "__main__":
    raise SystemExit(main())
