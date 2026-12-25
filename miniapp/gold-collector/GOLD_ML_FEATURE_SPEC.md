# GOLD SCALPER ML feature and label specification

Status: research design only. Not connected to the live Worker, Mini App forecasts, Telegram alerts, Paper Engine or order execution.

## Product decisions

- Short-horizon signal cadence: target roughly one qualified opportunity every 10–15 minutes during active conditions; never force a signal to satisfy a quota.
- Selection objective: robust net expectancy after fees, spread, slippage and applicable funding, with controlled drawdown. Directional hit rate is diagnostic, not the optimization target.
- Long-horizon system: separate strategy family, model, horizon, signal feed and statistics.

## Separate prediction tasks

### Short-horizon scalping

- Primary horizon: 15 minutes.
- Directional alternatives: LONG, SHORT, NO_TRADE.
- Model targets: `netLongBps` and `netShortBps` for the same future evaluation window.
- Entry: first eligible captured quote after actual model evaluation time; LONG uses Ask, SHORT uses Bid.
- Exit: first eligible captured quote at or after the horizon; LONG exits Bid, SHORT exits Ask.
- Costs: maker/taker fee scenario, observed spread, explicit slippage stress, and funding if a settlement falls inside the holding interval.
- If entry/exit quote evidence, contract metadata, fee or required funding evidence is missing, the label is not eligible for supervised training. Do not silently assume zero costs.

### Separate longer-horizon strategy

- Independent horizons: 1h, 4h and 8h candidates.
- Uses H1/H4 context with M15/M5 setup and its own entry/exit labels.
- Funding history and contract metadata as-of each decision are mandatory for net-return labels.
- Never combine long-horizon labels or statistics with the 15m scalping model.

## Candidate feature groups

All features must be computed from fully closed candles and point-in-time captured inputs. Each feature carries an availability timestamp no later than `evaluatedAt`.

### Price and trend structure

- Log returns / percentage returns over 1, 3, 5 and 15 bars per timeframe.
- EMA 9/20/21/50 distances normalized by ATR.
- EMA slope over fixed lookbacks, normalized by ATR.
- EMA fast/slow spread normalized by ATR.
- Distance to rolling Donchian highs/lows (20/50 bars), normalized by ATR.
- Multi-timeframe direction alignment flags.

### Momentum and strength

- RSI(14), normalized to a bounded scale.
- ADX(14), +DI, -DI and DI spread.
- MACD histogram normalized by ATR as a challenger feature, not an additional independent vote.
- Rate-of-change and acceleration features.

### Volatility and candle structure

- ATR(14)/close.
- Current ATR relative to a trailing median / percentile, only when enough history exists.
- Range expansion relative to recent ATR.
- Candle body/range, upper-wick/range, lower-wick/range.
- Gap and discontinuity flags; gaps disqualify the affected window.

### Volume

- Current closed-bar volume / median of previous 20 closed bars.
- Volume z-score over a fixed trailing window.
- Price-volume direction agreement.
- No volume feature may use the current forming candle.

### Quote and execution cost

- Bid/Ask spread in basis points.
- Top-of-book size imbalance `(bidQty - askQty)/(bidQty + askQty)`.
- Mid-price distance from last closed candle close, normalized by ATR.
- Quote age and capture-to-observation lag.
- Contract fee rates, tick size, quantity precision and minimum-notional constraints.
- Quote features are eligible only when the capture is no later than evaluation and within the configured freshness limit. Sparse snapshots are not L2 order-book history or fill proof.

## Feature-engineering constraints

- Do not feed many near-duplicate indicators as independent votes. Group features by the underlying information source.
- Normalize price distances by ATR or another scale known at decision time.
- Preserve missingness explicitly; never interpolate a missing candle to create a valid feature.
- No feature may use a candle that was not fully closed and captured by `evaluatedAt`.
- Derived H1/M15 candles must retain the source capture IDs and maximum source availability time.
- Keep the raw feature vector immutable and versioned. Feature schema changes create a new `featureSchemaVersion`.
- Use the existing ML dataset contract; ambiguous, data-gap, missing-provenance and incomplete-cost labels remain in diagnostics but are excluded from supervised training.

## Model comparison order

1. No-trade baseline and frozen incumbent forecast.
2. Logistic Regression for direction / calibrated probability baseline.
3. Ridge regression for net-return targets.
4. XGBoost and LightGBM as nonlinear tabular challengers.
5. HMM as a probabilistic regime challenger.
6. LLM research agent may propose bounded, versioned hypotheses; a deterministic test harness evaluates them.
7. CNN-LSTM / Transformer only if a substantially larger clean dataset demonstrates a reason to use them.
8. DQN only after independent strategy outcome history and a credible execution simulator exist.

Training can run offline in GitHub Actions or a separate research environment. The production Worker should only receive a compact, versioned inference artifact after validation; do not train models inside the minute-level Worker.

## Evaluation protocol

- Chronological walk-forward splits; never random shuffle.
- Purge/embargo overlapping label windows.
- Keep a final untouched out-of-sample period.
- Compare all models on the same eligible observations and same cost scenarios.
- Report coverage, signal frequency, net expectancy, net profit factor, drawdown, tail loss, turnover, calibration and directional accuracy.
- Break down results by LONG/SHORT, regime, volatility and session.
- Stress fees and slippage; report whether net expectancy survives.
- Do not choose a model by hit rate alone or by the best single backtest segment.

## Current data-readiness gate

Latest export [#51800821143](https://github.com/danil0555/gold-bot/actions/runs/51800821143), 2026-12-25 14:37 UTC:
- 2,238 M1 base rows, but only 139 have verified post-close capture lineage; 2,099 are excluded.
- Verified M1 sequence is continuous for 139 minutes.
- Strict resampling produces 1 complete H1 and 8 complete M15 candles.
- Existing regime classifier requires 220 H1 and 120 M15; result remains UNCERTAIN.
- 19/198 forecasts have full new evaluation/source capture lineage.
- Current barrier labels are not realized fills or net-PnL labels.

Therefore model training and any strategy selection are blocked until sufficient provenance-complete history and cost/quote labels accumulate. Synthetic tests validate code invariants only; they do not establish predictive power.


## Offline feature-extractor prototype

Implemented in `gold-ml-features.mjs` as `buildGoldMlFeatureSnapshot()`:
- 74 numeric features across M1/M5/M15/H1 plus quote spread, top-of-book imbalance, and cross-timeframe alignment.
- Warm-up: 50 M1, 50 M5, 50 M15 and 60 H1 contiguous bars.
- Strict GOLD symbol and 5-minute decision-boundary checks.
- Requires a fresh quote captured no later than actual evaluation time (maximum age 15 seconds).
- Requires provenance-carrying resampled candles; preserves capture references and per-feature availability timestamps.
- Produces a snapshot validated by the point-in-time ML dataset contract.
- It is an offline feature builder only. It does not train a model, calculate future labels, issue forecasts, or alter production behavior.

Regression test: `test-gold-ml-features.mjs` covers feature-vector shape, schema validation, future-candle invariance, missing data, stale quotes, late captures, cross-timeframe capture conflicts, symbol isolation and 5-minute boundary alignment.

Current verified history is still far below this warm-up: 139 provenance-verified M1 minutes, 1 complete H1 bar and 8 M15 bars. At the present one-per-minute capture cadence, the H1 60-bar feature warm-up needs roughly another 2.5 days of uninterrupted verified data. The separate regime classifier still requires 220 H1 bars (~9 days). No model training or production wiring is allowed before sufficient data and labels exist.

## Funding data and cost-aware label prototype

BingX's public Swap Market API documents:
- GET /openApi/swap/v2/quote/fundingRate for historical settled funding records (fundingRate, fundingTime, markPrice), with symbol, optional startTime/endTime, and limit up to 1000.
- GET /openApi/swap/v2/quote/premiumIndex for the latest updated lastFundingRate, nextFundingTime and fundingIntervalHours. The latest rate is not a forecast of the next settlement rate. See the [BingX Swap Market API reference](https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md).

Implemented offline:
- parse-funding-history.mjs parses settled funding events and preserves settlement time, rate, mark price and capture timestamp. It always reports coverage as UNVERIFIED; a successful page is not assumed to prove a complete interval.
- gold-net-labels.mjs builds fixed-horizon LONG/SHORT net-return markout labels from the first captured quote after evaluation and the first quote at/after the horizon. LONG enters Ask/exits Bid; SHORT enters Bid/exits Ask.
- It subtracts explicit taker-fee and per-side slippage scenarios and applies funding paid/received according to the signed settled rate.
- It requires entry/exit quote provenance, an as-of contract snapshot, an as-of fee schedule, complete funding-coverage evidence and symbol-aware availableNotionalUsd. It does not blindly multiply raw bid/ask quantity by contract size because quote quantity units must be interpreted for the specific contract.
- Labels are marked TOP_OF_BOOK_MARKOUT_PROXY, not confirmed fills. Queue position, full depth impact and actual execution are not reconstructed.

Current GOLD D1 schema has no settled funding-history dataset and the current quote/candle collector does not persist this endpoint. Therefore no real historical net-return labels can yet be generated; the label builder must fail closed until funding history and coverage are captured. Adding a funding table/capture path would require a separately approved D1 migration and Worker deployment. Neither was performed.
