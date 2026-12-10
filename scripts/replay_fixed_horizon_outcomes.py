#!/usr/bin/env python3
"""Read-only fixed-horizon outcome labels for Strategy B replay artifacts.

Labels are hypothetical candle markouts, not fills or executable PnL. The
script deduplicates repeated minute detections by setup_key, starts after the
decision minute, rejects gaps, and leaves incomplete horizons right-censored.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Any

MINUTE_MS = 60_000
HORIZONS = (1, 5, 15, 60, 240)


def _finite(value: Any) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if math.isfinite(result) else None


def _side(value: Any) -> int | None:
    side = str(value or "").strip().upper()
    if side in {"BUY", "LONG"}:
        return 1
    if side in {"SELL", "SHORT"}:
        return -1
    return None


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _valid_candle(raw: dict[str, Any]) -> dict[str, Any] | None:
    try:
        stamp = int(raw["open_time"])
    except (KeyError, TypeError, ValueError, OverflowError):
        return None
    values = {key: _finite(raw.get(key)) for key in ("open", "high", "low", "close")}
    if stamp <= 0 or any(value is None or value <= 0 for value in values.values()):
        return None
    if values["low"] > values["high"]:
        return None
    if not values["low"] <= values["open"] <= values["high"]:
        return None
    if not values["low"] <= values["close"] <= values["high"]:
        return None
    return {"open_time": stamp, **values}


def _label_window(candles: list[dict[str, Any]], decision_ms: int,
                  entry: float, side: int, stop: float | None,
                  target: float | None, horizon: int) -> dict[str, Any]:
    first_open = (decision_ms // MINUTE_MS + 1) * MINUTE_MS
    by_time = {c["open_time"]: c for c in candles}
    window = [by_time.get(first_open + i * MINUTE_MS) for i in range(horizon)]
    if any(candle is None for candle in window):
        return {"status": "unavailable", "reason": "right_censored_or_missing_future_candles"}
    bars = [candle for candle in window if candle is not None]
    highs = [c["high"] for c in bars]
    lows = [c["low"] for c in bars]
    close_return = ((bars[-1]["close"] / entry) - 1.0) * side
    favourable = max(0.0, ((max(highs) / entry) - 1.0) if side == 1
                     else ((entry - min(lows)) / entry))
    adverse = min(0.0, ((min(lows) / entry) - 1.0) if side == 1
                  else ((entry - max(highs)) / entry))
    first_touch = "neither_touched"
    touch_time = None
    for candle in bars:
        stop_hit = stop is not None and (
            candle["low"] <= stop if side == 1 else candle["high"] >= stop
        )
        target_hit = target is not None and (
            candle["high"] >= target if side == 1 else candle["low"] <= target
        )
        if stop_hit and target_hit:
            first_touch = "ambiguous_same_candle"
        elif stop_hit:
            first_touch = "stop_first"
        elif target_hit:
            first_touch = "target_first"
        else:
            continue
        touch_time = candle["open_time"]
        break
    return {
        "status": "labelled",
        "horizon_bars": horizon,
        "elapsed_seconds_from_decision": int(
            (bars[-1]["open_time"] + MINUTE_MS - decision_ms) / 1000
        ),
        "close_markout_bps": round(close_return * 10_000, 4),
        "mfe_bps": round(favourable * 10_000, 4),
        "mae_bps": round(adverse * 10_000, 4),
        "first_tp1_sl_touch": first_touch,
        "first_touch_open_time_ms": touch_time,
        "costs_applied": False,
    }


def audit_reports(input_dir: Path) -> dict[str, Any]:
    reports = sorted(path for path in input_dir.glob("*.json")
                     if path.name != "summary.json")
    if not reports:
        raise ValueError(f"No per-symbol JSON reports found in {input_dir}")
    source_files = []
    setups: dict[str, dict[str, Any]] = {}
    candles_by_symbol: dict[str, dict[int, dict[str, Any]]] = {}
    for path in reports:
        report = json.loads(path.read_text(encoding="utf-8"))
        if report.get("status") != "completed":
            raise ValueError(f"Incomplete source report: {path.name}")
        symbol = str(report.get("symbol") or path.stem)
        source_files.append({"name": path.name, "sha256": _sha256(path)})
        candle_map = candles_by_symbol.setdefault(symbol, {})
        for scan in report.get("scans", []):
            raw_bar = scan.get("bar_1m")
            if isinstance(raw_bar, dict):
                candle = _valid_candle(raw_bar)
                if candle:
                    candle_map[candle["open_time"]] = candle
            signal = scan.get("signal")
            if not isinstance(signal, dict):
                continue
            key = str(signal.get("setup_key") or "").strip()
            if not key:
                key = f"missing-key:{symbol}:{scan.get('scan_time_utc')}"
            unique_id = f"{symbol}:{key}"
            if unique_id in setups:
                continue
            try:
                from datetime import datetime
                raw_time = str(scan["scan_time_utc"]).replace("Z", "+00:00")
                dt = datetime.fromisoformat(raw_time)
                if dt.tzinfo is None:
                    raise ValueError("timezone missing")
                decision_ms = int(dt.timestamp() * 1000)
            except (KeyError, TypeError, ValueError, OverflowError):
                raise ValueError(f"Invalid decision timestamp for {symbol}/{key}")
            side = _side(signal.get("side"))
            entry = _finite(signal.get("entry"))
            if side is None or entry is None or entry <= 0:
                raise ValueError(f"Invalid side/entry for {symbol}/{key}")
            setups[unique_id] = {
                "setup_key": key, "symbol": symbol,
                "decision_time_utc": dt.isoformat(),
                "side": "LONG" if side == 1 else "SHORT",
                "entry_reference": entry,
                "stop_reference": _finite(signal.get("sl")),
                "tp1_reference": _finite(signal.get("tp1")),
                "quality_score": _finite(signal.get("quality_score")),
                "estimated_net_rr": _finite(signal.get("net_rr")),
                "labels": {},
            }
    output = []
    for key in sorted(setups):
        item = setups[key]
        decision_ms = int(__import__("datetime").datetime.fromisoformat(
            item["decision_time_utc"]
        ).timestamp() * 1000)
        candles = sorted(candles_by_symbol.get(item["symbol"], {}).values(),
                         key=lambda candle: candle["open_time"])
        # Duplicate timestamps were collapsed; any missing minute invalidates
        # only horizons that cross the gap.
        side = 1 if item["side"] == "LONG" else -1
        for horizon in HORIZONS:
            item["labels"][f"{horizon}bar" if horizon == 1 else f"{horizon}bars"] = (
                _label_window(candles, decision_ms, item["entry_reference"], side,
                              item["stop_reference"], item["tp1_reference"], horizon)
            )
        output.append(item)
    return {
        "schema_version": 1,
        "scope": "read-only replay-artifact markouts; not fills, realized PnL or profitability evidence",
        "horizons_bars": list(HORIZONS),
        "setup_count": len(output),
        "source_reports": source_files,
        "setups": output,
        "limitations": [
            "Entry is the builder's hypothetical reference, not an exchange fill.",
            "No bid/ask, fees, funding, latency, market impact or partial fills are modeled.",
            "Missing or right-censored future candles make a horizon unavailable.",
            "A same-minute stop and TP1 touch is explicitly ambiguous.",
            "Repeated accepted scan rows are deduplicated by setup_key.",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    result = audit_reports(args.input_dir)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n",
                            encoding="utf-8")
    print(f"OUTCOME_AUDIT_OK setups={result['setup_count']} output={args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
