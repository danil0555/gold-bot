#!/usr/bin/env python3
"""Read-only BingX 30m session-open event study.

Measures crypto returns around the official Tokyo, Shanghai and NYSE cash-session
opens. Uses exchange_calendars for real sessions (including holidays and DST),
past-only historical candles, same-day +/- one-hour placebo windows, and
date-clustered uncertainty. This is descriptive research, not a trading strategy.
"""
from __future__ import annotations

import argparse
import json
import math
import time
import traceback
import urllib.parse
import urllib.request
import urllib.error
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import exchange_calendars as xcals
import numpy as np
import pandas as pd

BASE = "https://open-api.bingx.com"
KLINE_PATH = "/openApi/swap/v3/quote/klines"
INTERVAL = "30m"
INTERVAL_MS = 30 * 60_000
PAGE_BARS = 800
REQUEST_PAUSE = 1.05
LAST_REQUEST = 0.0
COOLDOWN_UNTIL = 0.0
DEFAULT_SYMBOLS = (
    "BTC-USDT,ETH-USDT,BNB-USDT,SOL-USDT,XRP-USDT,DOGE-USDT,"
    "ADA-USDT,AVAX-USDT,LINK-USDT,LTC-USDT"
)
MARKETS = {
    "tokyo": {"calendar": "XTKS", "timezone": "Asia/Tokyo"},
    "shanghai": {"calendar": "XSHG", "timezone": "Asia/Shanghai"},
    "us": {"calendar": "XNYS", "timezone": "America/New_York"},
}
HORIZONS = (1, 2, 4, 8)  # 30m, 60m, 2h, 4h


def _write_checkpoint(path: Path, payload: dict) -> None:
    """Atomically persist progress so a failed run leaves a useful artifact."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")
    temporary.replace(path)



def _get_json(params: dict, retries: int = 4) -> dict:
    global LAST_REQUEST, COOLDOWN_UNTIL
    query = urllib.parse.urlencode(params)
    url = BASE + KLINE_PATH + "?" + query
    last_error = None
    for attempt in range(retries):
        wait = max(REQUEST_PAUSE - (time.monotonic() - LAST_REQUEST), COOLDOWN_UNTIL - time.monotonic())
        if wait > 0:
            time.sleep(wait)
        req = urllib.request.Request(
            url, headers={"User-Agent": "gold-bot-session-event-study/1.0"}
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as response:
                payload = json.loads(response.read().decode("utf-8"))
            LAST_REQUEST = time.monotonic()
            code = payload.get("code", 0)
            if str(code) == "100410":
                COOLDOWN_UNTIL = time.monotonic() + 30.0
                raise RuntimeError(f"BingX rate limit 100410; cooling down 30s: {payload.get('msg')}")
            if code not in (0, "0", None):
                raise RuntimeError(f"BingX API error {code}: {payload.get('msg')}")
            return payload
        except Exception as exc:
            LAST_REQUEST = time.monotonic()
            if isinstance(exc, urllib.error.HTTPError) and exc.code in (418, 429):
                COOLDOWN_UNTIL = time.monotonic() + 30.0
            last_error = exc
            if attempt + 1 < retries:
                time.sleep(min(2 ** attempt, 8))
    raise RuntimeError(f"BingX request failed: {last_error}") from last_error


def _extract_rows(payload: dict) -> list:
    data = payload.get("data", payload)
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for key in ("data", "list", "rows"):
            if isinstance(data.get(key), list):
                return data[key]
    return []


def fetch_candles(symbol: str, start_ms: int, end_ms: int) -> pd.DataFrame:
    """Fetch complete 30m candles in bounded pages; never treats forming bars as closed."""
    rows = []
    cursor = int(start_ms // INTERVAL_MS * INTERVAL_MS)
    end_ms = int(end_ms // INTERVAL_MS * INTERVAL_MS)
    while cursor < end_ms:
        window_end = min(cursor + PAGE_BARS * INTERVAL_MS, end_ms)
        payload = _get_json({
            "symbol": symbol, "interval": INTERVAL,
            "startTime": cursor, "endTime": window_end, "limit": 1000,
        })
        batch = _extract_rows(payload)
        for row in batch:
            try:
                if isinstance(row, (list, tuple)) and len(row) >= 5:
                    stamp = int(float(row[0]))
                    open_price, close_price = float(row[1]), float(row[4])
                elif isinstance(row, dict):
                    stamp = int(float(row.get("time", row.get("openTime", row.get("timestamp", 0)))))
                    open_price = float(row["open"])
                    close_price = float(row["close"])
                else:
                    continue
                if stamp < 10_000_000_000:
                    stamp *= 1000
                if (cursor <= stamp < window_end and stamp + INTERVAL_MS <= end_ms
                        and math.isfinite(open_price) and math.isfinite(close_price)
                        and open_price > 0 and close_price > 0):
                    rows.append((stamp, open_price, close_price))
            except (TypeError, ValueError, KeyError, OverflowError):
                continue
        cursor = window_end
        if not batch:
            continue
    frame = pd.DataFrame(rows, columns=["time", "open", "close"])
    if frame.empty:
        raise RuntimeError(f"No closed 30m candles returned for {symbol}")
    frame = frame.drop_duplicates("time").sort_values("time").reset_index(drop=True)
    return frame.set_index("time", drop=False)


def session_opens(start_utc: pd.Timestamp, end_utc: pd.Timestamp) -> dict[str, list[pd.Timestamp]]:
    """Return official exchange opens; exchange_calendars handles holidays and DST."""
    result = {}
    start_date = (start_utc - pd.Timedelta(days=1)).date().isoformat()
    end_date = (end_utc + pd.Timedelta(days=1)).date().isoformat()
    for market, config in MARKETS.items():
        calendar = xcals.get_calendar(config["calendar"])
        sessions = calendar.sessions_in_range(start_date, end_date)
        opens = []
        for session in sessions:
            opened = calendar.session_open(session)
            opened = pd.Timestamp(opened)
            if opened.tzinfo is None:
                opened = opened.tz_localize("UTC")
            else:
                opened = opened.tz_convert("UTC")
            if start_utc <= opened < end_utc:
                opens.append(opened)
        result[market] = opens
    return result


def _clustered_summary(values: np.ndarray, dates: np.ndarray) -> dict:
    values = np.asarray(values, dtype=float)
    dates = np.asarray(dates, dtype=str)
    valid = np.isfinite(values)
    values, dates = values[valid], dates[valid]
    unique = np.unique(dates)
    if len(values) == 0:
        return {"cluster_count": int(len(unique)), "clustered_se_bps": None, "ci95_bps": None}
    mean = float(values.mean())
    if len(unique) < 4:
        return {"cluster_count": int(len(unique)), "clustered_se_bps": None, "ci95_bps": None}
    scores = np.array([np.sum(values[dates == day] - mean) for day in unique])
    variance = len(unique) / (len(unique) - 1) * np.sum(scores ** 2) / len(values) ** 2
    se = float(np.sqrt(max(variance, 0.0)))
    return {
        "cluster_count": int(len(unique)),
        "clustered_se_bps": round(se * 10_000, 4),
        "ci95_bps": [round((mean - 1.96 * se) * 10_000, 4),
                     round((mean + 1.96 * se) * 10_000, 4)],
    }


def _horizon_key(bars: int) -> str:
    return "4h" if bars == 8 else f"{bars * 30}m"

def _return_at(frame: pd.DataFrame, open_ms: int, bars: int) -> float | None:
    target_ms = open_ms + (bars - 1) * INTERVAL_MS
    if open_ms not in frame.index or target_ms not in frame.index:
        return None
    entry = float(frame.loc[open_ms, "open"])
    exit_price = float(frame.loc[target_ms, "close"])
    return exit_price / entry - 1.0


def _summarize(values: list[float], dates: list[str], costs_bps: float) -> dict:
    arr = np.asarray(values, dtype=float)
    if not len(arr):
        return {"observations": 0, "mean_gross_bps": None, "mean_net_bps": None,
                "short_mean_net_bps": None, "positive_pct": None, "short_positive_pct": None,
                "profit_factor": None, "short_profit_factor": None,
                "uncertainty": _clustered_summary(arr, np.asarray(dates, dtype=str))}
    net_long = arr - costs_bps / 10_000
    net_short = -arr - costs_bps / 10_000
    long_wins, long_losses = net_long[net_long > 0], net_long[net_long < 0]
    short_wins, short_losses = net_short[net_short > 0], net_short[net_short < 0]
    result = {
        "observations": int(len(arr)),
        "mean_gross_bps": round(float(arr.mean() * 10_000), 4),
        "mean_net_bps": round(float(net_long.mean() * 10_000), 4),
        "short_mean_net_bps": round(float(net_short.mean() * 10_000), 4),
        "median_gross_bps": round(float(np.median(arr) * 10_000), 4),
        "positive_pct": round(float((net_long > 0).mean() * 100), 2),
        "short_positive_pct": round(float((net_short > 0).mean() * 100), 2),
        "profit_factor": round(float(long_wins.sum() / abs(long_losses.sum())), 4) if len(long_wins) and len(long_losses) else None,
        "short_profit_factor": round(float(short_wins.sum() / abs(short_losses.sum())), 4) if len(short_wins) and len(short_losses) else None,
        "uncertainty": _clustered_summary(net_long, np.asarray(dates, dtype=str)),
    }
    if costs_bps > 0:
        scenarios = sorted({12.0, 20.0, 30.0, float(costs_bps)})
        result["cost_sensitivity"] = {
            str(int(cost)): {
                "long_mean_net_bps": round(float((arr - cost / 10_000).mean() * 10_000), 4),
                "short_mean_net_bps": round(float((-arr - cost / 10_000).mean() * 10_000), 4),
                "long_positive_pct": round(float((arr - cost / 10_000 > 0).mean() * 100), 2),
                "short_positive_pct": round(float((-arr - cost / 10_000 > 0).mean() * 100), 2),
            }
            for cost in scenarios
        }
    return result


def analyze_market(market: str, opens: list[pd.Timestamp], frames: dict[str, pd.DataFrame],
                   start_ms: int, end_ms: int, costs_bps: float) -> dict:
    rows = []
    for opened in opens:
        stamp = int(opened.timestamp() * 1000)
        local_date = opened.tz_convert(MARKETS[market]["timezone"]).date().isoformat()
        for symbol, frame in frames.items():
            if frame.empty:
                continue
            for bars in HORIZONS:
                actual = _return_at(frame, stamp, bars)
                before = _return_at(frame, stamp - bars * INTERVAL_MS, bars)
                after = _return_at(frame, stamp + bars * INTERVAL_MS, bars)
                if actual is None:
                    continue
                rows.append({
                    "date": local_date, "symbol": symbol, "horizon_bars": bars,
                    "actual": actual, "placebo_before": before, "placebo_after": after,
                })
    results = {}
    for bars in HORIZONS:
        selected = [r for r in rows if r["horizon_bars"] == bars]
        actual = [r["actual"] for r in selected]
        dates = [r["date"] for r in selected]
        before_pairs = [(r["actual"] - r["placebo_before"], r["date"])
                        for r in selected if r["placebo_before"] is not None]
        after_pairs = [(r["actual"] - r["placebo_after"], r["date"])
                       for r in selected if r["placebo_after"] is not None]
        results[_horizon_key(bars)] = {
            "session_open_return": _summarize(actual, dates, costs_bps),
            "vs_placebo_before": _summarize(
                [x for x, _ in before_pairs], [d for _, d in before_pairs], 0.0),
            "vs_placebo_after": _summarize(
                [x for x, _ in after_pairs], [d for _, d in after_pairs], 0.0),
        }
    per_symbol = {}
    for symbol in frames:
        symbol_rows = [r for r in rows if r["symbol"] == symbol]
        per_symbol[symbol] = {}
        for bars in HORIZONS:
            selected = [r for r in symbol_rows if r["horizon_bars"] == bars]
            key = _horizon_key(bars)
            per_symbol[symbol][key] = _summarize(
                [r["actual"] for r in selected], [r["date"] for r in selected], costs_bps
            )
    return {
        "session_count": len(opens),
        "observations_by_horizon": {k: v["session_open_return"]["observations"] for k, v in results.items()},
        "horizons": results,
        "per_symbol": per_symbol,
        "placebo_method": "same symbol and session date; compare return starting at official open with windows starting one horizon-length before and after the open",
    }


def run(args) -> dict:
    output = Path(args.output)
    started = datetime.now(timezone.utc)
    requested_symbols = [s.strip().upper() for s in args.symbols.split(",") if s.strip()]
    checkpoint = {
        "status": "running", "started_utc": started.isoformat(),
        "period_days_requested": args.days, "symbols_requested": requested_symbols,
        "symbols_fetched": [], "symbols_completed": 0,
        "fetch_failures": {}, "symbol_progress": {},
        "cost_bps_round_trip": args.cost_bps, "candle_interval": INTERVAL,
    }
    _write_checkpoint(output, checkpoint)
    end_ms = int(datetime.now(timezone.utc).timestamp() * 1000 // INTERVAL_MS * INTERVAL_MS)
    start_ms = end_ms - args.days * 86_400_000
    symbols = requested_symbols
    if not symbols:
        checkpoint.update({"status": "failed", "failure": "at least one symbol is required"})
        _write_checkpoint(output, checkpoint)
        raise ValueError("at least one symbol is required")
    frames = {}
    failures = {}
    for index, symbol in enumerate(symbols, 1):
        try:
            frames[symbol] = fetch_candles(symbol, start_ms, end_ms)
            frame = frames[symbol]
            checkpoint["symbol_progress"][symbol] = {
                "status": "fetched", "closed_30m_bars": int(len(frame)),
                "first_utc": datetime.fromtimestamp(int(frame["time"].min()) / 1000, timezone.utc).isoformat(),
                "last_utc": datetime.fromtimestamp(int(frame["time"].max()) / 1000, timezone.utc).isoformat(),
            }
            print(f"[{index}/{len(symbols)}] {symbol}: {len(frame)} closed 30m candles", flush=True)
        except Exception as exc:
            failures[symbol] = str(exc)
            checkpoint["symbol_progress"][symbol] = {"status": "failed", "error": str(exc)}
            print(f"[{index}/{len(symbols)}] {symbol}: FAILED: {exc}", flush=True)
        checkpoint["symbols_fetched"] = sorted(frames)
        checkpoint["symbols_completed"] = index
        checkpoint["fetch_failures"] = failures
        _write_checkpoint(output, checkpoint)
    if not frames:
        checkpoint.update({"status": "failed", "failure": "No symbols could be fetched"})
        _write_checkpoint(output, checkpoint)
        raise RuntimeError("No symbols could be fetched")
    opens = session_opens(pd.Timestamp(start_ms, unit="ms", tz="UTC"),
                          pd.Timestamp(end_ms, unit="ms", tz="UTC"))
    reports = {}
    for market, market_opens in opens.items():
        reports[market] = analyze_market(market, market_opens, frames, start_ms, end_ms, args.cost_bps)
    secondary_days = min(args.secondary_days, args.days)
    secondary_start_ms = end_ms - secondary_days * 86_400_000
    secondary_frames = {
        symbol: frame.loc[frame["time"] >= secondary_start_ms].copy()
        for symbol, frame in frames.items()
    }
    secondary_opens = session_opens(pd.Timestamp(secondary_start_ms, unit="ms", tz="UTC"),
                                    pd.Timestamp(end_ms, unit="ms", tz="UTC"))
    secondary_reports = {
        market: analyze_market(market, market_opens, secondary_frames,
                               secondary_start_ms, end_ms, args.cost_bps)
        for market, market_opens in secondary_opens.items()
    }
    quality = {}
    expected = args.days * 24 * 2
    for symbol, frame in frames.items():
        count = int(frame["time"].nunique())
        quality[symbol] = {
            "observed_30m_bars": count, "expected_30m_bars_approx": expected,
            "coverage_pct": round(count / expected * 100, 2),
            "missing_bars_inside_observed_range": int(max(0, (int(frame["time"].max()) -
                int(frame["time"].min())) // INTERVAL_MS + 1 - count)),
            "start_utc": datetime.fromtimestamp(int(frame["time"].min()) / 1000, timezone.utc).isoformat(),
            "end_utc": datetime.fromtimestamp((int(frame["time"].max()) + INTERVAL_MS) / 1000, timezone.utc).isoformat(),
        }
    report = {
        "status": "completed_with_fetch_failures" if failures else "completed",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "method": "30m BingX USDT-M candles; official XTKS/XSHG/XNYS sessions from exchange_calendars; event returns from session-open candle open to closed candle close; same-day +/- one-horizon placebo windows; date-clustered uncertainty",
        "period_days_requested": args.days,
        "period_utc": [datetime.fromtimestamp(start_ms/1000, timezone.utc).isoformat(),
                       datetime.fromtimestamp(end_ms/1000, timezone.utc).isoformat()],
        "symbols_requested": symbols, "symbols_fetched": sorted(frames),
        "fetch_failures": failures, "cost_bps_round_trip": args.cost_bps,
        "candle_interval": INTERVAL,
        "research_eligible": (not failures and all(v["coverage_pct"] >= 95.0 for v in quality.values())),
        "coverage_threshold_pct": 95.0,
        "horizons": ["30m", "60m", "120m", "4h"],
        "market_sessions": reports,
        "secondary_period_days": secondary_days, "secondary_market_sessions": secondary_reports,
        "data_quality": quality,
        "limitations": [
            "Current contract universe only; historical delistings and listing-history survivorship are not reconstructed.",
            "A session-open event study is not a causal estimate; same-day placebo windows are a diagnostic, not a randomized control.",
            "Crypto trades continuously; equity exchange opens may coincide with other news or macro releases.",
            "Returns are candle-open to candle-close and do not simulate fills, spread, funding, leverage, stop-losses or portfolio overlap.",
            "A positive mean is not a validated LONG rule; a negative mean is not a validated SHORT rule.",
            "No strategy changes or orders are produced by this script.",
        ],
    }
    _write_checkpoint(output, report)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=365)
    parser.add_argument("--symbols", default=DEFAULT_SYMBOLS)
    parser.add_argument("--cost-bps", type=float, default=12.0)
    parser.add_argument("--secondary-days", type=int, default=180)
    parser.add_argument("--output", default="research-output/session_open_event_study.json")
    args = parser.parse_args()
    if args.days < 30 or args.secondary_days < 30:
        parser.error("--days and --secondary-days must be at least 30")
    output = Path(args.output)
    try:
        report = run(args)
    except Exception as exc:
        diagnostic = {
            "status": "failed", "failure": str(exc),
            "traceback": traceback.format_exc(),
            "failed_utc": datetime.now(timezone.utc).isoformat(),
        }
        try:
            if output.exists():
                prior = json.loads(output.read_text(encoding="utf-8"))
                if isinstance(prior, dict):
                    prior.update(diagnostic)
                    diagnostic = prior
        except Exception:
            pass
        _write_checkpoint(output, diagnostic)
        raise
    print(json.dumps(report, indent=2), flush=True)
    if not report["research_eligible"]:
        raise SystemExit("Research report blocked: missing symbols or coverage below 95%; inspect the uploaded diagnostic artifact.")
