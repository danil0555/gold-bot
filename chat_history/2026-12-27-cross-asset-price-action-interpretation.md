# 2026-12-27 — Cross-asset price-action interpretation plan

## User direction
Continue the original GOLD SCALPER research philosophy on the newly integrated crypto markets: read the chart and explain the current price movement (market state, structure, pressure, continuation/failure evidence), then use those explanations as inputs to a later directional scenario model. The objective is not to copy a GOLD entry strategy mechanically or replace price action with a generic indicator stack.

## What was actually achieved on GOLD
The GOLD research separated broad opportunity discovery from entry permission. The shared M1 detector emits independent observation events for:
- `PRE_BREAKOUT_COMPRESSION`: compressed recent range pressing a prior channel edge with directional drift. This is a WATCH condition, not a breakout prediction.
- `IMPULSE_EXPANSION`: range expansion against a past-only baseline with directional body and close near the candle extreme.
- `RANGE_BREAKOUT`: closed candle outside the prior range with directional body.
- `FAILED_BREAKOUT_REVERSAL`: a boundary is pierced but price closes back inside with a dominant rejection wick.

A second descriptive layer examined countertrend transitions and helped recover a portion of moves missed by the first detector. In the 360-day GOLD replay, the combined retrospective early-coverage figure was about 55.37% (deduplicated about 54.40%) under the documented episode definition. This is move-detection coverage, not directional forecast accuracy, win rate, or net profitability.

The family excursion audit on the same historical GOLD archive showed why the event families must stay separate:
- Failed-breakout reversal: 17.2% reached 10 bps MFE over the next five M1 candles; 40.0% reached 5 bps MAE.
- Range breakout: 19.1% reached 10 bps MFE; 41.8% reached 5 bps MAE.
- Impulse expansion: 12.5% reached 10 bps MFE; 26.9% reached 5 bps MAE.
- Pre-breakout compression: 10.0% reached 10 bps MFE; 25.8% reached 5 bps MAE.

These are overlapping LAST_PRICE excursion statistics on the discovery archive; MFE/MAE ordering is unknown and they do not represent executable fills or net PnL. Compression remains WATCH-only. The findings support two separate axes: early-warning coverage and subsequent move quality.

## What has already been done for crypto
The existing read-only Mini App has already integrated the same four M1 observation families for SOL, SUI and ETH using the public market proxy, closed candles, past-only baselines, independent LONG/SHORT events and gap rejection. This is an initial shared detector integration, not yet a full cross-asset interpretation model.

The 90-day comparison already completed before the user stopped additional multi-asset capture:
- Early episode recall: SUI LONG/SHORT 16.1% / 16.6%; DOGE 17.1% / 17.7%; SOL 21.5% / 21.4%; ETH control 22.0% / 21.8%.
- MFE >=10 bps rates: SUI 56.2%, DOGE 46.6%, SOL 46.7%, ETH 40.1%.
- Overlapping MAE >=5 bps rates: SUI 75.9%, DOGE 71.2%, SOL 69.1%, ETH 64.8%.

The above MFE/MAE are LAST_PRICE excursion diagnostics, not trade returns. The low early-recall values show that the frozen GOLD detector thresholds do not transfer unchanged as a high-quality early detector to crypto. The higher crypto volatility does not mean easier prediction: crypto 5-minute ranges were roughly 2.6–3.2 times GOLD, and favorable excursions often coexisted with substantial adverse excursions.

No forward multi-asset capture is to be restarted. Reuse existing 90-day archives and the existing read-only market proxy only.

## Design direction: explain before forecasting

### Layer A — broad event discovery (high recall)
Keep all four current event families and independent LONG/SHORT events. Do not turn the detector into a hard filter. Preserve raw events and deduplicated episodes separately. Keep candidate counts and missed-move audit visible.

### Layer B — market-state and structure interpretation
For each decision timestamp, build a compact point-in-time state from closed candles:
1. Regime: directional trend, range, transition/uncertain; measure trend persistence and volatility state rather than relying on a single label.
2. Location: position within recent channel, distance to prior swing highs/lows, proximity to range edge, and whether a level was reclaimed or rejected.
3. Compression/expansion: current and recent true range relative to the asset's own past baseline; distinguish quiet compression, normal movement, and expansion.
4. Directional pressure: signed returns over multiple short horizons, candle body/close location, sequence of higher highs/lows or lower highs/lows, and acceleration/deceleration.
5. Participation evidence: relative volume and, only where reliable timestamped data exists, trade-flow imbalance and order-book changes. Missing volume/order-flow is UNKNOWN, not zero and not a reason to suppress price-only observations.
6. Contradictions: opposing wick, failed follow-through, reclaim of broken level, momentum divergence, increasing adverse excursion or fading range expansion.

This layer describes observable evidence; it must not claim to know the true causal reason for a price move. Use phrasing such as "consistent with buyer pressure / liquidity rejection / volatility expansion", not assertions about hidden participants.

### Layer C — scenario hypotheses (later, not yet a signal)
Only after Layer B is validated, derive competing scenarios:
- continuation: what level/structure must hold and what confirms follow-through;
- failure/reversal: what invalidates the current move and what reclaim/rejection confirms the opposite direction;
- range persistence: what keeps price inside the current boundaries;
- unresolved: insufficient or conflicting evidence.

Each scenario must include supporting observations, contradicting observations, invalidation level/condition, expiry horizon and confidence calibration status. Initially report evidence strength as categorical/ordinal and keep probabilities disabled until chronological out-of-sample calibration exists. Never label this as a certain prediction.

### Layer D — manual-entry freshness (separate)
The user's Mini App remains read-only. The user manually decides and executes in BingX. A movement explanation or scenario does not imply an entered trade. Current executable-side quotes, spread, depth, contract constraints and net-cost coverage are separate information for the user's decision; no private account or order API is permitted.

## Cross-asset normalization and research protocol
- Preserve the frozen GOLD detector as the baseline/control. Do not silently tune its thresholds.
- Add an asset-relative feature view: range and excursion in bps and ATR units, rolling percentile of volatility, normalized channel position, and time-of-day/session context. Retain raw bps too; ATR normalization must not hide absolute fees or executable costs.
- Compare per-asset distributions before calibrating anything. A 10 bps event has a different frequency and meaning across GOLD, SOL, SUI and ETH.
- Test each family separately, LONG/SHORT separately, and regime/session cohorts separately. Keep a market-level control.
- Use chronological splits, with final holdout untouched. No random split across adjacent candles/events. Deduplicate episodes without deleting raw candidate events.
- Report lead time, early/late/missed, false-watch frequency, MFE and MAE with their ordering limitation, net Bid/Ask markout only where provenance-complete costs exist, and uncertainty intervals.
- Relative volume, trade flow and depth remain explanatory evidence, never mandatory hard filters for discovery.
- Do not infer causation from correlations or overlapping MFE/MAE.

## Immediate next work
1. Add an offline, deterministic, asset-agnostic `movement-context` evaluator over the existing immutable GOLD and crypto M1 archives. It must not call the network, write D1, or change live Mini App code.
2. Produce interpretable context labels/features at each closed M1 timestamp and attach them to already detected events: regime, channel location, compression/expansion, pressure, participation availability, and contradiction flags.
3. Run a chronological descriptive audit by asset/family/side/regime using the existing archives only. First establish which explanations distinguish continuation from failure; do not train or tune forecast probabilities yet.
4. Compare crypto against the GOLD control. Only after stable descriptive differences are established should we test a later scenario model.
5. Keep PR #349 and #348 isolated and draft; no production publish, Worker/D1 mutation, Telegram/Paper Engine activation, FadeHost/main changes, exchange account connection or order actions.

## Explicit non-goals
- Do not restart the stopped multi-asset forward capture.
- Do not add DOGE to the Mini App or live alerts; DOGE remains a historical comparator only.
- Do not use the 55.37% GOLD movement-coverage result as a forecast win rate.
- Do not claim that a chart feature reveals actual hidden market intent or proves causality.
- Do not turn observation events into automated trading or an order-entry system.
