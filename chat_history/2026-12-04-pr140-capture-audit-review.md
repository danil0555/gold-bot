# 2026-12-04 — PR #140 capture audit review and hardening

## Verified state
- PR #140: https://github.com/danil0555/gold-bot/pull/140, open Draft, research-only branch `research/legacy-capture-quality-audit-v2`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`.
- Latest head after funding-warning fix: `a79c051c0693007279275e1dcdc11dc33e31f484`; source fix commit `c644db63576d829b39834a033d4afdeebc82cdeb`; test commit/latest head `a79c051...`.
- Audit validates SQLite integrity/FKs, required schema (including `collector_events.id`), candle/feature alignment and gaps, duplicate rows, trade/depth coverage, derivatives OI/funding coverage and polling gaps, WebSocket ACK current state/history, reconnects and derivatives polling errors. It runs read-only and uploads a separate JSON artifact after manual capture.
- Code review found and fixed two issues: required schema now explicitly checks the `collector_events.id` ordering key; funding partial-coverage warnings now report `funding_non_null` rather than total snapshot count. Regression tests cover missing `id` and exact funding warning counts. ACK parser regex escaping was also corrected and verified against source.
- Exact-head CI #1060 / `47390749788` passed on `29f6847...`: 159 deterministic research tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest passed. Conditional EVAA historical audit, 7d backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and walk-forward were skipped. This does not establish strategy edge.
- Latest exact-head push CI #1063 / `47416986700` is running on `a79c051...`; compile passed and dependency installation was in progress at last check. Prior #1060 does not validate the funding fix.
- PR #140 has no submitted reviews or inline threads. Keep Draft; no merge until #1063 passes and final diff review is complete.

## Important config discrepancy
- Production GitHub `main` is `d3108b63cf8e99f46282dca93288198654487f54`; its `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3` sets `RISK_PERCENT=10.0`.
- Research base `research/market-walkforward-regimes` `main.py` blob `c9583c3d9857d544e3898e8444fe061f07d3435d` sets `RISK_PERCENT=2.0`. CI #1060 checks 2% on the research branch; docs PR CI #1061 checks 10% on main and passed all 169 grouped deterministic test cases.
- This is repository-code evidence only; FadeHost deployed SHA remains unverified. No deploy/restart/risk change made.

## Safety and next actions
- No production code/DB/schema/secrets/Strategy B/add-on/risk/leverage/SL/TP/FadeHost/deployment changes.
- No manual capture was started; workflow-dispatch action is unavailable in this session. Existing four-hour capture remains one UTC date, below the four-date aggregation gate.
- Next: verify #1063 against exact head `a79c051...`; refresh and validate this documentation PR; then continue Decision Ledger as research-only design/prototype. Production instrumentation remains separately gated by explicit approval and backup/atomicity/rollback review.

## Decision Ledger storage design follow-up
- Read-only review of production `main.py` confirms rejected-candidate features are not available at the `scan_market()` wrapper: `analyze_market_symbol()` exposes stage/reason only, while most indicator/filter calculations occur inside `build_signal_b()`. `B_ACCEPT` is logged after persistence; `B_NOT_SAVED` is a separate duplicate/cooldown outcome.
- Draft PR #142 adds `research/decision-ledger/WRITER_STORAGE_DESIGN.md`, a research-only proposal for an append-only SQLite sidecar, JSONL export, exact capture boundary, failure/reconciliation policy, shadow non-interference and test plan. No writer implementation or production instrumentation.
- PR #142 head `6c71734da16760eecdd0c8c7bbaa5b30ffa0f04c`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`; keep Draft pending exact-head CI/review.
- Read both current `planned_tasks/` files: WS completeness and signal-delivery outbox remain distinct unfinished work. Outbox still requires a decision on `user_settings.notifications` and verified production DB backup/integrity/FK evidence.
- No production code/DB/schema/risk/strategy/deployment changes.

## 2026-12-05 — follow-up CI and SQLite append-only hardening
- PR #141 latest known exact-head CI #1069 passed on `b6eac16...`; 169 deterministic tests across ten groups, production-main safe defaults 10% risk/5x leverage, add-ons and real orders off. Optional live diagnostics/replays/backtests skipped.
- PR #142 exact-head CI #1067 passed on original design head `6c71734...`: 148 deterministic tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest; optional 7d/futures/cross-sectional/BingX-only/microstructure/event-study/walk-forward skipped.
- SQLite review identified `INSERT OR REPLACE` trigger bypass risk when recursive triggers are off. Updated PR #142 design at `7e35ef6de0dd7eeb07f631bfc586e41dd12171d0`: require `PRAGMA recursive_triggers=ON` per connection, plain INSERT only, reject all conflict/replace modes, and add corresponding test requirements. New exact-head CI pending; this is design only, no writer or runtime integration.
- PR #142 remains Draft; no reviews. No production changes or FadeHost deployment. Deployed SHA remains unknown.


## 2026-12-05 00:18 Moscow — exact-head verification
- PR #140 latest head `a79c051c0693007279275e1dcdc11dc33e31f484`: exact-head push CI #1063 / run `47416986700` passed. PR remains Draft and unmerged.
- PR #141 latest head `af7ad38ceff38836f23b58a15f319fac66932c84`: exact-head pull_request CI #1072 / run `47424608428` passed. Compile/import, safe-default and deterministic regression groups passed; optional live diagnostics/replays/backtests skipped. PR remains Draft and unmerged.
- PR #142 latest head `9b0d47925fa82aa23d103dd650e167fa511242a3`: exact-head pull_request CI #1073 / run `47424684093` passed on merge ref `c9329a472b1a824fa61c380f2c1e4c61522003c2`. Passed 148 deterministic research tests, 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest. Optional EVAA historical audit, 7d/futures/cross-sectional/BingX-only/microstructure/event-study/walk-forward stages skipped. Earlier #1070 on intermediate head was cancelled and superseded.
- PR #142 design diff reviewed: the SQLite `INSERT OR REPLACE` trigger-bypass risk is addressed in the specification via `recursive_triggers=ON`, plain INSERT only, conflict rejection, scan-level partial uniqueness and atomic no-clobber JSONL export. This is still a design document, not a writer implementation.
- All three PRs remain Draft/unmerged; no reviews or inline threads found. PR #142 is mergeable. No production runtime/DB/config/deployment changes. FadeHost deployed SHA remains unverified.
- Next bounded step: create a separate research-only writer prototype branch and test it independently; do not add production hooks or alter Strategy B. Three additional qualifying UTC capture dates are still needed; none started in this session.


## 2026-12-05 01:10 Moscow — isolated writer prototype
- Draft PR #143 created on `research/decision-ledger-writer-prototype`; current head `dbda8ed65819a71aaf68f8a353e3098af45c6baf`.
- Writer stores only caller-supplied event envelopes in a separate SQLite sidecar; append-only triggers, per-connection recursive triggers, schema checks, contiguous decision sequences, canonical payload hashes, integrity verification and atomic no-overwrite JSONL export.
- The writer reuses `decision_ledger_validate.validate_events` on affected scan history before commit. This allows structurally valid but incomplete in-progress scans while rejecting invalid lifecycle order, malformed point-in-time snapshots and post-`scan_finished` events.
- Initial CI #1076 on old head failed three tests; all three issues were corrected. Intermediate CI #1084 passed the deterministic test group on `7563114...`; later commits added transaction rollback and full scan-contract validation. Current head has not yet been tested by CI.
- No production instrumentation, database, Strategy B, risk, leverage, deployment or trading changes. Keep PR #143 Draft.


### CI status correction — 2026-12-05 01:13 Moscow
- CI #1084 (`47435868346`) on intermediate writer head `7563114...` ended `cancelled` after the deterministic strategy/research test group had passed; the EVAA helper step did not complete. CI #1083 was also cancelled. Current PR #143 head remains `dbda8ed65819a71aaf68f8a353e3098af45c6baf`; no workflow run is associated with that exact head. Do not describe the current writer as CI-validated.


## 2026-12-05 01:32 Moscow — Decision Ledger writer CI and chart mockup
- PR #143 exact-head CI #1092 (`47436419158`) ran on `dbda8ed65819a71aaf68f8a353e3098af45c6baf`: compile/import and safe defaults passed; deterministic suite had 175 passed and one failed because the test expected the word `contract` while the strict JSON guard correctly rejected `Infinity` earlier with `non-finite number`. All optional research/live stages were skipped.
- Fixed only the test expectation in commit `d5524671bbc84dfc4699782ad7514c97b970bca1`: assert the strict non-finite JSON rejection and retain the rollback assertion. Writer implementation and production code were not weakened or changed.
- Exact-head push CI #1093 (`47438900652`) passed on `d5524671bbc84dfc4699782ad7514c97b970bca1`: Python compile, import/safe-default check, 176 deterministic strategy/research tests, and 5 EVAA helper regression tests. All optional/live/research stages (EVAA historical audit, BingX smoke/backtests, futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward) were skipped. This validates the tested code paths, not profitability or production integration.
- PR #143 remains Draft/unmerged. The writer is still isolated research-only SQLite sidecar code; no production hooks, DB/schema, Strategy B, risk/leverage/SL/TP, credentials, FadeHost or deployment changed. Production deployment SHA remains unverified.
- Generated an illustrative multi-panel chart mockup (candles, EMA20/50, example entry/SL/TP, RSI14 and ADX14). It uses synthetic prices and must never be represented as actual bot analysis or live BingX data. A real chart requires real OHLCV and the bot's decision-time feature/signal records.
- Next: continue static review of PR #143 atomicity/export/lifecycle paths; then verify the updated docs PR #141 exact-head CI. Do not merge any draft PR without final review and user authorization.


## Follow-up — exact-head docs CI and Strategy B instrumentation seam — 2026-12-05
- Re-fetched PR #141 and its exact-head pull_request workflow association. PR #141 remains open Draft/unmerged on head `ec6c720726315ce288cd69740f4d18f23446d2c5`; exact-head Python validation run `47506860298` completed successfully: https://github.com/danil0555/gold-bot/actions/runs/47506860298. This is newer than the earlier #1116 checkpoint. No production/deployment change.
- Re-fetched PR #143: remains open Draft, mergeable, head `df4f0bbb7afb47b6ea604dee983cde08a1b229bc`. Exact-head push CI #1109 (`47453963753`) remains successful with 181 deterministic tests + 5 EVAA tests; conditional live/history research stages were skipped. The writer remains isolated research-sidecar code, not connected to `main.py` or the production DB.
- Re-inspected production `main.py` on GitHub `main` (SHA `d3108b63cf8e99f46282dca93288198654487f54`, blob `f7146677f4f59ef624c396e13453cca9236af3a3`). `scan_market()` receives only the final signal or a narrow `diagnostics` map and logs `B_REJECT`, `B_ACCEPT`, or `B_NOT_SAVED`; it cannot reconstruct the full rejected-candidate feature state.
- Exact Strategy B decision boundary is `build_signal_b()` (source lines 1107–1312 in this revision). It computes enriched 1m/5m/15m/1h/4h frames, regime, ATR/ADX, extension, directional checks, BOS/sweep, VWAP, volume, score, SL/TP, spread/cost estimates, gross/net RR and quality score. Current `reject(reason)` records only `reason` and `stage` in the optional diagnostics dictionary; it returns no candidate snapshot. Accepted candidates return a dictionary with selected fields, but not a full normalized per-timeframe point-in-time feature snapshot.
- Recommended future instrumentation seam (design only; no code changed): construct a pure local decision snapshot from already-computed scalar values immediately before each reject/return, and send it through an optional research-only observer/callback whose absence has zero effect. Avoid recomputing indicators or making extra exchange/DB calls. Prefer a small immutable snapshot schema with scan_id, symbol, strategy/version, decision timestamp, candle close timestamps/closed status per timeframe, feature values, directional check booleans, gate/rejection code, candidate side/levels/cost assumptions when available, and provenance. Ensure rejected early-stage data failures are separately recorded as data-quality events, not strategy rejections.
- Important refinement: a callback invoked from `reject()` alone is insufficient for complete features unless the relevant values have already been computed; the implementation should snapshot progressively or use a structured gate-evaluation object. Do not duplicate indicator calculations. A single mutable diagnostics dict is not enough to prove a complete decision-time snapshot. Also distinguish analysis-pass candidates later rejected by live quote/enrichment from builder-level rejects and persistence suppression (`B_NOT_SAVED`).
- Non-interference requirements before any production integration: baseline-vs-instrumented golden fixtures must produce byte-for-byte equivalent Strategy B outputs and identical gate/rejection ordering; callback absent/present must not change exchange call counts, save/delivery order, signal IDs, or scan outcomes; observer exceptions must be isolated and surfaced as research-write failures without altering signal decision; benchmark p50/p95 scan latency and memory; no synchronous slow disk I/O in the hot path. A bounded queue/out-of-process writer may reduce latency but introduces queue-full/drop/reconciliation semantics that must be explicitly tested and reported.
- Production main remains unchanged; no production DB/schema, risk, leverage, add-ons, SL/TP, credentials, FadeHost or deployment touched. FadeHost deployed SHA remains unverified. No production Decision Ledger or autonomous learning loop exists yet.
- Next: if/when explicitly approved, build a separate instrumentation prototype and prove non-interference on fixtures before any production hook; keep PRs #140–#143 Draft until review and explicit merge authorization.
