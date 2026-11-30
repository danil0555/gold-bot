#!/usr/bin/env python3
"""Read-only research diagnostic for early bearish reversals during bullish higher-TF context.

This is not a trading strategy and has no Telegram, database, account, or order access.
All features use closed candles. Events enter at the next 1m open and are evaluated
at fixed 5/15/30/60m horizons with a conservative fixed 12 bps round-trip cost.
"""
from __future__ import annotations

import argparse
import ast
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

BASE = "https://open-api.bingx.com"
PATH = "/openApi/swap/v3/quote/klines"
INTERVAL_MS = {"1m": 60_000, "5m": 300_000, "15m": 900_000, "1h": 3_600_000}
HORIZONS = (5, 15, 30, 60)
ROUND_TRIP_COST_BPS = 12.0
COOLDOWN_MINUTES = 60
KLINE_LIMIT = 300
LAST_REQUEST = 0.0


def load_indicators(main_path: str = "main.py"):
    source = Path(main_path).read_text(encoding="utf-8")
    tree = ast.parse(source, filename=main_path)
    wanted = {"indicators", "enrich_scalper_series"}
    nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in wanted]
    found = {node.name for node in nodes}
    if found != wanted:
        raise RuntimeError(f"Could not extract production indicators: missing {sorted(wanted-found)}")
    namespace = {"np": np, "pd": pd}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), main_path, "exec"), namespace)
    return namespace["enrich_scalper_series"]


def parse_candle(row, step):
    if isinstance(row, (list, tuple)) and len(row) >= 6:
        open_time = int(float(row[0]))
        values = [float(row[i]) for i in range(1, 6)]
        close_time = int(float(row[6])) if len(row) > 6 and row[6] not in (None, "") else open_time + step - 1
    elif isinstance(row, dict):
        open_time = int(float(row.get("openTime", row.get("time", row.get("timestamp", 0)))))
        values = [float(row[k]) for k in ("open", "high", "low", "close", "volume")]
        close_time = int(float(row.get("closeTime", row.get("close_time", open_time + step - 1))))
    else:
        raise ValueError("Unsupported BingX candle format")
    if open_time < 10_000_000_000:
        open_time *= 1000
    if close_time < 10_000_000_000:
        close_time *= 1000
    if open_time <= 0 or not all(math.isfinite(value) for value in values):
        raise ValueError("Invalid candle values")
    return (open_time, *values, close_time)


def fetch_interval(symbol, timeframe, start_ms, end_ms):
    global LAST_REQUEST
    step = INTERVAL_MS[timeframe]
    cursor = (start_ms // step) * step
    end_ms = ((end_ms + step - 1) // step) * step
    rows = []
    while cursor < end_ms:
        stop = min(cursor + step * 800, end_ms)
        wait = 1.8 - (time.monotonic() - LAST_REQUEST)
        if wait > 0:
            time.sleep(wait)
        query = urllib.parse.urlencode({
            "symbol": symbol, "interval": timeframe, "startTime": cursor,
            "endTime": stop, "limit": 1000,
        })
        request = urllib.request.Request(
            BASE + PATH + "?" + query,
            headers={"User-Agent": "gold-bot-early-reversal-research/1.0"},
        )
        payload = None
        for attempt in range(4):
            try:
                with urllib.request.urlopen(request, timeout=30) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                LAST_REQUEST = time.monotonic()
            except urllib.error.HTTPError as exc:
                LAST_REQUEST = time.monotonic()
                if exc.code not in (418, 429, 500, 502, 503, 504) or attempt == 3:
                    raise
                delay = 4 * (2 ** attempt)
                print(f"RETRY {symbol} {timeframe} HTTP {exc.code} sleep={delay}s", flush=True)
                time.sleep(delay)
                continue
            code = payload.get("code", 0)
            if code in (0, "0", None):
                break
            if str(code) not in ("100410", "100429", "100500") or attempt == 3:
                raise RuntimeError(f"BingX {symbol} {timeframe}: {payload}")
            delay = 4 * (2 ** attempt)
            print(f"RETRY {symbol} {timeframe} code={code} sleep={delay}s", flush=True)
            time.sleep(delay)
        if payload is None or payload.get("code", 0) not in (0, "0", None):
            raise RuntimeError(f"Invalid BingX response for {symbol} {timeframe}")
        batch = payload.get("data") or []
        if isinstance(batch, dict):
            batch = batch.get("data", batch.get("list", batch.get("rows", [])))
        parsed = []
        for item in batch:
            try:
                candle = parse_candle(item, step)
                if cursor <= candle[0] < stop:
                    parsed.append(candle)
            except (ValueError, TypeError, KeyError, OverflowError):
                continue
        if not parsed and batch:
            raise RuntimeError(f"Unrecognized candle payload for {symbol} {timeframe}")
        rows.extend(parsed)
        cursor = stop
    frame = pd.DataFrame(rows, columns=[
        "open_time", "open", "high", "low", "close", "volume", "close_time"
    ])
    if frame.empty:
        raise RuntimeError(f"No BingX candles returned for {symbol} {timeframe}")
    frame = frame.drop_duplicates("open_time").sort_values("open_time").reset_index(drop=True)
    frame[["open_time", "close_time"]] = frame[["open_time", "close_time"]].astype("int64")
    return frame


def validate_history(frame, timeframe, expected_start, expected_end):
    step = INTERVAL_MS[timeframe]
    opens = frame.open_time.to_numpy(dtype=np.int64)
    if len(opens) < KLINE_LIMIT:
        raise RuntimeError(f"{timeframe}: only {len(opens)} candles; need {KLINE_LIMIT} warm-up bars")
    gaps = np.flatnonzero(np.diff(opens) != step)
    if len(gaps):
        sample = [(int(opens[i]), int(opens[i + 1])) for i in gaps[:5]]
        raise RuntimeError(f"{timeframe}: {len(gaps)} candle gaps; sample={sample}")
    expected_first_open = (int(expected_start) // step) * step
    # The current in-progress candle is excluded by the 2s closed-bar safety cutoff.
    expected_last_closed_open = ((int(expected_end) - 2_000) // step) * step - step
    if int(opens[0]) > expected_first_open or int(opens[-1]) < expected_last_closed_open:
        raise RuntimeError(
            f"{timeframe}: requested interval not fully covered "
            f"(first={int(opens[0])}, expected_first<={expected_first_open}, "
            f"last={int(opens[-1])}, expected_last>={expected_last_closed_open})"
        )


def latest_closed(frame, close_times, cutoff):
    end = int(np.searchsorted(close_times, int(cutoff), side="right"))
    if end <= 0:
        return None
    return frame.iloc[end - 1]


def classify_snapshot(m1, m5, m15, h1):
    """Return baseline and pre-registered candidate flags from fully closed rows."""
    bearish_1m = bool(m1["close"] < m1["ema20"] and m1["macd"] < m1["macd_signal"])
    bullish_15m = bool(m15["close"] > m15["ema20"] and m15["ema20"] > m15["ema50"])
    bullish_1h = bool(h1["close"] > h1["ema200"] and h1["ema20"] > h1["ema50"])
    weakening_5m = bool(float(m5["rsi"]) < 50.0 and m5["macd"] < m5["macd_signal"])
    candidate = bearish_1m and weakening_5m and bullish_15m and bullish_1h
    atr_pct_15m = float(m15["atr"]) / float(m15["close"]) * 100.0 if float(m15["close"]) > 0 else 0.0
    adx_15m = float(m15["adx"])
    regime_15m = "trend" if adx_15m >= 20.0 and atr_pct_15m >= 0.15 else "range"
    return {
        "baseline_1m_bearish": bearish_1m,
        "candidate_early_reversal": candidate,
        "bullish_15m": bullish_15m,
        "bullish_1h": bullish_1h,
        "weakening_5m": weakening_5m,
        "rsi_5m": float(m5["rsi"]),
        "macd_delta_5m": float(m5["macd"] - m5["macd_signal"]),
        "adx_15m": adx_15m,
        "atr_pct_15m": atr_pct_15m,
        "regime_15m": regime_15m,
    }


def select_events(candidates, cooldown_minutes=COOLDOWN_MINUTES):
    """Greedy non-overlap filter; candidate rows are ordered by timestamp."""
    selected = []
    last_ms = {"baseline": -10**30, "candidate": -10**30}
    cooldown_ms = int(cooldown_minutes) * 60_000
    for row in candidates:
        stamp = int(row["timestamp"])
        for key, flag in (
            ("baseline", row["baseline_1m_bearish"]),
            ("candidate", row["candidate_early_reversal"]),
        ):
            if flag and stamp - last_ms[key] >= cooldown_ms:
                selected.append({**row, "event_type": key})
                last_ms[key] = stamp
    return selected


def evaluate_event(event, minute_frame, index, horizons=HORIZONS):
    entry_index = index + 1
    if entry_index >= len(minute_frame):
        return None
    entry = float(minute_frame.iloc[entry_index]["open"])
    if entry <= 0:
        return None
    result = {
        "event_type": event["event_type"],
        "symbol": event["symbol"],
        "timestamp": int(event["timestamp"]),
        "entry": entry,
        **{key: event[key] for key in ("regime_15m", "adx_15m", "atr_pct_15m") if key in event},
    }
    lead_window = minute_frame.iloc[entry_index:min(len(minute_frame), entry_index + 60)]
    lead_time = None
    for offset, close in enumerate(lead_window["close"].astype(float).tolist(), start=1):
        if (entry - close) / entry * 10_000.0 - ROUND_TRIP_COST_BPS > 0:
            lead_time = offset
            break
    result["lead_time_to_net_positive_minutes"] = lead_time
    result["lead_time_observed_minutes"] = len(lead_window)
    for horizon in horizons:
        end_index = entry_index + int(horizon) - 1
        if end_index >= len(minute_frame):
            continue
        path = minute_frame.iloc[entry_index:end_index + 1]
        exit_price = float(path.iloc[-1]["close"])
        short_gross_bps = (entry - exit_price) / entry * 10_000.0
        result[f"net_return_{horizon}m_bps"] = short_gross_bps - ROUND_TRIP_COST_BPS
        result[f"mae_{horizon}m_bps"] = max(0.0, (float(path["high"].max()) - entry) / entry * 10_000.0)
        result[f"mfe_{horizon}m_bps"] = max(0.0, (entry - float(path["low"].min())) / entry * 10_000.0)
    return result


def summarize(events):
    output = {}
    for event_type in ("baseline", "candidate"):
        group = [row for row in events if row["event_type"] == event_type]
        stats = {"events": len(group), "utc_day_clusters": len({
            datetime.fromtimestamp(row["timestamp"] / 1000, tz=timezone.utc).date().isoformat()
            for row in group
        })}
        full_lead_windows = [row for row in group if int(row.get("lead_time_observed_minutes", 0)) >= 60]
        lead_times = [int(row["lead_time_to_net_positive_minutes"]) for row in full_lead_windows
                      if row.get("lead_time_to_net_positive_minutes") is not None]
        stats["lead_time_60m"] = {
            "events_with_full_60m_observation": len(full_lead_windows),
            "events_with_net_positive_close": len(lead_times),
            "mean_minutes": round(float(np.mean(lead_times)), 2) if lead_times else None,
            "median_minutes": round(float(np.median(lead_times)), 2) if lead_times else None,
            "no_net_positive_close_pct": round(
                100 * (len(full_lead_windows) - len(lead_times)) / len(full_lead_windows), 2
            ) if full_lead_windows else None,
        }
        for horizon in HORIZONS:
            key = f"net_return_{horizon}m_bps"
            valid = [float(row[key]) for row in group if key in row]
            mae = [float(row[f"mae_{horizon}m_bps"]) for row in group if f"mae_{horizon}m_bps" in row]
            mfe = [float(row[f"mfe_{horizon}m_bps"]) for row in group if f"mfe_{horizon}m_bps" in row]
            stats[f"{horizon}m"] = {
                "n": len(valid),
                "mean_net_bps": round(float(np.mean(valid)), 3) if valid else None,
                "median_net_bps": round(float(np.median(valid)), 3) if valid else None,
                "win_rate_after_cost_pct": round(100 * sum(value > 0 for value in valid) / len(valid), 2) if valid else None,
                "false_positive_rate_pct": round(100 * sum(value <= 0 for value in valid) / len(valid), 2) if valid else None,
                "mean_mae_bps": round(float(np.mean(mae)), 3) if mae else None,
                "mean_mfe_bps": round(float(np.mean(mfe)), 3) if mfe else None,
            }
        output[event_type] = stats
    return output


def run(args):
    enrich = load_indicators(args.main)
    end_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
    start_ms = end_ms - int(args.days) * 86_400_000
    all_events = []
    coverage = {}
    for symbol in [item.strip().upper() for item in args.symbols.split(",") if item.strip()]:
        if not symbol:
            continue
        print(f"FETCH {symbol}", flush=True)
        frames = {}
        for timeframe, step in INTERVAL_MS.items():
            fetch_start = start_ms - KLINE_LIMIT * step
            fetch_end = end_ms + step
            raw = fetch_interval(symbol, timeframe, fetch_start, fetch_end)
            closed = raw.loc[raw.close_time < end_ms - 2_000].copy().reset_index(drop=True)
            validate_history(closed, timeframe, fetch_start, end_ms)
            frames[timeframe] = enrich(closed)
            print(f"FETCHED {symbol} {timeframe}: {len(closed)} closed contiguous candles", flush=True)
        minute = frames["1m"]
        minute_times = minute.close_time.to_numpy(dtype=np.int64)
        indexed = {
            tf: (frame, frame.close_time.to_numpy(dtype=np.int64))
            for tf, frame in frames.items() if tf != "1m"
        }
        candidate_rows = []
        eval_indices = minute.index[minute.close_time >= start_ms]
        for count, idx in enumerate(eval_indices):
            if count % 2000 == 0:
                print(f"PROGRESS {symbol} {count}/{len(eval_indices)}", flush=True)
            cutoff = int(minute.iloc[idx]["close_time"])
            snapshot = {}
            for tf, (frame, close_times) in indexed.items():
                row = latest_closed(frame, close_times, cutoff)
                if row is None:
                    snapshot = {}
                    break
                snapshot[tf] = row
            if not snapshot:
                continue
            flags = classify_snapshot(minute.iloc[idx], snapshot["5m"], snapshot["15m"], snapshot["1h"])
            candidate_rows.append({
                "timestamp": cutoff, "symbol": symbol,
                **flags,
            })
        selected = select_events(candidate_rows)
        index_by_timestamp = {int(value): int(i) for i, value in enumerate(minute_times)}
        for event in selected:
            index = index_by_timestamp.get(int(event["timestamp"]))
            if index is None:
                continue
            evaluated = evaluate_event(event, minute, index)
            if evaluated is not None:
                all_events.append(evaluated)
        coverage[symbol] = {
            tf: {"candles": len(frame), "first_open_ms": int(frame.open_time.iloc[0]),
                 "last_close_ms": int(frame.close_time.iloc[-1])}
            for tf, frame in frames.items()
        }
        print(f"DONE {symbol}: baseline={sum(x['symbol']==symbol and x['event_type']=='baseline' for x in all_events)} "
              f"candidate={sum(x['symbol']==symbol and x['event_type']=='candidate' for x in all_events)}", flush=True)

    report = {
        "title": "Early-reversal diagnostic — research only",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "period_days": args.days,
        "evaluation_start_utc": datetime.fromtimestamp(start_ms / 1000, tz=timezone.utc).isoformat(),
        "evaluation_end_utc": datetime.fromtimestamp(end_ms / 1000, tz=timezone.utc).isoformat(),
        "symbols": [item.strip().upper() for item in args.symbols.split(",") if item.strip()],
        "rule": {
            "baseline": "closed 1m close < EMA20 and MACD < MACD signal",
            "candidate": "baseline AND closed 5m RSI < 50 AND 5m MACD < MACD signal AND closed 15m bullish (close > EMA20 > EMA50) AND closed 1h bullish (close > EMA200 and EMA20 > EMA50)",
            "cooldown_minutes_per_event_type_and_symbol": COOLDOWN_MINUTES,
            "entry": "next 1m candle open after trigger candle closes",
            "horizons_minutes": list(HORIZONS),
            "cost_model": f"fixed {ROUND_TRIP_COST_BPS:.1f} bps round-trip deducted from short directional return; funding and intrabar execution are not modeled",
            "mae_mfe": "maximum adverse/favorable price excursion from next 1m open over each horizon; before costs",
            "false_positive": "event whose horizon short return is not positive after the fixed cost",
        },
        "coverage": coverage,
        "summary": summarize(all_events),
        "summary_by_symbol": {
            symbol: summarize([event for event in all_events if event["symbol"] == symbol])
            for symbol in sorted({event["symbol"] for event in all_events})
        },
        "summary_by_15m_regime": {
            regime: summarize([event for event in all_events if event.get("regime_15m") == regime])
            for regime in sorted({event.get("regime_15m", "unknown") for event in all_events})
        },
        "strategy_b_gate_comparison": {
            "candidate_event_count": sum(event["event_type"] == "candidate" for event in all_events),
            "accepted_short_at_candidate_timestamp": 0,
            "accepted_long_at_candidate_timestamp": 0,
            "reason": "At each candidate timestamp, bearish 1m invalidates Strategy B's long 1m gate, while bullish 1h/15m invalidates its short 1h/15m gates. This is a directional-gate comparison, not a full Strategy B builder replay.",
        },
        "events": all_events,
        "limitations": [
            "Research diagnostic only; no order simulation, no fills, no Telegram and no production path.",
            "Fixed 12 bps is a conservative screening assumption, not a symbol-specific measured execution cost.",
            "Funding, latency, market impact, partial fills, and stop execution are not modeled.",
            "Overlapping events are suppressed with a 60-minute per-symbol cooldown separately for baseline and candidate.",
            "UTC-day count is a minimal independence check; it does not establish statistical significance or regime robustness.",
        ],
    }
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        Path(args.output).parent.mkdir(parents=True, exist_ok=True)
        Path(args.output).write_text(rendered + "\n", encoding="utf-8")
    print("EARLY_REVERSAL_REPORT_BEGIN")
    print(rendered)
    print("EARLY_REVERSAL_REPORT_END")
    summary_path = __import__("os").environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write("# Early-reversal diagnostic — research only\n\n")
            handle.write(f"Period: {args.days} days; symbols: {args.symbols}\n\n")
            handle.write(f"Cost: {ROUND_TRIP_COST_BPS:.1f} bps round-trip; cooldown: {COOLDOWN_MINUTES}m\n\n")
            for kind, stats in report["summary"].items():
                handle.write(f"## {kind}: {stats['events']} events / {stats['utc_day_clusters']} UTC-date clusters\n\n")
                lead = stats["lead_time_60m"]
                handle.write(f"Lead time to first 1m close beyond cost threshold: median {lead['median_minutes']}m; no such close within observed window: {lead['no_net_positive_close_pct']}%\n\n")
                handle.write("| Horizon | Mean net bps | Win % | False-positive % | MAE bps | MFE bps |\n|---|---:|---:|---:|---:|---:|\n")
                for horizon in HORIZONS:
                    item = stats[f"{horizon}m"]
                    handle.write(f"| {horizon}m | {item['mean_net_bps']} | {item['win_rate_after_cost_pct']} | {item['false_positive_rate_pct']} | {item['mean_mae_bps']} | {item['mean_mfe_bps']} |\n")
                handle.write("\n")
            handle.write("Research only. Fixed costs; funding, latency and execution are not modeled.\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=7)
    parser.add_argument("--symbols", default="BTC-USDT,ETH-USDT,SOL-USDT")
    parser.add_argument("--main", default="main.py")
    parser.add_argument("--output", default="artifacts/early_reversal_diagnostic.json")
    arguments = parser.parse_args()
    if not 1 <= arguments.days <= 7:
        parser.error("--days must be between 1 and 7")
    run(arguments)
