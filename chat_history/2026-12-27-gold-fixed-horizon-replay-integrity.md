# 2026-12-27 — GOLD fixed-horizon replay integrity

## Scope
Continued the profitability-first strategy research in isolated draft PR #349. This checkpoint audits the candidate/replay boundary and hardens the common outcome horizon.

## What was already in place
- Three independent, offline-only setup families: TREND_PULLBACK, BREAKOUT_RETEST and RANGE_MEAN_REVERSION.
- A point-in-time H1/M15 regime classifier, with at least 220 contiguous closed H1 bars and 120 contiguous closed M15 bars; unclear regimes fail closed.
- M1/M5 closed-candle continuity checks, LONG/SHORT separation, and non-blocking relative-volume diagnostics.
- An event-driven comparison against the frozen `gold-shadow-ema-atr-v1` incumbent using captured Bid/Ask markout labels.
- Labels require captured quotes, explicit fee/slippage scenario, contract-spec provenance, funding coverage and funding-event provenance. They remain top-of-book markout proxies, not confirmed fills.

## Additional integrity issue found
The replay accepted any complete net label without enforcing that every decision used the same horizon. If a caller mixed 5m and 15m labels, the resulting family summaries would not be comparable even though the report called them fixed-horizon markouts.

## Changes
- Net outcome labels now persist `horizonMs` and `targetExitAt`, alongside entry/exit capture timestamps.
- Candidate replay defaults to one fixed 15-minute horizon and rejects labels whose horizon differs.
- Replay validates that `targetExitAt = entryCapturedAt + horizonMs`, that the exit quote is at/after the target exit, and that the recorded window end equals the captured exit time.
- Replay output declares the fixed horizon explicitly.
- Tests cover mixed-horizon rejection, inconsistent target-exit timestamps, and label timestamp persistence.

## Validation
Exact code head: `0fdb1c01c9922b2d68068bafc22f5dc28ea60d15`.
- GOLD shadow collector validation #52114181924 — SUCCESS; logs explicitly show:
  - strategy candidate tests passed;
  - candidate replay tests passed;
  - net-return label tests passed.
- Mini App prototype validation #52114181921 — SUCCESS (Chromium + mobile WebKit).
- Mini App read-only API validation #52114182025 — SUCCESS.
- GOLD SCALPER static PR preview #52114181945 — SUCCESS.
- No production Pages deployment or production Worker/D1 mutation occurred.

## Interpretation and limitations
This is still a deterministic unit-test fixture, not a historical performance result. No profitability claim is made. The replay metric is overlapping fixed-horizon top-of-book net markout, not portfolio PnL, filled trade return, drawdown or profit factor. Queue position, market impact and account-specific fees are not reconstructed.

The current candidate thresholds remain uncalibrated research hypotheses. Before evaluating or promoting a strategy, the next gate is to establish that enough provenance-complete GOLD quote and funding data exists for the same fixed horizon, then run chronological, non-overlapping walk-forward evaluation with LONG/SHORT and regime/family reporting. If the required evidence is absent, mark outcomes unresolved; do not impute zero costs or substitute LAST_PRICE candles.

## Safety and scope
- PR #349 remains OPEN/DRAFT against `research/telegram-mini-app`.
- PR #348 remains separate; no merge or production Mini App publication.
- No production Worker/D1, FadeHost/main, Strategy A/B, Telegram subscriptions, Paper Engine, exchange account or order endpoint was changed or activated.
- User still manually decides whether to open any position in BingX. These research candidates are not trades or instructions to enter.
