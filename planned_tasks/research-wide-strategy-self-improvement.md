# Research-wide strategy discovery and evidence-gated self-improvement

Updated: 2026-12-04

## Objective
Develop a research-only system that can discover and compare strategies across the full market/strategy space, learn from the outcomes of the bot's own decisions, and produce reproducible evidence for human-reviewed promotion. Do not constrain research to Strategy B, and do not imply that self-learning is already implemented.

## Current verified status
- Production Strategy B remains the baseline; C/D/E/addons are disabled by default.
- Microstructure collection, event-study, provenance-safe multi-capture aggregation and chronological holdout tooling exist on research/market-walkforward-regimes.
- Multi-capture aggregation has not yet been run on real multi-day captures.
- 180-day walk-forward results did not approve any candidate model for production; the best cited 24h HGB result had PF 0.8732 and mean net return -0.16013% at 12 bps.
- There is no verified automated loop that records every live decision/outcome, attributes bot errors, learns weights and safely improves production.

## Trader Skills compatibility audit — 2026-12-02

- [x] Audit AGIPro Claude Trading Skills (tree pin 981e1d736cdc02bdc1c55c74ec9224e956414706) and Jake Schincariol day-trader-skill (tree pin 3d0f4ef6986f4984b7c6bd46f7ff4f87744c3abd); both identify MIT licensing. No upstream code copied or executed.
- [x] Map reusable methods against existing scripts. Regime detection, feature engineering, walk-forward, CEX microstructure and trade-journal concepts map to existing or planned research components. Avoid duplicate scanners/backtest engines.
- [x] Create draft PR #129 with a project-local research workflow and a read-only accepted-signal markout exporter.
- [x] Validate PR #129 exact-head run #46976515009 on head `1c187f96ff36732a05d4653269b702f5bf33a41c`; 111 deterministic tests, 5 EVAA tests, safe defaults, public BingX spot/perpetual smoke and 180d spot-perpetual backtest stage passed. Optional research stages were skipped; no profitability conclusion is justified.
- [x] Add a partial read-only scan-log candidate journal in PR #129; it parses B_REJECT/B_ACCEPT/B_NOT_SAVED and operational outcomes with explicit timezone handling.
- [x] Define the research-only immutable decision/rejection ledger contract in PR #133; merged to `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc` after exact-head CI #46989948525 passed. This is a design specification only, not implementation. The SQLite exporter and log parser in PR #129 remain partial inputs and must not be mistaken for a complete ledger.
- [x] Add fixture-level contract tests and offline structural validator for the Decision Ledger v1 contract; PR #135 merged research-only at `b223fe0e15e3614325b38ce96d3aa2f388443b30` after exact-head CI #47208082707 passed (141 deterministic tests + 5 EVAA tests). The validator is not a production event writer or proof of authentic events.
- [x] Merge read-only partial-ledger bundle merger PR #138 into research at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`. Exact-head push CI #47209697798 and PR CI #47209894566 passed (148 deterministic tests + 5 EVAA tests, BingX smoke and 180d spot-perpetual backtest stage). The merger preserves scan-log and signal-markout streams separately with hashes/stable keys and does not infer a join. It is not a complete ledger or self-learning system. PR #137 was closed unmerged due to a stale base.
- [x] Add a read-only descriptive CEX spread/depth profile and optional explicitly configured spread-plus-fee proxy in PR #129; capture workflow uploads it as a separate artifact.
- [ ] Add empirical execution-cost calibration beyond aggregated spread/depth (full order-book price levels, fill/latency/impact and funding cashflows) and strategy/regime comparisons after the ledger and data coverage are reliable.

## Prioritized implementation plan

### P0 — finish trustworthy data foundation
- [x] Complete and inspect one four-hour read-only BingX microstructure capture: run #46935600634; artifact #15660041942 and event-study artifact #15659428745. One UTC date only; not sufficient for the four-date coverage gate.
- [ ] Validate DB integrity, schema, per-symbol minute coverage, depth/trade coverage, timestamp alignment, collector events and gaps. Draft PR #128 adds a read-only legacy-schema audit and a JSON artifact step for subsequent captures; tests are authored but exact-head CI is not yet verified.
- [ ] Repeat bounded historicalTrades cursor probe on a second symbol/time window; do not design REST/WS backfill from one sample.
- [ ] Collect at least three additional qualifying UTC-day captures (same seven symbols, varied UTC windows) to reach the existing minimum of four common qualifying UTC dates per symbol; then run the provenance-safe merger and inspect holdout/event-study outputs. Dispatch remains manual.
- [ ] Review older capture-v2/data-quality/pre-move discovery branches selectively. They contain potentially reusable research tools but are 92 commits behind main and have runtime/workflow divergence; do not merge wholesale.
- [ ] Add/verify historical universe membership and delisted-contract coverage where sources permit.

### P1 — build the decision and outcome ledger (research-only first)
- [x] Audit existing signal persistence/audit tables and rejection diagnostics in current main.py (read-only source review, 2026-12-02). Findings are documented below.
- [ ] Define immutable decision snapshots for every evaluated candidate: symbol, timestamp, direction, strategy/version, input candle IDs/timestamps, features, scores, rejection reasons, entry/SL/TP assumptions and data-quality flags. Production instrumentation remains unimplemented and requires separate explicit approval. The validator and partial-ledger merger only process supplied files; they do not capture every live candidate.
- [ ] Record accepted and rejected candidates so missed opportunities can be evaluated without hindsight leaking into decisions.
- [ ] Define forward outcome labels at fixed horizons with closed-candle/no-lookahead rules; preserve the original decision-time feature snapshot.
- [ ] Separate prediction/setup errors from execution errors, spread/slippage/funding/fees and unavailable/missing data.

### Existing persistence audit findings (2026-12-02)

- The production SQLite schema has signals, signal_events and market_candles.
- signals stores accepted, non-cancelled candidates only. save_signal() returns without persistence for CANCELLED candidates, setup_key duplicates and cooldown rejections.
- scan_market() accumulates rejected candidate reasons and stages in system_status and runtime logs; these are not written to a durable candidate ledger.
- signal_events currently records signal creation and TTL expiry. No call site for log_signal_event() beyond its definition was found; no verified SL/TP/outcome event writer was found.
- signals.result exists as a column, but no UPDATE/write to result was found in current main.py. Do not treat it as populated outcome history.
- market_candles persists REST candles, but save_closed_candles() prunes each market/symbol/interval to the latest 1,500 rows. It is not a durable 180-day decision-time feature archive.
- Therefore current persistence is insufficient for the planned self-improvement loop. The next design should add a separate research-only immutable decision/candidate ledger, including rejected candidates, without changing production schema or duplicating the existing accepted-signal records blindly. Link accepted signals by stable ID where possible; preserve original decision-time inputs and reason codes. Outcome labels must be generated later at fixed horizons with no-lookahead rules.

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


## Decision Ledger contract progress — 2026-12-03
- Production source audit re-confirmed: accepted non-cancelled signals are persisted; duplicate/cooldown suppressions and rejected candidates are not represented by a complete durable candidate ledger. Runtime log records are partial and omit decision-time feature vectors.
- PR #133 proposes a research-only contract at `research/decision-ledger/README.md`: append-only events, scan/decision identities, exact point-in-time feature/candle provenance, explicit incomplete states, separate decision/persistence/delivery lifecycle, no-lookahead outcome labels, integrity checks and human-reviewed promotion gates.
- PR #133 does not implement instrumentation, database changes or production behavior. After exact-head CI and review, next work is fixture-level contract tests and an offline importer for the two existing read-only adapters. Production instrumentation/storage requires separate explicit approval and a backup/integrity/FK review.


## Decision Ledger validator — 2026-12-03
- [x] Define immutable event contract in PR #133; merged research-only at `5f474ab301ba06183b11ea0a5e8b89521855a4fc` after exact-head CI #46989948525 passed.
- [x] Validate and merge PR #135: offline JSONL structural/lifecycle validator, no-lookahead provenance checks, fixture tests and CI integration. Merged research-only at `b223fe0e15e3614325b38ce96d3aa2f388443b30`; exact-head CI #47208082707 passed on `7cc4685ef07e83ae943106982216319d1d043f2a` (141 deterministic tests + 5 EVAA tests).
- [ ] After validator merge, add a read-only offline importer that combines existing partial scan-log and accepted-signal markout artifacts without falsely presenting them as complete coverage.
- [ ] Production candidate instrumentation, persistence or DB migration requires a separate explicit authorization and reviewed backup/integrity/FK/rollback plan.


### 2026-12-08 — scan-cap fairness and DB backup guard audit
- [ ] Quantify Strategy B fixed-order selection bias caused by the B-only scan stopping after the first three persisted signals. Compare first-three vs full-universe ranking offline with frozen B rules; include REST/API load, cycle latency, rate-limit failures and memory. Do not remove the cap or change production behavior until operational safety and selection impact are measured.
- [ ] Add isolated regression tests for `backup_and_verify_db()` source `integrity_check` failure and `foreign_key_check` violations. Before making startup fail-closed, obtain a fresh actual FadeHost DB backup and verify both PRAGMAs, exact schema and restore procedure; no production DB guard change until that evidence is clean.
- [x] Reconfirmed production CI already executes signal/audit atomicity, Strategy B quality/REST/reversal, WebSocket reconnect and replay tests; no duplicate test addition needed.
