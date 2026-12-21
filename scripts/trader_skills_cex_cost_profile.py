#!/usr/bin/env python3
"""Read-only CEX spread/depth coverage and cost-proxy report for collector DBs.

This measures observed quoted spread and displayed depth. It does not estimate
market impact from price levels, simulate fills, or predict executable PnL.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import sqlite3
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REQUIRED_COLUMNS = {
    "minute_candles": {"symbol", "minute_ts", "is_closed"},
    "minute_features": {
        "symbol", "minute_ts", "trades_count", "avg_spread_bps",
        "avg_bid_depth5_usdt", "avg_ask_depth5_usdt",
        "avg_bid_depth20_usdt", "avg_ask_depth20_usdt",
        "avg_book_imbalance20", "avg_microprice_offset_bps", "depth_samples",
    },
}


def _columns(con: sqlite3.Connection, table: str) -> set[str]:
    return {str(row[1]) for row in con.execute(f'PRAGMA table_info("{table}")')}


def _finite(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _quantile(values: list[float], q: float) -> float | None:
    clean = sorted(v for v in values if math.isfinite(v))
    if not clean:
        return None
    if len(clean) == 1:
        return clean[0]
    position = (len(clean) - 1) * q
    low = math.floor(position)
    high = math.ceil(position)
    if low == high:
        return clean[low]
    return clean[low] + (clean[high] - clean[low]) * (position - low)


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _fingerprint(path: Path) -> dict[str, dict[str, Any]]:
    result = {}
    for candidate in (path, Path(str(path) + "-wal")):
        if candidate.is_file():
            stat = candidate.stat()
            # SQLite may create an empty WAL/SHM sidecar when a read-only
            # connection opens a database that has no active WAL. That is a
            # reader side effect, not a source-data mutation.
            if candidate.name.endswith("-wal") and stat.st_size == 0:
                continue
            result[candidate.name] = {
                "sha256": _sha256(candidate),
                "size_bytes": stat.st_size,
                "mtime_ns": stat.st_mtime_ns,
            }
    return result


def _readonly(path: Path) -> sqlite3.Connection:
    quoted = urllib.parse.quote(str(path.resolve()), safe="/:")
    con = sqlite3.connect(f"file:{quoted}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA query_only=ON")
    return con


def _summarize_symbol(rows: list[sqlite3.Row], notionals: list[float],
                      fee_bps_per_side: float | None) -> dict[str, Any]:
    stamps = [int(row["minute_ts"]) for row in rows]
    expected_minutes = ((max(stamps) - min(stamps)) // 60_000) + 1
    deltas = sorted((b - a) // 60_000 for a, b in zip(stamps, stamps[1:]))
    gap_count = sum(max(0, delta - 1) for delta in deltas)
    max_gap = max((max(0, delta - 1) for delta in deltas), default=0)

    feature_rows = [r for r in rows if r["trades_count"] is not None]
    candle_rows = [r for r in rows if bool(r["has_closed_candle"])]
    depth_rows = [r for r in feature_rows if (_finite(r["depth_samples"]) or 0) > 0]
    spread = [v for r in depth_rows if (v := _finite(r["avg_spread_bps"])) is not None and v >= 0]
    bid5 = [v for r in depth_rows if (v := _finite(r["avg_bid_depth5_usdt"])) is not None and v > 0]
    ask5 = [v for r in depth_rows if (v := _finite(r["avg_ask_depth5_usdt"])) is not None and v > 0]
    bid20 = [v for r in depth_rows if (v := _finite(r["avg_bid_depth20_usdt"])) is not None and v > 0]
    ask20 = [v for r in depth_rows if (v := _finite(r["avg_ask_depth20_usdt"])) is not None and v > 0]
    imbalance = [v for r in depth_rows if (v := _finite(r["avg_book_imbalance20"])) is not None]
    micro = [v for r in depth_rows if (v := _finite(r["avg_microprice_offset_bps"])) is not None]

    result: dict[str, Any] = {
        "minute_feature_rows": len(feature_rows),
        "closed_candle_rows": len(candle_rows),
        "closed_candle_coverage_pct": round(len(candle_rows) / len(feature_rows) * 100, 2) if feature_rows else None,
        "expected_minutes_between_first_last": expected_minutes,
        "missing_minutes_between_first_last": gap_count,
        "gap_intervals": sum(delta > 1 for delta in deltas),
        "max_gap_minutes": max_gap,
        "depth_sample_coverage_pct": round(len(depth_rows) / len(feature_rows) * 100, 2) if feature_rows else None,
        "valid_spread_rows": len(spread),
        "spread_coverage_pct": round(len(spread) / len(feature_rows) * 100, 2) if feature_rows else None,
        "spread_bps": {
            "p50": _quantile(spread, 0.50),
            "p90": _quantile(spread, 0.90),
            "p95": _quantile(spread, 0.95),
        },
        "bid_depth5_usdt": {"p10": _quantile(bid5, 0.10), "p50": _quantile(bid5, 0.50), "p90": _quantile(bid5, 0.90)},
        "ask_depth5_usdt": {"p10": _quantile(ask5, 0.10), "p50": _quantile(ask5, 0.50), "p90": _quantile(ask5, 0.90)},
        "bid_depth20_usdt": {"p10": _quantile(bid20, 0.10), "p50": _quantile(bid20, 0.50), "p90": _quantile(bid20, 0.90)},
        "ask_depth20_usdt": {"p10": _quantile(ask20, 0.10), "p50": _quantile(ask20, 0.50), "p90": _quantile(ask20, 0.90)},
        "book_imbalance20_p50": _quantile(imbalance, 0.50),
        "microprice_offset_bps_p50": _quantile(micro, 0.50),
        "notional_depth_ratios": {},
        "cost_proxy": None,
        "limitations": [
            "Displayed depth is aggregated across samples and does not retain individual price levels.",
            "Depth ratios are capacity diagnostics, not price-impact or fill estimates.",
            "Spread plus fees is a proxy only; no latency, market impact, partial fills, funding or stop execution is simulated.",
        ],
    }
    if fee_bps_per_side is not None and spread:
        result["cost_proxy"] = {
            "formula": "observed spread percentile + 2 * configured taker fee per side",
            "taker_fee_bps_per_side_assumed": fee_bps_per_side,
            "spread_fee_proxy_p50_bps": round(_quantile(spread, 0.50) + 2 * fee_bps_per_side, 4),
            "spread_fee_proxy_p90_bps": round(_quantile(spread, 0.90) + 2 * fee_bps_per_side, 4),
            "excludes_market_impact_and_funding": True,
        }
    for notional in notionals:
        buy_ratios = [notional / v for v in ask5 if v > 0]
        sell_ratios = [notional / v for v in bid5 if v > 0]
        result["notional_depth_ratios"][str(notional)] = {
            "buy_notional_to_ask_depth5_p50": _quantile(buy_ratios, 0.50),
            "buy_notional_to_ask_depth5_p90": _quantile(buy_ratios, 0.90),
            "sell_notional_to_bid_depth5_p50": _quantile(sell_ratios, 0.50),
            "sell_notional_to_bid_depth5_p90": _quantile(sell_ratios, 0.90),
            "buy_samples": len(buy_ratios),
            "sell_samples": len(sell_ratios),
        }
    return result


def build_report(db_path: Path, output_path: Path, notionals: list[float],
                 fee_bps_per_side: float | None = None) -> dict[str, Any]:
    db_path = db_path.expanduser().resolve()
    output_path = output_path.expanduser().resolve()
    if not db_path.is_file():
        raise FileNotFoundError(f"Collector DB not found: {db_path}")
    if db_path == output_path:
        raise ValueError("Output path must differ from source DB")
    if any(not math.isfinite(n) or n <= 0 for n in notionals):
        raise ValueError("Notionals must be finite positive USDT values")
    if fee_bps_per_side is not None and (not math.isfinite(fee_bps_per_side) or fee_bps_per_side < 0):
        raise ValueError("Fee bps per side must be finite and non-negative")

    before = _fingerprint(db_path)
    con = _readonly(db_path)
    try:
        tables = {str(r["name"]) for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        for table, required in REQUIRED_COLUMNS.items():
            if table not in tables:
                raise ValueError(f"Required source table missing: {table}")
            missing = sorted(required - _columns(con, table))
            if missing:
                raise ValueError(f"Required columns missing from {table}: {', '.join(missing)}")
        rows = con.execute("""
            SELECT keys.symbol, keys.minute_ts, NULL AS close_ts,
                   f.trades_count, f.avg_spread_bps,
                   f.avg_bid_depth5_usdt, f.avg_ask_depth5_usdt,
                   f.avg_bid_depth20_usdt, f.avg_ask_depth20_usdt,
                   f.avg_book_imbalance20, f.avg_microprice_offset_bps,
                   f.depth_samples,
                   CASE WHEN c.is_closed=1 THEN 1 ELSE 0 END AS has_closed_candle
            FROM (
                SELECT symbol, minute_ts FROM minute_features
                UNION
                SELECT symbol, minute_ts FROM minute_candles WHERE is_closed=1
            ) AS keys
            LEFT JOIN minute_features AS f
              ON f.symbol=keys.symbol AND f.minute_ts=keys.minute_ts
            LEFT JOIN minute_candles AS c
              ON c.symbol=keys.symbol AND c.minute_ts=keys.minute_ts AND c.is_closed=1
            ORDER BY keys.symbol, keys.minute_ts
        """).fetchall()
    finally:
        con.close()
    after = _fingerprint(db_path)
    if before != after:
        raise RuntimeError("Source collector DB/WAL changed during read-only audit; output refused")
    if not rows:
        raise ValueError("No minute feature rows found in collector database")

    by_symbol: dict[str, list[sqlite3.Row]] = {}
    for row in rows:
        by_symbol.setdefault(str(row["symbol"]), []).append(row)
    report = {
        "record_type": "report",
        "schema_version": 1,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_db_fingerprint": before,
        "symbols": {},
        "global": {
            "symbols": len(by_symbol),
            "minute_feature_rows": sum(1 for row in rows if row["trades_count"] is not None),
            "closed_candle_rows": sum(1 for row in rows if bool(row["has_closed_candle"])),
            "notionals_usdt": notionals,
            "taker_fee_bps_per_side_assumption": fee_bps_per_side,
            "interpretation": (
                "Descriptive CEX spread/depth coverage and a spread-plus-fee proxy. "
                "Not a slippage model, fill simulator, realized cost estimate or strategy result."
            ),
        },
    }
    for symbol, symbol_rows in sorted(by_symbol.items()):
        report["symbols"][symbol] = _summarize_symbol(symbol_rows, notionals, fee_bps_per_side)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with output_path.open("x", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(report, ensure_ascii=False, sort_keys=True) + "\n")
    except FileExistsError:
        raise FileExistsError(f"Refusing to overwrite existing report: {output_path}")
    except Exception:
        output_path.unlink(missing_ok=True)
        raise
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, help="Explicit path to a copied microstructure collector SQLite DB")
    parser.add_argument("--output", required=True, help="New JSON report path; existing files are never overwritten")
    parser.add_argument("--notionals", default="100,500,1000,1500,2500,5000", help="Comma-separated USDT sizes for depth ratios")
    parser.add_argument("--taker-fee-bps-per-side", type=float, default=None, help="Optional user-verified fee assumption; omit to skip fee proxy")
    args = parser.parse_args()
    notionals = [float(part.strip()) for part in args.notionals.split(",") if part.strip()]
    report = build_report(Path(args.db), Path(args.output), notionals, args.taker_fee_bps_per_side)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
