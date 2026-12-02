#!/usr/bin/env python3
"""Read-only, no-lookahead audit of persisted bot signals against later 1m candles.

This produces hypothetical markouts, not fills or executable PnL. It never
updates the source SQLite database and requires explicit source/output paths.
"""
from __future__ import annotations

import argparse
import bisect
import hashlib
import json
import sqlite3
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

HORIZON_BAR_COUNTS = (1, 5, 15, 60, 240)
MINUTE_MS = 60_000
REQUIRED_COLUMNS = {
    "signals": {"id", "created_at", "market", "symbol", "side", "entry"},
    "signal_events": {
        "id", "signal_id", "event_type", "old_status", "new_status",
        "price", "reason", "created_at",
    },
    "market_candles": {
        "market", "symbol", "interval", "open_time", "open", "high",
        "low", "close", "volume",
    },
}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def source_fingerprint(path: Path) -> dict[str, dict[str, Any]]:
    # Include the WAL when present; committed pages may not yet be checkpointed
    # into the main database file. The transient SHM index is not data content.
    files = [path, Path(str(path) + "-wal")]
    result = {}
    for candidate in files:
        if candidate.is_file():
            stat = candidate.stat()
            result[candidate.name] = {
                "sha256": sha256_file(candidate),
                "size_bytes": stat.st_size,
                "mtime_ns": stat.st_mtime_ns,
            }
    return result


def open_read_only(path: Path) -> sqlite3.Connection:
    quoted = urllib.parse.quote(str(path.resolve()), safe="/:")
    con = sqlite3.connect(f"file:{quoted}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA query_only=ON")
    return con


def _columns(con: sqlite3.Connection, table: str) -> set[str]:
    return {str(row["name"]) for row in con.execute(f'PRAGMA table_info("{table}")')}


def validate_schema(con: sqlite3.Connection) -> None:
    tables = {str(row["name"]) for row in con.execute(
        "SELECT name FROM sqlite_master WHERE type='table'"
    )}
    for table, required in REQUIRED_COLUMNS.items():
        if table not in tables:
            raise ValueError(f"Required source table missing: {table}")
        missing = sorted(required - _columns(con, table))
        if missing:
            raise ValueError(f"Required columns missing from {table}: {', '.join(missing)}")


def parse_decision_time(value: Any) -> int | None:
    if not isinstance(value, str) or not value.strip():
        return None
    raw = value.strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError:
        return None
    if dt.tzinfo is None:
        return None
    return int(dt.astimezone(timezone.utc).timestamp() * 1000)


def normalize_side(value: Any) -> int | None:
    side = str(value or "").strip().upper()
    if side in {"LONG", "BUY"}:
        return 1
    if side in {"SHORT", "SELL"}:
        return -1
    return None


def _finite(value: Any) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    return result if result == result and abs(result) != float("inf") else None


def _first_touch(candles: list[sqlite3.Row], side: int,
                 stop: float | None, target: float | None) -> str:
    if stop is None and target is None:
        return "not_evaluable_missing_levels"
    for candle in candles:
        stop_hit = stop is not None and (
            float(candle["low"]) <= stop if side == 1 else float(candle["high"]) >= stop
        )
        target_hit = target is not None and (
            float(candle["high"]) >= target if side == 1 else float(candle["low"]) <= target
        )
        if stop_hit and target_hit:
            return "ambiguous_same_candle"
        if stop_hit:
            return "stop_first"
        if target_hit:
            return "target_first"
    return "neither_touched"


def label_signal(signal: sqlite3.Row, candles: list[sqlite3.Row]) -> dict[str, Any]:
    decision_ms = parse_decision_time(signal["created_at"])
    side = normalize_side(signal["side"])
    entry = _finite(signal["entry"])
    base: dict[str, Any] = {
        "signal_id": int(signal["id"]),
        "created_at": signal["created_at"],
        "market": signal["market"],
        "symbol": signal["symbol"],
        "side": signal["side"],
        "strategy_version": signal["strategy_version"] if "strategy_version" in signal.keys() else None,
        "entry": entry,
        "stop": _finite(signal["sl"]) if "sl" in signal.keys() else None,
        "target": _finite(signal["tp"]) if "tp" in signal.keys() else None,
        "quality_score": signal["quality_score"] if "quality_score" in signal.keys() else None,
        "market_regime": signal["market_regime"] if "market_regime" in signal.keys() else None,
        "estimated_fee_pct": signal["estimated_fee_pct"] if "estimated_fee_pct" in signal.keys() else None,
        "estimated_slippage_pct": signal["estimated_slippage_pct"] if "estimated_slippage_pct" in signal.keys() else None,
        "net_rr": signal["net_rr"] if "net_rr" in signal.keys() else None,
        "entry_mode": signal["entry_mode"] if "entry_mode" in signal.keys() else None,
        "reasons": signal["reasons"] if "reasons" in signal.keys() else None,
        "cancel_reason": signal["cancel_reason"] if "cancel_reason" in signal.keys() else None,
        "status_at_export": signal["status"] if "status" in signal.keys() else None,
        "label_type": "hypothetical_decision_to_future_close_markout_not_executable_pnl",
        "labels": {},
    }
    if decision_ms is None:
        base["label_error"] = "missing_or_timezone_naive_decision_timestamp"
        return base
    if side is None:
        base["label_error"] = "unsupported_signal_side"
        return base
    if entry is None or entry <= 0:
        base["label_error"] = "invalid_entry_price"
        return base

    # Always skip the candle whose open timestamp is equal to the decision
    # timestamp: the signal may be created after that candle has started.
    first_open = (decision_ms // MINUTE_MS + 1) * MINUTE_MS
    stamps = [int(c["open_time"]) for c in candles]
    start = bisect.bisect_left(stamps, first_open)
    for horizon_bars in HORIZON_BAR_COUNTS:
        end = start + horizon_bars
        label: dict[str, Any]
        if start >= len(candles) or end > len(candles):
            label = {"status": "unavailable", "reason": "insufficient_future_candles"}
        else:
            window = candles[start:end]
            expected = [first_open + i * MINUTE_MS for i in range(horizon_bars)]
            observed = [int(c["open_time"]) for c in window]
            if observed != expected:
                label = {"status": "unavailable", "reason": "missing_or_duplicate_1m_candles"}
            else:
                close = _finite(window[-1]["close"])
                opens = [_finite(c["open"]) for c in window]
                highs = [_finite(c["high"]) for c in window]
                lows = [_finite(c["low"]) for c in window]
                invalid_ohlc = (
                    close is None or any(v is None for v in opens + highs + lows)
                    or any(float(v) <= 0 for v in opens + highs + lows)
                    or any(float(lo) > float(hi) for lo, hi in zip(lows, highs))
                    or any(float(lo) > float(op) or float(op) > float(hi)
                           for lo, op, hi in zip(lows, opens, highs))
                    or close < float(lows[-1]) or close > float(highs[-1])
                )
                if invalid_ohlc:
                    label = {"status": "unavailable", "reason": "invalid_ohlc_value"}
                else:
                    direction_return = ((close / entry) - 1.0) * side
                    favourable = max(
                        0.0,
                        (max(highs) / entry - 1.0) if side == 1
                        else (entry - min(lows)) / entry,
                    )
                    adverse = min(
                        0.0,
                        (min(lows) / entry - 1.0) if side == 1
                        else (entry - max(highs)) / entry,
                    )
                    label = {
                        "status": "labelled",
                        "horizon_bars": horizon_bars,
                        "elapsed_seconds_from_decision": int(
                            (observed[-1] + MINUTE_MS - decision_ms) / 1000
                        ),
                        "first_candle_open_time_ms": first_open,
                        "last_candle_open_time_ms": observed[-1],
                        "close_markout_bps": round(direction_return * 10_000, 4),
                        "mfe_bps": round(favourable * 10_000, 4),
                        "mae_bps": round(adverse * 10_000, 4),
                        "first_level_touch": _first_touch(
                            window, side, base["stop"], base["target"]
                        ),
                        "costs_applied": False,
                    }
        base["labels"][f"{horizon_bars}bar" if horizon_bars == 1 else f"{horizon_bars}bars"] = label
    return base


def export_ledger(db_path: Path, output_path: Path) -> dict[str, Any]:
    db_path = db_path.expanduser().resolve()
    output_path = output_path.expanduser().resolve()
    if not db_path.is_file():
        raise FileNotFoundError(f"Source SQLite database not found: {db_path}")
    if db_path == output_path:
        raise ValueError("Output path must differ from the source database")
    fingerprint_before = source_fingerprint(db_path)
    source_hash_before = fingerprint_before[db_path.name]["sha256"]
    con = open_read_only(db_path)
    try:
        validate_schema(con)
        signals = con.execute("SELECT * FROM signals ORDER BY id").fetchall()
        event_rows = con.execute(
            "SELECT signal_id, event_type, old_status, new_status, price, reason, created_at "
            "FROM signal_events ORDER BY signal_id, id"
        ).fetchall()
        event_map: dict[int, list[dict[str, Any]]] = {}
        for event in event_rows:
            event_map.setdefault(int(event["signal_id"]), []).append(dict(event))
        candle_rows = con.execute(
            "SELECT market, symbol, open_time, open, high, low, close, volume "
            "FROM market_candles WHERE interval='1m' "
            "ORDER BY market, symbol, open_time"
        ).fetchall()
        candle_map: dict[tuple[str, str], list[sqlite3.Row]] = {}
        for candle in candle_rows:
            key = (str(candle["market"]), str(candle["symbol"]))
            candle_map.setdefault(key, []).append(candle)
        output_rows = []
        for signal in signals:
            key = (str(signal["market"]), str(signal["symbol"]))
            labelled = label_signal(signal, candle_map.get(key, []))
            labelled["signal_events"] = event_map.get(int(signal["id"]), [])
            output_rows.append(labelled)
    finally:
        con.close()

    fingerprint_after = source_fingerprint(db_path)
    if fingerprint_before != fingerprint_after:
        raise RuntimeError("Source database or SQLite sidecar changed during export; output refused")

    metadata = {
        "record_type": "metadata",
        "schema_version": 1,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_db_sha256": source_hash_before,
        "source_db_size_bytes": fingerprint_before[db_path.name]["size_bytes"],
        "source_files": fingerprint_before,
        "source_tables": ["signals", "signal_events", "market_candles"],
        "signals_exported": len(output_rows),
        "one_minute_candles_loaded": len(candle_rows),
        "horizon_bar_counts": list(HORIZON_BAR_COUNTS),
        "interpretation": (
            "Decision-time hypothetical markouts over N complete future 1m bars, beginning at "
            "the first minute boundary strictly after the signal timestamp. Actual elapsed seconds "
            "are recorded per label because signal timestamps are not minute-aligned. Signal entry "
            "is not a confirmed fill. No fees, funding, spread, slippage, liquidation, portfolio "
            "overlap or order execution are simulated. Missing candles are never interpolated."
        ),
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with output_path.open("x", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(metadata, ensure_ascii=False, sort_keys=True) + "\n")
            for row in output_rows:
                handle.write(json.dumps({"record_type": "signal", **row},
                                        ensure_ascii=False, sort_keys=True) + "\n")
    except FileExistsError:
        raise FileExistsError(f"Refusing to overwrite existing research artifact: {output_path}")
    except Exception:
        try:
            output_path.unlink(missing_ok=True)
        except OSError:
            pass
        raise
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, help="Explicit path to a copied SQLite DB; opened read-only")
    parser.add_argument("--output", required=True, help="New JSONL path; existing files are never overwritten")
    args = parser.parse_args()
    metadata = export_ledger(Path(args.db), Path(args.output))
    print(json.dumps(metadata, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
