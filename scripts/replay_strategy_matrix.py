#!/usr/bin/env python3
"""Timestamp-aligned, read-only replay of production strategies B/C/D/E.

Writes one report per strategy and symbol. Builders are AST-extracted verbatim
from main.py; all strategies see the same closed-candle snapshots.
"""
from __future__ import annotations

import argparse
import ast
import hashlib
import json
import math
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd

from replay_strategy_b import (
    INTERVAL_MS, KLINE_LIMIT, asof_closed, fetch_interval, parse_utc,
    validate_contiguous,
)

BASE_FUNCTIONS = {
    "safe_float", "indicators", "enrich_scalper_series",
    "_detect_market_regime", "_strategy_b_quality_score", "build_signal_b",
    "_addon_reject", "_make_addon_signal",
    "build_signal_c_breakout_retest", "build_signal_d_impulse",
    "build_signal_e_overheat_reversal",
}
CONSTANTS = {
    "STRATEGY_B", "STRATEGY_C", "STRATEGY_D", "STRATEGY_E",
    "MIN_RR", "MIN_SCALPER_RAW_SCORE", "MIN_QUALITY_SCORE", "MIN_NET_RR",
    "MIN_SCALPER_ADX", "MIN_VOLUME_RATIO", "MIN_ATR_PCT", "MAX_ATR_PCT",
    "MAX_EXTENSION_ATR", "TP1_R", "TP2_R", "MIN_CANDLE_ROWS", "KLINE_LIMIT",
    "TAKER_FEE_RATE", "DEFAULT_SYNTHETIC_SPREAD_PCT", "DEFAULT_SLIPPAGE_PCT",
}
STRATEGIES = {
    "B": ("STRATEGY_B", "build_signal_b"),
    "C": ("STRATEGY_C", "build_signal_c_breakout_retest"),
    "D": ("STRATEGY_D", "build_signal_d_impulse"),
    "E": ("STRATEGY_E", "build_signal_e_overheat_reversal"),
}


def load_builders(main_path: str = "main.py"):
    source = Path(main_path).read_text(encoding="utf-8")
    digest = hashlib.sha256(source.encode()).hexdigest()
    tree = ast.parse(source, filename=main_path)
    nodes, found_functions, found_constants = [], set(), set()
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in BASE_FUNCTIONS:
            nodes.append(node)
            found_functions.add(node.name)
        elif isinstance(node, ast.Assign):
            names = {target.id for target in node.targets if isinstance(target, ast.Name)}
            selected = names & CONSTANTS
            if selected:
                nodes.append(node)
                found_constants |= selected
    missing = (BASE_FUNCTIONS - found_functions) | (CONSTANTS - found_constants)
    if missing:
        raise RuntimeError(f"Strategy matrix AST extraction incomplete: {sorted(missing)}")
    namespace = {"Any": Any, "math": math, "os": os, "np": np, "pd": pd}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), main_path, "exec"), namespace)
    if int(namespace["KLINE_LIMIT"]) != KLINE_LIMIT:
        raise RuntimeError("Replay KLINE_LIMIT differs from shared Strategy B replay helper")
    return namespace, digest



# Research-only single-gate ablations. These bypass exactly one named B rejection
# return in an AST clone; the production builder and its constants stay untouched.
B_ABLATION_GATES = {
    "ATR_RANGE": "ATR% вне допустимого диапазона",
    "ADX": "ADX ниже минимального порога",
    "EMA20_EXTENSION": "цена слишком далеко от EMA20 или режим exhaustion",
    "STRUCTURE": "нет подтверждения структуры BOS/sweep",
    "VWAP": "цена не на нужной стороне VWAP",
    "VOLUME": "объём ниже минимального порога",
    "RAW_SCORE": "сырой балл стратегии ниже минимального",
    "STOP_DISTANCE": "недопустимая дистанция Stop Loss",
    "RR": "Gross RR или предварительный Net RR ниже порога",
    "QUALITY": "качество сетапа ниже минимального порога",
}

# Predeclared, bounded interactions. Only these three pairs are tested.
B_PAIRWISE_GATES = {
    "ADX__EMA20_EXTENSION": ("ADX", "EMA20_EXTENSION"),
    "ADX__STRUCTURE": ("ADX", "STRUCTURE"),
    "EMA20_EXTENSION__STRUCTURE": ("EMA20_EXTENSION", "STRUCTURE"),
}

class _BypassOneReject(ast.NodeTransformer):
    def __init__(self, target_reason: str):
        self.target_reason = target_reason
        self.replaced = 0

    def visit_Return(self, node):
        value = node.value
        if (isinstance(value, ast.Call) and isinstance(value.func, ast.Name)
                and value.func.id == "reject" and value.args
                and isinstance(value.args[0], ast.Constant)
                and value.args[0].value == self.target_reason):
            self.replaced += 1
            return ast.copy_location(ast.Pass(), node)
        return self.generic_visit(node)


def load_b_ablation_builders(main_path: str = "main.py"):
    source = Path(main_path).read_text(encoding="utf-8")
    tree = ast.parse(source, filename=main_path)
    original = next((node for node in tree.body
                     if isinstance(node, ast.FunctionDef) and node.name == "build_signal_b"), None)
    if original is None:
        raise RuntimeError("Production build_signal_b not found for ablation")
    namespace, digest = load_builders(main_path)
    builders = {}
    for gate, reason in B_ABLATION_GATES.items():
        clone = ast.fix_missing_locations(ast.parse(ast.unparse(original)).body[0])
        clone.name = f"build_signal_b_ablation_{gate.lower()}"
        transformer = _BypassOneReject(reason)
        clone = transformer.visit(clone)
        if transformer.replaced != 1:
            raise RuntimeError(
                f"Expected exactly one AST reject for {gate}, found {transformer.replaced}"
            )
        ast.fix_missing_locations(clone)
        exec(compile(ast.Module(body=[clone], type_ignores=[]), main_path, "exec"), namespace)
        builders[gate] = clone.name
    return namespace, digest, builders


class _BypassNamedRejects(ast.NodeTransformer):
    def __init__(self, target_reasons: set[str]):
        self.target_reasons = target_reasons
        self.replaced: dict[str, int] = {reason: 0 for reason in target_reasons}

    def visit_Return(self, node):
        value = node.value
        if (isinstance(value, ast.Call) and isinstance(value.func, ast.Name)
                and value.func.id == "reject" and value.args
                and isinstance(value.args[0], ast.Constant)
                and value.args[0].value in self.target_reasons):
            reason = value.args[0].value
            self.replaced[reason] += 1
            return ast.copy_location(ast.Pass(), node)
        return self.generic_visit(node)


def load_b_pairwise_builders(main_path: str = "main.py"):
    source = Path(main_path).read_text(encoding="utf-8")
    tree = ast.parse(source, filename=main_path)
    original = next((node for node in tree.body
                     if isinstance(node, ast.FunctionDef) and node.name == "build_signal_b"), None)
    if original is None:
        raise RuntimeError("Production build_signal_b not found for pairwise ablation")
    namespace, digest = load_builders(main_path)
    builders = {}
    for pair_name, gates in B_PAIRWISE_GATES.items():
        reasons = {B_ABLATION_GATES[gate] for gate in gates}
        clone = ast.fix_missing_locations(ast.parse(ast.unparse(original)).body[0])
        clone.name = f"build_signal_b_pairwise_{pair_name.lower()}"
        transformer = _BypassNamedRejects(reasons)
        clone = transformer.visit(clone)
        if set(transformer.replaced) != reasons or any(count != 1 for count in transformer.replaced.values()):
            raise RuntimeError(
                f"Expected exactly one AST reject for each gate in {pair_name}; got {transformer.replaced}"
            )
        ast.fix_missing_locations(clone)
        exec(compile(ast.Module(body=[clone], type_ignores=[]), main_path, "exec"), namespace)
        builders[pair_name] = clone.name
    return namespace, digest, builders


def load_b_counterfactual_builders(main_path: str = "main.py"):
    """Load one shared namespace containing every single- and pair-gate clone."""
    namespace, ablation_hash, ablation_builders = load_b_ablation_builders(main_path)
    pair_namespace, pair_hash, pair_builders = load_b_pairwise_builders(main_path)
    if ablation_hash != pair_hash:
        raise RuntimeError("Single-gate and pairwise clones use different production sources")
    namespace.update(pair_namespace)
    required = set(ablation_builders.values()) | set(pair_builders.values())
    missing = sorted(name for name in required if name not in namespace)
    if missing:
        raise RuntimeError(f"Counterfactual builders missing from shared namespace: {missing}")
    return namespace, ablation_hash, ablation_builders, pair_builders


def _market_context(ns, asof: dict[str, pd.DataFrame]) -> dict[str, Any]:
    """Classify each decision snapshot with the exact production 15m regime helper."""
    enriched = ns["enrich_scalper_series"](asof["15m"])
    if len(enriched) < 2:
        raise RuntimeError("Insufficient enriched 15m candles for regime classification")
    current, previous = enriched.iloc[-1], enriched.iloc[-2]
    price = float(current["close"])
    atr = float(current["atr"])
    if not math.isfinite(price) or price <= 0 or not math.isfinite(atr) or atr <= 0:
        raise RuntimeError("Invalid 15m price/ATR for regime classification")
    regime = ns["_detect_market_regime"](current, previous, atr, price)
    adx = float(current.get("adx", float("nan")))
    ema20 = float(current.get("ema20", float("nan")))
    return {
        "regime": str(regime or "unknown"),
        "timeframe": "15m",
        "adx_15m": adx if math.isfinite(adx) else None,
        "atr_pct_15m": atr / price * 100.0,
        "extension_atr_15m": abs(price - ema20) / atr if math.isfinite(ema20) else None,
    }


def _signal_payload(signal: dict[str, Any] | None, strategy: str):
    if not signal:
        return None
    return {
        "strategy": strategy,
        "strategy_version": signal.get("strategy_version"),
        "side": signal.get("side"),
        "entry": signal.get("entry"),
        "sl": signal.get("sl"),
        "tp1": signal.get("tp1"),
        "tp2": signal.get("tp2"),
        "rr": signal.get("rr"),
        "net_rr": signal.get("net_rr"),
        "quality_score": signal.get("quality_score"),
        "score": signal.get("score"),
        "setup_key": signal.get("setup_key"),
        "market_regime": signal.get("market_regime"),
        "reasons": signal.get("reasons", []),
    }


def run_symbol(symbol: str, start: str, end: str, main_path: str, output_dir: Path):
    ns, source_hash, ablation_builders, pair_builders = load_b_counterfactual_builders(main_path)
    start_ms, end_ms = parse_utc(start), parse_utc(end)
    if end_ms <= start_ms:
        raise ValueError("--end must be after --start")

    frames = {}
    for timeframe, step in INTERVAL_MS.items():
        fetch_start = start_ms - (KLINE_LIMIT + 3) * step
        fetch_end = end_ms + 3 * step
        print(f"FETCH {symbol} {timeframe}", flush=True)
        frame = fetch_interval(symbol, timeframe, fetch_start, fetch_end)
        validate_contiguous(frame, timeframe)
        frames[timeframe] = frame
        print(f"FETCHED {timeframe}: {len(frame)} contiguous candles", flush=True)

    minute = frames["1m"]
    eval_bars = minute[
        (minute.close_time + 2_001 >= start_ms)
        & (minute.close_time + 2_001 <= end_ms)
    ]
    if eval_bars.empty:
        raise RuntimeError("No closed 1m candles in requested interval")
    opens = eval_bars.open_time.to_numpy(dtype=np.int64)
    if len(opens) > 1 and not np.all(np.diff(opens) == 60_000):
        raise RuntimeError("Missing 1m candle in replay window")

    reports = {
        key: {
            "status": "completed", "symbol": symbol, "strategy": key,
            "market": "BingX USDT-M swap",
            "requested_window_utc": {"start": start, "end": end},
            "scan_count": 0, "first_reject_counts": {}, "scans": [],
            "production_source": {
                "main_path": main_path, "sha256": source_hash,
                "KLINE_LIMIT": KLINE_LIMIT,
                "builder": "AST-extracted verbatim production strategy builder and helpers",
            },
            "assumptions": [
                "one evaluation per closed 1m candle using the same as-of closed-candle snapshots",
                "Strategy B quote=None, matching its production candidate-builder boundary",
                "C/D/E builders are evaluated independently on the same candle snapshots",
                "candidate-builder replay only; excludes live quote validation, fills and realized PnL",
            ],
        }
        for key in STRATEGIES
    }

    ablation_reports = {
        gate: {
            "status": "completed", "symbol": symbol,
            "strategy": f"B_ABLATION_{gate}", "ablation_gate": gate,
            "bypassed_rejection_reason": B_ABLATION_GATES[gate],
            "market": "BingX USDT-M swap",
            "requested_window_utc": {"start": start, "end": end},
            "scan_count": 0, "first_reject_counts": {}, "scans": [],
            "production_source": {"main_path": main_path, "sha256": source_hash,
                                   "builder": "AST clone of exact production build_signal_b; one named rejection return bypassed"},
            "assumptions": ["research-only counterfactual; a gate variant is evaluated only when that gate is the baseline B first rejection",
                            "all other builder code, constants, direction and SL/TP calculations remain unchanged",
                            "quote=None; excludes live quote validation, fills and realized PnL"],
        } for gate in B_ABLATION_GATES
    }

    pairwise_reports = {
        pair: {
            "status": "completed", "symbol": symbol,
            "strategy": f"B_PAIRWISE_{pair}", "ablation_pair": list(gates),
            "bypassed_rejection_reasons": [B_ABLATION_GATES[gate] for gate in gates],
            "market": "BingX USDT-M swap",
            "requested_window_utc": {"start": start, "end": end},
            "scan_count": 0, "first_reject_counts": {}, "scans": [],
            "production_source": {"main_path": main_path, "sha256": source_hash,
                                  "builder": "AST clone of exact production build_signal_b; two preregistered rejection returns bypassed"},
            "assumptions": [
                "evaluated only when baseline B first rejection is one of the two named gates",
                "exactly the two named rejection returns are bypassed; all other code/constants remain unchanged",
                "trend/direction selection, ATR/price guards, and all non-pair filters remain active",
                "quote=None; candidate-builder counterfactual, not live quote validation or fills",
            ],
        } for pair, gates in B_PAIRWISE_GATES.items()
    }

    regime_cache_key = None
    regime_cache = None
    for _, bar in eval_bars.iterrows():
        scan_ms = int(bar.close_time) + 2_001
        cutoff = scan_ms - 2_000
        asof = {tf: asof_closed(frame, cutoff) for tf, frame in frames.items()}
        short = {tf: len(frame) for tf, frame in asof.items() if len(frame) < KLINE_LIMIT}
        if short:
            raise RuntimeError(f"Insufficient closed lookback at {scan_ms}: {short}")

        # Reuse the production 15m regime for all 1m decisions inside its candle.
        current_15m_close = int(asof["15m"].iloc[-1]["close_time"])
        if current_15m_close != regime_cache_key:
            regime_cache = _market_context(ns, asof)
            regime_cache_key = current_15m_close
        market_context = dict(regime_cache)

        decisions = {}
        for key, (strategy_constant, builder_name) in STRATEGIES.items():
            diagnostics = {}
            if key == "B":
                candidate = ns[builder_name]("swap", symbol, asof, quote=None, diagnostics=diagnostics)
            else:
                candidate = ns[builder_name](symbol, asof, diagnostics=diagnostics)
            decisions[key] = {
                "signal": _signal_payload(candidate, key),
                "first_reject_reason": diagnostics.get("reason"),
            }

        base_reject = decisions["B"]["first_reject_reason"]
        first_gate = next(
            (gate for gate, reason in B_ABLATION_GATES.items() if reason == base_reject),
            None,
        )
        for gate, builder_name in ablation_builders.items():
            diagnostics = {}
            attempted = gate == first_gate
            candidate = (
                ns[builder_name]("swap", symbol, asof, quote=None, diagnostics=diagnostics)
                if attempted else None
            )
            ablation_reports[gate]["scans"].append({
                "scan_time_utc": datetime.fromtimestamp(scan_ms / 1000, tz=timezone.utc).isoformat(),
                "scan_time_moscow": datetime.fromtimestamp(scan_ms / 1000, tz=timezone.utc).astimezone(ZoneInfo("Europe/Moscow")).isoformat(),
                "market_context": market_context,
                "bar_1m": {"open_time": int(bar.open_time), "open": float(bar.open),
                           "high": float(bar.high), "low": float(bar.low),
                           "close": float(bar.close), "close_time": int(bar.close_time)},
                "base_first_reject_reason": base_reject,
                "ablation_attempted": attempted,
                "first_reject_reason": diagnostics.get("reason") if attempted else "not_first_rejection_gate",
                "signal": _signal_payload(candidate, f"B_ABLATION_{gate}"),
            })

        for pair, builder_name in pair_builders.items():
            gates = B_PAIRWISE_GATES[pair]
            eligible_reasons = {B_ABLATION_GATES[gate] for gate in gates}
            attempted = base_reject in eligible_reasons
            diagnostics = {}
            candidate = (
                ns[builder_name]("swap", symbol, asof, quote=None, diagnostics=diagnostics)
                if attempted else None
            )
            pairwise_reports[pair]["scans"].append({
                "scan_time_utc": datetime.fromtimestamp(scan_ms / 1000, tz=timezone.utc).isoformat(),
                "scan_time_moscow": datetime.fromtimestamp(scan_ms / 1000, tz=timezone.utc).astimezone(ZoneInfo("Europe/Moscow")).isoformat(),
                "market_context": market_context,
                "bar_1m": {"open_time": int(bar.open_time), "open": float(bar.open),
                           "high": float(bar.high), "low": float(bar.low),
                           "close": float(bar.close), "close_time": int(bar.close_time)},
                "base_first_reject_reason": base_reject,
                "ablation_attempted": attempted,
                "first_reject_reason": diagnostics.get("reason") if attempted else "not_pair_first_rejection",
                "signal": _signal_payload(candidate, f"B_PAIRWISE_{pair}"),
            })

        dt = datetime.fromtimestamp(scan_ms / 1000, tz=timezone.utc)
        common = {
            "market_context": market_context,
            "scan_time_utc": dt.isoformat(),
            "scan_time_moscow": dt.astimezone(ZoneInfo("Europe/Moscow")).isoformat(),
            "bar_1m": {
                "open_time": int(bar.open_time), "open": float(bar.open),
                "high": float(bar.high), "low": float(bar.low),
                "close": float(bar.close), "close_time": int(bar.close_time),
            },
        }
        for key in STRATEGIES:
            decision = decisions[key]
            row = {
                **common,
                "first_reject_reason": decision["first_reject_reason"],
                "signal": decision["signal"],
            }
            reports[key]["scans"].append(row)
            reason = decision["first_reject_reason"] or "ACCEPTED"
            counts = reports[key]["first_reject_counts"]
            counts[reason] = counts.get(reason, 0) + 1

    for gate, report in ablation_reports.items():
        report["scan_count"] = len(report["scans"])
        for row in report["scans"]:
            reason = row["first_reject_reason"] or "ACCEPTED"
            counts = report["first_reject_counts"]
            counts[reason] = counts.get(reason, 0) + 1

    for pair, report in pairwise_reports.items():
        report["scan_count"] = len(report["scans"])
        for row in report["scans"]:
            reason = row["first_reject_reason"] or "ACCEPTED"
            counts = report["first_reject_counts"]
            counts[reason] = counts.get(reason, 0) + 1

    output_dir.mkdir(parents=True, exist_ok=True)
    for pair, report in pairwise_reports.items():
        strategy_dir = output_dir / f"B_PAIRWISE_{pair}"
        strategy_dir.mkdir(parents=True, exist_ok=True)
        path = strategy_dir / f"{symbol.replace('-', '_')}.json"
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        accepted = [row for row in report["scans"] if row.get("signal")]
        attempted = sum(1 for row in report["scans"] if row.get("ablation_attempted"))
        print(f"B_PAIRWISE_OK pair={pair} symbol={symbol} attempted={attempted} accepted_rows={len(accepted)} output={path}", flush=True)

    for gate, report in ablation_reports.items():
        strategy_dir = output_dir / f"B_ABLATION_{gate}"
        strategy_dir.mkdir(parents=True, exist_ok=True)
        path = strategy_dir / f"{symbol.replace('-', '_')}.json"
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        accepted = [row for row in report["scans"] if row.get("signal")]
        print(f"B_ABLATION_OK gate={gate} symbol={symbol} scans={len(report['scans'])} accepted_rows={len(accepted)} output={path}", flush=True)

    for key, report in reports.items():
        report["scan_count"] = len(report["scans"])
        strategy_dir = output_dir / key
        strategy_dir.mkdir(parents=True, exist_ok=True)
        path = strategy_dir / f"{symbol.replace('-', '_')}.json"
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        unique = {
            row["signal"]["setup_key"]
            for row in report["scans"]
            if row.get("signal") and row["signal"].get("setup_key")
        }
        print(
            f"MATRIX_OK strategy={key} symbol={symbol} scans={report['scan_count']} "
            f"accepted_rows={sum(1 for row in report['scans'] if row.get('signal'))} "
            f"unique_setups={len(unique)} output={path}",
            flush=True,
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--symbol", default="BTC-USDT")
    parser.add_argument("--start", required=False)
    parser.add_argument("--end", required=False)
    parser.add_argument("--main", default="main.py")
    parser.add_argument("--output-dir", default="artifacts")
    parser.add_argument("--validate-builders", action="store_true")
    args = parser.parse_args()
    if args.validate_builders:
        namespace, digest = load_builders(args.main)
        _, _, ablations = load_b_ablation_builders(args.main)
        _, _, pairwise = load_b_pairwise_builders(args.main)
        print(json.dumps({
            "status": "builder_validation_passed",
            "source_sha256": digest,
            "strategies": {
                key: namespace[constant]
                for key, (constant, _) in STRATEGIES.items()
            },
            "b_ablation_gates": list(ablations),
            "b_pairwise_gate_pairs": {key: list(value) for key, value in B_PAIRWISE_GATES.items()},
        }, ensure_ascii=False, indent=2))
        return
    if not args.start or not args.end:
        parser.error("--start and --end are required unless --validate-builders is used")
    run_symbol(args.symbol, args.start, args.end, args.main, Path(args.output_dir))


if __name__ == "__main__":
    main()
