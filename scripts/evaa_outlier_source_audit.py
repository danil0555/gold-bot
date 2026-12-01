#!/usr/bin/env python3
"""Read-only EVAA-USDT historical price-source and contract audit.

Compares BingX last-price OHLC, BingX mark-price OHLC and (when listed)
Binance USD-M archive candles around the 24h walk-forward outliers.
No credentials, private endpoints, DB writes or order placement.
"""
from __future__ import annotations

import argparse
import json
import math
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from scripts.market_research import (
    INTERVAL_MS, _rows, fetch_binance_klines, fetch_klines, get_json,
)

CONTRACT_PATH = "/openApi/swap/v2/quote/contracts"
MARK_KLINE_PATH = "/openApi/swap/v1/market/markPriceKlines"

# Exact signal-hour timestamps from the inspected run #867 24h Logistic
# best/worst outlier lists. These are audit anchors, not a filtered sample.
OUTLIER_TIMES = [
    "2026-11-14T14:00:00Z",
    "2026-11-15T01:00:00Z", "2026-11-15T02:00:00Z",
    "2026-11-15T03:00:00Z", "2026-11-15T04:00:00Z",
    "2026-11-15T05:00:00Z", "2026-11-15T06:00:00Z",
    "2026-11-15T07:00:00Z", "2026-11-15T08:00:00Z",
    "2026-11-15T09:00:00Z", "2026-11-15T10:00:00Z",
    "2026-11-15T11:00:00Z",
    "2026-11-16T04:00:00Z",
    "2026-11-23T12:00:00Z",
    "2026-11-27T02:00:00Z", "2026-11-27T22:00:00Z",
    "2026-11-28T00:00:00Z", "2026-11-28T15:00:00Z",
    "2026-11-28T16:00:00Z", "2026-11-28T17:00:00Z",
    "2026-11-28T18:00:00Z", "2026-11-28T19:00:00Z",
    "2026-11-28T20:00:00Z", "2026-11-28T21:00:00Z",
    "2026-11-28T22:00:00Z", "2026-11-28T23:00:00Z",
    "2026-11-29T00:00:00Z", "2026-11-29T01:00:00Z",
    "2026-11-29T09:00:00Z", "2026-11-29T10:00:00Z",
    "2026-11-29T11:00:00Z", "2026-11-29T13:00:00Z",
    "2026-11-29T16:00:00Z", "2026-11-29T17:00:00Z",
    "2026-11-29T18:00:00Z", "2026-11-29T19:00:00Z",
    "2026-11-29T20:00:00Z", "2026-11-29T21:00:00Z",
    "2026-11-29T23:00:00Z",
    "2026-11-30T08:00:00Z",
]


def parse_mark_klines(payload):
    """Normalize documented mark-price kline dict/list rows into OHLC frame."""
    rows = _rows(payload) if isinstance(payload, dict) else payload
    parsed = []
    for row in rows or []:
        try:
            if isinstance(row, dict):
                stamp = int(float(row.get("time", row.get("openTime", row.get("timestamp", 0)))))
                values = [float(row[k]) for k in ("open", "high", "low", "close")]
            elif isinstance(row, (list, tuple)) and len(row) >= 5:
                stamp = int(float(row[0]))
                values = [float(row[i]) for i in range(1, 5)]
            else:
                continue
            if stamp < 10_000_000_000:
                stamp *= 1000
            if stamp > 0 and all(math.isfinite(x) and x > 0 for x in values):
                parsed.append((stamp, *values))
        except (TypeError, ValueError, KeyError, OverflowError):
            continue
    return (pd.DataFrame(parsed, columns=["time", "open", "high", "low", "close"])
            .drop_duplicates("time").sort_values("time").reset_index(drop=True))


def _iso_ms(value):
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return int(dt.timestamp() * 1000)


def audit_target(frame, signal_time_ms, horizon=24):
    """Reconstruct signal-close -> next-open entry -> horizon-close return."""
    if frame is None or frame.empty:
        return {"available": False, "reason": "no_source_data"}
    x = frame.drop_duplicates("time").set_index("time").sort_index()
    entry_time = signal_time_ms + INTERVAL_MS
    exit_time = signal_time_ms + horizon * INTERVAL_MS
    required = list(range(entry_time, exit_time + 1, INTERVAL_MS))
    missing = [stamp for stamp in required if stamp not in x.index]
    signal_present = signal_time_ms in x.index
    invalid = []
    for stamp in [signal_time_ms, *required]:
        if stamp not in x.index:
            continue
        values = [x.loc[stamp, key] for key in ("open", "high", "low", "close")]
        try:
            if not all(math.isfinite(float(value)) and float(value) > 0 for value in values):
                invalid.append(stamp)
        except (TypeError, ValueError):
            invalid.append(stamp)
    result = {
        "available": True,
        "signal_time_utc": datetime.fromtimestamp(signal_time_ms / 1000, timezone.utc).isoformat(),
        "signal_candle_present": signal_present,
        "signal_close": float(x.loc[signal_time_ms, "close"]) if signal_present and pd.notna(x.loc[signal_time_ms, "close"]) else None,
        "entry_time_utc": datetime.fromtimestamp(entry_time / 1000, timezone.utc).isoformat(),
        "entry_open": float(x.loc[entry_time, "open"]) if entry_time in x.index and pd.notna(x.loc[entry_time, "open"]) else None,
        "exit_time_utc": datetime.fromtimestamp(exit_time / 1000, timezone.utc).isoformat(),
        "exit_close": float(x.loc[exit_time, "close"]) if exit_time in x.index and pd.notna(x.loc[exit_time, "close"]) else None,
        "required_hourly_bars": len(required),
        "missing_holding_bars": len(missing),
        "missing_bar_times_utc": [
            datetime.fromtimestamp(stamp / 1000, timezone.utc).isoformat()
            for stamp in missing[:10]
        ],
        "invalid_ohlc_bars": len(invalid),
        "invalid_bar_times_utc": [
            datetime.fromtimestamp(stamp / 1000, timezone.utc).isoformat()
            for stamp in invalid[:10]
        ],
    }
    if (signal_present and result["entry_open"] and result["exit_close"]
            and not missing and not invalid):
        result["forward_return_pct"] = (result["exit_close"] / result["entry_open"] - 1) * 100
    else:
        result["forward_return_pct"] = None
    return result


def detect_price_discontinuities(frame, jump_pct=50.0, range_pct=100.0):
    """List large close-to-close jumps and unusually wide intrabar ranges."""
    if frame is None or frame.empty:
        return []
    x = frame.drop_duplicates("time").sort_values("time").copy()
    previous = x["close"].shift(1)
    x["close_change_pct"] = (x["close"] / previous - 1) * 100
    x["intrabar_range_pct"] = (x["high"] / x["low"] - 1) * 100
    hits = x.loc[
        (x["close_change_pct"].abs() >= jump_pct)
        | (x["intrabar_range_pct"] >= range_pct)
    ]
    return [{
        "time_utc": datetime.fromtimestamp(int(row.time) / 1000, timezone.utc).isoformat(),
        "open": float(row.open), "high": float(row.high),
        "low": float(row.low), "close": float(row.close),
        "close_change_pct": None if pd.isna(row.close_change_pct) else float(row.close_change_pct),
        "intrabar_range_pct": float(row.intrabar_range_pct),
    } for row in hits.itertuples()]


def _clean_records(frame, columns):
    """Convert selected numeric columns to JSON-safe Python scalars."""
    if frame is None or frame.empty:
        return []
    records = []
    for row in frame[columns].to_dict("records"):
        clean = {}
        for key, value in row.items():
            if pd.isna(value):
                clean[key] = None
            elif key == "time":
                clean[key] = int(value)
            else:
                clean[key] = float(value)
        records.append(clean)
    return records


def _fetch_mark_klines(symbol, start_ms, end_ms):
    payload = get_json(MARK_KLINE_PATH, {
        "symbol": symbol, "interval": "1h",
        "startTime": start_ms, "endTime": end_ms, "limit": 1440,
    })
    return parse_mark_klines(payload)


def run(args):
    symbol = args.symbol.upper()
    start_ms = _iso_ms(args.start + "T00:00:00Z") - 26 * INTERVAL_MS
    end_ms = _iso_ms(args.end + "T00:00:00Z") + 26 * INTERVAL_MS

    contract_payload = get_json(CONTRACT_PATH, {"symbol": symbol})
    contracts = _rows(contract_payload)
    contract = next((x for x in contracts if str(x.get("symbol", "")).upper() == symbol), None)

    print("FETCH bingx_last_price", flush=True)
    bingx = fetch_klines(symbol, start_ms, end_ms)
    bingx = bingx.loc[(bingx.time >= start_ms) & (bingx.time < end_ms)].copy()

    mark, mark_error = pd.DataFrame(), None
    try:
        print("FETCH bingx_mark_price", flush=True)
        mark = _fetch_mark_klines(symbol, start_ms, end_ms)
    except Exception as exc:
        mark_error = str(exc)

    binance, binance_error = pd.DataFrame(), None
    try:
        print("FETCH binance_usdm_archive", flush=True)
        binance = fetch_binance_klines(symbol, start_ms, end_ms)
    except Exception as exc:
        binance_error = str(exc)

    mark_targets, binance_targets = {}, {}
    for value in OUTLIER_TIMES:
        stamp = _iso_ms(value)
        if start_ms <= stamp < end_ms:
            mark_targets[value] = audit_target(mark, stamp)
            binance_targets[value] = audit_target(binance, stamp)

    report = {
        "symbol": symbol,
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "requested_window_utc": {"start": args.start, "end_exclusive": args.end},
        "contract_info_current": contract,
        "contract_info_available": contract is not None,
        "sources": {
            "bingx_last_price": {
                "rows": int(len(bingx)),
                "start_utc": datetime.fromtimestamp(int(bingx.time.min())/1000, timezone.utc).isoformat() if len(bingx) else None,
                "end_utc": datetime.fromtimestamp(int(bingx.time.max())/1000, timezone.utc).isoformat() if len(bingx) else None,
                "large_discontinuities": detect_price_discontinuities(bingx),
            },
            "bingx_mark_price": {
                "rows": int(len(mark)), "error": mark_error,
                "large_discontinuities": detect_price_discontinuities(mark),
            },
            "binance_usdm_archive": {
                "rows": int(len(binance)), "error": binance_error,
                "large_discontinuities": detect_price_discontinuities(binance),
            },
        },
        "outlier_reconstructions": {
            "bingx_last_price": {
                value: audit_target(bingx, _iso_ms(value)) for value in OUTLIER_TIMES
                if start_ms <= _iso_ms(value) < end_ms
            },
            "bingx_mark_price": mark_targets,
            "binance_usdm_archive": binance_targets,
        },
        "raw_bingx_hourly_ohlc": _clean_records(bingx, ["time", "open", "high", "low", "close", "volume"]),
        "raw_mark_hourly_ohlc": _clean_records(mark, ["time", "open", "high", "low", "close"]),
        "raw_binance_hourly_ohlc": _clean_records(binance, ["time", "open", "high", "low", "close", "volume"]),
        "limitations": [
            "Current contract metadata is not a historical snapshot and cannot prove past contract terms.",
            "A missing Binance archive may mean EVAA was not listed there; it is not evidence that BingX data is wrong.",
            "Historical last-price candles are not executable bid/ask fills; mark-price candles are a separate reference series.",
            "No outlier is automatically removed or winsorized by this audit.",
        ],
    }
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    Path(args.output).write_text(json.dumps(report, indent=2, allow_nan=False), encoding="utf-8")
    print(f"AUDIT_WRITTEN {args.output}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--symbol", default="EVAA-USDT")
    parser.add_argument("--start", default="2026-11-13", help="UTC date, inclusive")
    parser.add_argument("--end", default="2026-12-01", help="UTC date, exclusive")
    parser.add_argument("--output", default="artifacts/evaa_outlier_source_audit.json")
    run(parser.parse_args())


if __name__ == "__main__":
    main()
