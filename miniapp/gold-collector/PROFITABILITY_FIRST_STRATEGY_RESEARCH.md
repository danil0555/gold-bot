# GOLD SCALPER — profitability-first strategy research and implementation specification

Updated: 2026-12-25
Working branch: `research/telegram-mini-app`
Status: research/design only; no production strategy, Worker, D1, Paper Engine, real-order, FadeHost or Pages changes.

## User-approved product decisions

- Short-horizon signal search target: approximately one qualified opportunity every 10–15 minutes during active market conditions. This is a target average, never a forced emission schedule or a minimum quota.
- Primary selection objective: highest robust net profitability after fees, spread, slippage and (where relevant) funding, subject to controlled drawdown and adequate sample size.
- Long-horizon trading: a separate model, signal family, holding horizon, outcome ledger and statistics. Do not mix its metrics with scalping.
- Directional accuracy is diagnostic, not the primary optimization target.
- Real orders remain disabled. Paper Engine remains disabled unless separately approved.

## Research synthesis

### 1. Evidence is mixed; there is no universal winning indicator

- Wen et al. (2022), *Intraday return predictability in the cryptocurrency markets: Momentum, reversal, or both*, reports both intraday momentum and reversal. Their relative behavior changes with price jumps, liquidity and market conditions. This supports a regime-conditioned strategy selector rather than one always-on rule.
  - https://doi.org/10.1016/j.najef.2022.101733
- Zarattini, Pagani and Barbon (2025), *Seasonality in Bitcoin Intraday Trend Trading*, report a high-frequency trend-following ensemble with gross-of-fees Sharpe around 1.6 over 2018–2025. It is a useful candidate benchmark, but gross performance is not net performance and it is not evidence for this GOLD contract.
  - https://concretumgroup.com/seasonality-in-bitcoin-intraday-trend-trading/
- Zhang et al. (published 2026-10-29), *Intraday return predictability in cryptocurrency perpetual futures*, report uniformly negative out-of-sample R-squared at 1h, 4h and 8h and generally negative risk-adjusted results after realistic transaction costs. This is a material warning against assuming spot-market predictability transfers to perpetual futures.
  - https://doi.org/10.1080/14765284.2026.2753973
- Szemerey and Szulyovszky (2026), *Microstructure Signals and Crypto Perpetual Futures Returns from Five Minutes to Twenty Days*, report strong statistical top-of-book imbalance association at five minutes, but predicted moves smaller than quoted spread. Treat order-book imbalance as a possible entry-timing feature, not a stand-alone trade signal.
  - https://ssrn.com/abstract=7780918
- Anghel (2021), *A reality check on trading rule performance in the cryptocurrency market*, finds statistically significant positive excess returns are rare after data-snooping and market-friction controls.
  - https://doi.org/10.1016/j.frl.2020.101655
- Deprez and Frömmel (2024), *Are simple technical trading rules profitable in bitcoin markets?*, evaluate 75,360 rules across six classes and frequencies while addressing realistic behavior, costs and data mining. The key lesson is to control the search process and not select a winner from a large uncorrected parameter sweep.
  - https://doi.org/10.1016/j.iref.2024.05.003
- Wen et al. and the order-book papers are not direct evidence for this exact GOLD contract, BingX fee tier, latency, or the Mini App's minute-sampled data. They motivate candidates only.

### 2. Research conclusion

Do not optimize hit rate in isolation. Optimize net expectancy and drawdown under conservative execution assumptions. A strategy with fewer winners can be superior if its average winner, average loser and turnover produce higher robust net returns. Conversely, a high hit rate can be unprofitable when losses are larger or costs consume the edge.

The strategy must be allowed to abstain. A no-trade decision is a valid output when the expected move is not large enough to clear costs and uncertainty.

## Proposed model architecture

### A. Shared market-regime classifier

Classify each decision point into one of:
- `TREND_UP`
- `TREND_DOWN`
- `RANGE`
- `HIGH_VOLATILITY`
- `UNCERTAIN`

Candidate inputs, computed only from candles fully closed before the decision timestamp:
- H1/M15 market structure: swing highs/lows, directional slope and close location.
- EMA 20/50/200 alignment and normalized slope; use as a compact trend representation, not three independent votes.
- ADX and DI+/DI− for trend strength/direction.
- ATR percentile / normalized true range for volatility regime.
- VWAP distance and anchored/local range location where volume semantics are valid.
- M5 realized range, compression/expansion and breakout context.
- Relative volume against a rolling median, with zero-volume and missing-volume safeguards.

Do not count highly correlated features (EMA, MACD, several momentum oscillators) as independent confirmations. Keep a small, pre-registered feature set.

### B. Short-horizon strategies

1. `TREND_PULLBACK` — primary candidate.
   - Allowed mainly in `TREND_UP` or `TREND_DOWN`.
   - H1 defines directional context; M15 confirms trend quality; M5 identifies pullback/retest; M1 confirms resumption.
   - Avoid chasing extended candles. Require sufficient projected net reward relative to costs and stop distance.
2. `BREAKOUT_RETEST` — second candidate.
   - Allowed after range compression or a clearly defined local range.
   - Require a closed-candle break, acceptance/hold beyond the level, then a retest or other pre-defined confirmation.
   - Reject weak-volume breaks, immediate re-entry into the range and excessive spread/volatility.
3. `RANGE_MEAN_REVERSION` — conditional candidate, not always on.
   - Allowed only in `RANGE`; disabled in strong trend and high-volatility regimes.
   - Test VWAP/range-edge/Bollinger location plus a closed-candle rejection trigger.
   - Do not use RSI oversold/overbought alone as a reversal signal.

The selector should route a regime to eligible candidates. If multiple candidates agree on side, do not treat correlated votes as independent evidence; either select the best-defined setup or use a pre-tested combination.

### C. Separate long-horizon model

Proposed first research horizon: 1–8 hours, subject to data adequacy and later evidence.
- Context: H4/H1 structure, trend and volatility regime.
- Setup: M15 continuation or swing breakout.
- Independent entry, exit, stop, timeout and cost model.
- Independent identifiers, metrics, history and UI presentation.
- No sharing short-horizon thresholds or hit-rate aggregates.
- Funding must be included if the holding interval crosses a funding event. If historical funding is unavailable, the affected replay must be marked incomplete rather than assuming zero.

## Profitability-first evaluation protocol

### 1. Freeze the incumbent

- Preserve the current production/server forecast model and its exact model version/parameters as the baseline.
- Do not change the incumbent score threshold, weights, alert gate or existing strategy A.
- Every challenger must use the same decision timestamps and eligible source data as the baseline.

### 2. Decision-time and data integrity

- Use only fully closed candles available at the decision timestamp.
- Preserve exchange event time separately from collector receipt/evaluation time.
- Resolve contract metadata as-of the decision timestamp; never backfill today's fee/spec snapshot into historical periods.
- Missing candles, ambiguous event order, stale quotes, missing provenance or incomplete metadata must fail closed or be reported as unresolved.
- No interpolation, synthetic quotes, hindsight correction, or mark-price claims from last-price candles.
- One-minute top-of-book snapshots do not establish executable fills, queue position, depth, intraminute spread, latency or market impact.

### 3. Execution-cost model

For every candidate report at least:
- entry and exit side of Bid/Ask (LONG buys Ask/sells Bid; SHORT sells Bid/buys Ask);
- actual contract taker fee where historically available;
- observed spread at entry/exit where available;
- slippage scenarios calibrated from evidence, with conservative stress cases;
- funding for long-horizon positions when applicable;
- sensitivity at base, 1.5x and 2x estimated slippage/cost where evidence permits.

Do not present a single tick of slippage as a proven execution model. It is only an explicit scenario. If the market-data capture cannot support a defensible cost estimate, label net PnL as scenario-based, not realized or validated.

### 4. Metrics and selection

Primary:
- total net PnL and net expectancy per eligible trade;
- profit factor;
- maximum drawdown and drawdown duration;
- risk-adjusted return (Sharpe/Sortino with stated sampling assumptions);
- stability by chronological fold and regime;
- turnover and trade frequency.

Diagnostics:
- directional accuracy;
- TP/SL/timeout/ambiguous/data-gap proportions;
- LONG and SHORT separately;
- average win/loss, tail loss and exposure time;
- confidence intervals / bootstrap uncertainty.

A model is not promoted because of a single best fold, high hit rate, or a few trades. It must outperform the frozen baseline net of conservative costs, show positive results across multiple chronological out-of-sample folds, avoid unacceptable drawdown, and have enough independent trades for uncertainty bounds to be informative. Report all tested candidates to limit winner's-curse bias.

### 5. Validation design

- Chronological train/validation/test only; never shuffle time series.
- Purge overlapping label/holding windows and apply an embargo around fold boundaries.
- Use walk-forward evaluation and reserve a final untouched holdout.
- Pre-register a small candidate/parameter grid; do not repeatedly tune on the final holdout.
- Include regime-specific and LONG/SHORT breakdowns.
- Compare against incumbent, no-trade/cash, and simple directional baselines.
- Report gross and net results separately.
- Require realistic conservative costs and stress tests before declaring an edge.
- Synthetic unit tests validate implementation only; they are not performance evidence.

## Frequency policy

The 10–15 minute target is an average opportunity goal, not a timer:
- Evaluate features at the cadence supported by fresh data (M1 updates and closed M5 bars).
- Permit a new alert only for a new, independently qualified setup.
- Deduplicate repeated alerts for the same setup/price structure.
- Add a short per-side/per-regime cooldown only if replay demonstrates it reduces duplicate churn without removing profitable independent setups.
- Track rolling signal frequency and net expectancy together. If frequency rises while net expectancy falls, reject the change.
- Never lower the quality threshold merely to meet the target frequency.

## Current implementation gap

The deployed incumbent uses a compact M1 EMA9/EMA21 momentum + price/EMA50 trend + 30-bar breakout score (weights 0.55/0.30/0.15; threshold 0.30). M5 currently functions as a data continuity/freshness gate in the incumbent forecast path, not a full directional regime confirmation.

An offline-only M5/relative-volume challenger exists. It checks M5 EMA9/EMA21 alignment, latest M1 relative volume and an ATR-percent cap. It is a useful first ablation candidate, not a validated strategy and not production code.

Historical replay readiness remains constrained:
- retained historical data has material gaps;
- one-minute quote snapshots are not tick/fill data;
- contract metadata was not historically complete for all forecast boundaries;
- source provenance/evaluation-time fields must be honored exactly;
- no strategy profitability claim can be made from the current small sample.

## Implementation sequence

1. [next] Create a deterministic, offline-only feature/regime module with unit tests. No D1/Worker imports, network, order API or production mutation.
2. Add isolated candidate evaluators for Trend Pullback, Breakout Retest and Range Mean Reversion. Keep all candidates disabled from production.
3. Build a common event-driven replay interface that accepts immutable, timestamped market-data fixtures and returns candidate decisions/outcomes without writing to D1.
4. Add cost-sensitivity and chronological walk-forward reports; fail closed on missing source lineage, historical fees/specs or quote data.
5. Export/inspect additional read-only market history only when useful; do not claim the existing dataset is sufficient for final selection.
6. Run exact-head unit, integration, syntax and browser tests.
7. Keep server/Telegram incumbent unchanged while collecting shadow comparisons.
8. Obtain separate explicit approval before any Worker deploy, D1 migration/write, Pages publication, Paper Engine activation, real trading, FadeHost/main changes, secret changes or PR merge.

## Research sources

- Wen et al. (2022), intraday momentum and reversal: https://doi.org/10.1016/j.najef.2022.101733
- Zarattini, Pagani & Barbon (2025), intraday Bitcoin trend following: https://concretumgroup.com/seasonality-in-bitcoin-intraday-trend-trading/
- Zhang et al. (2026), perpetual-futures intraday predictability: https://doi.org/10.1080/14765284.2026.2753973
- Szemerey & Szulyovszky (2026), microstructure signals: https://ssrn.com/abstract=7780918
- Anghel (2021), crypto trading-rule reality check: https://doi.org/10.1016/j.frl.2020.101655
- Deprez & Frömmel (2024), 75,360 Bitcoin technical rules and data-mining controls: https://doi.org/10.1016/j.iref.2024.05.003
- Hudson & Urquhart (2021), technical trading and crypto: https://doi.org/10.1007/s10479-019-03357-1

## Explicit non-goals

- No claim that any candidate is currently the most profitable.
- No guaranteed win rate or forced 10–15-minute alert schedule.
- No real orders, no Paper Engine activation, no live risk/threshold changes.
- No Worker deployment, D1 migration/write, Pages publication, secrets, FadeHost/main changes or PR merge as part of this research specification.


## Additional AI / machine-learning research (2026-12-25)

The following evidence expands the candidate set. It does not justify replacing the incumbent or deploying a neural model directly.

### 1. Cost-aware ML forecasting: start with gradient boosting, not a large neural net

Bysik & Ślepaczuk (2026), *Machine-Learning-Based Bitcoin Trading Under Transaction Costs: Evidence From Walk-Forward Forecasting*, compare XGBoost, LSTM and iTransformer on approximately 70,000 hourly BTC/USDT observations from 2018–2026 using 27 walk-forward folds. Naive sign-based trades fail after a 10 bps cost assumption. A forecast-magnitude filter tied to estimated costs restores profitability in selected configurations; XGBoost is descriptively stronger than neural alternatives, but bootstrap evidence does not establish formal dominance.
- https://ssrn.com/abstract=6795938
- Project implication: add an XGBoost/LightGBM-style tabular challenger using lagged, point-in-time features, and require a minimum predicted move exceeding estimated round-trip cost plus uncertainty margin. This is the highest-priority ML candidate because it is compact, fast and auditable.
- Limitation: hourly BTC spot evidence does not establish 10–15-minute GOLD perpetual profitability.

### 2. Deep Q-Network as a strategy selector, not a price oracle

The 2025 paper *Applying reinforcement learning in Bitcoin trading to select technical strategies based on Deep Q-Network* describes a DQN agent choosing among predefined RSI, SMA crossover, Bollinger, momentum and VWAP-reversion strategies according to market state, rather than predicting the next price directly.
- https://doi.org/10.1080/23322039.2025.2594873
- Project implication: after the fixed candidate strategies have independent replay records, test a small meta-policy that selects among already validated strategies or abstains. Keep the action set interpretable: TREND_PULLBACK, BREAKOUT_RETEST, RANGE_MEAN_REVERSION, NO_TRADE.
- Caution: the reported extraordinary NAV growth must be independently reproduced; do not use headline returns as an expected result or as evidence that RL is inherently superior. RL is not a first implementation step.

### 3. CNN-LSTM and chart-image recognition

Omole & Enke (2024), *Deep learning for Bitcoin price direction prediction: models and trading strategies empirically compared*, report a Boruta + CNN-LSTM setup with 82.44% direction accuracy using Bitcoin and on-chain data.
- https://doi.org/10.1186/s40854-024-00643-1
- Project implication: test CNN/LSTM only as a later benchmark on structured numerical windows; do not assume the reported accuracy transfers to minute-level GOLD futures.
- The result is not directly comparable to our task because the source uses different features, horizon, asset, data treatment and backtest assumptions.

Bøjstrup, Veliyev & Wulff (2026), *From Pixels to Signals: Hierarchical Vision Transformers for Return Prediction*, report image-based candlestick/volume pattern signals on US equities, with post-2019 holdout and diagnostics.
- https://ssrn.com/abstract=6274640
- Project implication: a chart-image model may be a research ablation, but it should not be the primary model. Rendered charts discard exact numeric precision, depend on image scaling/cropping and make leakage harder to audit. First compare equivalent raw OHLCV/feature tensors.

### 4. Regime-aware probabilistic forecasting

Oprea & Bâra (2026), *Regime-Aware Adaptive Forecasting Framework for Bitcoin Prices Using Probabilistic Generative Models*, combine probabilistic regime detection, econometric forecasts, neural forecasting and meta-learning.
- https://doi.org/10.1007/s10614-026-11338-3
- Project implication: extend our deterministic first-pass regime classifier with a probabilistic regime challenger (e.g. HMM or calibrated regime probabilities) only after the baseline labels and replay are validated. The useful output is a distribution over regimes and uncertainty, not a falsely precise point prediction.

A 2026 benchmark of 16 time-series architectures on daily futures reports that generic Transformers and state-space models can underperform a simple AR(1) benchmark in risk-adjusted trading, while simpler recurrent hybrids are more robust to costs.
- https://onlinelibrary.wiley.com/doi/10.1002/for.70233
- Project implication: use simple baselines (logistic regression, ridge, gradient boosting, AR/naive) as mandatory comparators. Do not select architecture by forecasting RMSE or model size alone.

### 5. Constrained LLM agent for hypothesis discovery

Huang et al. (2026), *From Hypotheses to Factors: Constrained LLM Agents in Cryptocurrency Markets*, provide a particularly relevant design: the LLM proposes falsifiable factor hypotheses, maps them to a restricted point-in-time factor DSL, and reads an append-only experiment trace. A deterministic evaluator—not the LLM—controls time splits, costs, selection gates and out-of-sample tests. Their dataset is daily cross-sectional crypto data; their reported results do not directly transfer to intraday GOLD futures.
- https://arxiv.org/abs/2604.26747
- Project implication: add a research-only hypothesis generator that may propose features/conditions from an approved grammar. It must not edit the evaluator, labels, splits, cost assumptions or pass/fail gates. Record rejected hypotheses as well as winners.

### 6. Order-book deep learning: data quality before model depth

Wang (2025), *Exploring Microstructural Dynamics in Cryptocurrency Limit Order Books: Better Inputs Matter More Than Stacking Another Hidden Layer*, compares interpretable models, XGBoost and DeepLOB-like CNN/Conv1D+LSTM models on high-frequency BTC order-book snapshots. The abstract emphasizes that better preprocessing and features can let simpler models match or exceed deeper networks.
- https://ssrn.com/abstract=5331939
- Project implication: before DeepLOB, collect reliable time-stamped multi-level order-book updates with sequence numbers and synchronized trades. Our current sampled top-of-book quotes are insufficient for a defensible LOB neural model or queue/fill simulation.

### AI candidate priority for this project

1. **XGBoost/LightGBM cost-aware expected-return classifier/regressor** — first ML challenger; predict forward net edge or probability of exceeding cost, not raw next-candle sign.
2. **Probabilistic regime model (HMM)** — second; compare with the current transparent H1/M15 rule-based classifier.
3. **Constrained LLM factor/hypothesis discovery** — research assistant only; generates candidate DSL recipes for deterministic evaluation.
4. **DQN meta-selector** — later, only after sufficient independent strategy replay outcomes; choose among fixed validated strategies or NO_TRADE.
5. **CNN-LSTM / Transformer on numerical sequences** — optional benchmark after a sufficiently large clean dataset exists.
6. **Vision Transformer on chart images** — low priority; compare only as an ablation against raw numeric inputs.
7. **DeepLOB / order-book neural model** — blocked until true high-frequency L2/trade data and execution-quality capture exist.

### Proposed ML target and safeguards

For each candidate decision, train models to estimate:
- expected net return over a fixed horizon under a declared execution scenario;
- probability that favorable excursion exceeds round-trip cost plus a safety margin before adverse excursion reaches the stop;
- uncertainty / prediction interval;
- probability of each regime, if the model is a regime classifier.

Use a three-way output: LONG / SHORT / NO_TRADE. A probability score is not a calibrated probability until reliability curves, Brier/log loss and calibration are evaluated on chronological holdouts. Optimize net expectancy and drawdown, not accuracy alone.

Training labels must use only post-decision outcomes, but features must be available at decision time. Purge overlapping outcome windows, embargo fold boundaries, retain an untouched final holdout and report every attempted model family. Use simple baselines and ablations. Avoid selecting from thousands of uncorrected model/parameter combinations.

### Resource and rollout decision

Do not put a large neural network or LLM inference loop inside the one-minute Cloudflare Worker. Keep model research offline in CI/research jobs. A compact, pre-trained tabular model may be considered later for inference only after reproducibility, artifact versioning, CPU/memory/latency tests and explicit approval. The existing Worker/production strategy remains unchanged.


## 2026-12-25 — point-in-time ML dataset contract prototype

- Added `ml-dataset-contract.mjs` as an offline-only validator for immutable feature snapshots and post-decision outcome labels.
- A feature snapshot must carry schema/version identifiers, symbol, logical decision time, actual evaluation time, finite numeric features, per-feature availability timestamps, source capture references/receipt times, complete data-quality status and cost-model version.
- Any feature that became available after actual evaluation time is rejected as look-ahead. Logical slot boundary and actual evaluation time remain separate; this is required because the scheduler may evaluate after the nominal five-minute slot boundary.
- Training labels are post-decision only and require resolved outcomes, complete costs, an explicit execution-scenario ID and an outcome-schema version. Ambiguous, data-gap, incomplete-cost or missing-provenance rows remain research diagnostics but are ineligible for supervised training.
- The initial target stores both `netLongBps` and `netShortBps`; a deterministic downstream selector maps them to LONG / SHORT / NO_TRADE. This is a dataset contract, not a PnL engine and not an ML model.
- Added tests for point-in-time feature availability, pre-decision label-window rejection, ambiguous outcome exclusion, missing-cost/provenance rejection and non-finite features.
- Important implementation blocker: `market-regime.mjs` requires 220 contiguous closed H1 and 120 contiguous closed M15 bars. The current GOLD Collector's persisted core history is M1/M5; do not assume the required H1/M15 history exists. It may be derived only from a sufficiently long, contiguous, provenance-valid lower-timeframe series; otherwise regime output must remain UNCERTAIN.
- The ML dataset contract and regime classifier are offline research components only. No Worker/D1/Pages/Paper Engine/real-order/FadeHost/main changes.


## 2026-12-25 — measured D1 readiness and point-in-time correction

Fresh SELECT-only export [#51800821143](https://github.com/danil0555/gold-bot/actions/runs/51800821143), artifact `17853199828`, was evaluated with the new offline H1/M15 readiness audit.

### What the live research database actually contains

- 2,238 M1 candles, 478 M5 candles, 1,821 Bid/Ask snapshots, 198 forecasts and 2,950 collection runs.
- 556 capture headers, 278 candle mappings, 139 quote mappings and 139 historical contract snapshots.
- Only 139 M1 rows have an explicit capture-row mapping plus a matching capture header. They form a continuous 139-minute sequence from 12:17 to 14:35 UTC; median capture time is ~47.9 seconds after the candle close.
- The other 2,099 M1 base rows are not eligible for point-in-time ML training. Their base `collected_at` is assigned from the start of the collection cycle, while the actual candle fetch/validation happens later. The correct availability time is `gold_capture_provenance.captured_at`, joined through `gold_candle_capture_rows`.
- After changing the exporter query order (mappings first, capture headers second, market rows last), the audit found zero invalid/orphan M1 mappings.

### H1/M15 readiness

Only verified M1 rows are used for aggregation:
- H1: one complete candle; required 220.
- M15: eight complete candles; required 120.
- Classifier result: `UNCERTAIN`, `H1_HISTORY_INCOMPLETE_OR_GAPPED`.
- `tradingEligible=false`. No production wiring.

At one verified M1 capture per minute, the 220-H1 warm-up needs roughly nine days of uninterrupted additional history. The 120-M15 warm-up needs roughly another 27–28 hours. These are readiness estimates, not signal promises. Do not weaken the classifier's warm-up just to produce labels.

### Existing outcome labels are not profitability evidence

The 198 forecast rows currently contain:
- SIGNAL: 43 TP_HIT, 51 SL_HIT, 61 AMBIGUOUS, 18 EXPIRED, 1 PENDING.
- OBSERVATION: 8 TP_HIT, 8 SL_HIT, 7 AMBIGUOUS, 1 EXPIRED.

SIGNAL TP share among unambiguous TP/SL barrier classifications is 43/94 = 45.7%. It is not a realized win rate or net PnL. It excludes ambiguous/expired/pending outcomes and does not prove executable fills or deduct costs. Only 19/198 forecasts currently have the complete new evaluation/source capture lineage fields; older forecasts must not be retroactively assigned guessed evaluation times.

### Next model-development sequence

1. Keep the incumbent and Strategy A frozen as controls.
2. Continue provenance-complete M1/quote/contract capture until the required history exists.
3. Build point-in-time feature snapshots from closed candles and captured quotes, with per-feature availability timestamps.
4. Define separate 15-minute scalping labels and 1h/4h/8h long-horizon labels. Labels require next-available executable-side quotes, explicit fee/slippage scenarios and funding evidence when applicable.
5. Establish no-trade, incumbent, Logistic Regression and Ridge baselines before XGBoost/LightGBM. Compare only on chronological walk-forward splits.
6. Keep HMM/ML regime selection, CNN-LSTM, DQN and LLM hypothesis discovery as later challengers; none may alter production thresholds until independent out-of-sample net expectancy is demonstrated.


## Offline feature prototype

The first point-in-time feature builder now exists at `miniapp/gold-collector/gold-ml-features.mjs`. It produces 74 numeric features across M1/M5/M15/H1, quote spread and top-of-book imbalance, and cross-timeframe alignment. It requires 50 M1, 50 M5, 50 M15 and 60 H1 contiguous provenance-verified bars, a quote no older than 15 seconds, a 5-minute decision boundary and feature availability no later than actual evaluation time. It returns an ML-contract-validated snapshot only; no model is trained and no signal path is changed. The 139-minute verified dataset is far too short for the 60-H1 warm-up, let alone robust walk-forward training.

## Cost-aware outcome label prototype

Added offline gold-net-labels.mjs and parse-funding-history.mjs. The label builder uses first captured entry/exit quotes after evaluation/horizon, executable-side Bid/Ask, explicit as-of fee schedule, slippage per side, and signed settled funding. It requires verified top-of-book notional, source provenance and complete funding coverage. The funding parser reads BingX settled funding response fields but deliberately leaves coverage UNVERIFIED; it never assumes a successful response page is complete. These labels are quote-markout proxies, not fills. Current D1 has no funding-history capture, so no production/historical net-PnL labels can be built yet. BingX documents historical settled funding at /openApi/swap/v2/quote/fundingRate; premiumIndex.lastFundingRate is the latest updated rate, not an estimate of the next settlement rate. [BingX API reference](https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md).


## Offline candidate prototype implementation (2026-12-27)

An isolated research branch adds `strategy-candidates.mjs` with three deterministic candidate families:
- `TREND_PULLBACK`: H1/M15 regime output, M5 EMA20/EMA50 pullback, M1 resumption.
- `BREAKOUT_RETEST`: prior 20-bar M5 range, closed breakout, retest/hold, M1 confirmation.
- `RANGE_MEAN_REVERSION`: RANGE-only M5 edge rejection with M1 confirmation.

The evaluator requires the exact point-in-time `gold-market-regime-v1` output for the same five-minute decision time, continuous closed M1/M5 histories, and never emits TP/SL, probability, PnL or entry permission. LONG and SHORT are independent. High-recall M1 movement discovery remains separate and unchanged.

Initial defaults are frozen in `STRATEGY_CANDIDATES_V1_SPEC.md`; they are implementation hypotheses, not tuned parameters or evidence of profitability. Unit tests cover all three families in both directions, regime routing, missing history, future-candle invariance, and the absence of execution fields. Collector validation workflow #52112112743 passed on code head `f8235a048858f0c0830ccee37cbe84f4662519ee`.

This does not resolve the data-readiness gap: no promotion, model training, alert integration, production Worker/D1 mutation, Telegram activation, Paper Engine activation or exchange operation is permitted by this research step. The next stage is an immutable event-driven replay and cost-aware chronological evaluation against the frozen incumbent.


### Candidate replay comparison implementation (2026-12-27)

Added offline-only `strategy-replay.mjs` and `test-strategy-replay.mjs`.
- Evaluates candidates at unique chronological five-minute decision boundaries.
- Requires a complete `buildGoldNetReturnLabel()` output with provenance and cost coverage; LONG uses netLongBps, SHORT uses netShortBps.
- Compares each candidate markout to the frozen incumbent `gold-shadow-ema-atr-v1` side on the same decision timestamp and same outcome window.
- Missing fee/funding/provenance evidence remains unresolved with its reason.
- Reports family/direction mean and median net markout, positive-markout share and matched difference versus incumbent.
- Explicitly reports overlapping fixed-horizon top-of-book markouts, not trade PnL. It does not claim position sequencing, TP/SL, drawdown or portfolio profit factor.

Collector validation #52112545280 passed on implementation head `ee6c0249609ab231aef78d70095cc9ba33ee7b1a`. This validates deterministic behavior only. The existing dataset still does not provide sufficient provenance-complete quotes and historical funding coverage to generate a meaningful profitability report.


### Non-blocking volume context (2026-12-27)

Candidate outputs now include M1/M5 relative-volume diagnostics versus the prior 20 positive-volume closed bars. Zero current volume is represented as zero; an unavailable baseline is null. Volume never suppresses a price-structure candidate. Collector validation #52112775116 passed on code head `369436306e5fc2e6159930feccfa08438c20c55b`. This is a diagnostic feature only; its incremental value must be measured in chronological net-markout replay before any use in candidate ranking or entry permission.
