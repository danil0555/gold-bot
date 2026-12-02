# Trader Skills adaptation and audit — 2026-12-02

## User authorization
The user authorized using Trader Skills both as the assistant's analysis method and as research-only modules in gold-bot.

## Upstream audit
- agiprolabs/claude-trading-skills, audited tree pinned to 981e1d736cdc02bdc1c55c74ec9224e956414706.
- Jakeschincariol/day-trader-skill, audited tree pinned to 3d0f4ef6986f4984b7c6bd46f7ff4f87744c3abd.
- Both upstream repositories identify MIT licensing. No upstream source code was copied or executed.
- AGIPro's regime detection, feature engineering, walk-forward, CEX microstructure, slippage and trade-journal methods map better to BingX futures.
- Jake's scanner, entry timer, time machine and risk manager are built around US equities, Yahoo/Nasdaq data and US market sessions. Only general methodology (closed-bar confirmation, replay, explicit risk gates) is portable without substantial adaptation.
- ChatGPT cannot install Claude's slash commands natively. The repo now contains an Agent-Skill-style analysis protocol that can be used as the project checklist.

## Repository audit
- Existing research tools already cover OHLCV research, market features, walk-forward folds/regimes, BingX WS/depth collection, microstructure event study, provenance-safe capture aggregation and holdout evaluation.
- Production main.py has signals, signal_events and market_candles.
- Current accepted-signal persistence is not a complete learning ledger: rejected candidates are not durably stored; signals.result has no verified writer; no verified SL/TP outcome writer exists; market_candles is pruned to the latest 1,500 rows per market/symbol/interval.
- Therefore a complete self-learning feedback loop still does not exist. The new exporter is a first, limited historical-signal audit adapter, not a complete candidate ledger.

## Initial safe integration
Draft PR #129: https://github.com/danil0555/gold-bot/pull/129

Branch: research/trader-skills-adaptation
Base: research/market-walkforward-regimes at 2c6df3c17e01ef0ed712e86248218f4baa27bc22
Latest exact head at checkpoint: 499fe9a49c888e68eb46b95a69b0a4b96f8a2355

Files:
- research/trader-skills/README.md — compatibility map and roadmap.
- research/trader-skills/SKILL.md — research-only crypto perpetual analysis workflow, usable as the assistant's checklist.
- scripts/trader_skills_signal_audit.py — explicit-path, read-only SQLite exporter for accepted signals, lifecycle events and hypothetical 1/5/15/60/240-minute markouts from later 1m candles.
- tests/test_trader_skills_signal_audit.py — tests for read-only behavior, missing-candle abstention, same-candle SL/TP ambiguity, no-overwrite and strict decision-minute exclusion.

Safety semantics:
- No production DB writes or schema migration.
- Signal entry is a hypothetical reference, not a confirmed fill.
- No fees, funding, spread, slippage, liquidation or portfolio allocation modeled.
- No missing-minute interpolation; labels are unavailable across gaps.
- Source DB and WAL are fingerprinted before/after; existing output is never overwritten.
- No exchange order, broker adapter, private endpoint, secret or deployment change.

## Validation / unresolved
- PR #129 latest exact-head workflow #46968045848 was pending at checkpoint on 499fe9a...; workflow explicitly includes the new test file. Earlier runs on older heads were cancelled or superseded; do not call tests passed until exact head completes.
- PR #128 exact-head validation #46940487665 passed on a355b0e...; PR remains draft/open and unmerged.
- PR #127 exact-head docs validation #46940740568 passed on bbd6348...; PR remains open.
- Capture #46935600634 remained in_progress, pinned to old research SHA 1afec153..., no artifacts at last check. Expected 4h finish ~01:06 Moscow on 2026-12-03; run metadata does not expose the requested symbols/duration.
- Production main remains e19e4bf... No production code, DB, strategy, risk, leverage, SL/TP, credentials, FadeHost or deployment changes.

## Next steps
1. Inspect PR #129 exact-head CI and correct any failures before further modules.
2. Review label time alignment and exporter output semantics; only use a copied, checkpointed DB when available.
3. Build the missing decision/rejection ledger as a separate research-only capture path, not by altering production schema.
4. Add empirical execution-cost calibration and expand regime/strategy comparisons on common samples.
5. Keep B frozen as control; research C/D/E and independent candidates without production promotion.


## Continuation 2026-12-03 00:30 Moscow

- PR #129 latest head: 62c4dd34541957f5efb8c03c1affb1206e0ad004. Exact-head CI for this latest commit not yet visible at checkpoint; run #46974747844 was still in progress on older head c7bcc2d... .
- Added scripts/trader_skills_scan_log_ledger.py and tests/test_trader_skills_scan_log_ledger.py. Parses actual bot scan events and preserves per-symbol rejections, accepts, duplicate/cooldown non-saves, unavailable skips and API/internal errors. It requires an explicit timezone for naive log timestamps, supports explicit offsets, rejects ambiguous/nonexistent DST local times, records incomplete scans and never writes to the source log.
- This is a partial log-derived candidate journal, not a complete decision ledger: no full feature vectors, no synthesized missing events and no actual fills/outcomes.
- First signal audit adapter now uses complete future 1m bars and stores actual elapsed seconds, validates SQL columns and OHLC values, and has LONG/SHORT and no-lookahead tests.
- Production-vs-research main.py divergence documented: production e19e4bf... / 10% risk vs research base 2c6df3c... / 2% risk. Future replay must pin production source. Production remains unchanged.
- 4h capture #46935600634 expected to finish around 01:05:54 Moscow; still no artifact at last check.


## Continuation 2026-12-03 00:38 Moscow

- Added third adapter scripts/trader_skills_cex_cost_profile.py and tests/test_trader_skills_cex_cost_profile.py. It reads existing microstructure collector SQLite DB read-only and reports spread/depth percentiles, gaps, sample coverage, displayed top-5/top-20 depth and notional-to-depth ratios. Optional verified taker fee creates a spread-plus-fee proxy; no impact, fill or actual slippage claim.
- Updated microstructure-capture.yml to run this profile after capture and upload a separate artifact. Optional taker fee input defaults blank; existing event study retains fixed 12 bps scenario, which is not an empirically measured cost.
- PR #129 latest head 925cd02498d907b7ec4713d8e75d07ea5fcc27d6. Exact-head run #46976217879: compile/runtime safe defaults/deterministic tests/EVAA tests pass so far; long read-only 180d spot-perpetual backtest was still running. Entire run not yet complete.
- Previous one-test failure on explicit-offset timestamp without timezone was fixed; later exact-head deterministic test step passed.
- Three research-only adapters now in PR: signal outcome markouts, scan-log partial candidate/rejection journal, CEX spread/depth profile. Production remains untouched.


## Continuation 2026-12-03 — latest checkpoint

- PR #127 docs-only merge completed at main SHA f636e433f6e9e57404f7c6e3ea5effdc9df5dfc7; production main.py blob unchanged.
- PR #129 latest head 1c187f96ff36732a05d4653269b702f5bf33a41c includes three research-only adapters and a capture workflow integration for CEX spread/depth profiling.
- Exact-head run #46976515009: compile, runtime safe-default import, deterministic tests, EVAA tests and public BingX spot/perpetual smoke passed; long 180d spot-perpetual backtest remained in progress.
- Latest adapter changes include OHLC open/range validation. Earlier explicit-offset timestamp test failure was fixed; latest exact-head test step passed.
- 4h capture #46935600634 expected to complete around 01:05:54 Moscow; still running/no artifact at last check.


## Exact-head CI result — 2026-12-03 00:43 Moscow

PR #129 exact-head run #46976515009 passed on 1c187f96ff36732a05d4653269b702f5bf33a41c:
- 111 deterministic strategy/research tests passed, including all three Trader Skills adapter suites.
- 5 EVAA source-audit helper tests passed.
- Runtime import/safe-default checks passed.
- Read-only BingX spot/perpetual smoke scan passed.
- 180-day read-only spot/perpetual historical backtest stage completed successfully.
- Optional 7d backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure capture/event-study and walk-forward stages were skipped by workflow conditions. No report artifact returned for the 180d backtest in this run, so no profitability conclusion is claimed.
PR #129 remains draft pending artifact-level review of the 4h microstructure capture and CEX profile.
