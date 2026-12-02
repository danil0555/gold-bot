#!/usr/bin/env python3
"""Chronological, purged holdout evaluation for merged microstructure captures."""
from __future__ import annotations

import argparse
import json
import sqlite3
from collections import defaultdict
from pathlib import Path

import pandas as pd

from scripts.microstructure_event_study import (
    add_past_only_events,
    load_panel,
    summarize_events,
)

DAY_MS = 86_400_000
MINUTE_MS = 60_000


def qualifying_utc_days(db_path: str, min_minutes_per_day: int = 60) -> tuple[list[int], dict]:
    with sqlite3.connect(db_path) as db:
        rows = db.execute("""
            SELECT c.symbol, c.minute_ts
            FROM minute_candles c
            JOIN minute_features f USING(symbol, minute_ts)
            WHERE c.is_closed=1
            ORDER BY c.symbol, c.minute_ts
        """).fetchall()
    if not rows:
        raise ValueError("no paired closed candle/feature observations")
    per_symbol = defaultdict(lambda: defaultdict(set))
    for symbol, stamp in rows:
        stamp = int(stamp)
        if stamp % MINUTE_MS:
            raise ValueError(f"{symbol}: off-grid minute timestamp {stamp}")
        per_symbol[symbol][stamp // DAY_MS].add(stamp)
    qualified = {
        symbol: sorted(day for day, stamps in days.items()
                       if len(stamps) >= min_minutes_per_day)
        for symbol, days in per_symbol.items()
    }
    common = sorted(set.intersection(*(set(days) for days in qualified.values())))
    return common, {
        symbol: {str(day): len(days[day]) for day in sorted(days)
                 if len(days[day]) >= min_minutes_per_day}
        for symbol, days in per_symbol.items()
    }


def evaluate(db_path: str, output: str, cost_bps: float = 12.0,
             holdout_days: int = 1, purge_minutes: int = 15,
             min_minutes_per_day: int = 60) -> dict:
    if holdout_days < 1 or purge_minutes < 15 or min_minutes_per_day < 60:
        raise ValueError("require holdout_days>=1, purge_minutes>=15, min_minutes_per_day>=60")
    common_days, coverage = qualifying_utc_days(db_path, min_minutes_per_day)
    if len(common_days) < holdout_days + 3:
        raise ValueError(
            f"need at least {holdout_days + 3} common qualifying UTC dates "
            f"(3+ train dates and {holdout_days} holdout dates); found {len(common_days)}"
        )
    test_days = common_days[-holdout_days:]
    holdout_start = test_days[0] * DAY_MS
    holdout_end = (test_days[-1] + 1) * DAY_MS
    train_cutoff = holdout_start - purge_minutes * MINUTE_MS

    panel = add_past_only_events(load_panel(db_path))
    train = panel.loc[panel["minute_ts"] < train_cutoff].copy()
    test = panel.loc[
        (panel["minute_ts"] >= holdout_start)
        & (panel["minute_ts"] < holdout_end)
    ].copy()
    # Keep every forward label inside the reserved holdout window.
    for horizon in (1, 5, 15):
        crosses_end = test["minute_ts"] + horizon * MINUTE_MS >= holdout_end
        test.loc[crosses_end, f"fwd_{horizon}m"] = float("nan")
    if train.empty or test.empty:
        raise ValueError("chronological split produced an empty train or holdout panel")

    train_report = summarize_events(train, cost_bps=cost_bps)
    test_report = summarize_events(test, cost_bps=cost_bps)
    report = {
        "method": "past-only rolling event definitions; chronological UTC-day split; "
                  "purge of training event timestamps before holdout by at least 15m; "
                  "forward labels limited to contiguous observed candles",
        "status": "exploratory_holdout_report",
        "cost_bps": cost_bps,
        "purge_minutes": purge_minutes,
        "common_qualifying_utc_days": common_days,
        "training": {
            "start_utc_ms": int(train["minute_ts"].min()),
            "end_utc_ms_exclusive": int(train_cutoff),
            "rows": int(len(train)),
            "summary": train_report,
        },
        "holdout": {
            "start_utc_ms": int(holdout_start),
            "end_utc_ms_exclusive": int(holdout_end),
            "utc_days": test_days,
            "rows": int(len(test)),
            "summary": test_report,
        },
        "coverage_by_symbol": coverage,
        "warning": "One chronological holdout is a screening step, not proof of edge. "
                   "Repeat across multiple non-overlapping walk-forward holdouts and "
                   "market regimes; account for fees, spread, slippage and multiple testing.",
    }
    target = Path(output)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2), flush=True)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True)
    parser.add_argument("--output", default="research-output/microstructure_holdout.json")
    parser.add_argument("--cost-bps", type=float, default=12.0)
    parser.add_argument("--holdout-days", type=int, default=1)
    parser.add_argument("--purge-minutes", type=int, default=15)
    parser.add_argument("--min-minutes-per-day", type=int, default=60)
    args = parser.parse_args()
    evaluate(args.db, args.output, args.cost_bps, args.holdout_days,
             args.purge_minutes, args.min_minutes_per_day)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
