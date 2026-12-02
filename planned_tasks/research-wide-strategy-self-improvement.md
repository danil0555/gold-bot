# Research-wide strategy discovery and evidence-gated self-improvement

Updated: 2026-12-02

## Objective
Develop a research-only system that can discover and compare strategies across the full market/strategy space, learn from the outcomes of the bot's own decisions, and produce reproducible evidence for human-reviewed promotion. Do not constrain research to Strategy B, and do not imply that self-learning is already implemented.

## Current verified status
- Production Strategy B remains the baseline; C/D/E/addons are disabled by default.
- Microstructure collection, event-study, provenance-safe multi-capture aggregation and chronological holdout tooling exist on research/market-walkforward-regimes.
- Multi-capture aggregation has not yet been run on real multi-day captures.
- 180-day walk-forward results did not approve any candidate model for production; the best cited 24h HGB result had PF 0.8732 and mean net return -0.16013% at 12 bps.
- There is no verified automated loop that records every live decision/outcome, attributes bot errors, learns weights and safely improves production.

## Prioritized implementation plan

### P0 — finish trustworthy data foundation
- [x] Start one 4h read-only BTC/ETH/SOL capture: run #46935600634 is in progress on the pinned legacy research commit; inspect its artifacts after completion. API metadata does not independently expose the dispatched input values.
- [ ] Validate DB integrity, schema, per-symbol minute coverage, depth/trade coverage, timestamp alignment, collector events and gaps. Draft PR #128 adds a read-only legacy-schema audit and a JSON artifact step for subsequent captures; tests are authored but exact-head CI is not yet verified.
- [ ] Repeat bounded historicalTrades cursor probe on a second symbol/time window; do not design REST/WS backfill from one sample.
- [ ] Collect separate UTC-day captures until the existing minimum coverage gate is met; run the provenance-safe multi-capture merger and inspect the holdout/event-study outputs.
- [ ] Review older capture-v2/data-quality/pre-move discovery branches selectively. They contain potentially reusable research tools but are 92 commits behind main and have runtime/workflow divergence; do not merge wholesale.
- [ ] Add/verify historical universe membership and delisted-contract coverage where sources permit.

### P1 — build the decision and outcome ledger (research-only first)
- [ ] Audit existing signal persistence/audit tables and available rejection diagnostics before adding schema or duplicating data.
- [ ] Define immutable decision snapshots for every evaluated candidate: symbol, timestamp, direction, strategy/version, input candle IDs/timestamps, features, scores, rejection reasons, entry/SL/TP assumptions and data-quality flags.
- [ ] Record accepted and rejected candidates so missed opportunities can be evaluated without hindsight leaking into decisions.
- [ ] Define forward outcome labels at fixed horizons with closed-candle/no-lookahead rules; preserve the original decision-time feature snapshot.
- [ ] Separate prediction/setup errors from execution errors, spread/slippage/funding/fees and unavailable/missing data.

### P2 — strategy discovery across the full candidate set
- [ ] Freeze a reproducible Strategy B baseline and compare it with B ablations/variants, C/D/E hypotheses, existing addons and new rule-based/statistical/ML candidates.
- [ ] Test LONG and SHORT symmetrically; evaluate trend, range, volatility, liquidity, funding and other supportable regimes and multiple holding horizons.
- [ ] Use identical time boundaries, universe rules, features and realistic costs for fair comparisons.
- [ ] Report per-fold, per-symbol and per-regime sample counts, net returns, PF, drawdown, turnover, tail concentration, confidence/uncertainty and failure modes.
- [ ] Prevent survivorship bias, look-ahead leakage, overlapping-label leakage, repeated tuning on the holdout and overfit to extreme symbols/events.

### P3 — error attribution and shadow/champion-challenger
- [ ] Classify false positives, missed moves, early/late entries, stop/target geometry failures, regime mismatch, stale/invalid market data and execution-cost overruns.
- [ ] Run candidates in shadow mode without changing user-facing signals or placing orders.
- [ ] Compare candidate vs frozen B on purged chronological walk-forward folds and a final untouched holdout; include cost sensitivity and market-regime stress tests.
- [ ] Retain a versioned experiment registry with dataset provenance, code SHA, parameters, split boundaries, metrics and GO/NO-GO decision.

### P4 — automate the research pipeline
- [ ] Reuse existing collectors, scripts and workflows; inspect before creating duplicates.
- [ ] Where safe, chain GitHub Actions on successful artifact completion: schema/coverage validation -> aggregation -> event study -> walk-forward/holdout -> cost sensitivity -> concise report/artifacts.
- [ ] Make workflows idempotent, bounded, read-only and explicit about skipped stages; never claim skipped stages ran.
- [ ] Reduce user work to a single manual workflow_dispatch only where current integrations cannot start it; accept the run URL instead of ZIP/screenshots/pasted logs.
- [ ] Add scheduled collection only after resource/retention limits, symbol scope and cadence are reviewed; do not create uncontrolled Actions usage.

## Promotion gate
No candidate is promoted to production solely because it wins a backtest, has a high setup score, or performs well on recent data. Require independent sample sufficiency, realistic net-of-cost performance, regime robustness, stable walk-forward/holdout, uncertainty assessment, reproducible tests and explicit user approval. Production Strategy B, risk, leverage, SL/TP, database, deployment and real-order settings remain unchanged until separately authorized.
