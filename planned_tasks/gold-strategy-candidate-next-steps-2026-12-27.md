# GOLD SCALPER candidate strategy — next research steps

Updated: 2026-12-27  
Branch: `research/gold-profitability-logic-20261227`  
Draft PR: https://github.com/danil0555/gold-bot/pull/349

## Current evidence
- Offline candidate evaluator v1 covers TREND_PULLBACK, BREAKOUT_RETEST and RANGE_MEAN_REVERSION.
- Existing 360-day M1 LAST_PRICE archive was replayed without collecting new market data.
- 327 candidate decision times across 8,128.9 observed hours: approximately one candidate per 24.9 observed hours.
- Only 0.99% of eligible regime boundaries produced a candidate.
- 49,227 five-minute boundaries were classified TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME; another 18,764 were rejected for incomplete/stale M1/M5/M15/H1 tails.
- MFE/MAE are overlapping five-minute LAST_PRICE excursions only. No Bid/Ask, fees, funding, receipt-time provenance, executable fills, portfolio PnL or drawdown evidence exists in the replay.
- Exact results and limitations: `chat_history/2026-12-27-gold-strategy-candidate-archive-replay.md`.

## Next steps — no threshold tuning yet
1. Keep the high-recall M1 opportunity detector independent. Do not use the three candidate families as a hard filter on detected market movements.
2. Break down the 49,227 regime-conflict boundaries by H1/M15 feature disagreement and chronological period. This is diagnostic work only; do not loosen regime thresholds to reach a target frequency.
3. Join candidate timestamps to the existing high-recall event archive to measure overlap and missed strong movements. Keep LONG and SHORT separate; preserve all raw opportunity events.
4. Inspect the 327 candidate cases individually and classify setup failures/ambiguities. Do not rank candidate families by small-sample MFE/MAE.
5. Continue only with existing immutable data unless separately authorized. Do not restart multi-asset collection or create new GOLD capture streams as part of this step.
6. Do not make profitability claims or promote candidates until historical quote receipt provenance, executable-side Bid/Ask, as-of contract fees/specs, slippage evidence and funding coverage support valid net labels.
7. Only after sufficient evidence exists, design a position-level event-driven replay with non-overlapping trades, one active virtual position at a time, costs, exits, drawdown and chronological holdout. This is separate from the current overlapping markout replay.

## Safety and integration boundary
- Candidate evaluators remain offline-only and are not wired into the live forecast/Telegram path.
- The incumbent `gold-shadow-ema-atr-v1` remains frozen.
- No Worker deployment, D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main changes, exchange account connection, order operation, merge or production Pages publication.


## Completed follow-up — opportunity overlap (2026-12-27)

- Joined the 327 candidate timestamps against the existing GOLD high-recall M1 event archive; no new data capture.
- Same-side raw event within the next five minutes: 198/327 (60.6%); opposite-side raw event: 126/327 (38.5%); both sides in the same window: 78/327 (23.9%); neither: 81/327 (24.8%).
- These are overlapping event co-occurrence counts, not precision, recall or predictive accuracy. Do not rank families or tune thresholds from them.
- Full report and limitations: `chat_history/2026-12-27-gold-strategy-candidate-archive-replay.md`.

## Next
1. Inspect the 49,227 timeframe-conflict/no-clear-regime boundaries by H1/M15 disagreement and chronological block, using existing archive data only.
2. Keep the opportunity event stream independent and visible regardless of candidate eligibility.
3. Do not tune, promote or connect candidate families to live forecasts until executable Bid/Ask, fees, funding, receipt-time provenance and a chronological out-of-sample net replay are available.


## Completed regime-conflict diagnosis (2026-12-27)

- 49,227 regime-conflict boundaries were split by H1 × M15 state using the existing archive.
- 79.0% were directional H1 with NEUTRAL M15; 21.0% were directional M15 with NEUTRAL H1; no direct H1-UP/M15-DOWN or H1-DOWN/M15-UP cases were observed.
- The mix was broadly stable across the three chronological thirds.
- This identifies lack of cross-timeframe confirmation as the main reason for UNCERTAIN, not direct directional contradiction.
- Do not relax regime thresholds from this result. A descriptive TRANSITION/MIXED label may be explored separately, while preserving all raw opportunity events.
- Full details: `chat_history/2026-12-27-gold-strategy-candidate-archive-replay.md`.
