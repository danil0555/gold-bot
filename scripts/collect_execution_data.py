#!/usr/bin/env python3
"""Read-only BingX mark-price and settled-funding history collector.

Research-only. Uses public market-data endpoints; no API key, account data, or
trading endpoints. Writes compressed CSVs plus an explicit coverage manifest.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from scripts.execution_cost_model import parse_funding_history, parse_mark_price_klines

BASE = "https://open-api.bingx.com"
MARK_PATH = "/openApi/swap/v1/market/markPriceKlines"
KLINE_PATH = "/openApi/swap/v3/quote/klines"
FUNDING_PATH = "/openApi/swap/v2/quote/fundingRate"
MINUTE_MS = 60_000
DAY_MS = 86_400_000
MARK_PAGE_LIMIT = 1440
FUNDING_WINDOW_MS = 90 * DAY_MS


class RateLimiter:
    """Simple process-wide request pacer; call separately per endpoint quota."""
    def __init__(self, requests_per_second: float):
        if not math.isfinite(requests_per_second) or requests_per_second <= 0:
            raise ValueError("requests_per_second must be positive and finite")
        self.interval = 1.0 / requests_per_second
        self.next_request = 0.0

    def wait(self):
        now = time.monotonic()
        delay = self.next_request - now
        if delay > 0:
            time.sleep(delay)
            now = time.monotonic()
        self.next_request = max(now, self.next_request) + self.interval


def get_json(path: str, params: dict, limiter: RateLimiter, retries: int = 3) -> dict:
    query = urllib.parse.urlencode(params)
    url = BASE + path + "?" + query
    last_error = None
    for attempt in range(retries):
        limiter.wait()
        request = urllib.request.Request(
            url, headers={"User-Agent": "gold-bot-execution-research/1.0"}
        )
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                payload = json.loads(response.read().decode("utf-8"))
            if not isinstance(payload, dict):
                raise RuntimeError("BingX response is not a JSON object")
            code = payload.get("code", 0)
            if code not in (0, "0", None):
                if str(code) == "100410":
                    if attempt == 0:
                        # BingX documents a fixed 300-second cooldown for this IP limit.
                        time.sleep(300)
                        continue
                    raise RuntimeError(f"BingX rate limit 100410 persisted after 300-second cooldown: {payload.get('msg')}")
                raise RuntimeError(f"BingX API error {code}: {payload.get('msg')}")
            return payload
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code in (418, 429):
                raise RuntimeError(f"BingX HTTP {exc.code}; stopping to avoid IP ban/rate-limit escalation") from exc
        except Exception as exc:
            last_error = exc
            if isinstance(exc, RuntimeError) and ("rate limit" in str(exc).lower() or "HTTP 418" in str(exc) or "HTTP 429" in str(exc)):
                raise
        if attempt + 1 < retries:
            time.sleep(min(2 ** attempt, 8))
    raise RuntimeError(f"Request failed for {path}: {last_error}") from last_error


def parse_contract_klines(payload: dict):
    """Parse BingX contract-price 1m klines returned as arrays or objects."""
    import pandas as pd
    data = payload.get("data", [])
    if not isinstance(data, list):
        raise ValueError("contract kline data must be a list")
    rows = []
    for item in data:
        if isinstance(item, (list, tuple)) and len(item) >= 6:
            stamp = int(float(item[0]))
            values = [float(item[i]) for i in range(1, 5)]
            volume = float(item[5])
        elif isinstance(item, dict):
            stamp_value = item.get("openTime", item.get("time", item.get("timestamp")))
            if stamp_value is None or "volume" not in item:
                raise ValueError("contract kline missing open timestamp or base volume")
            stamp = int(float(stamp_value))
            values = [float(item[key]) for key in ("open", "high", "low", "close")]
            volume = float(item["volume"])
        else:
            raise ValueError("malformed contract kline row")
        if not math.isfinite(volume) or volume < 0:
            raise ValueError("invalid contract kline volume")
        if stamp < 10_000_000_000:
            stamp *= 1000
        if not all(math.isfinite(value) and value > 0 for value in values):
            raise ValueError("invalid contract kline OHLC")
        op, high, low, close = values
        if low > min(op, close) or high < max(op, close) or low > high:
            raise ValueError("inconsistent contract kline OHLC")
        rows.append({"time": stamp, "open": op, "high": high, "low": low, "close": close, "volume": volume})
    frame = pd.DataFrame(rows, columns=["time", "open", "high", "low", "close", "volume"])
    if frame.empty:
        return frame
    if frame["time"].duplicated().any():
        raise ValueError("duplicate contract kline timestamps")
    return frame.sort_values("time").reset_index(drop=True)


def collect_contract_price_history(symbol: str, start_ms: int, end_ms: int, fetch_json,
                                   page_limit: int = MARK_PAGE_LIMIT):
    """Fetch completed 1m last/contract-price candles for conservative fill estimates."""
    if start_ms < 0 or end_ms <= start_ms or page_limit < 1 or page_limit > MARK_PAGE_LIMIT:
        raise ValueError("invalid contract-price collection range or page limit")
    cursor = start_ms
    pages = 0
    frames = []
    max_pages = math.ceil((end_ms - start_ms) / (min(page_limit, 500) * MINUTE_MS)) + 5
    while cursor < end_ms:
        page_end = min(end_ms, cursor + page_limit * MINUTE_MS)
        payload = fetch_json(KLINE_PATH, {
            "symbol": symbol, "interval": "1m", "startTime": cursor,
            "endTime": page_end - 1, "limit": page_limit, "timeZone": "0",
        })
        frame = parse_contract_klines(payload)
        if frame.empty:
            break
        frame = frame[(frame["time"] >= cursor) & (frame["time"] < page_end)].copy()
        if frame.empty:
            raise RuntimeError(f"{symbol}: contract API returned candles outside requested page")
        frames.append(frame)
        next_cursor = int(frame["time"].max()) + MINUTE_MS
        if next_cursor <= cursor:
            raise RuntimeError(f"{symbol}: contract-price pagination did not advance")
        cursor = next_cursor
        pages += 1
        if pages > max_pages:
            raise RuntimeError(f"{symbol}: exceeded safe contract-price page count")
    import pandas as pd
    if not frames:
        return pd.DataFrame(columns=["time", "open", "high", "low", "close", "volume"]), pages
    result = pd.concat(frames, ignore_index=True).sort_values("time").reset_index(drop=True)
    if result["time"].duplicated().any():
        raise RuntimeError(f"{symbol}: duplicate timestamps across contract-price pages")
    return result, pages


def collect_mark_price_history(symbol: str, start_ms: int, end_ms: int, fetch_json,
                               page_limit: int = MARK_PAGE_LIMIT):
    """Fetch completed 1m mark candles; page forward by last returned openTime."""
    if start_ms < 0 or end_ms <= start_ms or page_limit < 1 or page_limit > MARK_PAGE_LIMIT:
        raise ValueError("invalid mark-price collection range or page limit")
    cursor = start_ms
    pages = 0
    frames = []
    max_pages = math.ceil((end_ms - start_ms) / (min(page_limit, 500) * MINUTE_MS)) + 5
    while cursor < end_ms:
        page_end = min(end_ms, cursor + page_limit * MINUTE_MS)
        payload = fetch_json(MARK_PATH, {
            "symbol": symbol,
            "interval": "1m",
            "startTime": cursor,
            "endTime": page_end - 1,
            "limit": page_limit,
            "timeZone": "0",
        })
        frame = parse_mark_price_klines(payload)
        if frame.empty:
            break
        frame = frame[(frame["time"] >= cursor) & (frame["time"] < page_end)].copy()
        if frame.empty:
            raise RuntimeError(f"{symbol}: API returned candles outside requested page")
        frames.append(frame)
        last_time = int(frame["time"].max())
        next_cursor = last_time + MINUTE_MS
        if next_cursor <= cursor:
            raise RuntimeError(f"{symbol}: mark-price pagination did not advance")
        cursor = next_cursor
        pages += 1
        if pages > max_pages:
            raise RuntimeError(f"{symbol}: exceeded safe mark-price page count")
    if not frames:
        import pandas as pd
        return pd.DataFrame(columns=["time", "open", "high", "low", "close"]), pages
    import pandas as pd
    result = pd.concat(frames, ignore_index=True).sort_values("time").reset_index(drop=True)
    if result["time"].duplicated().any():
        raise RuntimeError(f"{symbol}: duplicate timestamps across mark-price pages")
    return result, pages


def collect_funding_history(symbol: str, start_ms: int, end_ms: int, fetch_json):
    """Fetch settled funding in <=90-day windows (well below the 1000-row cap)."""
    if start_ms < 0 or end_ms <= start_ms:
        raise ValueError("invalid funding collection range")
    cursor = start_ms
    frames = []
    pages = 0
    while cursor < end_ms:
        window_end = min(end_ms, cursor + FUNDING_WINDOW_MS)
        payload = fetch_json(FUNDING_PATH, {
            "symbol": symbol,
            "startTime": cursor,
            "endTime": window_end - 1,
            "limit": 1000,
        })
        frame = parse_funding_history(payload)
        if not frame.empty:
            frame = frame[
                (frame["funding_time"] >= cursor) &
                (frame["funding_time"] < window_end)
            ].copy()
            if not frame.empty:
                frames.append(frame)
        cursor = window_end
        pages += 1
    import pandas as pd
    if not frames:
        return pd.DataFrame(columns=["funding_time", "funding_rate"]), pages
    result = pd.concat(frames, ignore_index=True).sort_values("funding_time").reset_index(drop=True)
    if result["funding_time"].duplicated().any():
        raise RuntimeError(f"{symbol}: duplicate funding settlements across pages")
    return result, pages


def _write_gzip_csv(path: Path, fieldnames: list[str], rows):
    with gzip.open(path, "wt", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def validate_complete_minute_history(times, start_ms: int, end_ms: int,
                                     symbol: str, source: str) -> None:
    """Fail closed unless every expected minute exists exactly once in range."""
    observed = [int(value) for value in times]
    expected = set(range(start_ms, end_ms, MINUTE_MS))
    actual = set(observed)
    if len(actual) != len(observed):
        raise RuntimeError(f"{symbol}: duplicate {source} minute timestamps")
    outside = actual - expected
    missing = expected - actual
    if outside or missing:
        sample = sorted(missing)[:5]
        raise RuntimeError(
            f"{symbol}: incomplete {source} history; missing={len(missing)}, "
            f"outside_range={len(outside)}, first_missing_ms={sample}"
        )


def run_collection(symbols: list[str], days: int, output_dir: Path,
                   requests_per_second: float = 0.8, fetch_json=None):
    if not symbols or len(set(symbols)) != len(symbols):
        raise ValueError("symbols must be a non-empty unique list")
    if days < 1 or days > 360:
        raise ValueError("days must be between 1 and 360 (BingX guaranteed 1m mark history)")
    # One shared IP pacer: the strictest public endpoint quota is 1 request/second.
    global_limiter = RateLimiter(requests_per_second)
    if fetch_json is None:
        def fetch_json(path, params):
            return get_json(path, params, global_limiter)

    end_ms = (int(time.time() * 1000) // MINUTE_MS) * MINUTE_MS
    start_ms = end_ms - days * DAY_MS
    output_dir.mkdir(parents=True, exist_ok=True)
    mark_rows = []
    contract_rows = []
    funding_rows = []
    manifest = {
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "source": "BingX public USDT-M market data",
        "mark_endpoint": MARK_PATH,
        "mark_interval": "1m",
        "funding_endpoint": FUNDING_PATH,
        "start_time_ms": start_ms,
        "end_time_ms_exclusive": end_ms,
        "days_requested": days,
        "symbols": {},
        "limitations": [
            "Mark-price and contract-price OHLC are not tick-by-tick execution or fill data.",
            "Contract-price OHLC is only a conservative fill proxy; spread, queue position, and slippage remain unobserved.",
            "When stop and target are both touched within one 1m candle, downstream replay must assume the adverse stop first.",
            "Funding records are settled rates; a position is charged only if it is open at settlement.",
            "No account-specific fees, spread, slippage, fills, margin tier, or liquidation rules are inferred here.",
        ],
    }
    expected_bars = (end_ms - start_ms) // MINUTE_MS
    for symbol in symbols:
        mark, mark_pages = collect_mark_price_history(symbol, start_ms, end_ms, fetch_json)
        contract, contract_pages = collect_contract_price_history(symbol, start_ms, end_ms, fetch_json)
        validate_complete_minute_history(mark["time"].tolist(), start_ms, end_ms, symbol, "mark-price")
        validate_complete_minute_history(contract["time"].tolist(), start_ms, end_ms, symbol, "contract-price")
        times = set(int(x) for x in mark["time"].tolist())
        contract_times = set(int(x) for x in contract["time"].tolist())
        expected_timestamps = set(range(start_ms, end_ms, MINUTE_MS))
        missing_mark_timestamps = sorted(expected_timestamps - times)
        missing_contract_timestamps = sorted(expected_timestamps - contract_times)
        unexpected_mark_timestamps = sorted(times - expected_timestamps)
        unexpected_contract_timestamps = sorted(contract_times - expected_timestamps)
        # Compare exact timestamp keys, not just row counts: equal counts can hide
        # one missing bar and one unexpected bar in a malformed vendor response.
        mark_contract_mismatch = sorted(times ^ contract_times)
        for row in mark.to_dict("records"):
            mark_rows.append({"symbol": symbol, **row})
        for row in contract.to_dict("records"):
            contract_rows.append({"symbol": symbol, **row})
        funding, funding_pages = collect_funding_history(symbol, start_ms, end_ms, fetch_json)
        for row in funding.to_dict("records"):
            funding_rows.append({"symbol": symbol, **row})
        manifest["symbols"][symbol] = {
            "mark_rows": len(mark),
            "mark_pages": mark_pages,
            "expected_1m_bars": expected_bars,
            "missing_1m_bars": len(missing_mark_timestamps),
            "missing_1m_timestamps_ms_sample": missing_mark_timestamps[:50],
            "unexpected_1m_timestamps_ms_sample": unexpected_mark_timestamps[:50],
            "coverage_pct": round(100.0 * len(times & expected_timestamps) / expected_bars, 5) if expected_bars else 0.0,
            "first_mark_time_ms": int(mark["time"].min()) if not mark.empty else None,
            "last_mark_time_ms": int(mark["time"].max()) if not mark.empty else None,
            "first_missing_timestamps_ms_sample": missing_mark_timestamps[:50],
            "contract_rows": len(contract),
            "contract_pages": contract_pages,
            "contract_missing_1m_bars": len(missing_contract_timestamps),
            "contract_missing_1m_timestamps_ms_sample": missing_contract_timestamps[:50],
            "contract_unexpected_1m_timestamps_ms_sample": unexpected_contract_timestamps[:50],
            "contract_coverage_pct": round(100.0 * len(contract_times & expected_timestamps) / expected_bars, 5) if expected_bars else 0.0,
            "mark_contract_timestamp_mismatch_count": len(mark_contract_mismatch),
            "mark_contract_timestamp_mismatch_ms_sample": mark_contract_mismatch[:50],
            "first_contract_time_ms": int(contract["time"].min()) if not contract.empty else None,
            "last_contract_time_ms": int(contract["time"].max()) if not contract.empty else None,
            "funding_rows": len(funding),
            "funding_pages": funding_pages,
        }
    mark_path = output_dir / "mark_price_1m.csv.gz"
    contract_path = output_dir / "contract_price_1m.csv.gz"
    funding_path = output_dir / "funding_history.csv.gz"
    manifest_path = output_dir / "execution_data_manifest.json"
    _write_gzip_csv(mark_path, ["symbol", "time", "open", "high", "low", "close"], mark_rows)
    _write_gzip_csv(contract_path, ["symbol", "time", "open", "high", "low", "close", "volume"], contract_rows)
    _write_gzip_csv(funding_path, ["symbol", "funding_time", "funding_rate"], funding_rows)
    manifest_path.write_text(json.dumps(manifest, indent=2, sort_keys=True), encoding="utf-8")
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--days", type=int, default=7)
    parser.add_argument("--symbols", default="BTC-USDT,ETH-USDT")
    parser.add_argument("--output-dir", default="research-output/execution-data")
    parser.add_argument("--requests-per-second", type=float, default=0.8)
    args = parser.parse_args()
    symbols = [item.strip().upper() for item in args.symbols.split(",") if item.strip()]
    manifest = run_collection(
        symbols, args.days, Path(args.output_dir),
        requests_per_second=args.requests_per_second,
    )
    print(json.dumps(manifest, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
