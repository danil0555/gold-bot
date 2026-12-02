# 2026-12-02 — directional microstructure scoring correction

## Why this checkpoint matters
The active research event-study evaluator on `research/market-walkforward-regimes` treated all event families as LONG. That made SHORT hypotheses (buy/supply absorption and expanding-OI sell pressure) be evaluated in the wrong direction. Positive/negative exploratory event-study metrics generated before this correction must not be used to select a strategy.

## Correction and validation
- PR #121: https://github.com/danil0555/gold-bot/pull/121
- Exact PR head: `7bd05864f9d2d33f0c50f4b052c9bc348047ef0a`
- Exact-head CI #46848013993 passed.
- Merged into research branch only as `adeefafa6687e64a505868c55d94345af44f8dc5`.
- Added explicit LONG/SHORT mapping, SHORT return inversion before costs, gross/net mean and median, direction label, and four-independent-24h-cluster inference gate; added regression tests.
- Post-merge research workflow #46848242685 was in progress at archive time.

## Important correction to the research schedule
A 4-hour capture is useful to validate collection and explore associations, but it contains at most one independent 24h cluster. It cannot satisfy the four-cluster inference gate. Current capture workflow uploads each 2.5–4.5h run separately and does not aggregate multiple runs. Before asking the user to repeat daily captures, implement provenance-safe multi-capture aggregation and chronological holdout with duplicate-minute/session-overlap handling.

## Safety
No production main.py, Strategy B, risk, leverage, SL/TP, DB, credentials, signal delivery, order execution or FadeHost deployment changes. No model is approved for production.

## Next
1. Verify post-merge run #46848242685.
2. Implement multi-capture provenance/coverage/holdout workflow.
3. Then ask user to launch first 4h read-only BTC/ETH/SOL capture.
