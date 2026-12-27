# GOLD SCALPER — regime-aware strategy candidate v1

Date: 2026-12-27
Status: offline research prototype only
Module: `strategy-candidates.mjs`
Test: `test-strategy-candidates.mjs`

## Purpose and boundary

This module evaluates three separately named setup families at a five-minute decision boundary. It consumes only closed M1/M5 candles plus an eligible, point-in-time output from `market-regime.mjs`.

It emits research candidates, not trade signals. It intentionally does not calculate entry bands, TP, SL, probability, expected PnL, position size, or trade permission. The user remains responsible for manually deciding whether to enter in BingX. No account is connected and no order can be created by this module.

The high-recall M1 opportunity detector remains independent. These strategy candidates must not replace it or be used to hide a movement event that does not meet a strategy setup.

## Inputs and point-in-time rules

- Decision time must be an exact five-minute UTC boundary.
- M1 and M5 source rows must be closed by the decision time.
- The latest required M1 and M5 candles must end exactly at the decision boundary.
- M1 and M5 tails must be continuous, ordered, correctly aligned, and have valid OHLCV geometry.
- H1/M15 context must be a successful `gold-market-regime-v1` classifier result for the exact same `decisionAt`, with finite regime features.
- The latest closed H1 and M15 candles must end exactly at the most recent completed H1/M15 boundaries for `decisionAt`; an older but otherwise continuous tail is stale and fails closed.
- Future candles are ignored. Missing or duplicate required candles fail closed; no interpolation is performed.

## Candidate families

### 1. TREND_PULLBACK — primary short-horizon candidate

Eligible only in `TREND_UP` or `TREND_DOWN` from the H1/M15 regime classifier.

- H1/M15 regime supplies the direction context.
- M5 EMA20/EMA50 alignment confirms local trend.
- Latest closed M5 bar must reach the EMA20 touch band within ±0.20 ATR and close back on the trend side; a deeper penetration beyond that band is not a standard pullback.
- Latest closed M1 bar must resume direction by closing beyond the previous M1 candle extreme with a directional body.

### 2. BREAKOUT_RETEST — second candidate

Eligible in `TREND_UP`, `TREND_DOWN`, or `RANGE` regimes.

- Define a prior 20-bar closed M5 range, excluding the breakout and retest bars.
- The preceding M5 bar must close outside that range with a directional body and close location near its extreme.
- The latest M5 bar must retest the broken boundary within ±0.20 ATR on both sides and close back outside it; a deep sweep through the boundary is not labelled a standard retest.
- M1 must independently confirm resumption beyond the previous M1 candle extreme.

### 3. RANGE_MEAN_REVERSION — conditional candidate

Eligible only in `RANGE`. It is not evaluated in strong trend, high volatility, or uncertain regime.

- Use the prior 20 closed M5 bars to define range edges.
- Latest M5 bar must reach the relevant edge, reject it with a sufficiently large wick, and close back inside the range.
- M1 must confirm the rejection direction.

## Frozen v1 research defaults

| Rule | Default |
|---|---:|
| M5 EMA pullback tolerance | 0.20 ATR |
| Minimum M5 pullback body/range | 0.35 |
| Minimum M1 trigger body/range | 0.40 |
| M1 trigger close-location threshold | 0.65 |
| Breakout body/range | 0.45 |
| Breakout close-location threshold | 0.65 |
| Retest tolerance | 0.20 ATR |
| Rejection wick/range | 0.45 |
| Range-edge proximity | 0.15 of prior channel width |

These values are pre-registered starting hypotheses for implementation and replay. They are not optimized, statistically validated, or approved production thresholds. Do not tune them on a final holdout.

## Output semantics

Each candidate includes:
- deterministic ID based on decision time, family and side;
- family, LONG/SHORT side, reason and decision timestamp;
- reference price and source M1/M5 candle open times;
- regime and diagnostic features;
- model version and `RESEARCH_CANDIDATE_ONLY` mode.

No candidate contains TP, SL, a probability, PnL, `tradeAllowed`, or an order action. More than one family may produce a candidate at the same decision time; no family is silently discarded by a ranker.

## What happens next

1. Keep the incumbent `gold-shadow-ema-atr-v1` frozen and compare all challengers on identical decision timestamps.
2. Build an event-driven replay with exact capture provenance and no look-ahead.
3. Build executable-side markouts: LONG enters Ask/exits Bid; SHORT enters Bid/exits Ask.
4. Subtract as-of taker fees, observed spread and evidence-calibrated slippage. Require complete funding coverage where applicable; otherwise label the observation ineligible/unresolved.
5. Report LONG and SHORT separately, by regime and chronological fold: net expectancy, profit factor, drawdown, tail loss, turnover, frequency and uncertainty.
6. Audit missed high-magnitude moves independently from entry-gate rejections.
7. Do not promote candidates to alerts until a sufficient chronological out-of-sample sample demonstrates robust net performance after conservative costs.

## Explicit non-goals

No production Worker or D1 changes, no Telegram activation, no Paper Engine activation, no real trading, no account connection, no FadeHost/main changes, no Pages publication and no merge as part of this prototype.


## Offline replay comparison

`strategy-replay.mjs` evaluates all eligible candidate events at chronological five-minute decision boundaries and joins a precomputed, complete output from `buildGoldNetReturnLabel()`. It also accepts the frozen incumbent's side/version at the same decision time and computes a matched markout comparison.

- Candidate and incumbent use the same fixed-horizon outcome window and same captured Bid/Ask, fee, slippage and funding evidence.
- Missing or incomplete cost/provenance/funding labels remain unresolved with their reason; they are never converted to zero-cost outcomes.
- LONG reads `netLongBps`; SHORT reads `netShortBps`.
- Reports mean/median net markout, positive-markout share and difference from the incumbent for each candidate family and direction.
- The metric is explicitly `OVERLAPPING_FIXED_HORIZON_NET_MARKOUTS_NOT_TRADE_PNL`. It does not simulate positions, position concurrency, TP/SL, trade sequencing, portfolio PnL, drawdown or profit factor. Those metrics require a separate validated trade-construction and execution model.
- The top-of-book markout is a proxy, not a confirmed fill. The replay rejects duplicate/out-of-order decision timestamps and only accepts the exact frozen incumbent version.

Regression test: `test-strategy-replay.mjs` covers matched incumbent comparison, net LONG/SHORT markout selection, incomplete funding rejection, chronological decision enforcement and the absence of portfolio-PnL claims.


## Relative volume context

Every emitted candidate also carries M1 and M5 relative-volume diagnostics against the median of the previous 20 positive-volume closed bars. A zero current volume is represented as a zero ratio; an unavailable/zero baseline is represented as null. Volume is explicitly diagnostic only and never suppresses a price-structure candidate. This preserves price-only opportunity recall while allowing later analysis of whether volume context improves net markouts.


## Geometry and freshness hardening (2026-12-27)

- TREND_PULLBACK now bounds the M5 touch on both sides of EMA20 by the frozen 0.20 ATR tolerance. LONG and SHORT use symmetric bounds.
- BREAKOUT_RETEST now bounds penetration on both sides of the broken M5 boundary by the frozen 0.20 ATR tolerance. A deep sweep/reclaim is not silently called a standard retest.
- The H1/M15 regime classifier rejects stale contiguous history when the latest closed candle does not match the expected last completed interval at the decision time.
- Regression tests cover excessive LONG/SHORT pullback depth, excessive LONG/SHORT retest penetration, stale H1 history and stale M15 history.
- The collector validation workflow now runs the market-regime classifier unit tests directly, as well as candidate/replay tests.

## Existing 360-day archive candidate-coverage replay (2026-12-27)

The replay used the immutable `gold-extended-m1-history` archive (487,734 M1 LAST_PRICE bars; 51 gaps; 30,666 missing minutes), without new collection.

- 101,040 five-minute decision boundaries were examined; 33,039 had an eligible regime; 14,376 were HIGH_VOLATILITY.
- 327 candidate rows at 327 unique decision times: TREND_PULLBACK LONG 102 / SHORT 145; BREAKOUT_RETEST LONG 21 / SHORT 22; RANGE_MEAN_REVERSION LONG 24 / SHORT 13.
- Candidate frequency was 0.0402 per observed hour, about one candidate every 24.9 observed hours. Only 0.99% of eligible regime boundaries produced a candidate.
- 49,227 boundaries were `TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME`; further exclusions were 9,072 M15, 2,289 H1, 5,603 M1 and 1,810 M5 incomplete/stale/gapped tails.
- The next-five-M1-bar LAST_PRICE MFE/MAE diagnostics are not executable outcomes or net profitability. No receipt timestamps, Bid/Ask, fees, funding or fills are available in this archive.
- This sparse candidate rate is a measurement finding, not a reason to force alerts or loosen thresholds. The high-recall opportunity detector remains independent and must not be filtered by these candidates.

Full details: `chat_history/2026-12-27-gold-strategy-candidate-archive-replay.md`.


## Regime conflict diagnostics (2026-12-27)

- When the H1/M15 classifier returns `TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME`, it now includes H1 and M15 state labels (`UP`, `DOWN`, `RANGE`, `NEUTRAL`) plus diagnostic ADX, EMA-spread/ATR and EMA-slope/ATR values.
- These fields explain why a state was marked uncertain; they do not alter eligibility, candidate generation, event detection or alert delivery.
- The offline archive replay groups conflicts by H1 × M15 state and by three chronological blocks. This is diagnostic only; no thresholds are tuned from the counts.
