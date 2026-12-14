#!/usr/bin/env python3
"""Aggregate unique replay setups by decision-time market regime, side and symbol."""
from __future__ import annotations
import argparse, json
from collections import defaultdict
from pathlib import Path

HORIZONS = ("1bar", "5bars", "15bars", "60bars", "240bars")
TOUCHES = ("stop_first", "target_first", "neither_touched", "ambiguous_same_candle")

def summarize(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    setups = data.get("setups", [])
    groups = defaultdict(list)
    for item in setups:
        context = item.get("market_context") or {}
        regime = context.get("regime") or "unknown"
        side = item.get("side") or "unknown"
        symbol = item.get("symbol") or "unknown"
        groups[(regime, side, symbol)].append(item)
    result = {
        "schema_version": 1,
        "scope": "unique hypothetical replay setups grouped by decision-time 15m production regime, side and symbol; not fills, realized PnL or profitability evidence",
        "source_file": path.name,
        "source_setup_count": len(setups),
        "regime_context_coverage": sum(1 for x in setups if (x.get("market_context") or {}).get("regime")),
        "groups": [],
        "totals_by_regime_side": {},
        "limitations": [
            "Each setup is deduplicated by the fixed-horizon outcome generator; this report does not pool overlapping replay windows.",
            "Regime is the production 15m classifier at decision time; unknown/missing labels remain explicit.",
            "OHLC markouts are hypothetical and omit live quote validation, bid/ask, fees, funding, latency, market impact and fills.",
            "Small groups are descriptive only; no profitability or statistical-significance claim is made."
        ]
    }
    aggregate = defaultdict(list)
    for (regime, side, symbol), items in sorted(groups.items()):
        group = {"regime": regime, "side": side, "symbol": symbol, "unique_setups": len(items), "horizons": {}}
        for item in items:
            aggregate[(regime, side)].append(item)
        for horizon in HORIZONS:
            counts = {"labelled": 0, "unavailable": 0, **{k: 0 for k in TOUCHES}}
            for item in items:
                label = (item.get("labels") or {}).get(horizon) or {}
                status = label.get("status", "unavailable")
                counts[status] = counts.get(status, 0) + 1
                touch = label.get("first_tp1_sl_touch")
                if touch in TOUCHES:
                    counts[touch] += 1
            group["horizons"][horizon] = counts
        result["groups"].append(group)
    for (regime, side), items in sorted(aggregate.items()):
        row = {"regime": regime, "side": side, "unique_setups": len(items), "horizons": {}}
        for horizon in HORIZONS:
            counts = {"labelled": 0, "unavailable": 0, **{k: 0 for k in TOUCHES}}
            for item in items:
                label = (item.get("labels") or {}).get(horizon) or {}
                status = label.get("status", "unavailable")
                counts[status] = counts.get(status, 0) + 1
                touch = label.get("first_tp1_sl_touch")
                if touch in TOUCHES:
                    counts[touch] += 1
            row["horizons"][horizon] = counts
        result["totals_by_regime_side"][f"{regime}:{side}"] = row
    return result

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    result = summarize(args.input)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
    print(f"REGIME_OUTCOME_SUMMARY_OK setups={result['source_setup_count']} groups={len(result['groups'])}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
