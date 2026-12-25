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
