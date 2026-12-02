---
name: gold-bot-trader-research
description: >-
  Research-only crypto USDT-M futures analysis workflow. Use for market scans,
  entry/exit critique, regime analysis, microstructure, strategy comparisons,
  risk review, trade outcome attribution and walk-forward validation. Never
  place orders, alter production settings, or claim a backtest is predictive.
---

# Gold-bot Trader Research Skill

## Operating sequence

1. Establish timestamp, venue, instrument type, symbol, direction and horizon. For BingX USDT-M, separate mark/index/last price and funding timestamps.
2. Validate source coverage, candle closure, duplicate/out-of-order events, gaps, stale quotes, symbol contract status and provenance before interpreting indicators.
3. Classify regime using only information available at decision time: trend/range, realized volatility, liquidity/spread, funding and (where measured) open-interest state. Keep missing/uncertain regime explicit.
4. Analyze LONG and SHORT symmetrically. Explain the structural thesis, invalidation, entry trigger, stop, target, time horizon and what evidence would falsify the idea.
5. Assess execution feasibility: bid/ask, spread, fee tier assumptions, expected slippage, funding over holding time, depth and stop-gap risk. A chart price is not a fill.
6. Compare the candidate against frozen production Strategy B and simple baselines on identical decision timestamps, symbols, labels and costs. Pin the exact production commit and verify the Strategy B function/constants before replay; never substitute a divergent research-branch copy. Keep C/D/E and experimental methods research-only.
7. Evaluate at multiple horizons. Use purged chronological walk-forward, an untouched holdout, event-clustered uncertainty, sample counts, regime/symbol breakdowns and cost sensitivity.
8. For past signals, distinguish no signal, rejected candidate, emitted signal, expired/cancelled signal and actual user-confirmed trade. Never infer an actual fill from a signal record.
9. Attribute outcomes: direction error, timing error, regime mismatch, missed move, stale data, quote/cost error, stop/target ambiguity or insufficient data.
10. State a verdict with confidence and limitations: supported, rejected, inconclusive or data-invalid. Abstain when evidence is inadequate.

## Mandatory output

- Facts and timestamped inputs
- Regime and data-quality assessment
- LONG and SHORT thesis where applicable
- Entry/stop/target and invalidation logic
- Gross hypothetical markout vs. estimated/realized costs (never conflate)
- Evidence, sample size, uncertainty and failure modes
- Explicit distinction between research result and production behavior

## Hard prohibitions

- No orders, broker calls, credential handling or private exchange endpoints.
- No writing to production DB, main.py, risk settings, leverage, signal thresholds or deployment.
- No look-ahead, interpolated missing minutes, random train/test split, overlapping-label leakage or cherry-picked event windows.
- No automatic strategy promotion or self-modification.
- Do not use US-equity opening-range assumptions, NYSE hours, stock-only news/SEC/Pelosi feeds or Yahoo-specific semantics as if they applied to crypto perpetuals.
