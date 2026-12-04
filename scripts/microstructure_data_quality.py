#!/usr/bin/env python3
"""Read-only integrity, coverage and transport audit for legacy BingX captures.

This audits collection quality only. It does not evaluate strategy profitability.
"""
from __future__ import annotations

import argparse
from collections import Counter
import json
import math
import re
import sqlite3
from pathlib import Path
from urllib.parse import quote


REQUIRED_COLUMNS = {
    "minute_candles": {"symbol", "minute_ts", "close", "is_closed"},
    "minute_features": {
        "symbol", "minute_ts", "trades_count", "depth_samples",
        "buy_quote_usdt", "sell_quote_usdt",
    },
    "derivatives_snapshots": {
        "symbol", "ts_ms", "open_interest_base", "funding_rate",
    },
    # The audit orders ACK events by (ts_ms, id) to resolve same-ms ties.
    # Validate that ordering key explicitly instead of leaking an SQL error.
    "collector_events": {"id", "ts_ms", "event_type", "detail"},
}
CHANNEL_SUFFIXES = ("@depth20@500ms", "@trade", "@kline_1m")


def _readonly_connection(db_path: str | Path) -> sqlite3.Connection:
    path = Path(db_path).resolve()
    if not path.is_file() or path.stat().st_size == 0:
        raise ValueError(f"database is missing or empty: {path}")
    uri = f"file:{quote(path.as_posix(), safe='/')}?mode=ro"
    db = sqlite3.connect(uri, uri=True)
    db.row_factory = sqlite3.Row
    return db


def _columns(db: sqlite3.Connection, table: str) -> set[str]:
    return {row["name"] for row in db.execute(f'PRAGMA table_info("{table}")')}


def _parse_ack(detail: str) -> tuple[str | None, str | None]:
    channel = re.search(r"(?:^|\s)dataType=([^\s]+)", detail or "")
    code = re.search(r"(?:^|\s)code=([^\s]+)", detail or "")
    return (channel.group(1) if channel else None,
            code.group(1) if code else None)


def audit_database(
    db_path: str | Path,
    expected_symbols: list[str] | None = None,
    derivatives_interval_seconds: float = 30.0,
) -> dict:
    if (
        isinstance(derivatives_interval_seconds, bool)
        or not isinstance(derivatives_interval_seconds, (int, float))
        or not math.isfinite(derivatives_interval_seconds)
        or derivatives_interval_seconds <= 0
    ):
        raise ValueError("derivatives_interval_seconds must be a finite positive number")
    expected = sorted({s.strip().upper() for s in (expected_symbols or []) if s.strip()})
    db = _readonly_connection(db_path)
    try:
        integrity_rows = [row[0] for row in db.execute("PRAGMA integrity_check")]
        if integrity_rows != ["ok"]:
            raise ValueError(f"SQLite integrity_check failed: {integrity_rows[:10]}")
        fk_errors = [tuple(row) for row in db.execute("PRAGMA foreign_key_check")]
        if fk_errors:
            raise ValueError(f"SQLite foreign_key_check found {len(fk_errors)} violation(s)")

        tables = {row[0] for row in db.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        )}
        missing_tables = sorted(set(REQUIRED_COLUMNS) - tables)
        if missing_tables:
            raise ValueError("database missing required tables: " + ", ".join(missing_tables))
        for table, required in REQUIRED_COLUMNS.items():
            missing = sorted(required - _columns(db, table))
            if missing:
                raise ValueError(f"{table} missing required columns: {', '.join(missing)}")

        candles = db.execute("""
            SELECT symbol, minute_ts FROM minute_candles
            WHERE is_closed=1 ORDER BY symbol, minute_ts
        """).fetchall()
        features = db.execute("""
            SELECT symbol, minute_ts, trades_count, depth_samples,
                   buy_quote_usdt, sell_quote_usdt
            FROM minute_features ORDER BY symbol, minute_ts
        """).fetchall()
        derivatives = db.execute("""
            SELECT symbol, ts_ms, open_interest_base, funding_rate
            FROM derivatives_snapshots ORDER BY symbol, ts_ms
        """).fetchall()
        events = db.execute("""
            SELECT ts_ms, event_type, detail FROM collector_events
            ORDER BY ts_ms, id
        """).fetchall()
    finally:
        db.close()

    candle_map: dict[str, list[int]] = {}
    feature_map: dict[str, list[sqlite3.Row]] = {}
    deriv_map: dict[str, list[sqlite3.Row]] = {}
    for row in candles:
        candle_map.setdefault(str(row["symbol"]), []).append(int(row["minute_ts"]))
    for row in features:
        feature_map.setdefault(str(row["symbol"]), []).append(row)
    for row in derivatives:
        deriv_map.setdefault(str(row["symbol"]), []).append(row)

    symbols = sorted(set(expected) | set(candle_map) | set(feature_map) | set(deriv_map))
    per_symbol: dict[str, dict] = {}
    warnings: list[dict] = []
    for symbol in symbols:
        raw_candle_stamps = candle_map.get(symbol, [])
        candle_counts = Counter(raw_candle_stamps)
        stamps = sorted(candle_counts)
        duplicate_candle_rows = sum(count - 1 for count in candle_counts.values())
        rows = feature_map.get(symbol, [])
        deriv = deriv_map.get(symbol, [])
        feature_counts = Counter(int(row["minute_ts"]) for row in rows)
        feature_stamps = set(feature_counts)
        duplicate_feature_minutes = sorted(
            stamp for stamp, count in feature_counts.items() if count > 1
        )
        # Duplicate aggregate rows are ambiguous; exclude their values from sums.
        unique_feature_rows = [
            row for row in rows if feature_counts[int(row["minute_ts"])] == 1
        ]
        expected_minutes = ((stamps[-1] - stamps[0]) // 60_000 + 1) if len(stamps) > 1 else len(stamps)
        missing_candle_minutes = sum(
            max(0, (right - left) // 60_000 - 1)
            for left, right in zip(stamps, stamps[1:])
        )
        candle_stamps = set(stamps)
        unmatched = candle_stamps - feature_stamps
        feature_only = feature_stamps - candle_stamps
        # The first kline may be a REST/WS warm-up bar before aggregation starts.
        initial_warmup = int(bool(stamps and rows and stamps[0] not in feature_stamps
            and min(feature_stamps) == stamps[0] + 60_000 and unmatched == {stamps[0]}))
        candle_without_features = len(unmatched) - initial_warmup
        # Ambiguous duplicate feature minutes are excluded from coverage as
        # well as aggregate sums; otherwise one duplicate could mask a gap.
        depth_minutes = len({
            int(row["minute_ts"]) for row in unique_feature_rows
            if int(row["depth_samples"] or 0) > 0
        })
        trade_minutes = len({
            int(row["minute_ts"]) for row in unique_feature_rows
            if int(row["trades_count"] or 0) > 0
        })
        trade_count = sum(int(row["trades_count"] or 0) for row in unique_feature_rows)
        depth_samples = sum(int(row["depth_samples"] or 0) for row in unique_feature_rows)
        quote_volume = sum(
            float(row["buy_quote_usdt"] or 0) + float(row["sell_quote_usdt"] or 0)
            for row in unique_feature_rows
        )
        deriv_stamps = sorted(int(row["ts_ms"]) for row in deriv)
        deriv_gaps = [b-a for a, b in zip(deriv_stamps, deriv_stamps[1:])]
        oi_non_null = sum(row["open_interest_base"] is not None for row in deriv)
        funding_non_null = sum(row["funding_rate"] is not None for row in deriv)
        max_derivatives_gap_seconds = round(max(deriv_gaps) / 1000, 1) if deriv_gaps else None
        metrics = {
            "closed_candles": len(stamps),
            "expected_candle_minutes_in_observed_span": expected_minutes,
            "missing_candle_minutes": missing_candle_minutes,
            "candle_gap_pct": round(100 * missing_candle_minutes / expected_minutes, 2)
                if expected_minutes else None,
            "feature_minutes": len(feature_stamps),
            "duplicate_candle_rows": duplicate_candle_rows,
            "duplicate_feature_minutes": len(duplicate_feature_minutes),
            "candle_minutes_without_features": candle_without_features,
            "feature_minutes_without_closed_candles": len(feature_only),
            "initial_warmup_candles_without_features": initial_warmup,
            "depth_minutes": depth_minutes,
            "depth_minutes_without_samples": len(feature_stamps) - depth_minutes,
            "depth_minute_coverage_pct": round(100 * depth_minutes / len(feature_stamps), 2) if feature_stamps else None,
            "depth_samples": depth_samples,
            "trade_minutes": trade_minutes,
            "trade_minutes_without_messages": len(feature_stamps) - trade_minutes,
            "trade_minute_coverage_pct": round(100 * trade_minutes / len(feature_stamps), 2) if feature_stamps else None,
            "trade_count": trade_count,
            "trade_quote_volume_usdt": round(quote_volume, 2),
            "derivatives_snapshots": len(deriv),
            "open_interest_non_null": oi_non_null,
            "open_interest_coverage_pct": round(100 * oi_non_null / len(deriv), 2) if deriv else None,
            "funding_non_null": funding_non_null,
            "funding_coverage_pct": round(100 * funding_non_null / len(deriv), 2) if deriv else None,
            "max_derivatives_gap_seconds": max_derivatives_gap_seconds,
            "first_candle_minute_ts": stamps[0] if stamps else None,
            "last_candle_minute_ts": stamps[-1] if stamps else None,
        }
        per_symbol[symbol] = metrics
        if not stamps:
            warnings.append({"symbol": symbol, "code": "no_closed_candles"})
        if duplicate_candle_rows:
            warnings.append({"symbol": symbol, "code": "duplicate_closed_candle_rows",
                             "duplicate_rows": duplicate_candle_rows})
        if duplicate_feature_minutes:
            warnings.append({"symbol": symbol, "code": "duplicate_feature_minutes",
                             "duplicate_minutes": len(duplicate_feature_minutes),
                             "excluded_from_aggregate_sums": True})
        if missing_candle_minutes:
            warnings.append({"symbol": symbol, "code": "candle_gaps_detected",
                             "missing_minutes": missing_candle_minutes})
        if candle_without_features:
            warnings.append({"symbol": symbol, "code": "candle_minutes_missing_features",
                             "missing_minutes": candle_without_features})
        if feature_only:
            warnings.append({"symbol": symbol, "code": "feature_minutes_without_closed_candles",
                             "extra_minutes": len(feature_only)})
        if feature_stamps and depth_minutes < len(feature_stamps):
            warnings.append({
                "symbol": symbol,
                "code": "partial_depth_coverage" if depth_minutes else "no_depth_minutes",
                "covered_minutes": depth_minutes,
                "total_feature_minutes": len(feature_stamps),
                "coverage_pct": metrics["depth_minute_coverage_pct"],
            })
        if feature_stamps and trade_minutes < len(feature_stamps):
            warnings.append({
                "symbol": symbol,
                "code": "partial_trade_coverage" if trade_minutes else "no_trade_messages",
                "covered_minutes": trade_minutes,
                "total_feature_minutes": len(feature_stamps),
                "coverage_pct": metrics["trade_minute_coverage_pct"],
            })
        if expected and not deriv:
            warnings.append({"symbol": symbol, "code": "no_derivatives_snapshots"})
        elif deriv:
            if oi_non_null < len(deriv):
                warnings.append({"symbol": symbol, "code": "partial_open_interest_coverage", "covered_snapshots": oi_non_null, "total_snapshots": len(deriv), "coverage_pct": metrics["open_interest_coverage_pct"]})
            if funding_non_null < len(deriv):
                warnings.append({"symbol": symbol, "code": "partial_funding_coverage", "covered_snapshots": funding_non_null, "total_snapshots": len(deriv), "coverage_pct": metrics["funding_coverage_pct"]})
            gap_limit_seconds = derivatives_interval_seconds * 3
            if max_derivatives_gap_seconds is not None and max_derivatives_gap_seconds > gap_limit_seconds:
                warnings.append({"symbol": symbol, "code": "derivatives_snapshot_gap", "max_gap_seconds": max_derivatives_gap_seconds, "warning_threshold_seconds": round(gap_limit_seconds, 1)})

    event_counts: dict[str, int] = {}
    ack_by_channel: dict[str, str] = {}
    ack_codes_by_channel: dict[str, list[str]] = {}
    ack_unknown: list[str] = []
    for event in events:
        kind = str(event["event_type"])
        event_counts[kind] = event_counts.get(kind, 0) + 1
        if kind == "ws_subscription_ack":
            channel, code = _parse_ack(str(event["detail"] or ""))
            if not channel or code is None:
                ack_unknown.append(str(event["detail"] or "")[:300])
            else:
                ack_by_channel[channel] = code
                ack_codes_by_channel.setdefault(channel, []).append(code)

    # Preserve every ACK result: a later successful ACK must not hide an
    # earlier rejection (or vice versa) for the same channel.
    # Separate the current subscription state from transient historical
    # failures. A later successful ACK means the channel is currently accepted.
    failed_acks = {
        channel: code for channel, code in ack_by_channel.items()
        if code not in {"0", "0.0"}
    }
    historical_ack_failures = {
        channel: [code for code in codes if code not in {"0", "0.0"}]
        for channel, codes in ack_codes_by_channel.items()
        if any(code not in {"0", "0.0"} for code in codes)
    }
    recovered_ack_channels = {
        channel: codes for channel, codes in historical_ack_failures.items()
        if ack_by_channel.get(channel) in {"0", "0.0"}
    }
    repeated_ack_channels = {
        channel: len(codes) for channel, codes in ack_codes_by_channel.items()
        if len(codes) > 1
    }
    expected_channels = {symbol + suffix for symbol in expected for suffix in CHANNEL_SUFFIXES}
    missing_acks = sorted(expected_channels - set(ack_by_channel))
    for channel, codes in failed_acks.items():
        warnings.append({"code": "websocket_subscription_rejected", "channel": channel,
                         "exchange_codes": codes})
    for channel in missing_acks:
        warnings.append({"code": "websocket_subscription_ack_missing", "channel": channel})
    if ack_unknown:
        warnings.append({"code": "websocket_subscription_ack_unparseable", "count": len(ack_unknown)})
    for kind in ("ws_reconnect", "derivatives_poll_error"):
        if event_counts.get(kind, 0):
            warnings.append({"code": kind, "count": event_counts[kind]})

    return {
        "report_type": "microstructure_data_quality",
        "read_only": True,
        "expected_symbols": expected,
        "derivatives_interval_seconds_assumed": derivatives_interval_seconds,
        "derivatives_gap_warning_threshold_seconds": round(derivatives_interval_seconds * 3, 1),
        "observed_symbols": sorted(set(candle_map) | set(feature_map) | set(deriv_map)),
        "symbol_count": len(symbols),
        "totals": {
            "closed_candles": sum(x["closed_candles"] for x in per_symbol.values()),
            "feature_minutes": sum(x["feature_minutes"] for x in per_symbol.values()),
            "depth_samples": sum(x["depth_samples"] for x in per_symbol.values()),
            "trades": sum(x["trade_count"] for x in per_symbol.values()),
            "derivatives_snapshots": sum(x["derivatives_snapshots"] for x in per_symbol.values()),
            "collector_events": len(events),
        },
        "collector_event_counts": event_counts,
        "websocket_subscription_acks": ack_by_channel,
        "websocket_subscription_ack_unknown": ack_unknown,
        "websocket_subscription_ack_missing": missing_acks,
        "websocket_subscription_ack_failed": failed_acks,
        "websocket_subscription_ack_historical_failures": historical_ack_failures,
        "websocket_subscription_ack_recovered": recovered_ack_channels,
        "websocket_subscription_ack_counts": {
            channel: len(codes) for channel, codes in ack_codes_by_channel.items()
        },
        "websocket_subscription_ack_repeated": repeated_ack_channels,
        "per_symbol": per_symbol,
        "warnings": warnings,
        "overall_status": "warning" if warnings else "no_warnings_detected",
        "interpretation": (
            "Collection integrity, coverage and transport diagnostics only. "
            "No-warning status is not proof of complete market data or a profitable strategy."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", required=True)
    parser.add_argument("--expected-symbols", default="")
    parser.add_argument("--derivatives-interval-seconds", type=float, default=30.0)
    parser.add_argument("--output", default="research-output/microstructure_data_quality.json")
    args = parser.parse_args()
    expected = [s.strip() for s in args.expected_symbols.split(",") if s.strip()]
    report = audit_database(args.db, expected, args.derivatives_interval_seconds)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2), flush=True)


if __name__ == "__main__":
    main()
