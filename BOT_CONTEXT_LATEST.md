# Latest project checkpoint — 2026-12-04

## Verified GitHub state — 2026-12-04

- Production GitHub main is `d3108b63cf8e99f46282dca93288198654487f54` (latest commit verified 2026-12-04). Production `main.py` blob is `f7146677f4f59ef624c396e13453cca9236af3a3`. Last known FadeHost SHA is historical and not reverified; no deployment/restart was performed.
- Research base `research/market-walkforward-regimes` now includes PR #138 at squash merge commit `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`, after PR #135 validator merge at `b223fe0e15e3614325b38ce96d3aa2f388443b30`. Both are research-only; neither changed production.
- PR #135 exact-head CI #47208082707 passed on `7cc4685ef07e83ae943106982216319d1d043f2a`: 141 deterministic tests + 5 EVAA tests; optional live research stages skipped.
- PR #138 exact-head push CI #47209697798 and PR CI #47209894566 passed on `6896dcee6e2e268df513803a1512ed3d2cc54e22`: 148 deterministic tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage.
- The 180-day spot-perpetual backtest reported 99.93% data coverage and 13 closed trades total: ADA 10, LINK 2, LTC 1; BTC/ETH/SOL/XRP/DOGE had zero. All 13 net trades were positive, but the sample is too small to infer an edge and profit factor is undefined because there were no losses. Model assumptions included 1h basis entry 0.45%, target 0.05%, spot fee 0.10%, swap fee 0.05%, synthetic slippage 0.02% per fill and no historical order book. This is a separate basis-arbitrage research stage, not the core futures-scalping Strategy B.
- Validator `scripts/decision_ledger_validate.py` is offline structural validation only. It rejects duplicate JSON keys/non-standard NaN/Infinity, malformed schema and IDs, invalid event ordering, incomplete scan lifecycles, missing feature provenance, non-UTC timestamps and look-ahead candle/feature inputs. It does not collect production events, prove source authenticity, model fills or establish strategy edge.
- PR #137 was closed unmerged because its branch diverged from the updated research base. Its replacement PR #138 merged successfully; the importer preserves scan-log and signal-markout streams separately with SHA-256 provenance and stable source keys, and deliberately does not infer a scan-to-signal join.
- PR #139 is the documentation-only follow-up against main. It updates canonical context, index, summary and roadmap to record PR #138 and its evidence. Exact-head CI is pending; do not merge until it passes.
- No production code, DB/schema, Strategy B parameters, C/D/E activation, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. Real order placement remains disabled.

## Four-hour BingX capture — run #46935600634
- Completed successfully on research commit `1afec1539267147bfb11c156f9ff225460e3cb33`.
- Capture artifact ID `15660041942`; event-study artifact ID `15659428745`. Raw SQLite SHA-256: `b4b9cd1d51853a6c6f83849203d99826ef7c2e8f388a8b17e795e5e959e02d84`.
- 7 symbols: BTC, ETH, SOL, XRP, ADA, DOGE, LINK. Database: 1,687 closed candles (241 per symbol), 1,680 feature rows, 3,360 derivatives snapshots, 29 collector events. Feature/depth coverage 99.59% per symbol; 240 minute features per symbol; no missing minute intervals between first and last candle. The first closed candle per symbol had no paired feature row.
- Collector stores spread in bps as `(best_ask-best_bid)/mid*10,000`; depth fields are aggregated average USDT value across top 5/top 20 levels. They are descriptive aggregates, not full price-level books.
- Read-only CEX profile from PR #129 was run against the downloaded capture DB with no fee assumption. Median observed spread (bps): BTC 0.0168, ETH 0.0599, XRP 1.0679, LINK 1.1169, SOL 1.2024, DOGE 1.7014, ADA 6.8178. Median displayed top-5 depth (USDT, approximate): BTC 1.78m, ETH 1.33m, XRP 2.03m, LINK 0.325m, SOL 2.74m, DOGE 1.16m, ADA 4.38m. These values require repeated-window validation; they are not executable-cost or fill estimates.
- No taker fee was supplied because a verified account-specific fee was unavailable. No fee-inclusive cost proxy was calculated. No market impact, latency, partial fills, funding cashflows or stop execution are modeled.
- Event study used fixed 12 bps round-trip cost. Four exploratory event hypotheses (sell absorption LONG, buy absorption SHORT, bid support LONG, OI expansion sell pressure SHORT); all reported net mean returns were negative at 1m/5m/15m. Every horizon had only one independent 24h cluster, so inferential status was `insufficient_independent_clusters`. This is a pipeline/data-quality result, not a strategy rejection proof or trading instruction.
- The capture spans about four hours and one short market window. It cannot establish regime robustness or a durable edge. Require multiple independent capture windows/days and untouched regime holdout.

## Next research priorities
1. Run multiple independent 2.5–4.5h captures across different UTC windows/days and, if possible, market regimes; merge with provenance-safe multi-capture tooling.
2. Re-run coverage, spread/depth and event-study reports on merged captures; verify cross-window spread/depth stability and independent event clusters.
3. Build the complete immutable decision ledger with decision-time feature snapshots. Existing signal markout exporter and scan-log parser remain partial inputs.
4. Extend empirical cost work only when full price-level depth, latency/fill evidence, verified fees and funding cashflows are available.
5. Compare B (frozen control), C/D/E hypotheses and new candidates on identical point-in-time samples, costs and purged walk-forward/untouched holdout. No auto-promotion.

## Safety and deployment
- Strategy B remains frozen in production; C/D/E/add-ons disabled by default; real order placement disabled; manual-only signals.
- No production code, DB/schema, secrets, risk, leverage, SL/TP, FadeHost or deployment changes in this checkpoint.
- Last known deployed FadeHost SHA is historical and not reverified here. Never infer deployment from a GitHub merge; user must verify Console SHA. No redeploy was performed.

## Resume protocol
At the next bot continuation, restore `BOT_CONTEXT.md`, this file, `chat_history/INDEX.md`, the latest session summary and `planned_tasks/`; then recheck current GitHub PRs, branch heads, exact-head CI, capture artifacts and deployment evidence. Treat facts above as a checkpoint, not a substitute for live verification.


## Follow-up verification — 2026-12-03 01:17 Moscow
- PR #131 (docs-only capture archive) merged into main at `c30c2f3cf4037e4cebffcbb85e87e11a1421feda`; exact-head Python validation run #46983312389 completed successfully. Compile/import, safe-default checks, all deterministic strategy/reliability/API/scan/position/audit/Strategy B/WebSocket/historicalTrades/replay/early-reversal tests passed. Conditional 7d diagnostics, BCH replay and 7d backtest were skipped; no live data research stage was run.
- PR #131 changed only `BOT_CONTEXT_LATEST.md` and the dated capture summary. No production code or runtime change.
- The current ChatGPT GitHub integration exposes run inspection/artifact download but no workflow-dispatch action. Therefore another capture cannot be launched through this session. A second independent capture must be manually dispatched by the user; use 2.5–4.5 hours and preferably a different UTC window. The existing aggregate workflow requires at least two successful capture run IDs and at least four qualifying UTC-day clusters per symbol, so two short runs alone may still fail its coverage gate.
- Repository contains no `planned_tasks/ROADMAP.md` at current main; do not assume that path exists. Continuity index and latest supplement are the maintained current references.


## Follow-up verification and decision-ledger design — 2026-12-03 01:56 Moscow
- PR #132 (docs-only continuity/index checkpoint) passed exact-head syntax check #46986695512 on head `36c59e200f0435b1a77ebfe78fb8598f103bd95d` and was squash-merged into `main` at `2f73d56a750ced6cf744b6db7f9871a4528b353c`. Changed files: `BOT_CONTEXT_LATEST.md`, `chat_history/INDEX.md`. This was a syntax check, not a full production Python test suite.
- Re-read canonical context, roadmap, current production `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3`, and the existing read-only Trader Skills adapters. Confirmed `scan_market()` logs only a small subset of accepted/rejected information; `save_signal()` stores accepted non-cancelled signals and can suppress duplicate/cooldown candidates; current log parser lacks decision-time feature vectors; accepted-signal markouts do not cover rejected candidates. No complete decision ledger exists.
- Created research-only PR #133: https://github.com/danil0555/gold-bot/pull/133. Branch `research/decision-ledger-contract`, exact head `ba495361a96a0ff917722f49b302329b0e7d5f89`, base `research/market-walkforward-regimes` at `126301e92eabbd3db4591b0c4b692b1ac854562e`. Adds only `research/decision-ledger/README.md`: append-only event model, point-in-time feature provenance, accepted/rejected coverage, atomicity trade-offs, no-lookahead labels, quality gates and staged implementation. Workflow #46989948525 was in progress at the time of this checkpoint; validate exact head before merging.
- PR #133 is a design specification only. No `main.py`, production DB/schema, strategy parameters, risk/leverage/SL/TP, credentials, private exchange endpoints, FadeHost or deployment changes.
- The 4-hour capture #46935600634 remains one UTC date only. The existing aggregation coverage rule needs at least four qualifying UTC dates per symbol; plan at least three more separate qualifying dates using the same seven symbols and varied UTC windows. The capture workflow still requires manual user dispatch in this session; no automatic/scheduled capture was started.
- Next: inspect PR #133 exact-head workflow #46989948525 and review the design for consistency; then archive this checkpoint and the eventual PR #133 result. Continue with multi-day capture accumulation and the full ledger only after the design and production instrumentation permissions are separately reviewed.


## CI and merge verification — 2026-12-03
- PR #133 exact-head CI run #46989948525 completed successfully on `ba495361a96a0ff917722f49b302329b0e7d5f89`. Compile/import, safe-default checks, deterministic strategy/research tests, 5 EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage passed. EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional research, BingX-only research, microstructure capture/event study and 180-day walk-forward were skipped by workflow conditions. No strategy edge/profitability conclusion follows from this run.
- PR #133 merged research-only into `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. It adds the decision-ledger contract document only; no runtime implementation or production change.
- PR #134 exact-head CI run #46990066628 completed successfully on `56f8ebdd9872161e64d9c672388b4ec97cc4cb0e`: Python compile/import, safe defaults, addon/reliability/API/scan diagnostics, signal/balance/position sizing, atomic signal/audit persistence, Strategy B score/REST/reversal, WebSocket reconnect, historicalTrades probe, BCH replay and early-reversal offline tests passed. Optional live diagnostics/replays/backtest were skipped. This is a docs PR but CI ran production regression tests; no deployment occurred.
- PR #134 still needs a fresh exact-head check after this context update before merge.


## PR #134 merge and Decision Ledger validator prototype — 2026-12-03 15:24 Moscow
- PR #134 documentation-only continuity update passed exact-head CI #47105367049 on head `025891db5b63db2e9089a025ff57e0a8654113da` and merged into `main` at `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`. Its regression workflow passed compile/import, safe-default checks, deterministic addon/reliability/API/scan, signal/balance/position, persistence, Strategy B, WebSocket, historicalTrades, BCH replay and early-reversal offline tests; optional live diagnostics/replays/backtest were skipped.
- PR #133 merged into research branch at `5f474ab301ba06183b11ea0a5e8b89521855a4fc` after exact-head CI #46989948525 passed. The run included compile/import, safe defaults, deterministic tests, EVAA helper tests, public BingX spot-perpetual smoke and 180d spot-perpetual backtest stage; optional EVAA historical source audit, 7d/futures portfolio/cross-sectional/BingX-only/microstructure/walk-forward stages were skipped. This is not a strategy-profitability result.
- PR #135 opened: https://github.com/danil0555/gold-bot/pull/135. Branch `research/decision-ledger-validator`, exact head `36e0ee694565c7e330cef5db1aa6ea56dd3b8a9c`, base `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. Adds `scripts/decision_ledger_validate.py`, deterministic tests and CI inclusion, plus validator documentation. Exact-head workflow #47105830052 is running. It validates proposed JSONL event structure and lifecycle/no-lookahead invariants; it is not a production writer, DB migration, importer or proof of authentic events.
- Code review focus for PR #135: verify malformed input never crashes, per-decision sequence is checked in file order, event lifecycle reconciliation is strict, and tests are included in CI. Do not merge before exact-head CI and review pass.
- Production `main.py` remains unchanged at blob `f7146677f4f59ef624c396e13453cca9236af3a3`; no DB/schema, Strategy B, C/D/E, risk, leverage, SL/TP, secrets, private API, FadeHost or deployment changes.
- Capture #46935600634 remains one qualifying UTC date; at least three more separate qualifying dates are needed. No capture workflow dispatch action is available through the connected GitHub tools in this session; do not claim new collection has started.

- A dated session summary `chat_history/2026-12-03-decision-ledger-validator.md` was added to `main` in docs-only commit `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`; this is the current `main` head at this checkpoint. PR #136 brings the remaining context/index/roadmap updates into the same canonical checkpoint.


## Follow-up — PR #140 capture audit and risk-configuration discrepancy — 2026-12-04
- PR #140: https://github.com/danil0555/gold-bot/pull/140 remains open Draft, research-only, branch `research/legacy-capture-quality-audit-v2`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`. Latest head after the funding-warning correction: `a79c051c0693007279275e1dcdc11dc33e31f484`; preceding source-only fix: `c644db63576d829b39834a033d4afdeebc82cdeb`; prior schema-hardening head: `29f6847af41ec84a58f5c787b0d2e2e54dc5a4df`.
- PR #140 audit remains read-only: SQLite integrity/FKs, required schema (including `collector_events.id`), candle/feature alignment and gaps, duplicate rows, trade/depth coverage, derivatives OI/funding coverage and gaps, WebSocket ACK current state/history, reconnects and derivatives polling errors. It runs after manual capture and uploads a separate JSON artifact. No production `main.py`, DB/schema, secrets, Strategy B settings, risk, leverage, SL/TP, FadeHost or deployment changed.
- Exact-head CI #1060 (`47390749788`) passed on `29f6847...`: 159 deterministic research tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest passed. Conditional EVAA historical audit, 7d backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and walk-forward stages were skipped. These are code/pipeline checks, not strategy-edge evidence.
- Further source review found a reporting bug: `partial_funding_coverage.covered_snapshots` incorrectly reported total snapshots. Fixed it to report `funding_non_null` and added a regression assertion for 3/4 coverage. Latest exact-head push CI #1063 (`47416986700`) is running on `a79c051...`; compile passed, dependency installation was in progress at last check. Do not treat #1060 as validation of this latest fix.
- PR #140 currently has no submitted reviews or inline review threads. Keep Draft; no merge/ready transition without final exact-head CI and code review. Existing four-hour capture #46935600634 remains one qualifying UTC date; at least three more separate qualifying dates are needed. No new capture has been started.
- Verified configuration discrepancy: production GitHub `main` is `d3108b63cf8e99f46282dca93288198654487f54`; its `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3` sets `RISK_PERCENT=10.0`. Research base `research/market-walkforward-regimes` has `main.py` blob `c9583c3d9857d544e3898e8444fe061f07d3435d` and sets `RISK_PERCENT=2.0`. CI #1060 checks 2% on the research branch; docs PR CI #1061 (`47391176971`) checked 10% on main and passed 169 deterministic tests across its grouped test steps. This is repository-code evidence only; FadeHost deployed SHA remains unverified. Do not deploy/restart or alter risk without explicit approval.
- Next: verify CI #1063 on exact head `a79c051...`; then refresh/merge the docs-only archive after its own exact-head CI. Continue Decision Ledger as research-only design/prototype; production instrumentation still requires separate explicit approval and DB backup/atomicity/rollback review.

 
## Decision Ledger storage design follow-up — 2026-12-04
- Read current `main.py` read-only at blob `f7146677f4f59ef624c396e13453cca9236af3a3`. `scan_market()` calls `analyze_market_symbol()`, then `save_signal()`; `analyze_market_symbol()` exposes only a narrow stage/reason diagnostics map for rejections. Most indicator/filter calculations happen inside `build_signal_b()`. `B_ACCEPT` is logged only after `save_signal()` returns an ID; `B_NOT_SAVED` is a distinct persistence suppression. A wrapper around `scan_market()` cannot recover exact decision-time features for rejected candidates.
- Added research-only proposal `research/decision-ledger/WRITER_STORAGE_DESIGN.md` in Draft PR #142: https://github.com/danil0555/gold-bot/pull/142. It proposes a separate append-only SQLite sidecar prototype, canonical payload hashes, JSONL export through the existing validator, exact capture boundary, crash/reconciliation policy, shadow non-interference and test plan. It does not implement a writer or production instrumentation.
- PR #142 branch `research/decision-ledger-storage-writer-design`, head `6c71734da16760eecdd0c8c7bbaa5b30ffa0f04c`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`. Keep Draft pending exact-head CI and review.
- Read `planned_tasks/strategy-b-logic-audit.md` and `planned_tasks/signal-delivery-outbox-design.md`: WS completeness and delivery outbox remain separate unfinished work; outbox requires notification-preference decision and verified DB backup/integrity/FK evidence. Do not mix those migrations into the Decision Ledger prototype.
- Production instrumentation remains unauthorized by this proposal. No production runtime/DB, Strategy B, risk, leverage, SL/TP, credentials, FadeHost or deployment changed.

## Follow-up — Decision Ledger storage hardening and CI — 2026-12-05
- PR #141 exact-head pull_request CI #1069 (`47417592014`) passed on head `b6eac16f4701acac9c6c88a05b82782d98c5709f`. Ten deterministic groups passed: 34 + 66 + 2 + 4 + 1 + 26 + 21 + 5 + 4 + 6 = 169 tests. Runtime import verified `REAL_TRADING_ENABLED=False`, add-ons disabled, `RISK_PERCENT=10.0`, leverage 5x on production main. Optional live diagnostics/replays/backtests were skipped. Latest docs changes after that run will need another exact-head CI.
- PR #142 exact-head CI #1067 (`47417522266`) passed on original head `6c71734da16760eecdd0c8c7bbaa5b30ffa0f04c`: 148 deterministic tests + 5 EVAA tests, BingX public spot-perpetual smoke and 180-day spot-perpetual backtest passed; optional 7d/futures/cross-sectional/BingX-only/microstructure/event-study/walk-forward stages skipped.
- Code review found SQLite `INSERT OR REPLACE` may bypass delete triggers when `recursive_triggers` is disabled. PR #142 design hardened at new head `7e35ef6de0dd7eeb07f631bfc586e41dd12171d0`: require `PRAGMA recursive_triggers=ON` on every connection, use plain `INSERT` only, reject conflict/replace modes, and add tests for REPLACE rejection and trigger setting. This is a specification/test-plan hardening, not a writer implementation. New exact-head CI is pending.
- PR #142 remains Draft; mergeable flag currently false immediately after new head update, no review comments submitted. Do not merge until refreshed mergeability, exact-head CI and full diff review.
- No production code/DB/schema/risk/strategy/deployment change. FadeHost deployed SHA remains unverified.


## Follow-up verification — 2026-12-05 00:18 Moscow
- PR #140 exact-head push CI #1063 (run `47416986700`) completed successfully on latest head `a79c051c0693007279275e1dcdc11dc33e31f484`. This validates the capture-quality audit fixes including the `collector_events.id` schema requirement and funding partial-coverage count correction. PR #140 remains open Draft, mergeable, no submitted reviews or inline review threads; do not merge without final review/approval.
- PR #141 latest head is `af7ad38ceff38836f23b58a15f319fac66932c84`. Exact-head pull_request CI #1072 (run `47424608428`) completed successfully. Compile/import, safe-default checks and all listed deterministic regression groups passed; optional 7-day live diagnostics/replays/backtests were skipped. PR #141 remains open Draft, mergeable, no reviews/threads.
- PR #142 latest head is `9b0d47925fa82aa23d103dd650e167fa511242a3`, mergeable and still Draft. Exact-head pull_request CI #1073 (run `47424684093`) completed successfully on GitHub's PR merge ref `c9329a472b1a824fa61c380f2c1e4c61522003c2` (head merged with base `6446ed9...`). It passed compile/import/safe defaults, 148 deterministic research tests, 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest. EVAA historical audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and walk-forward were skipped. Intermediate run #1070 on `7e35ef6...` was cancelled during the public smoke stage and is superseded by #1073.
- Reviewed the full PR #142 design diff. It remains a documentation-only proposal: separate SQLite sidecar, transactional append batches, recursive triggers enabled per connection, plain INSERT only, partial unique indexes for decision and scan events, atomic no-clobber JSONL export, exact capture boundary at `build_signal_b()`, and explicit non-interference/reconciliation requirements. No writer code or production instrumentation exists. The design is suitable to proceed to a separate research-only prototype with its own tests; production hooks still require separate explicit approval.
- PR #141 and #142 each have no submitted reviews or inline review threads. PRs #140–#142 remain Draft and unmerged. GitHub production `main` remains `d3108b63cf8e99f46282dca93288198654487f54`; FadeHost deployed SHA is still unverified. No production code, DB/schema, risk, leverage, Strategy B, C/D/E, secrets or deployment changes were made.
- Next: build the writer only as an isolated research-sidecar prototype on a new branch, test crash/rollback/append-only/export semantics, and keep it disconnected from `main.py` and the production DB. Separately continue collecting at least three more qualifying UTC dates; no new capture was started in this session.


## Follow-up — Decision Ledger writer prototype — 2026-12-05 01:10 Moscow
- Opened Draft research-only PR #143: https://github.com/danil0555/gold-bot/pull/143, branch `research/decision-ledger-writer-prototype`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`. Current head `dbda8ed65819a71aaf68f8a353e3098af45c6baf`.
- Adds `scripts/decision_ledger_writer.py`: isolated SQLite sidecar writer, schema-version refusal, WAL + synchronous FULL, per-connection foreign_keys/recursive_triggers, append-only UPDATE/DELETE triggers, plain INSERT, partial unique indexes, contiguous per-decision sequences, canonical JSON/SHA-256, integrity/hash checks, and same-directory atomic no-clobber JSONL export validated by the existing ledger validator.
- Adds `tests/test_decision_ledger_writer.py` and includes it in `.github/workflows/python-validation.yml`; push validation enabled for the prototype branch. The writer is not imported by `main.py`, has no production DB path, and makes no BingX/Telegram calls.
- First CI #1076 (run `47435646501`) on earlier head `fd732c7...` failed 3 tests: unknown-schema DB header was changed before refusal; duplicate persisted event ID was reported as sequence error; source-alias test used a different path. Fixed all three, and added rollback, indexed-column tampering and strict JSON tests.
- CI #1083 (run `47435861729`) on intermediate head `7563114...` was cancelled. CI #1084 (run `47435868346`) on that same intermediate head passed the deterministic strategy/research test group; EVAA helper tests were still in progress at last inspection. Subsequent hardening at current head `dbda8ed...` added rollback for custom append conflicts, rejects non-JSON Python values, validates affected scan history through the canonical Decision Ledger validator before commit, and tests terminal ordering, post-`scan_finished` rejection and point-in-time snapshot integrity. No CI has yet validated this current head.
- PR #143 remains Draft/unmerged. Do not merge until current-head CI and review pass. No production runtime, DB/schema, Strategy B, risk/leverage/SL/TP, secrets, FadeHost or deployment changes.
- PR #140 exact-head CI #1063 passed; PR #142 exact-head CI #1073 passed. PR #141 latest docs head `d53313d...` still needs its own exact-head CI.
- Next: trigger `Python validation and market research` for branch `research/decision-ledger-writer-prototype` from GitHub Actions so current head `dbda8ed...` is validated; then review any failures before considering merge. Keep production integration out of scope.


### CI status correction — 2026-12-05 01:13 Moscow
- CI #1084 (`47435868346`) on intermediate writer head `7563114...` ended `cancelled` after the deterministic strategy/research test group had passed; the EVAA helper step did not complete. CI #1083 was also cancelled. Current PR #143 head remains `dbda8ed65819a71aaf68f8a353e3098af45c6baf`; no workflow run is associated with that exact head. Do not describe the current writer as CI-validated.


## 2026-12-05 01:32 Moscow — Decision Ledger writer CI and chart mockup
- PR #143 exact-head CI #1092 (`47436419158`) ran on `dbda8ed65819a71aaf68f8a353e3098af45c6baf`: compile/import and safe defaults passed; deterministic suite had 175 passed and one failed because the test expected the word `contract` while the strict JSON guard correctly rejected `Infinity` earlier with `non-finite number`. All optional research/live stages were skipped.
- Fixed only the test expectation in commit `d5524671bbc84dfc4699782ad7514c97b970bca1`: assert the strict non-finite JSON rejection and retain the rollback assertion. Writer implementation and production code were not weakened or changed.
- Exact-head push CI #1093 (`47438900652`) passed on `d5524671bbc84dfc4699782ad7514c97b970bca1`: Python compile, import/safe-default check, 176 deterministic strategy/research tests, and 5 EVAA helper regression tests. All optional/live/research stages (EVAA historical audit, BingX smoke/backtests, futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward) were skipped. This validates the tested code paths, not profitability or production integration.
- PR #143 remains Draft/unmerged. The writer is still isolated research-only SQLite sidecar code; no production hooks, DB/schema, Strategy B, risk/leverage/SL/TP, credentials, FadeHost or deployment changed. Production deployment SHA remains unverified.
- Generated an illustrative multi-panel chart mockup (candles, EMA20/50, example entry/SL/TP, RSI14 and ADX14). It uses synthetic prices and must never be represented as actual bot analysis or live BingX data. A real chart requires real OHLCV and the bot's decision-time feature/signal records.
- Next: continue static review of PR #143 atomicity/export/lifecycle paths; then verify the updated docs PR #141 exact-head CI. Do not merge any draft PR without final review and user authorization.


## Decision Ledger Writer schema-hardening checkpoint — 2026-12-05 02:55 Moscow
- PR #143 remains Draft and research-only: https://github.com/danil0555/gold-bot/pull/143. Current head at checkpoint: `1318fec0d0c2868bdc7a17c9410fb2727792d8ff`; base remains `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`.
- Hardened `scripts/decision_ledger_writer.py` to compare normalized stored SQLite DDL against the v1 contract, including required tables, indexes and append-only triggers; rejects unexpected schema objects as well as missing or modified definitions. Added tests for altered trigger definitions, altered index definitions, extra table columns and unexpected tables.
- Exact-head push CI #1103, run `47445730420`, checked out the exact current head `1318fec...` and completed successfully: compile passed; runtime import/safe-default assertions passed; deterministic strategy/research suite passed **180 tests**; EVAA helper regression suite passed **5 tests**.
- Conditional/live stages in #1103 were skipped: EVAA historical source audit, BingX spot-perpetual smoke, 180-day spot-perpetual backtest, 7-day addon backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward. Do not describe these as passed or infer strategy edge.
- Code inspection confirms existing DB is quick-checked and its user_version/schema objects are verified before changing journal mode to WAL; this preserves malformed/unknown existing DB header bytes on rejection. New databases are initialized transactionally. Exact DDL verification currently compares normalized SQL text; this is intentionally strict and may reject semantically equivalent manual schema edits.
- CI workflow for this research branch asserts `RISK_PERCENT == 2.0`, while production main was previously verified at 10.0. This is branch-specific research configuration and is not evidence that production risk changed. Never deploy or merge this branch to alter risk settings.
- No production instrumentation, main.py hooks, production DB/schema, Strategy B parameters, add-on activation, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. PR #143 remains Draft/unmerged pending broader code review and explicit user approval.
- Next: review writer transaction/scan-lifecycle behavior and export atomicity; only after code review should the PR be considered for readiness. No production Decision Ledger or autonomous learning loop exists yet.



## Follow-up — PR #141 CI and Decision Ledger concurrency review — 2026-12-05 03:23 Moscow
- PR #141 exact-head CI #1106, run `47450619304`, passed on docs head `66622dbc8f2e9427b170199f2fecff7aae08fb64`. The workflow log confirms compile, dependency installation, runtime import/safe-default assertions and all deterministic regression groups passed: 34 + 66 + 2 + 4 + 1 + 26 + 21 + 5 + 4 + 6 = **169 tests**. Runtime assertions verified `REAL_TRADING_ENABLED=False`, add-ons disabled, production-main `RISK_PERCENT=10.0`, leverage 5x. Early-reversal online diagnostic, BCH historical replay and 7-day BingX historical backtest were **skipped**. This is not a market-edge result and does not verify the FadeHost deployed SHA.
- PR #143 current head advanced with test-only commits: `8525c1fed52f5801c08612e2350ef60ab0a06a30` adds a two-connection concurrent append regression test; `df4f0bbb7afb47b6ea604dee983cde08a1b229bc` clarifies assertions. PR remains open Draft, no review threads/reviews; latest connector snapshot reported mergeable=false while head checks were not yet visible. No exact-head CI run/status was returned for `df4f0bbb...`; do not call the concurrency test validated.
- Static review of writer at `1318fec...`: each append batch uses `BEGIN IMMEDIATE`, re-reads the latest sequence under the write lock, inserts plain INSERT rows, validates affected scan history through the canonical validator before commit, and rolls back on contract/SQLite failures. Independent SQLite writers therefore serialize; the new test specifically races two connections for the same next decision sequence and expects exactly one commit and one stale-sequence rejection. It is test coverage, not yet CI evidence.
- Export review: one ordered SELECT cursor feeds a same-directory temporary JSONL file; the file is flushed/fsynced, revalidated, then published with an atomic no-clobber hard link. Parent directory fsync is attempted. This is a sound no-overwrite publication pattern on filesystems supporting hard links. The SELECT statement provides a consistent SQLite read snapshot while its cursor is consumed.
- Integrity boundary: `verify_integrity()` currently checks SQLite integrity, FK integrity, payload SHA-256 and equality of indexed columns to payload fields. It does **not** re-run the full Decision Ledger lifecycle/no-lookahead validator or re-verify schema DDL on every call; schema DDL is checked on open. Treat this as a documented scope boundary, not a proven defect. Privileged tampering that drops triggers remains outside normal append-only guarantees and should be caught by schema re-open checks and/or a separate full audit.
- No production instrumentation, main.py hooks, production DB/schema, Strategy B settings, add-on activation, risk/leverage/SL/TP, secrets, FadeHost or deployment changes. PRs #140–#143 remain unmerged; no authorization to merge or deploy was given.
- Next: verify CI for PR #143 exact head `df4f0bbb...` once GitHub reports it; if no run appears, manually dispatch the workflow through GitHub Actions UI (not available through the connected actions here). Continue independent tests/review, then separately plan remaining microstructure capture dates. No new capture has been started.


## Follow-up — PR #143 concurrent SQLite writer test passed — 2026-12-05 11:51 Moscow
- Exact-head push CI #1109, run `47453963753`, checked out PR #143 head `df4f0bbb7afb47b6ea604dee983cde08a1b229bc` and completed successfully. Compile and dependency installation passed; runtime import/safe-default assertions passed; deterministic strategy/research suite passed **181 tests**; EVAA helper regression suite passed **5 tests**.
- The CI runtime assertions on this research branch explicitly verified `REAL_TRADING_ENABLED=False`, add-ons disabled, `RISK_PERCENT=2.0`, leverage 5x. The 2% value is branch-specific research configuration and is not production main's previously verified 10% setting. No deployment SHA was verified.
- CI #1109's conditional/live steps were skipped: EVAA historical source audit, BingX spot-perpetual smoke, 180-day spot-perpetual backtest, 7-day addon backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward. Do not describe those stages as passed or infer strategy edge.
- New regression test `test_two_connections_cannot_commit_the_same_decision_sequence_concurrently` opens two independent ledger connections, synchronizes contenders with a barrier, and races both to append sequence 1 for the same decision. The test asserts exactly one commit and one stale-sequence rejection, then reopens the database and verifies integrity and contiguous [0,1] sequence. This test passed in CI #1109.
- Static review remains: `append_events` acquires `BEGIN IMMEDIATE`, re-reads sequence under the write lock, uses plain INSERT and validates affected scan history before commit; export streams one ordered SELECT snapshot to a same-directory temp file, fsyncs, validates and publishes with atomic no-clobber hard-link. This is a research-sidecar prototype, not production instrumentation.
- Integrity scope remains limited to SQLite integrity/FK checks, payload SHA-256 and indexed-column consistency. It does not re-run the full lifecycle/no-lookahead contract or re-check schema DDL on every call; schema DDL is checked on open. Treat this as a documented boundary, not a proven exploit.
- PR #143 remains Draft/unmerged. No production `main.py` hooks, DB/schema, Strategy B settings, add-on activation, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. No autonomous learning loop or production Decision Ledger exists yet.
- Next: broaden independent writer tests only where they materially increase confidence; then finish PR #143 review and separately plan additional UTC-day microstructure captures. Keep PRs #140–#143 Draft pending final review and explicit user authorization.


## Follow-up — production-main static audit correction — 2026-12-05 11:51 Moscow
- Re-read current production main.py (main SHA `d3108b63cf8e99f46282dca93288198654487f54`, blob `f7146677f4f59ef624c396e13453cca9236af3a3`) rather than relying only on older audit bullets. The Strategy B quality-score discrepancy warning is stale for this revision: both `build_signal_b()` and `enrich_signal_with_live_data()` call the shared `_strategy_b_quality_score()`, which includes the same volume-ratio bonus input. Preserve tests if modified.
- The old WebSocket substitution warning is also superseded for this revision: `analyze_market_symbol()` keeps REST klines authoritative for Strategy B and only logs the trade-built WS frame as `WS_1M_DIAGNOSTIC_ONLY`; it does not substitute WS candles into B.
- This is static GitHub main-source evidence only. FadeHost deployed SHA remains unverified, so do not claim deployed runtime has these exact changes.
- Remaining core gap: rejected candidates and complete point-in-time decision features are not durably recorded; current production persistence is insufficient for a complete self-learning loop. No production instrumentation authorized or performed.
- Documentation-only correction is being added to PR #141. Verify the newest exact-head CI after the final docs commit; do not merge the Draft PR without explicit approval.


## Follow-up — PR #141 exact-head CI #1116 passed — 2026-12-05 12:56 Moscow
- CI #1116, run `47501477284`, checked the updated documentation PR head after the previous run was cancelled by a newer commit. Final job conclusion: success.
- Production-main runtime import assertion passed with `REAL_TRADING_ENABLED=False`, `ENABLE_ADDON_STRATEGIES=False`, `RISK_PERCENT=10.0`, `FUTURES_LEVERAGE=5`. This is the production-main-based PR #141 workflow and is distinct from research-branch PR #143 CI #1109, which asserted `RISK_PERCENT=2.0`.
- Exact pytest group counts in CI #1116: addon/reliability/API/scan diagnostics/symbol universe 34; signal header/position sizing/portfolio risk 66; signal/audit atomicity 2; Strategy B quality 4; REST candle source 1; reversal gates 26; WebSocket reconnect 21; historicalTrades cursor probe 5; BCH replay 4; early-reversal diagnostic 6. Total **169 deterministic tests passed**.
- Optional live/history stages skipped: read-only 7-day BingX early-reversal diagnostic, timestamp-aligned BCH replay on BingX history, and 7-day historical backtest. CI #1116 is code regression evidence, not market-performance evidence.
- PR #143 current inspected head `df4f0bbb7afb47b6ea604dee983cde08a1b229bc`: writer uses `BEGIN IMMEDIATE`, re-reads sequence while holding write lock, validates the affected scan before commit, and the new two-connection race test verifies exactly one contender can commit sequence 1. No new defect established in this review.
- Export path review: one ordered SELECT cursor is streamed to a same-directory temporary file, fsynced and validated before atomic no-clobber hard-link publication; destination alias checks cover DB/WAL/SHM and caller-provided protected sources. The SELECT cursor provides a consistent SQLite read snapshot while it is consumed. Directory fsync is attempted and surfaced as a warning when unsupported.
- PR #141 remains Draft. No merge/deployment. FadeHost deployed SHA remains unverified. No production Decision Ledger integration, autonomous learning, Strategy B changes or risk changes.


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


## Follow-up — Strategy B full lifecycle and quote-stage audit — 2026-12-05
- Re-inspected production `main.py` at GitHub `main` blob `f7146677f4f59ef624c396e13453cca9236af3a3` (main SHA `d3108b63cf8e99f46282dca93288198654487f54`). PR #141 docs exact-head CI run `47511318102` completed successfully on `e5630c3463315e143566aaba72bb4daf7f682cd9`; PR #141 remains Draft.
- Full lifecycle traced: `scan_market()` calls `analyze_market_symbol()`; that loads REST klines for 1m/5m/15m/1h/4h, then calls `build_signal_b(..., quote=None)`. The builder therefore evaluates first-pass spread/cost/RR using `DEFAULT_SYNTHETIC_SPREAD_PCT` rather than the subsequent live bid/ask.
- Only a builder-pass candidate triggers `fetch_live_market_snapshot()`, then `enrich_signal_with_live_data()`. This stage can cancel for missing quote, synthetic spread, spread above max, entry drift, invalid bid/ask, or real-quote Net RR/quality. A full ledger must distinguish (a) strategy-filter rejection, (b) data/API failure, (c) builder-pass candidate rejected by live validation, and (d) persistence suppression.
- `scan_market()` calls `save_signal()` only after successful live validation. `save_signal()` returns null for setup-key duplicate/cooldown; this is a distinct `candidate_not_saved` terminal outcome, not a strategy rejection. Successful save and signal audit event occur in the same DB transaction. Then `scan_market()` returns persisted signals.
- Delivery is outside the scan: manual handler sends to the requesting user; background loop calls `broadcast_signal()`, which sends to active users and logs aggregate delivered/failed counts. Delivery failure does not undo signal persistence. Ledger lifecycle should therefore record `signal_persisted` before a separate delivery-result event; avoid putting recipient user IDs or other personal data in research records. Manual and broadcast delivery modes should be distinguished.
- Snapshot design refinement: record two immutable snapshots for candidates that reach live validation: (1) builder-time candidate using the explicitly marked provisional/synthetic spread assumption; (2) live-validation snapshot with quote timestamp, bid, ask, actual spread, live price, entry drift, recalculated Net RR/quality and final pass/cancel reason. Never overwrite provisional values with live values. Record quote unavailability as a data/API outcome, not as a strategy rejection.
- The initial pre-filter builder snapshot should progressively capture available values as each gate is reached. Early missing-candle/API errors belong to data-quality events; do not fabricate absent indicator values. Include candle open/close timestamps and closed status per timeframe.
- No production code, DB/schema, strategy rules, risk, leverage, add-ons, SL/TP, Telegram delivery, credentials or FadeHost deployment changed. No production instrumentation authorization inferred from the user's generic "continue"; this remains an architecture audit/design only.
- Next technical gate: define a compact event contract and a test harness with mocked quote/persistence/delivery boundaries. Prove builder output and gate ordering identical with observer disabled/enabled, and prove observer failures do not affect save/delivery. Only after explicit authorization should a research-only instrumentation prototype be created; production hook and DB writes remain separate approval gates.


## Follow-up — scan completeness and async writer trade-offs — 2026-12-05
- Additional review of `scan_market()` shows B-only scanning can break early once `MAX_SIGNALS_PER_CYCLE` is reached. Remaining symbols are not rejected or unavailable; they are unscanned due to the cycle cap. The ledger scan terminal event must distinguish planned, attempted/checked, completed, unavailable-skipped, cap-not-scanned, cancelled and error counts. Never synthesize rejection events for symbols not evaluated.
- Preparation can fail before the first symbol (stale-signal expiry); cancellation can occur during symbol analysis or the addon post-pass. These require explicit scan-level error/cancelled terminal records, not an ordinary successful `scan_finished` outcome. Ensure exactly one terminal scan event even on exceptional exits.
- Writer is synchronous SQLite. Calling it directly from the asyncio scan path can block the event loop. Moving it to a worker thread/queue avoids event-loop blocking but creates queue capacity, shutdown flush, crash recovery and durability semantics. A bounded queue that silently drops events is incompatible with a claim of a complete ledger; an unbounded queue risks memory growth. A fail-open observer can preserve trading decisions but must expose append failures, queue saturation and missing-event ranges, and mark the affected scan incomplete. Awaiting durable acknowledgement improves completeness but adds scan latency; this trade-off must be benchmarked and documented rather than claiming zero-cost instrumentation.
- Proposed safe research prototype acceptance criteria: no effect on candidate outputs, filter ordering, persistence or delivery; observer errors isolated from trading path; explicit counters and terminal incomplete markers for all lost writes; bounded memory; graceful flush on shutdown; p50/p95/p99 scan-latency measurement under normal and slow-disk conditions; fault injection for DB locked/full, disk errors, queue saturation, worker crash and cancellation.
- No production instrumentation, database writes or runtime changes made. PR #141 docs latest head `178ba8424742eb7aa1b900bade72bb4daf7f682cd9` has CI run `47522455026` in progress at the time of this note; do not call it passed until its conclusion is success.

## Follow-up verification — 2026-12-05 evening (Moscow)
- PR #141 documentation checkpoint exact-head CI run #47522532962 completed successfully on 1c6f792e04797dbcbc7bea121445f8a7e1bcf253. Compile, dependencies, safe runtime import/default checks and deterministic regression groups passed. Conditional EVAA historical audit, BCH replay and 7-day backtest steps were skipped. PR #141 remains Draft/open/unmerged; no deployment.
- Current PR states rechecked: #140 Draft/open at a79c051c0693007279275e1dcdc11dc33e31f484; #141 Draft/open at 1c6f792e04797dbcbc7bea121445f8a7e1bcf253; #142 Draft/open at 9b0d47925fa82aa23d103dd650e167fa511242a3; #143 Draft/open at e8f4ca490a62ef7d833a406daf44d849b16012f9. None merged. PR #143 has no submitted reviews or inline review threads.
- PR #143 writer review: transaction uses BEGIN IMMEDIATE, plain INSERT, rollback on validation/SQLite errors, validates affected scan history before commit, and enforces per-decision contiguous sequence. Export writes a same-directory temp file, fsyncs, validates, then atomically publishes with no-clobber hard link. Existing tests cover duplicate/sequence conflicts, rollback, schema tampering, two-connection same-sequence race, validation failure and destination no-overwrite.
- Added three research-only failure-path tests in PR #143 commit e8f4ca490a62ef7d833a406daf44d849b16012f9: SQLite busy/locked failure leaves no partial row and succeeds after lock release; export fsync failure leaves no destination/temp; atomic hard-link publication failure leaves no destination/temp. No writer runtime code or production hooks changed.
- Exact-head push CI #47547833876 is running on PR #143 head e8f4ca490a62ef7d833a406daf44d849b16012f9. Compile and dependency installation passed; safe runtime import was in progress at last check. Do not claim the new tests passed until this exact-head run completes. Conditional online research steps are not required to validate these deterministic writer tests.
- Important remaining writer gaps: no bounded async queue/worker exists yet; no shutdown flush, process-crash recovery, queue saturation/backpressure, dropped-event/incomplete-scan propagation or event-loop latency benchmark. No full disk-full database-write fault injection or process-kill recovery test yet. Export fsync and atomic-publication failures now have deterministic tests. The SHA-256 payload hash is unkeyed and stored beside the payload; append-only triggers are guardrails, not tamper-proof immutability against filesystem/DB administrators. Authenticity requires external anchoring/signing or independently retained artifact hashes.
- The prototype remains disconnected from main.py, production DB, exchange APIs and Telegram delivery. No production Strategy B, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. Research CI's 2% risk assertion is branch-specific; production main's verified 10% setting is not evidence of deployed FadeHost configuration.
- Next: verify exact-head CI #47547833876; then continue a bounded queue/durability design and failure tests as a separate research-only slice. Do not add production instrumentation or merge/mark PRs ready without explicit approval.

- Final verification for PR #143: exact-head push CI #47547833876 completed successfully on e8f4ca490a62ef7d833a406daf44d849b16012f9. Logs confirm 184 deterministic tests passed in 5.17s and 5 EVAA tests passed in 0.25s. Conditional EVAA historical audit, BingX smoke/backtests, futures portfolio, microstructure and walk-forward stages were all skipped. This validates the writer's deterministic test suite, not market research or strategy edge.
- The docs-only checkpoint branch was advanced to 85e97ea8a8bc2f81dbde471c5af423d6babf8980 with this archive. Its exact-head PR #141 CI #47547970346 is in progress; compile passed and dependency installation was running at last check. PR #141 remains Draft/open/unmerged.
## Follow-up — bounded queue design (2026-12-05, Moscow)
- PR #143 exact-head CI #47547833876 passed on e8f4ca490a62ef7d833a406daf44d849b16012f9: 184 deterministic tests in 5.17s and 5 EVAA tests in 0.25s. Conditional live/historical research steps were skipped. PR #143 remains Draft/open/unmerged.
- PR #141 CI #47547970346 ended cancelled. Its jobs had passed compile, dependency installation, safe runtime import/defaults and several deterministic test groups before cancellation during the Strategy B REST candle-source regression group. PR #141 latest head 9026e970fbc030cc4734dd4cb019c7e2479290c has no confirmed exact-head workflow run at this checkpoint. The cancellation is not a pass and no failing assertion is established from the available job summary. Re-run only after the archive branch stops receiving commits.
- PR #142 updated research-only design file research/decision-ledger/WRITER_STORAGE_DESIGN.md at commit 14b197d39143fb5b8a0c375cf96925cada001d54. Added explicit async queue contract: asyncio bounded queue, single consumer and dedicated single-thread executor for SQLite thread affinity; enqueue is not durability acknowledgment; COMMIT acknowledgment per ticket; nonblocking put_nowait and typed queue-full; no silent drops; unknown outcome on process loss; durable scan_started and versioned scan lifecycle extension; final drain and scan_finished reconciliation; explicit incomplete status for any drop/error/cancellation/unscanned symbol; graceful shutdown, worker failure and restart semantics; fail-open for trading with ledger incompleteness rather than blocking Strategy B. PR #142 remains Draft/open/unmerged. No exact-head CI run found yet.
- Architectural decision: do not implement a generic asyncio.to_thread wrapper around the current SQLite connection. SQLite connection must be opened, used and closed on one dedicated executor thread. A bounded in-memory queue is not durable; queue capacity alone cannot ensure complete capture. Need a versioned scan_started/scan_finished counter contract to detect process crashes and overload. If no scan_started can be durably committed, there is no internal evidence that the scan ever entered the ledger.
- Current PR states remain #140 Draft/open at a79c051c0693007279275e1dcdc11dc33e31f484; #141 Draft/open at 9026e970fbc030cc4734dd4cb019c7e2479290c; #142 Draft/open at 14b197d39143fb5b8a0c375cf96925cada001d54; #143 Draft/open at e8f4ca490a62ef7d833a406daf44d849b16012f9. None merged.
- Next: inspect PR #142 exact-head CI availability and review queue design for missing edge cases. If design remains sound, implement only a standalone research-only async queue prototype and deterministic overload/shutdown/failure tests on PR #143. Keep production disconnected; no instrumentation authorization.
## Follow-up — bounded writer prototype and exact-head validation (2026-12-05, Moscow)
- PR #141 latest head 20de608203a3c304fa856641dc8c297941e6820d passed exact-head CI #47551143387. Ten deterministic groups passed: 34, 66, 2, 4, 1, 26, 21, 5, 4 and 6 tests (169 total). The optional 7-day early-reversal diagnostic, BCH replay and 7-day backtest were skipped. PR #141 remains Draft/open/unmerged.
- PR #142 bounded queue design commit 14b197d39143fb5b8a0c375cf96925cada001d54 passed CI #47551061528: compile/import/default checks, deterministic tests, EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest succeeded; conditional other research stages were skipped. A later documentation-only alignment commit a7ac4ca2f526cc429a0dc9669e83133e99c3617d updated the proposal to match the tested queue implementation pattern; no exact-head run for this doc-only head was found at checkpoint. PR #142 remains Draft/open/unmerged.
- PR #143 adds standalone scripts/decision_ledger_async_writer.py and tests/test_decision_ledger_async_writer.py; CI workflow now runs the new test file. Exact-head push run #47551645239 passed on 6ae327efec5c549d3f8cb7b15464d77a14a17ec7: 195 deterministic tests in 6.22s and 5 EVAA tests in 0.26s. Compile, safe defaults and deterministic tests passed. Conditional historical/live research steps were skipped on push. PR run #47551649977 on the same head passed compile, safe defaults, 195-test deterministic suite, 5 EVAA tests and public BingX spot-perpetual smoke; 180-day spot-perpetual backtest was still running at last check and must not be reported as passed until terminal.
- Async writer prototype: bounded thread-safe queue.Queue, dedicated worker thread owns SQLite open/append/close (no cross-thread SQLite connection); bounded queue item count, max batch event count, max serialized batch bytes and total outstanding payload bytes; immutable deep-copied/canonical-validated snapshots; ticket acknowledgment only after append_events returns after COMMIT; async wait via shielded asyncio.wrap_future; typed queue-full/oversize/closed/startup errors; metrics for submitted/committed/append_failed/queue_full/pending bytes/depth/oldest age; graceful close drains accepted requests; startup timeout sends a shutdown marker to a late-starting worker.
- New deterministic queue tests cover: acknowledgment only after commit; queue-full rejection without silent drop; flush on close; per-ticket append failure with later explicit submission; coroutine cancellation without cancelling the queued write; batch event/byte limits; close timeout and retry; malformed database startup refusal; immutable snapshot against caller mutation; total outstanding-byte budget; late startup cleanup. The 195-test CI pass includes these 11 new tests.
- Prototype boundaries/gaps: no production hooks or integration; no durable scan_started/scan_finished v2 lifecycle; queue-full is surfaced to caller but no scan-level incomplete counter persistence is integrated; no process-kill recovery test or durable ticket registry/reconciliation helper; a process crash can lose in-memory queued requests; no automatic retry; no production shadow latency benchmark. Caller must mark scans incomplete on any ticket/queue failure. The worker's daemon thread requires explicit graceful close; do not rely on interpreter shutdown to flush.
- Design alignment: PR #142 proposal now records the prototype's queue.Queue + dedicated worker-thread choice (rather than asyncio.Queue + executor), while retaining the same single-thread SQLite ownership, byte limits and commit-ack semantics. Exact-head PR CI #47551754047 is now running on a7ac4ca2f526cc429a0dc9669e83133e99c3617d; deterministic groups passed and the public BingX spot-perpetual smoke step was in progress at last check.
- PR states at checkpoint: #140 Draft/open a79c051c0693007279275e1dcdc11dc33e31f484; #141 Draft/open 20de608203a3c304fa856641dc8c297941e6820d; #142 Draft/open a7ac4ca2f526cc429a0dc9669e83133e99c3617d; #143 Draft/open 6ae327efec5c549d3f8cb7b15464d77a14a17ec7. None merged. Production main, production DB, Strategy B, risk/leverage/SL/TP, credentials, FadeHost and deployment remain untouched.
- Next: confirm terminal state of PR run #47551649977; inspect any remaining worker failure/shutdown edge cases; design versioned scan_started/scan_finished completeness contract before any integration. Keep all PRs Draft/unmerged and no production instrumentation without explicit authorization.

## 2026-12-06 — async Decision Ledger writer validation checkpoint

- Exact PR #143 CI #1165, run 47595058647, passed on the then-current head before the subsequent fatal-worker accounting follow-up: Python compile; runtime import and safe defaults; **202 deterministic strategy/research tests**; **5 EVAA helper regression tests**. Conditional EVAA historical audit, public BingX spot/perpetual smoke, 180-day spot/perpetual backtest, 7-day addon backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward were skipped. This is code/test validation, not strategy-edge evidence.
- The async writer already had bounded queue and outstanding-byte limits, single SQLite-owning worker thread, commit-only ticket acknowledgment, cancellation-safe async wait, graceful drain, queue-full rejection, close-timeout retry, startup timeout handling and bounded latency telemetry (last 512 resolved requests; p50/p95/p99).
- Additional research-only hardening after CI #1165: fatal worker termination now increments a dedicated worker_failed_requests metric for both the in-flight request and all queued requests failed during drain. Regression test now queues a second request behind a deliberately fatal in-flight request and asserts both tickets fail explicitly and pending ticket/byte counters return to zero.
- Latest related commits: writer e820ef9aa9230a0da6547b28ab45dc3ba9f6ac7a; test 594e5c1f3bf7594c0f703129abcbb3d17c68d0a4. These follow-up changes are NOT YET covered by a confirmed CI run; do not claim they passed. A prior push CI run for an intermediate head was superseded/cancelled.
- Review of validator v1: it detects missing scan_finished and multiple finishes but does not model an explicit scan_started event or compare expected/planned scan counts with observed candidate terminal events. Contract already says no fabricated completeness. Before production instrumentation, define scan-level planned/evaluated/skipped/error/cancelled counts and reconciliation rules; incomplete scans must remain incomplete. This is still design work, not production behavior.
- PR #140–#143 remain Draft/open/unmerged. No production code, DB, Strategy B, risk/leverage, secrets, FadeHost or deployment changed. FadeHost deployed SHA remains unverified.

## 2026-12-06 — exact-head async writer CI and v2 completeness/retry design

- PR #143 current head `594e5c1f3bf7594c0f703129abcbb3d17c68d0a4` passed exact-head CI #1168, run `47599615372`. Python compile, runtime import/safe defaults, 202 deterministic strategy/research tests and 5 EVAA helper regression tests passed (207 total). Conditional historical/live research stages were skipped: no EVAA historical audit, BingX smoke/backtest, futures portfolio, cross-sectional/BingX-only research, microstructure event study or walk-forward result from this run. PR #143 remains Draft/open/unmerged.
- CI #1168 validates the fatal-worker follow-up: the regression test deliberately makes the in-flight append fail with a fatal `BaseException`, queues a second request, then verifies both tickets resolve with `LedgerWorkerFailed`, `worker_failed_requests == 2`, and pending ticket/byte counters return to zero. This confirms the tested fatal-exit path; it does not prove process-crash recovery or eliminate post-COMMIT acknowledgement ambiguity.
- PR #141 head `d2134ea53f78d7aebc252667b1136304221f1f5d` passed its docs CI run `47599651071`: ten deterministic groups (34 + 66 + 2 + 4 + 1 + 26 + 21 + 5 + 4 + 6 = 169 tests) passed. This is documentation/fixture CI, not a trading backtest.
- Code review found two remaining design gaps: (1) v1 has no immutable scan-start work manifest, so internally valid events plus scan_finished cannot prove every planned symbol/strategy attempt was accounted for; (2) if SQLite COMMIT succeeds but the process/worker dies before the ticket acknowledgment is observed, a blind retry with the same event IDs currently collides, while new IDs risk duplicates.
- Added research-only design note `research/decision-ledger/scan-completeness-and-retry-design-v2.md` to PR #142 in commit `31cfc4461ea021575ee2797ed0be902b9827af20`. It specifies an immutable `scan_started` work manifest, per-work-item terminal accounting (accepted/rejected/skipped/API error/internal error/cancelled), count reconciliation, explicit abort/incomplete semantics, and idempotent replay: same event ID + identical canonical payload is already committed; same ID + different payload is a hard conflict; insert only absent events in a transaction. It also requires v1 compatibility and a separate v2 validator/migration path.
- PR #142 now points at `31cfc4461ea021575ee2797ed0be902b9827af20`, remains Draft/open/unmerged. The new note is documentation only; no v2 validator, idempotent writer implementation, production instrumentation, schema migration or CI result is claimed from this commit. PR #142 workflow lookup for this exact commit returned no associated pull_request run at checkpoint.
- Next implementation order: review the v2 design; implement standalone v2 validator and fixtures while leaving v1 unchanged; add idempotent replay to the isolated research writer with pre-/post-COMMIT acknowledgement failure tests; exact-head CI; only then propose separately approved production instrumentation. Do not connect writer to `main.py` or production DB without explicit user approval and verified DB backup/integrity prerequisites.
- All PRs #140–#143 remain Draft/open/unmerged. Production main, production DB, Strategy B, add-on activation, risk/leverage/SL/TP, credentials, FadeHost and deployment remain untouched. FadeHost deployed SHA remains unverified.

## 2026-12-06 — idempotent event replay prototype added (CI pending)

- PR #143 current head: `64ea9602c16b296492125a785b956f8597db7c9b` (Draft/open/unmerged).
- In `scripts/decision_ledger_writer.py`, exact replays now compare the stored canonical payload JSON, SHA-256 and every indexed envelope column. If all match, the existing row is treated as already durable and is not modified/reinserted. If the same event_id has any different content, the append fails with `LedgerAppendConflict`; the whole transaction rolls back. New events in a mixed replay/new batch are inserted normally. The API still returns all event IDs durable after the call.
- Added deterministic writer tests for exact full-batch replay, replay extended with a new scan-finish event, same-ID/different-payload hard conflict, and mixed replay/new event rollback.
- Added async regression test simulating a fatal worker exit immediately AFTER the SQLite append has committed but BEFORE the ticket acknowledgment is delivered. A second writer resubmits the same immutable batch; expected result is successful replay with exactly three rows and valid integrity. This specifically tests the post-COMMIT ambiguity that was previously only documented.
- Relevant commits: writer `e4ea7a7cc82963e0e319100160bdd33320b87cbe`; sync tests `784634ae355c8386caccd4dda6baebe65035be08`; async post-COMMIT test `64ea9602c16b296492125a785b956f8597db7c9b`.
- Exact-head PR CI #1177 / run `47629159382` and push CI #1176 / run `47629155792` were pending at checkpoint; no test pass is claimed yet. Check both to terminal state and inspect logs, particularly the new post-COMMIT retry test. If either fails, fix only the research branch and rerun exact-head CI.
- PR #142 v2 design note commit `31cfc4461ea021575ee2797ed0be902b9827af20` documents scan-start manifest reconciliation, explicit per-work-item terminal outcomes, incomplete/aborted scan handling, idempotent retry rules, v1 compatibility and required failure fixtures. Documentation only; no v2 validator or production code yet.
- PR #141 context was updated at commit `919cb8fc5a1b0a85243747625dc0ecb8b3a6f08e` to capture the previous CI and v2 design milestone. All PRs #140–#143 remain Draft/open/unmerged. No production code, DB, Strategy B, add-on activation, risk/leverage/SL/TP, credentials, FadeHost or deployment changed.


# 2026-12-06 — PR #144 v2 validator CI and boundary review

## Verified state
- PR #144: https://github.com/danil0555/gold-bot/pull/144 remains Draft/open and research-only. Latest head after this checkpoint's code/test hardening: `ea521043110e160af61033977c11e046569aee11`.
- Before hardening, exact-head PR CI #1191 (run `47640805206`) and push CI #1190 (run `47640800764`) passed on prior head `e48366debe712c4ef4873ee32c17a8a4b936ceb1`. Both ran compile/import/safe-default checks, deterministic tests and EVAA helper tests. PR CI additionally ran public BingX spot-perpetual smoke and 180-day spot-perpetual backtest. EVAA historical audit, futures portfolio, microstructure event study and 180-day walk-forward were skipped.
- Code review found two input-validation gaps: non-string/unhashable `event_type` could raise TypeError instead of returning a validation error; `scan_aborted.reason_code` accepted an empty string. Both were fixed in PR #144.
- Added five boundary tests: multiple scans in one JSONL, duplicate event IDs across scans, events after scan finish, blank abort reason, and malformed non-string event type.
- Latest exact-head runs for `ea521043...`: push run #1194 (`47644738508`) and PR run #1195 (`47644743026`) were created and observed pending at checkpoint time. No pass/fail conclusion yet. Wait for both to complete and inspect job steps before treating this head as validated.
- PR #144 remains Draft until exact-head CI on `ea521043...` passes and the remaining semantic review is complete.

## Remaining validator review
- Review whether scan-level and per-work-item sequence spaces are fully specified and whether event timestamps should be monotonic / bounded by scan start and finish.
- Confirm abort reason and finish-count semantics against the v2 contract.
- Review malformed nested JSON shapes and JSONL line-number reporting.
- Embedded manifest only: no canonical external manifest artifact, cryptographic producer authentication, or proof that the producer captured the manifest honestly at scan start.
- A structurally complete ledger is not strategy-edge, execution-fill or profitability evidence.

## Other PRs and safety
- PR #140 remains Draft/open; latest head `a79c051c0693007279275e1dcdc11dc33e31f484`, exact-head push CI #1063 passed 159 deterministic tests + 5 EVAA tests; conditional live/research stages skipped.
- PR #141 remains Draft/open; latest head `18c272aea276fb71c25b08f1ab8e3a9b1e8440fb`; docs CI #1178 (run `47629194358`) passed.
- PR #142 remains Draft/open; latest head `31cfc4461ea021575ee2797ed0be902b9827af20`, design-only.
- PR #143 remains Draft/open; latest head `438433611e264803b250b33ba44ce8e04f6f8187`; exact-head CI #1180 (run `47630928770`) passed 207 deterministic tests + 5 EVAA tests and public BingX spot-perpetual smoke / 180-day spot-perpetual backtest. Other conditional research stages skipped.
- No PR merged, marked ready, or deployed in this checkpoint. No production `main.py`, DB/schema, Strategy B, add-on, risk, leverage, SL/TP, secret, BingX/Telegram or FadeHost changes. Real order placement remains disabled in verified source; FadeHost deployed SHA remains unverified.
- No user action required. Resume by checking PR #144 runs #1194/#1195 and continuing semantic review; do not infer background work.



## Follow-up CI status — 2026-12-06 14:40 Moscow
- Exact-head push run #1194 (`47644738508`) on `ea521043110e160af61033977c11e046569aee11` completed successfully. Compile, dependency install, import/safe-default assertions, deterministic strategy/research tests and EVAA helper tests all passed. Conditional EVAA audit, spot-perpetual smoke/backtest, futures portfolio, microstructure and walk-forward stages were skipped in the push run.
- Exact-head PR run #1195 (`47644743026`) on the same SHA: compile/import/safe-default, deterministic tests and EVAA helper tests passed; public BingX spot-perpetual smoke was still running at last inspection. 180-day spot-perpetual backtest and remaining conditional stages were pending. Do not mark the entire PR run complete yet.
- PR #141 docs checkpoint update created a new exact-head docs PR run #1197 (`47644807587`), queued at last inspection.
- PR #144 changed files are limited to workflow, v2 validator, its tests and prototype documentation; no runtime/production files.


## Latest run state — 2026-12-06
- PR #144 run #1194 push is completed successfully on exact head `ea521043...`; PR run #1195 remains in progress. Deterministic suite and EVAA helpers passed; public BingX spot-perpetual smoke passed; 180-day spot-perpetual backtest is currently in progress. No outcome from that backtest yet.
- PR #141 run #1197 was cancelled after the docs branch advanced again; latest exact-head PR run #1198 (`47644859475`) is now in progress on head `98fedcc29c12556f87a214a6d2ec3a4c9012580c`. Do not treat cancelled run #1197 as a validation failure or as a pass; check #1198.


# 2026-12-06 — single-TP production presentation PR

## Verified research CI
- PR #144 v2 Decision Ledger validator exact-head PR CI #1195 (run `47644743026`) completed successfully on `ea521043110e160af61033977c11e046569aee11`. Compile/import/safe-default, deterministic strategy/research tests, EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest passed. EVAA historical audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward were skipped. This is not futures Strategy B profitability evidence.
- PR #141 docs-only exact-head CI #1199 (run `47644897131`) passed on `c6f097aff1eab3e7347b72072317b8f56d569962`: compile/import/safe-default and all required deterministic addon, reliability, API, scan diagnostics, signal/balance/sizing, atomic persistence, Strategy B quality/REST/reversal, WS reconnect, historicalTrades, BCH replay and early-reversal offline tests passed. Optional live/history research stages skipped.

## Production code change prepared — PR #145
- URL: https://github.com/danil0555/gold-bot/pull/145
- Branch: `fix/single-tp-signal-display`; base production main `d3108b63cf8e99f46282dca93288198654487f54`; latest PR head `7d27f2834bb1938b53f9e20fc266bc91fa29113e`.
- User's prior preference is one TP, not TP1/TP2. Production main still rendered both labels and Settings still described both.
- PR #145 changes only Telegram presentation: render one `TP` using the existing final TP2 price (3R), and show one final TP in Settings. It leaves TP1/TP2 internal calculations, final target value, SL, entry filters, RR/Net RR, signal persistence, risk/leverage, database and exchange behavior unchanged.
- Added two LONG/SHORT regression tests verifying the final target is displayed and intermediate TP1 is hidden.
- PR #145 is Draft/open; exact-head PR CI #1200 (run `47650812596`) started and was installing dependencies at checkpoint. Compile step passed; tests had not yet run. Do not merge or ask user to deploy until exact-head CI finishes successfully and review passes.
- No production main commit or FadeHost deployment yet. User should not update server until told the PR is merged and given the exact main SHA. FadeHost deployed SHA remains unverified.

## Safety
- PR #144 and PR #145 are both Draft/open/unmerged. PR #140, #141, #142 and #143 remain Draft/open/unmerged.
- No production DB/schema, Strategy B logic, risk, leverage, SL/TP calculations, credentials, exchange calls or real order placement changed. Real orders remain disabled in verified source.


## FadeHost deployment and live scan audit — 2026-12-06 19:22 Moscow

- User supplied a FadeHost WebArchive snapshot for service `gold-bot`. The runtime log explicitly reports `deployed 3f5c599319b72bfce5c8c758a52d47ccaab59742 Fix: show one final TP in Telegram signals`. This confirms that the production commit merged from PR #145 is deployed on the captured server instance; this supersedes earlier statements that the FadeHost SHA was unverified.
- Startup completed on Python 3.13.18 / aiogram 3.32.0. Bot v10.2.2 started with real orders disabled. SQLite initialization completed and a pre-migration backup was created at `backups/trading_bot_v9_pre_migration_20261206_161011.db`. BingX contract rules refreshed for 1,345 symbols; WS subscription acknowledgements were 14/14.
- The captured log contains five completed full scans (#1–#5), each checking all 14 configured symbols, with **0 accepted signals**. Scan durations: 116.2s, 19.0s, 70.7s, 19.0s, 22.2s. Scan #6 is incomplete in the supplied archive and must not be counted as a completed result.
- Across the completed scans, rejections are dominated by two gates: (a) no simultaneous multi-timeframe directional agreement, and (b) price too far from EMA20 or detected exhaustion. The representative trend diagnostic repeatedly shows 15m bullish while 1H is not bullish and 4H does not satisfy the non-bearish BUY condition; SELL is also blocked because 15m is not bearish. This is consistent with a short-term rebound against a bearish higher-timeframe context, not a scanner/API outage.
- Add-on strategies C_BREAKOUT_RETEST, D_IMPULSE and E_OVERHEAT_REVERSAL are explicitly disabled and report checked=0; they did not evaluate these market conditions. No signal is therefore not evidence that the full strategy research suite evaluated and rejected the market.
- Production `build_signal_b()` confirms Strategy B is a strict trend-continuation rule set: requires 1H direction, 4H non-opposition, 15m alignment, 5m EMA/MACD/RSI alignment, 1m momentum, ADX/ATR/extension filters, BOS/sweep, VWAP, volume, raw score, and net-RR/quality gates. Do not loosen these gates from five scans or enable add-ons without a comparable-cost historical/shadow evaluation.
- Immediate research priority: measure gate-level near misses and candidate outcomes on synchronized historical point-in-time data, then evaluate separate reversal/impulse hypotheses in shadow mode across LONG/SHORT, symbols and regimes. The production Strategy B remains frozen. A complete immutable decision ledger is still not implemented in production; PRs #142–#144 remain research-only drafts.
- No production code, DB schema, strategy, risk/leverage, SL/TP calculation or exchange behavior was changed as part of this audit. The one-TP display change is deployed; the archive does not independently show a Telegram signal screenshot, so visual UI confirmation remains unverified.


## Follow-up — exact-head docs CI and Decision Ledger interface audit — 2026-12-06 20:56 Moscow

- PR #141 current head is `2bd9ec9610c3e9887269e78fb943467716c6bb39`. Exact-head pull_request CI #1205 (run `47672791670`) completed successfully. Its single syntax job passed compile, runtime dependency install, safe import/default checks, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/sizing tests, atomic signal/audit persistence tests, Strategy B quality/REST/reversal tests, WebSocket reconnect tests, bounded historicalTrades probe unit tests, BCH replay offline tests and early-reversal diagnostic offline tests. Optional live/research jobs were skipped. This is a docs PR CI and offline regression evidence, not market-edge evidence.
- PR #141 remains Draft/open. It targets production main; current main is `3f5c599319b72bfce5c8c758a52d47ccaab59742`, so the docs branch is one commit behind main and 75 commits ahead of its merge base. GitHub currently reports mergeable, but do not merge while Draft; refresh/retest against current main and review all 11 changed documentation files first. The PR body still contains obsolete statements that latest docs CI has not run and FadeHost SHA is unverified; the dated 2026-12-06 deployment audit supersedes the latter. Keep the explicit chronological correction in the archive.
- Reviewed PR #143 async writer and PR #144 v2 validator together. Important integration mismatch: PR #143 writer is schema v1; its `EVENT_TYPES` includes `scan_finished` but not `scan_started`, and its JSONL export calls the v1 `scripts.decision_ledger_validate.validate_file`. PR #144 v2 completeness contract requires `scan_started` with immutable `planned_work_items` manifest and per-item terminal outcomes. Therefore the writer prototype cannot yet persist/export a complete v2 scan ledger as designed. Both PRs independently passing CI does not validate their interoperability.
- PR #143 exact-head CI #1180 (`47630928770`) passed deterministic tests, EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest; optional futures, microstructure and walk-forward stages were skipped. This does not resolve the v1/v2 interface mismatch or validate production integration.
- Next research-only task: define one versioned event contract shared by writer and validator (prefer v2 scan manifest semantics), add writer support for `scan_started` and v2 lifecycle events, validate exported JSONL with the matching v2 validator, and add cross-module round-trip tests including multi-scan export, exact replay, interrupted/aborted scans and missing work-item reconciliation. Do not merge either prototype into production or instrument `main.py` until this contract is coherent and separately approved.
- No production code, runtime, database, schema, risk, leverage, Strategy B, add-on activation, SL/TP calculations, exchange calls or FadeHost deployment changed in this audit.


## 2026-12-06 — follow-up verification after cross-module review

- PR #141 exact-head CI #1207 (run `47682229238`) completed successfully on head `2f689b9cbe71956d774f543f4f4128051b732af6`. Compile, runtime/strategy dependency installation, safe-default import, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/sizing, atomic persistence, Strategy B quality/REST/reversal, WS reconnect, historicalTrades probe unit tests, BCH replay offline tests and early-reversal diagnostic offline tests all passed. Optional live/research jobs were skipped.
- GitHub `main` is still `3f5c599319b72bfce5c8c758a52d47ccaab59742`; FadeHost archive independently confirms this exact deployed SHA. No redeploy is needed because no production commit has been added since that deployment.
- PR #141 remains Draft/open. Its latest exact-head CI passed, but the PR targets `main` from an older base snapshot; refresh/reconcile its branch against current `main` and review all documentation changes before any merge. Do not treat CI success as merge authorization.
- Re-opened PR #143 writer source and PR #144 validator source. Confirmed incompatibility is deeper than a missing event name: writer schema v1 rejects `scan_started` and `scan_aborted`, requires `decision_id` for all events except `scan_finished`, validates append history with the v1 validator, and exports via v1 `validate_file`. Validator v2 requires schema_version 2, one first `scan_started` event with the embedded planned-work manifest, independent scan-level sequence, explicit per-work-item terminal outcomes, scan finish/abort semantics, and v2 lifecycle reconciliation. The async writer inherits the v1 writer contract. A superficial addition of `scan_started` to `EVENT_TYPES` would not fix the contract.
- Correct next step: keep both PRs Draft; specify v2 storage and event envelope semantics first, then implement a v2 writer/export path using the v2 validator and add cross-module round-trip tests. Preserve v1 read/compatibility behavior or explicitly version/migrate research sidecar databases; never silently reinterpret v1 data as v2.
- No production code, DB/schema, Strategy B, add-on activation, risk/leverage, SL/TP calculations, credentials, exchange behavior or FadeHost deployment changed. Real orders remain disabled in verified source.


## 2026-12-06 — v2 writer/storage contract design

- PR #146 opened Draft: https://github.com/danil0555/gold-bot/pull/146. New design file `research/decision-ledger/v2-writer-storage-contract.md`, branch `research/decision-ledger-v2-writer-contract`, based on PR #144 validator head `ea521043110e160af61033977c11e046569aee11`.
- Design decision: keep PR #143 schema-v1 writer untouched; build a separate v2 writer and v2 SQLite sidecar with `user_version=2`, explicit v2 validation and export, no silent migration/reinterpretation. Async writer is deferred until synchronous v2 round-trip is proven.
- New blocking validator finding: PR #144 currently treats accepted work items without a later persistence reconciliation as invalid even while the scan is open. Incremental event capture cannot append acceptance first and persistence result later under this behavior. Contract specifies pending lifecycle for open scans, strict lifecycle completion at scan finish, and explicit incompleteness on abort. No buffering-until-finish workaround because process crash would erase failure evidence.
- Storage design defines separate scan-level and per-work-item sequence namespaces, exact replay/id conflict handling, atomic transactions, append-only DDL verification, WAL/FULL, no-clobber fsync export and full cross-module tests.
- PR #146 exact-head CI #1210 (run `47691737341`) started. Compile passed; dependency installation was running at last poll. No exact-head test result yet.
- PR #141 exact-head CI #1209 (run `47686900695`) passed all required deterministic/offline checks; optional online/research jobs skipped. PR #141 remains Draft. Current main/FadeHost SHA remains `3f5c599319b72bfce5c8c758a52d47ccaab59742`; docs branch still requires base reconciliation/review before merge.
- No production code, database/schema, Strategy B, add-on activation, risk/leverage, SL/TP calculations, exchange calls or FadeHost deployment changed. User action: none; no server redeploy.


## 2026-12-06 — isolated v2 contract PR and refreshed documentation CI

- Initial PR #146 was closed unmerged because it inherited PR #144 validator implementation commits; that mixed a design-only proposal with validator code and was not an acceptable review boundary.
- Recreated the proposal on a clean branch from research base `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`. Clean Draft PR #147 contains exactly one file, `research/decision-ledger/v2-writer-storage-contract.md`, one commit `aeb1b16187bd1011fe4773352e34aa3cc0f78ee2`. PR #146 remains closed; no code was merged.
- PR #147 is design-only and isolated from PR #144 implementation. Its mergeability has resolved true. No workflow run was returned for the PR #147 commit at this checkpoint; do not claim CI validation for it.
- PR #141 docs branch latest head `29283c31c0f40d49d88a03b2587c6d8d376bc4a5` passed exact-head CI #1211 (run `47691795781`): compile, dependencies, safe-default import, all required deterministic runtime/strategy regressions and offline replay/diagnostic tests passed. Optional live/research jobs skipped.
- PR #141 remains Draft. GitHub reports mergeable true, but branch graph still needs deliberate base reconciliation/review; do not merge based on mergeability alone. PR body and archive now distinguish the latest exact-head result from skipped online market research.
- Current production main/FadeHost SHA remains `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production changes, no DB/schema changes, no strategy/risk/SL/TP changes, no FadeHost redeploy. User action: none.


## 2026-12-06 — Decision Ledger v2 incremental lifecycle fix

- Opened Draft PR #148: https://github.com/danil0555/gold-bot/pull/148. It is correctly targeted as a dependent PR onto PR #144 branch `research/decision-ledger-v2-validator`, so its diff is only 2 commits / 2 files (validator + tests), not a duplicate copy of the validator PR.
- Change on head `deeb61e9265b91aaf80c93a6d3120818a63b016a`: accepted work item with no persistence reconciliation is now pending/incomplete in open or aborted scans; multiple reconciliation events remain invalid; finished scans still require exactly one reconciliation. Added tests for open accepted-pending, open missing work item and finished-scan strictness.
- Exact-head CI #1215 (run `47696063323`) is in progress. Python compilation passed; dependency installation was still running at last poll. No test result is claimed yet.
- Important: PR #148 is dependent on PR #144; do not merge #148 before #144. PR #147 remains design-only and separate. No writer implementation yet.
- Production `main` and FadeHost remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production code, DB/schema, Strategy B, add-on activation, risk/leverage, SL/TP, exchange behavior or deployment changed. User action: none; no server redeploy.


## Follow-up — Decision Ledger v2 incremental lifecycle CI — 2026-12-06 23:52 Moscow
- PR #148 exact-head CI #1215 (run 47696063323) completed successfully on deeb61e9265b91aaf80c93a6d3120818a63b016a. All 12 executed steps passed: compile, dependency installation, safe-default import, deterministic strategy/research tests, EVAA helper regressions, read-only public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest. EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped by workflow conditions. No artifacts were published. This is code/pipeline validation, not evidence of futures-scalping edge.
- PR #148 remains Draft and correctly targets PR #144's validator branch. It changes open/aborted scan semantics so missing accepted persistence reconciliation is pending/incomplete; finished scans still require exactly one reconciliation. Three regression tests cover open pending lifecycle, open missing work item and strict finished lifecycle. Do not merge #148 before #144; after #144 merges, rebase/retest #148 exact head.
- PR #144 remains Draft on research base; PR #147 remains separate design-only Draft. PR #143 is still v1 writer and must not be paired with the v2 validator. Next implementation must be a separate v2 synchronous sidecar writer, validated by writer->JSONL->v2-validator round-trip, exact replay/conflict, atomic rollback, schema refusal and no-clobber export tests. Keep async adapter deferred until sync interoperability passes.
- PR #141 documentation branch exact-head CI run 47696161309 completed successfully on 8d081a65f28a049190fbdc82ff699d3a0a32b5b7: compile/import, safe-default checks and deterministic production regression groups passed. The PR remains Draft; this validates the current docs head, not a merge to main.
- Production main and FadeHost remain at 3f5c599319b72bfce5c8c758a52d47ccaab59742; no production code, DB/schema, Strategy B, add-on, risk/leverage/SL/TP, exchange behavior or deployment changed in this follow-up. User does not need to redeploy.


## Follow-up — synchronous Decision Ledger v2 writer prototype — 2026-12-07 00:34 Moscow
- Opened Draft PR #149, branch research/decision-ledger-v2-sqlite-writer, stacked on PR #148. It adds scripts/decision_ledger_writer_v2.py and tests/test_decision_ledger_writer_v2.py; existing v1 writer is unchanged. No production integration.
- Writer design: new sidecar user_version=2; preflight existing DB before WAL mode changes; exact schema object/DDL verification; append-only event and metadata triggers; canonical sorted JSON and SHA-256; BEGIN IMMEDIATE atomic append; exact committed replay is idempotent; same event ID with changed payload is rejected; full affected-scan prospective history is checked with validate_events_v2 before COMMIT; durable acknowledgment only after commit; JSONL plus companion manifest use fsynced temp files and no-clobber hard-link publication.
- Exact-head CI #1220 run 47704391192 passed on earlier head fd5cd4ef17a947f352be0a22dcef125da18813fe: compile, safe-default import, deterministic strategy/research suite 181 passed, EVAA helper suite 5 passed. After adding two reopen/empty-file tests, current head is e1e4c6c94c4e099d28e1110eb933a866c193133f and CI #1222 run 47704518896 is still in progress at this checkpoint. Do not claim current-head success until it completes.
- PR #149 remains Draft, base research/decision-ledger-v2-open-scan-lifecycle; dependency chain is PR #144 -> PR #148 -> PR #149. Do not merge out of order. Rebase and rerun exact-head CI after each base merge.
- Tests cover incremental accepted->persisted lifecycle, writer->JSONL->validator round-trip, v1 DB refusal without file mutation, unknown schema object refusal, append-only triggers, exact replay/conflict, transaction rollback, independent scan/work-item sequence namespaces, cross-scan event ID uniqueness, no-clobber export, aborted incomplete export, clean DB reopen and empty-file initialization.
- Known limits: embedded manifest remains unauthenticated; filesystem must honor SQLite/WAL/fsync semantics; this proves no strategy edge or profitability. No production code, DB, strategy, risk/leverage/SL/TP, exchange behavior or FadeHost deployment changed. No Redeploy is required.


## CI completion — Decision Ledger v2 writer current head — 2026-12-07 00:36 Moscow
- Update to the prior pending checkpoint: PR #149 current head e1e4c6c94c4e099d28e1110eb933a866c193133f passed exact-head CI #1222, run 47704518896.
- Executed deterministic strategy/research suite passed: 183 tests; EVAA helper regression suite passed: 5 tests. Python compile and safe-default import passed. Additional reopen/strict-DDL and pre-created empty-file initialization tests are included in the 183 passing tests.
- Conditional BingX spot-perpetual smoke/backtests, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and 180-day walk-forward stages were skipped. No artifacts or strategy-edge result are implied.
- PR #149 remains Draft, stacked on #148; #148 remains stacked on #144. Required order #144 -> #148 -> rebase/retest #149. No merge performed.


## Critical-feedback rule and AI news-analysis proposal — 2026-12-07

### User instruction: challenge proposals, do not agree by default
- The user explicitly says they are not an expert and may propose ideas as hypotheses; the assistant must not automatically agree.
- For every proposal, independently assess expected value, evidence, engineering cost, runtime/resource impact, operational risk, privacy/data terms, and opportunity cost against the existing roadmap.
- If an idea is unsuitable, duplicative, premature, or likely to weaken the bot, say so plainly and explain why. Offer a safer alternative where possible.
- Distinguish user hypothesis, independently verified facts, engineering inference, and measured bot evidence. Never turn a suggestion into implementation authorization.
- Prefer the smallest reversible research-only experiment. Production changes require tests, exact-head CI, safety review and explicit promotion gate.
- Do not let new features distract from the existing primary bottlenecks: verified Strategy B performance, rejected-candidate visibility, complete Decision Ledger, realistic costs and multi-day market evidence.

### Competitive research — external open-source systems
- Freqtrade: mature Python framework with Telegram/WebUI control, historical market-data download, backtesting, hyperoptimization, protections and dry-run/live modes. Its own documentation explicitly recommends dry-run before live trading and describes substantial host requirements. Useful patterns to borrow: robust pairlists, spread/age filters, protections, reproducible backtesting and dry-run separation. Do not copy its full framework into this smaller BingX bot. Sources: https://github.com/freqtrade/freqtrade and https://github.com/freqtrade/freqtrade/blob/develop/docs/index.md
- Hummingbot: modular connectors, reusable controllers/executors, market-making and arbitrage workflows, plus a research lab. Useful patterns: isolated connectors, explicit order lifecycle components and strategy/execution separation. It is not a direct replacement for a selective directional scalping signal bot. Sources: https://github.com/hummingbot/hummingbot and https://hummingbot.org/docs/
- Jesse: useful benchmark for multi-symbol/multi-timeframe backtesting and research workflow; review before borrowing, but do not transplant its stack.
- NautilusTrader: professional event-driven architecture, order lifecycle and high-fidelity backtesting ideas; likely excessive runtime/engineering weight for the current 256 MB FadeHost free instance.
- Open-source AI/news examples such as cryptocurrency.cv, cryptoagent and crypto-signal-desk demonstrate RSS/news ingestion, sentiment extraction and separate analysis stages. They are examples, not proof of trading edge or production reliability. Sources: https://github.com/nirholas/cryptocurrency.cv, https://github.com/ifranchini/cryptoagent, https://github.com/GayanthaHashan/crypto-signal-desk
- Adopt mechanisms, not claims or complete bots: modular data ingestion; point-in-time event timestamps; explainable factors; explicit fees/slippage; dry-run/shadow; portfolio/risk guardrails; chronological holdouts; no automatic model-driven live execution.

### Recommended news + chart analysis architecture (research-only first)
1. **News ingestion, free-first:** poll a small allowlist of public RSS/Atom feeds (e.g. CoinDesk, CoinTelegraph, Decrypt, official BingX/issuer/project announcements where feeds exist). Store URL, publisher, original publication time, first-seen time, asset tags, title, short excerpt and content hash. Respect robots/terms, rate limits and publisher copyright; do not scrape paywalled full text. RSS availability is not a guarantee of uptime or redistribution rights.
2. **Deduplication and event classification:** canonical URL/hash plus near-duplicate title similarity; classify asset, event type (listing/delisting, exploit, regulation, unlock, ETF/macro, exchange outage, tokenomics, partnership), source credibility, novelty and likely time horizon. Separate publication time from first-seen time to avoid look-ahead.
3. **Sentiment/impact extraction:** begin with deterministic rules and a lightweight lexical baseline; optionally call a hosted LLM only on new, deduplicated, high-impact stories. Require structured output: asset, event category, polarity, impact 0–5, confidence, expected horizon, evidence quote, uncertainty, source URL and timestamps. LLM must cite the exact story and may return UNKNOWN. Do not let it invent facts or directly decide trades.
4. **Chart/context analysis:** use existing BingX candles/indicators plus BTC benchmark, spread/depth, OI/funding context when fresh. Feed compact numeric snapshots, not chart screenshots, to the model. The deterministic feature engine remains source of truth; LLM summarizes context and conflicts.
5. **Signal overlay:** news layer is advisory only. It can mark a setup as supportive / contradictory / neutral / stale / unknown, and show a concise Telegram note. Initially it must not block, create, rank or change Strategy B signals. Later test additive value on a frozen B cohort using event-time joins and purged chronological holdouts.
6. **Evaluation:** persist every story and analysis result with model/provider/version, prompt version, raw structured output, timestamps and failure state. Measure precision of event classification, latency, duplicate rate, coverage, signal outcome conditional on news class, and incremental net expectancy after realistic costs. Compare B alone vs B + news on identical samples; account for multiple testing and news-source outages.
7. **Fail-safe:** if RSS or LLM is down, delayed, rate-limited or malformed, the existing bot works unchanged. No LLM dependency in the hot scan loop; process asynchronously with bounded queues and caching.

### Cost and model decision
- Public RSS feeds can be ingested without a paid news API, subject to each publisher's terms and rate limits. Paid aggregators are not required for a first prototype; CryptoPanic's current published API plans are paid, so do not assume it is a free source. Reference: https://cryptopanic.com/developers/api/plans/
- Hosted LLM free tiers exist but are quota-limited and change. Groq publishes per-model RPM/RPD/TPM/TPD limits; current limits must be read from the actual account and docs, not hardcoded. Reference: https://console.groq.com/docs/rate-limits
- Gemini API has a free tier for selected models, but Google documents different data-use terms for Free vs Paid tiers; Free-tier content may be used to improve Google products. Do not send secrets, account data or private trade history. Check current model quota and data terms before choosing. Reference: https://ai.google.dev/gemini-api/docs/billing (if this URL moves, re-check official Google AI docs)
- Running a local transformer/LLM inside the current 256 MB FadeHost free instance is not realistic. Do not add Ollama or a local model to that server. A small hosted API call, only for deduplicated high-impact news, is the practical optional path. A separate local machine is a different deployment topology, not a no-change addition.
- No provider is guaranteed permanently free. Implement provider abstraction, strict daily request/token budgets, caching, timeouts, retry-after handling, and a deterministic fallback. API key must be an environment secret and must never be committed or printed.

### Proposed priority and explicit non-goals
- First complete and independently review Decision Ledger v2 and the existing shadow prediction-quality layer; the latter already exists as Draft PR #12 and should be audited/reconciled before building a parallel model pipeline.
- Then prototype an RSS-only news collector and deterministic event classifier in an isolated research branch. No main.py/production DB integration at this stage.
- Add an optional LLM provider adapter only after the RSS pipeline, event schema, privacy terms and offline fixtures are stable. Keep calls low-volume and outside the market scan loop.
- Test news usefulness against historical point-in-time stories only if reliable timestamps/archive are available; otherwise start prospective shadow logging and wait for enough independent dates.
- Non-goals: no automatic trading decisions by LLM, no model-written strategy thresholds, no live news-based trade veto, no screenshot/chart-vision dependency, no paid API commitment, no local LLM on FadeHost 256 MB, no changes to Strategy B, risk, leverage, SL/TP or real-order settings.

### Current repository/deployment checkpoint at time of this note
- Production main SHA remains known from prior verified checkpoint: 3f5c599319b72bfce5c8c758a52d47ccaab59742; FadeHost runtime archive confirmed this exact SHA. No production changes in this news-research turn.
- PR #144 remains Draft at ea521043110e160af61033977c11e046569aee11; exact-head CI #1195 run 47644743026 passed, but review comment #6213557497 remains outstanding: reject schema_version 2.0 with exact integer type check and regression fixture.
- PR #148 remains Draft at deeb61e9265b91aaf80c93a6d3120818a63b016a; stacked on #144. Must retest after #144 correction/base merge.
- PR #149 remains Draft at e1e4c6c94c4e099d28e1110eb933a866c193133f; exact-head CI #1223 run 47704524992 passed, but review comment #6213431302 remains outstanding: exact integer schema_version; exact-replay must compare denormalized indexed columns to canonical payload, with corruption regression test.
- Required dependency order remains #144 -> #148 -> rebase/retest #149. Do not merge out of order. PR #141 is docs-only Draft and needs exact-head CI on its current head before merge.
- Existing PR #12 (prediction-quality layer) is an older Draft research branch based on research/market-discovery-engine-v1; it is not production integrated and is not news analysis. Audit and reconcile it before creating another overlapping prediction/AI layer.
- No FadeHost Redeploy is required. User action: none. Continue with current PR review and research architecture; do not ask user for screenshots/ZIPs when GitHub links suffice.


## Follow-up — overnight capture request and fresh audit — 2026-12-07 02:2x Moscow
- User requested that any useful 4h+ data collection be started before sleep. Reviewed the existing workflow `.github/workflows/microstructure-capture.yml` on `research/market-walkforward-regimes`: manual `workflow_dispatch` only; default duration 4h; default symbols BTC-USDT, ETH-USDT, SOL-USDT, XRP-USDT, ADA-USDT, DOGE-USDT, LINK-USDT; optional taker fee must remain blank unless verified.
- Current GitHub integration in this session exposes workflow/run inspection and artifact access, but no workflow_dispatch/start-run action. Therefore no new capture was started; do not claim a run is running. User need not stay awake or perform a manual action tonight. When convenient, dispatch from https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml. A 4h run adds another UTC-day/window sample but does not by itself satisfy the four-qualifying-UTC-date-per-symbol coverage gate; the existing 2026-12-02 capture is one qualifying UTC date and at least three more are needed.
- PR #141 docs branch current head `7db87862e8f12be30eb9afef2359ff0c25358218`; exact-head CI #1230 / run `47712141266` completed successfully (compile/import, safe defaults, deterministic production regression groups). PR remains Draft/open and not merged; docs changes are not in main.
- Fresh PR states: #144 head `ea521043110e160af61033977c11e046569aee11`, exact-head CI #1195 success; #148 head `deeb61e9265b91aaf80c93a6d3120818a63b016a`, exact-head CI #1215 success; #149 head `e1e4c6c94c4e099d28e1110eb933a866c193133f`, exact-head CI #1223 success. All remain Draft; dependency order #144 -> #148 -> rebase/retest #149; none merged.
- Re-fetched source confirms both earlier review defects remain unfixed: validator `validate_events_v2()` accepts `schema_version=2.0` because it checks bool and equality but not exact int; writer `_check_envelope()` has the same issue. Writer exact-replay query compares only canonical `payload_json` and `payload_sha256`, not denormalized indexed columns; `verify_integrity()` checks those columns but replay path does not. Keep blocking review comments open and Draft status until exact-type and replay-corruption tests are added.
- Production and FadeHost remain unchanged from verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy, DB changes, strategy/risk/leverage/SL/TP changes, add-on activation or live orders. No user action required now.


# 2026-12-07 — morning continuation checkpoint

## User request and long capture
- User asked to continue and had previously asked to start any useful 4h+ BingX collection before sleep.
- Existing workflow `.github/workflows/microstructure-capture.yml` is manual workflow_dispatch, default 4 hours and seven USDT-M symbols. It is read-only.
- This GitHub connector has no workflow-dispatch action; no new run was started. Do not claim collection is running.
- Existing capture run #46935600634 is one qualifying UTC date; at least three more qualifying dates are needed to meet the current four-date coverage gate. A future 4h capture is useful incremental evidence but not enough by itself.
- User-facing workflow URL: https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml

## Fresh CI and PR state (2026-12-07 morning)
- PR #141 docs-only head `2c235903d5ca610bcd20e240377536fd6e7c0cf1`; exact-head CI #1231 run `47715821213` completed successfully. PR remains Draft/open/not merged.
- PR #144 remains Draft, base `research/market-walkforward-regimes`, head branch `research/decision-ledger-v2-validator`; latest old exact-head CI #1195 passed before the new commit. This session added exact-type schema validation: schema_version must have exact Python int type and equal 2. Added tests rejecting 2.0 and True. Commits: validator `5a21e1fd3554c2dd7fd4bd9d740062658fc0fd83`, tests `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`. No new CI run was returned for the new head; do not claim tests passed.
- PR #148 head remains `deeb61e9265b91aaf80c93a6d3120818a63b016a`, old exact-head CI #1215 passed before #144 changes. Retest after #144 base update/merge.
- PR #149 head remains `e1e4c6c94c4e099d28e1110eb933a866c193133f`, exact-head CI #1223 passed on that head. Outstanding writer defects remain: exact int schema version; exact replay must compare denormalized indexed columns to canonical event before acknowledging. Do not merge.
- PR #12 Shadow Prediction Quality Layer remains Draft/open, base `research/market-discovery-engine-v1`, head `research/prediction-quality-layer-v1`, head SHA `b740527e1ce0f461a88d6d666f15c7b7488d2058`. GitHub reports mergeable=false. No CI run was found for this head on either pull_request or push events in this inspection. It touches a broad research surface (prediction quality, execution-cost backtest, Strategy B replay/candidate comparison, pattern mining/rolling/transfer/holdout and validation workflow), so do not merge wholesale or create a parallel AI model. Needs a dedicated audit/rebase and focused CI before any integration.
- PR #12 docs clearly state shadow-only, no Telegram/production DB/order path. It uses OI/price positioning proxies, not actual liquidation prints. Calibration is train-only then frozen for chronological holdout. These are sound safety constraints but not proof of predictive edge.
- Existing branch PR dependency order remains #144 -> #148 -> rebase/retest #149. All research PRs remain Draft.

## Production boundary
- Production main and FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No production code, runtime, database, strategy, risk/leverage/SL/TP, add-on activation, credentials or exchange behavior changed.
- No FadeHost Redeploy needed. No live orders enabled.


## Follow-up verification — 2026-12-07 15:00 Moscow
- Capture run #47768373323 completed successfully; exact details and raw artifact hashes are archived in `chat_history/2026-12-07-capture-run-9-results.md`. This is the second qualifying capture UTC date (Dec 2 and Dec 7), not yet enough for the four-day coverage gate.
- Rechecked both source SQLite databases and built a local exploratory pooled copy. All integrity checks passed; 3,360 paired feature rows and 6,720 derivatives snapshots across seven symbols. Pooled directional event study still has only two independent 24h clusters; all mean net returns at 1/5/15m were negative at the fixed 12 bps assumption. Do not interpret as a validated strategy rejection or trade instruction.
- The canonical merge script intentionally refuses publication until four qualifying UTC dates per symbol (>=60 paired closed minutes/day); two additional qualifying dates remain.
- PR #144 exact head `ca7dba2aeae79ffa5811221a471c57f8dfd0d585` now passed exact-head push CI #47765585876 and PR CI #47765589106. PR remains Draft/research-only.
- PR #149 remains at `e1e4c6c94c4e099d28e1110eb933a866c193133f`; prior CI #47704524992 passed that head but two independent audit issues remain: exact-int schema version check and indexed-column verification on exact replay. Do not merge until fixed and retested.
- PR #148 remains dependent on #144 and needs retest after dependency correction. PR #141 documentation branch head `52a33e0b3444877ed67aeed93c0f809a5407a3dc` has exact-head CI #47765666959 passed; this update advances that docs branch.
- Production main/FadeHost SHA remains `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no production/deployment/risk/strategy changes. Real orders remain disabled.


# 2026-12-07 — afternoon continuation

## Exact-head CI updates

- PR #149 current head: `7b2917069af72de07648f7a0505721bd82179004`. Push CI #1240 (run `47816353421`) and PR CI #1241 (run `47816359368`) both completed successfully. The PR workflow passed Python compilation, safe-default import, deterministic strategy/research tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and the 180-day spot–perpetual historical backtest. The 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped by conditions. Do not interpret this as futures-scalping edge or profitability evidence.
- The #149 code changes on the latest head address both previously identified review defects: exact integer schema-version enforcement (rejecting `2.0` and `true`) and exact-replay verification of denormalized indexed columns against the canonical event. Regression tests cover both cases. PR remains Draft; CI success is not a reason to merge before dependency reconciliation and review.
- PR #148 exact-head CI #1215 (run `47696063323`) completed successfully on `deeb61e9265b91aaf80c93a6d3120818a63b016a`; executed steps included compile, safe-default import, deterministic tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. It still needs rebase/retest against the final merged #144 base before merge.
- PR #144 exact-head CI #47765589106 passed on `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`. Keep Draft pending review and sequence reconciliation.
- PR #141 documentation branch exact-head CI #1238 (run `47816218005`) passed on the current docs head `ae7ed8f8d55eeb6c5ddb484f0a027a3eb8b08077`. Executed compile/import, safe-default checks and deterministic add-on/reliability/API/scan-diagnostics, signal/balance/position-sizing, atomic persistence/audit-event, Strategy B score/REST/reversal and WebSocket lifecycle regression groups all passed. Conditional 7-day diagnostic/replay/backtest steps were skipped.

## Dependency and decision

- Required sequence remains #144 → #148 → #149. #144 is the validator base; #148 carries incremental open-scan lifecycle semantics; #149 is the v2 SQLite writer stacked on #148. Do not merge out of order. After #144 merges, rebase #148 and rerun exact-head CI; after #148 merges, rebase #149 and rerun exact-head CI.
- No unresolved inline review threads were returned for #144/#148/#149 at this check. Earlier review concerns have corresponding code/tests in current #144/#149 heads, but independent review and branch-stack reconciliation remain required.
- PR #149 description previously cited old head `e1e4c6c...`; update it to current `7b291706...` and current CI results before treating the PR record as current.
- No production code, DB/schema, Strategy B, add-on activation, risk/leverage/SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed. Production and FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.

## Microstructure research status

- Latest capture run #47768373323 (2026-12-07) and prior run #46935600634 (2026-12-02) provide two qualifying UTC dates. Coverage gate remains at four qualifying dates per symbol with at least 60 paired closed minutes/day; two additional qualifying dates are still required.
- The pooled exploratory event study remains underpowered (two independent date clusters) and all four tested directional hypotheses had negative mean net returns at the assumed 12 bps round-trip cost. This is not a validated strategy rejection, nor a reason to loosen Strategy B or activate add-ons.
- The four-hour capture workflow remains manual `workflow_dispatch`; no capture was started in this continuation.

## User instruction and continuity

- Continue to critically assess proposals rather than agree by default. News/LLM remains an optional free-first research proposal only; audit/reuse existing shadow prediction components before creating parallel models. No news/LLM signal may change Strategy B or production filters before independent, cost-aware validation and explicit approval.
- User action: none now. Do not update FadeHost. Next useful checkpoint is after a fresh qualifying capture date or after PR #144 dependency merge/rebase state changes.


## Follow-up verification — 2026-12-07 17:37 Moscow

- Documentation branch commit `45f4b95c14e9628be5445ddc2e00b3818f14a4a3` is now verified by exact-head PR workflow run `47826162595`: completed successfully. Executed syntax/compile, safe-default import, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/position-sizing tests, atomic signal/audit persistence tests, Strategy B score/REST/reversal tests, WebSocket reconnect lifecycle tests, bounded BingX historicalTrades probe tests, BCH replay utility tests and early-reversal diagnostic tests all passed. Conditional 7-day diagnostic/replay/backtest steps were skipped.
- PR #149 current head `7b2917069af72de07648f7a0505721bd82179004`: exact-head PR workflow run `47816359368` passed. Passed compile/import, deterministic strategy/research suite, EVAA helper regression suite, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. The 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward stages were skipped. Do not treat this as futures scalping evidence.
- PR #148 head `deeb61e9265b91aaf80c93a6d3120818a63b016a`: exact-head workflow run `47696063323` passed compile/import, deterministic suite, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. It still needs rebase/retest after #144 merges.
- PR #144 head `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`: exact-head workflow run `47765589106` passed the same core compile/import, deterministic, EVAA helper, public smoke and 180-day spot–perpetual backtest stages. Optional research stages skipped.
- All PRs #141/#144/#148/#149 remain open Drafts; review-thread queries returned no inline threads for #144/#148/#149. No merge was performed. Required order remains #144 -> rebase/retest #148 -> merge #148 only after its updated checks -> rebase/retest #149.
- Production/FadeHost unchanged at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no server update required.
- Capture coverage still has two qualifying UTC dates; do not lower the four-date threshold. No new capture was started.


## Independent validator audit — 2026-12-07 evening

- Code review of PR #144 validator found an input-hardening defect: malformed JSON `decision_id` values such as arrays could be recorded as invalid and then crash a set comprehension with uncaught `TypeError`, instead of returning a structured invalid report.
- Fixed on `research/decision-ledger-v2-validator`: only non-empty string decision IDs enter the set. Added regression test `test_non_string_decision_id_is_rejected_without_crashing`.
- Latest PR #144 branch head: `c01ac5012fa29c18c27f33ba73a5d7ac16835122`. This exact head has not yet had a workflow run. Workflow `.github/workflows/python-validation.yml` supports `workflow_dispatch`; user can manually run it on branch `research/decision-ledger-v2-validator` if no PR run appears.
- Confirmed PR #144 validator branch and PR #148 lifecycle branch diverged from `ea521043110e160af61033977c11e046569aee11`: #144 branch is 2 commits ahead, #148 branch is 2 commits ahead. #148's prior successful CI used old validator base and is not integration proof. Reconcile/rebase after #144 latest head is validated, then rerun #148 CI.
- PR #149 current head CI remains green but it is stacked on the current old #148 branch. Do not merge any part of the stack until dependencies are reconciled and exact-head CI is green.
- No production code, runtime DB, Strategy B, addons, risk, leverage, SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed. No Redeploy required.


## Latest CI and dependency checkpoint — 2026-12-07

- PR #144 validator head `c01ac5012fa29c18c27f33ba73a5d7ac16835122`: push workflow run `47844918843` passed. Compile/import, deterministic strategy/research suite including Decision Ledger tests, and EVAA helper regression suite passed. Exact-head PR workflow run `47844926855` was still running the 180-day read-only spot–perpetual backtest at the last check; do not claim PR CI success until complete.
- The new malformed decision-ID fix and regression test are committed to the validator branch. The test proves a list-valued decision_id returns a validation failure rather than throwing TypeError.
- Updated branch comparison: validator branch (#144) is 4 commits ahead of common ancestor `ea521043110e160af61033977c11e046569aee11`; lifecycle branch (#148) is 2 commits ahead; branches are diverged. The earlier #148 CI run is not integration evidence for the latest validator commits. Rebase #148 onto #144 head only after #144 exact-head PR CI passes, then rerun #148 CI.
- PR #149 writer CI remains successful on its own prior head but is stacked on the unreconciled #148 branch; do not merge.
- Docs branch latest head from the preceding update was `46705e0aba6278bda67e6d9d24521df4f50b14b3`; no exact-head workflow was returned for that docs head. Keep PR #141 Draft.
- No production/FadeHost changes; production runtime remains verified at `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No Redeploy.


## Latest authoritative checkpoint — 2026-12-07

# 2026-12-07 — validator CI completion and lifecycle rebase

## Verified exact-head CI for PR #144
- PR #144 head `c01ac5012fa29c18c27f33ba73a5d7ac16835122` completed exact-head pull_request workflow run #1250, run ID `47844926855`, conclusion `success`.
- Compile, dependency install, safe-default import, deterministic strategy/research tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and 180-day spot–perpetual backtest passed.
- Conditional EVAA historical audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped. This is not futures-scalping edge evidence.

## PR #148 lifecycle rebase
- Rebased PR #148's lifecycle changes onto the exact PR #144 head above.
- New PR #148 head: `6bf6cef817673bdda960ad287dc49e086db71f71`.
- Branch comparison is now clean: #148 is exactly one commit ahead of #144 and zero commits behind; only `scripts/decision_ledger_validate_v2.py` and its test file differ.
- The rebased validator retains the malformed non-string `decision_id` crash fix from #144. It also keeps accepted persistence reconciliation pending/incomplete in open/aborted scans, while finished scans require exactly one reconciliation.
- Added/retained three lifecycle regression tests: open accepted item pending persistence, open missing work item, and finished scan missing reconciliation.
- PR #148 remains Draft. Prior CI #1215 (`47696063323`) validated only the pre-rebase head `deeb61e...`, not the new head. No exact-head workflow run/status has appeared for `6bf6cef...`; do not merge until it is validated.

## CI trigger finding
- Inspected `.github/workflows/python-validation.yml` at PR #144 base head. Push branch filters do not include `research/decision-ledger-v2-open-scan-lifecycle`; pull_request base-branch filters include only `main` and `research/market-walkforward-regimes`, not `research/decision-ledger-v2-validator`.
- This explains why the rebased stacked PR #148 has no automatically triggered exact-head run. The old #148 CI run was on its former target/head and is not reusable.
- Next engineering task: provide a safe CI route for this stacked research PR (e.g. explicitly extend the research workflow trigger on the validator branch, or use a temporary validation PR targeting an already-enabled base). Do not merge or claim CI success until exact-head tests complete.

## Dependency and production safety
- Required research dependency order remains #144 -> #148 -> rebase/retest #149.
- PR #149 remains Draft and must be reconciled after #148 is finalized; its prior successful CI does not validate any future rebase.
- No production main.py, database/schema, Strategy B, add-on activation, risk/leverage/SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed.
- Production/FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.

## Standing project instructions
- Challenge user proposals instead of agreeing automatically; review project-wide context.
- Preserve Strategy B and production risk/execution settings. Keep all new ledger/news/LLM work research-only until independently validated and explicitly approved.
- Keep the user’s manual actions minimal; report exact server update requirement only after a production merge.


# 2026-12-07 — Decision Ledger v2 dependency merge and writer rebase

## PR #144 merged into research branch
- PR #144 exact-head CI #1250, run `47844926855`, passed on `c01ac5012fa29c18c27f33ba73a5d7ac16835122`.
- Merged PR #144 into `research/market-walkforward-regimes` only. Merge commit: `76b7734cddb6563bd6af8678f932a1a5cc7f658b`.
- This does not merge to production `main`; no FadeHost deployment.

## PR #148 lifecycle rebase and workflow routing
- PR #148 was rebased onto the merged research base. Current head: `92e3df9a8960e39981762d00facdcfe5d01bcc36`.
- Branch comparison against `research/market-walkforward-regimes`: exactly 1 commit ahead, 0 behind. Diff is limited to validator lifecycle behavior, its regression tests, and CI wiring.
- The current validator retains the malformed non-string `decision_id` crash guard and exact integer schema_version validation from PR #144.
- PR #148 exact-head CI run #1267 (`47878839691`) was still in progress at archive time; push run #1266 (`47878827757`) passed compile/import, deterministic tests and EVAA helper tests, while external/backtest stages were skipped on push.
- CI workflow now includes the lifecycle branch as a PR base and a conditional writer test step that runs only for PR head `research/decision-ledger-v2-sqlite-writer`. This is intended to let the stacked writer PR receive the correct tests after lifecycle branch merges.
- Temporary validation PR #150 was closed unmerged after its exact-head CI #1259 (`47852561131`) passed.

## PR #149 SQLite writer rebase and review
- Writer-only change rebased onto current lifecycle head `92e3df9a8960e39981762d00facdcfe5d01bcc36`.
- Current writer head: `aa2882c8c1b06fab63c872fdcc511a4ad404b966`.
- Branch comparison: exactly 1 commit ahead, 0 behind. Diff contains only `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`.
- Important cross-review correction: the old writer branch had a validator diff that weakened exact schema_version typing (it allowed numeric `2.0`) and removed the non-string decision_id guard. These validator changes were deliberately NOT transplanted. Current base's strict `type(value) is int` rule and malformed-ID handling are preserved.
- Exact-head push run #1268 (`47878900935`) and PR run #1269 (`47878920075`) were in progress at archive time; deterministic tests had started. Do not merge until the writer-specific test step and full PR workflow pass.
- PR #149 remains Draft.

## Production and runtime safety
- Production `main` remains unchanged at verified deployed SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No FadeHost Redeploy.
- No `main.py` instrumentation, production DB/schema access, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, Telegram changes, BingX orders or auto-trading.
- All Decision Ledger v2 work remains a disconnected research-only sidecar prototype; no automatic learning or production signal influence.
- Existing microstructure evidence remains insufficient for strategy promotion: only two qualifying UTC dates so far, negative exploratory net markouts under the fixed 12 bps cost assumption, and incomplete execution/funding calibration.

## Next sequence
1. Complete exact-head CI for #148 and merge it into the research branch only after success.
2. Confirm #149 remains exactly one commit ahead of the merged lifecycle base and run exact-head CI.
3. Independently review SQLite schema preflight, durability, append/replay, corruption handling and export atomicity before considering merge.
4. Keep #149 Draft if any test, provenance, durability or API-contract concern remains.
5. No production integration until a separate instrumentation design is approved, production DB backup/integrity/FK evidence is reviewed, shadow parity is demonstrated, and a human-reviewed promotion gate is met.

## Standing user instructions
- Challenge ideas rather than agree automatically; explicitly state when a proposed feature is premature or harmful.
- Continue reviewing the whole repo and existing work, avoid duplicate modules.
- Minimize user manual actions and report precise server-update requirements only after a production change is merged.
- Maintain cross-chat continuity by updating this context archive at milestones.


# 2026-12-07 — lifecycle merge, writer stack cleanup, export safety review

## Research-only merges completed
- PR #144 merged into `research/market-walkforward-regimes` as `76b7734cddb6563bd6af8678f932a1a5cc7f658b`, after exact-head PR CI #1250 passed.
- PR #148 merged into the same research branch as `eb8bdacf0b49ef50da182ce86b80cc66cbea3c39`, after exact-head PR CI #1267 passed.
- Both merges are on the research branch only. Neither was merged to production `main`.

## PR #149 writer stack
- Writer branch rebased onto the merged research base; current head `b9297722e78ce368b83c0871c73a40754ed0c297`.
- Branch comparison against `research/market-walkforward-regimes`: exactly 1 commit ahead, 0 behind. Diff contains only `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`.
- PR #149 retargeted to `research/market-walkforward-regimes`; remains Draft.
- Exact-head PR CI #1275 (`47879752388`) is queued at archive time; push CI #1274 (`47879742042`) is running. Prior run #1269 passed the writer-specific tests on the preceding head but is not current-head evidence.
- The previous validator regression from the old writer branch was deliberately not carried forward: strict exact integer `schema_version` and malformed non-string `decision_id` handling remain unchanged in the merged base.

## Export crash-consistency correction
- Independent review found that two hard-link operations cannot make a JSONL+manifest pair crash-atomic.
- Updated writer docstring and comments: JSONL is linked first, manifest last as commit marker; consumers must require both files and verify the manifest SHA-256. A process crash between links can leave an orphan JSONL without a manifest; that orphan is incomplete and must not be consumed. The writer refuses to overwrite pre-existing paths.
- Added regression test `test_export_rolls_back_jsonl_if_manifest_publication_fails` to verify ordinary failure on the second link removes the first link. This does not claim to simulate abrupt process termination.
- Latest writer head `b929772...` includes this correction and requires fresh exact-head CI.

## CI details and limitations
- PR #148 exact-head CI #1267 passed compile/import, deterministic tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and 180-day spot–perpetual backtest.
- Conditional futures portfolio, microstructure and walk-forward stages were skipped. Do not treat these validations as proof of futures scalping edge.
- Writer PR CI must execute its conditional writer-specific tests and complete its exact-head workflow before merge.
- Writer remains research-only; no production event writer or automatic learning loop.

## Production and runtime safety
- Production `main` and FadeHost remain at verified deployed SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No Redeploy.
- No `main.py` instrumentation, production DB/schema access, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, Telegram changes, BingX orders or auto-trading.
- Existing microstructure evidence remains insufficient for strategy promotion: only two qualifying UTC dates, negative exploratory net markouts under fixed 12 bps assumed cost, and incomplete execution/funding calibration.

## Next steps
1. Wait for exact-head PR CI #1275 on writer head `b929772...`.
2. If all tests pass, independently review the sidecar schema, preflight, WAL durability, append/replay, corruption handling and export semantics.
3. Keep PR #149 Draft if any provenance, durability, or contract issue remains.
4. No production integration until a separately approved instrumentation design, production DB backup/integrity/FK review, shadow parity and human-reviewed promotion gate exist.

## Standing user instructions
- Challenge ideas rather than agree automatically; explicitly say when a feature is premature or harmful.
- Review whole repo and existing work; avoid duplicate modules.
- Minimize user manual actions and state exact server update requirements only after a production change is merged.
- Maintain cross-chat continuity with milestone archive updates.


## 2026-12-07 20:40 Moscow — writer exact-head CI progress
- PR #149 current head remains `b9297722e78ce368b83c0871c73a40754ed0c297`, one commit ahead/zero behind research base.
- Exact-head PR workflow #1275, run `47879752388`: compile/import, deterministic suite, writer-specific tests (including second-link rollback), EVAA helper tests and public BingX spot–perpetual smoke all passed.
- The 180-day spot–perpetual backtest is still running; no final workflow conclusion yet. Do not merge before completion.
- Push CI #1274 passed deterministic stages; conditional research stages were skipped.
- PR #149 remains Draft. No production changes or FadeHost redeploy.


# 2026-12-07 — FadeHost memory budget and writer CI completion
- User screenshot shows FadeHost Free runtime at 207/256 MB RAM (~80.9%), with ~49 MB remaining and a near-memory-limit warning; disk 0.5/3 GB. Deployed SHA shown as 3f5c599, matching verified production SHA 3f5c599319b72bfce5c8c758a52d47ccaab59742.
- This is a point-in-time dashboard reading, not proof of a leak or peak RSS. No restart/redeploy should be used as a memory fix.
- Read-only main.py audit: pandas and numpy are imported at startup; 14 symbols × five timeframes; KLINE_LIMIT=300, MIN_CANDLE_ROWS=205; candle_cache stores per-symbol/timeframe DataFrames and returns copies; Strategy B enriches copies of all five timeframe frames. WS dedupe history is capped at 5,000 IDs/symbol and WS closed-candle buffer at 300 rows/symbol; reconnect clears WS candle/current-minute buffers.
- Potential optimization targets: repeated DataFrame copies, temporary indicator frames/Series and per-minute pd.concat in WS candle append. Do not patch blindly: capture RSS at startup, full scan, reconnect and sustained operation first; preserve 205-row indicator minimum, data continuity and Strategy B parity. No memory leak or single dominant cause has been established.
- News/LLM/ML research stays outside FadeHost; no torch/transformers/model weights or large datasets in the 256 MB process. Keep dependencies lean. If measured peak remains unsafe after verified low-risk optimizations, recommend more RAM instead of fragile hacks.
- PR #149 exact-head workflow #1275/run 47879752388 on b9297722e78ce368b83c0871c73a40754ed0c297 is now completed with success. Conditional optional market research stages were skipped; no strategy edge inferred. PR remains Draft/research-only, not integrated/deployed.
- PR #141 docs exact-head workflow run 47880100197 passed on f1726b485fe087977f5a97be3cc3ce8e1a35da90.
- Production/FadeHost unchanged at 3f5c599319b72bfce5c8c758a52d47ccaab59742. No Redeploy.


## 2026-12-07 21:38 Moscow — CI verification follow-up
- PR #141 documentation branch exact head `1526b33cf5c906f7dd42fba6d618c2b57468f136` passed exact-head PR workflow #47886003661 (completed/success). This validates the current docs head, not just the preceding commit. PR #141 remains Draft/open for review.
- PR #149 writer exact head `b9297722e78ce368b83c0871c73a40754ed0c297` exact-head PR workflow #47879752388 completed/success. Passed compile/import/safe-default checks, deterministic strategy/research tests, writer-specific regression tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day read-only spot–perpetual historical backtest. Optional EVAA audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward stages were skipped. Passing CI validates code/test integrity, not a trading edge. PR #149 remains Draft, research-only, unmerged and not deployed.
- FadeHost screenshot still reports 207/256 MB (~81%) on the deployed production SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No new memory telemetry is available; do not claim a leak or patch memory blindly. No Redeploy.
- Next technical gate: independent review of writer durability/replay/schema/export semantics; separately design a lightweight, opt-in RSS sampler for FadeHost only after confirming platform/process constraints. It must not import new dependencies, write to trading DB, or alter Strategy B decisions. First measure before optimizing.


## 2026-12-07 22:04 Moscow — code-level FadeHost memory audit
- Re-read production main.py at deployed SHA 3f5c599. Fourteen symbols × five timeframes × 300 rows × seven 64-bit columns gives about 1.18 MB raw numeric candle payload across 70 cached DataFrames (before pandas overhead). This cache alone is unlikely to explain 207 MB; not a measured RSS estimate.
- Cache returns copies, REST refresh stores a copy, and Strategy B enriches frames/intermediate Series; transient allocation peaks are possible but unmeasured. WS buffers are bounded at 300 candles/symbol and 5,000 trade IDs/symbol. Per-minute one-row DataFrame + pd.concat causes bounded copy churn, not proof of a leak.
- No memory telemetry implementation was found in main.py by code search. FadeHost dashboard 207/256 MB is a point-in-time platform reading; do not infer leak/root cause.
- Do not lower 205-row indicator minimum, shrink history, remove WS provenance or schedule gc.collect() without measurements. Next step: minimal access-controlled Linux /proc/self/status VmRSS/VmHWM diagnostic, no new dependencies, DB writes or strategy changes. Keep news/LLM/ML outside FadeHost.
- PR #149 exact-head CI #1275/run 47879752388 succeeded; PR #141 exact-head CI run 47893350364 succeeded on docs head 2d6e891. Both PRs remain open/Draft. Production/FadeHost unchanged at 3f5c599; no Redeploy.


## 2026-12-07 22:30 Moscow — PR #151 admin memory diagnostics
- Draft PR #151: https://github.com/danil0555/gold-bot/pull/151, branch `feature/admin-memory-diagnostics`, current head `bb25759c8c8483356666251a0607f107e6124c13`.
- Adds dependency-free read-only `/proc/self/status` VmRSS/VmHWM helper and admin-only Telegram `/diag_mem`, protected by existing allowlist. No DB writes/reads, network calls, new dependencies or strategy/risk/order changes. Unit tests cover normal, unavailable, malformed, missing, wrong-unit and negative values.
- Exact-head CI has not yet appeared. Keep PR Draft and do not deploy. Workflow dispatch is not available in connected GitHub tools.
- VmRSS/VmHWM are process metrics, not total container/cgroup memory; compare cautiously to FadeHost dashboard. Existing 207/256 MB reading is not proof of a leak.
- Production/FadeHost unchanged at `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy. PR #149 remains research-only Draft despite passing CI.


## 2026-12-07 23:20 Moscow — exact-head memory diagnostics CI verified
- PR #151 remains Draft/open: https://github.com/danil0555/gold-bot/pull/151. Exact branch head is `bb25759c8c8483356666251a0607f107e6124c13`.
- Both exact-head checks completed successfully: push workflow #47903814330 and pull_request workflow #47903848048. Job `syntax` passed. Optional 7-day early-reversal diagnostic, BCH replay and 7-day backtest stages were skipped; no market research artifact or trading-edge result is implied.
- Code review of the PR diff: helper reads only Linux `/proc/self/status` VmRSS/VmHWM and returns unavailable on missing/malformed data; Telegram `/diag_mem` checks the existing `ALLOWED_DIAG_USER_IDS` allowlist and reports process RSS/peak, explicitly not total container usage. No DB, network, exchange, strategy, risk, leverage, add-on or order-execution changes; no new dependencies. Five isolated helper tests are included in CI.
- CI success is not deployment verification. Keep PR #151 Draft; do not merge/deploy/restart while the user has asked to avoid server changes and the FadeHost 256 MB limit is tight. First obtain measured process RSS only after an explicitly approved deployment window; compare with platform container memory cautiously.
- PR #141 documentation branch latest head `683cc7ac2873809023273ce81c1ccf38188a3648` also passed exact-head PR workflow #47903891464. PR #141 remains Draft/open; this validates docs only, not a merge.
- Production GitHub main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production code, runtime DB, Strategy B, add-ons, risk/leverage/TP, exchange behavior or FadeHost deployment changed. No user action / no Redeploy.
- Next: preserve this CI evidence in the archive; continue code review of the Decision Ledger v2 writer and research pipeline without mixing it into production. Keep the two-date microstructure event study below its four-qualifying-date gate.


## 2026-12-07 23:50 Moscow — Decision Ledger v2 validator hardening PR #152
- Exact-head docs CI for prior checkpoint `b772752bbfc88d1f086301f6cf14a89454f01626` passed push run #47910485585. PR #141 remains Draft/open.
- New code review found validator/writer envelope mismatch: standalone `validate_events_v2` did not reject decision_id on scan_started or work_item_id on any scan lifecycle event, although writer _check_envelope rejects both for all scan events. Also boolean `candidate_evaluated.attempt=True` could compare equal to manifest integer 1.
- Created Draft research-only PR #152 https://github.com/danil0555/gold-bot/pull/152, branch `research/decision-ledger-v2-validator-envelope`, base `research/market-walkforward-regimes`, exact head `bc2cf796393bf2bd02bb151def20b0cb7d00e3b1`. Fixes strict scan event IDs and strict positive integer attempt; adds regression tests and branch push CI filter.
- Exact-head push CI #47915735578 and PR CI #47915773102 were running at checkpoint time. Compile passed; deterministic tests in progress. Do not mark validated or merge until both checks complete.
- No production code/DB/strategy/risk/exchange/deployment changes. Production and last verified FadeHost SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`; real orders disabled, add-ons disabled, no Redeploy.


## Latest continuation checkpoint — 2026-12-08 00:35 Moscow
- PR #152 validator branch current head `8be40a2e701b4d409dba2be99de47f2405b7fb80`; exact-head push CI #1298/run 47923874303 passed compile, safe-default import, 177 deterministic strategy/research tests and EVAA helper tests. PR remains Draft/research-only.
- Important test boundary: writer implementation/tests live only in PR #149, not PR #152. A temporary attempt to run the writer test file on #152 failed because the file was absent; the workflow condition was reverted and exact-head #1298 passed. Do not describe that intermediate failure as a code defect.
- Correct dependency sequence: integrate #152 into `research/market-walkforward-regimes` after review; then rebase #149 onto the updated base and rerun writer tests against the tightened validator. PR #149 current head b9297722e78ce368b83c0871c73a40754ed0c297 passed prior writer CI #1275, but not against the #152 validator yet. Both PRs stay Draft.
- PR #149 source includes exact integer schema_version checks and exact-replay verification of denormalized indexed columns; tests cover bool/float schema version and corrupted indexed columns. Storage remains application-level append-only, not forensic-proof; export JSONL+manifest is not crash-atomic as a pair.
- PR #141 documentation branch head 3d7062574f0edcb0305969541117d21412023188 passed exact-head PR CI #1293/run 47915946519. PR remains Draft/open. Earlier docs push run #1292 was cancelled on an older head and is superseded.
- PR #151 /diag_mem remains Draft; no deploy/restart. FadeHost is constrained to 256 MB and previous dashboard reading was 207 MB; process VmRSS is not total container usage.
- Production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production/runtime DB/Strategy B/risk/leverage/TP/add-on/exchange/deployment changes. Real orders off; add-ons off; no Redeploy.
- Microstructure inference still has only two qualifying UTC date clusters; keep four-date gate. No model or strategy is approved.


## Follow-up CI completion — 2026-12-08 00:35 Moscow
- PR #152 exact-head PR CI #1299/run 47923890835 passed on 8be40a2e701b4d409dba2be99de47f2405b7fb80. Deterministic validator/research tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest passed. Exact-head push CI #1298/run 47923874303 also passed. Writer tests are correctly excluded from #152 because writer source/tests belong to #149.
- PR #141 docs branch head ba883963c20c0097ffbe71035cb5b2c3c3cfb81c passed exact-head PR CI #1301/run 47924259147. All executed deterministic production regression groups passed; optional online diagnostic/replay/backtest stages skipped. PR #141 remains Draft/open.
- PR #149 remains Draft on old research base eb8bdacf0b49ef50da182ce86b80cc66cbea3c39. Its earlier writer CI #1275 passed against the prior validator only. Required sequence: integrate #152 into research/market-walkforward-regimes, then rebase #149 and rerun writer tests against the updated validator.
- No PR merged to production; no FadeHost update. Production and last verified deployed SHA remain 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders off; add-ons off; no Redeploy.
- Microstructure sample remains at two qualifying UTC dates. No capture is running. GitHub connector does not expose workflow_dispatch, so a new capture cannot be started from this session. Manual workflow is .github/workflows/microstructure-capture.yml; if the user starts a 4.5h run around 21:35 UTC on Dec 7, it may add the Dec 8 UTC date if at least 60 paired closed minutes per symbol pass coverage. This would produce at most a third distinct qualifying UTC date; another separate date is still required. Capture is read-only public market data, not production bot runtime.


## Research merge and writer rebase — 2026-12-08
- PR #152 was squash-merged only into `research/market-walkforward-regimes` as 4d3c68aac36e22a27d165eea06fa1cfc6f1507aa after exact-head push CI #1298 and PR CI #1299 passed. Production main remains unchanged.
- PR #149 writer branch rebased onto the new research base. New head 18e53dde73955149eaff6f9c215c919dfbe74d51; exact comparison: 2 commits ahead, 0 behind, only writer source and writer test files.
- PR #149 exact-head push CI #1305 passed. PR CI #1306 has passed compile/import/safe defaults, deterministic strategy/research tests, Decision Ledger v2 writer regression tests, EVAA helper tests and public BingX spot–perpetual smoke. Its 180-day spot–perpetual historical backtest was still running at this checkpoint. Keep PR Draft until full #1306 success.
- PR #141 docs branch head aae39dc7f32e1756453d76e78d01c56b66e2cf64 passed exact-head PR CI #1303; PR remains Draft.
- No production code, runtime DB, Strategy B, signal filters, risk/leverage/TP, add-ons, exchange behavior or FadeHost deployment changed. Production and last verified FadeHost SHA remain 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders off; add-ons off; no Redeploy.
- Microstructure evidence still needs more qualifying UTC dates; no capture is running. The GitHub connector cannot dispatch workflow_dispatch. Workflow file: .github/workflows/microstructure-capture.yml. A user-initiated 4.5h public-data capture may add one additional qualifying UTC date if coverage passes; it will not by itself meet the four-date threshold.


## Decision Ledger writer merged — 2026-12-08 00:59 Moscow
- PR #149 merged only into `research/market-walkforward-regimes` as 9026829e5d38cd0de5b65ded5ecceff73e6f997a after exact-head push CI #1305 and PR CI #1306/run 47924808335 passed. PR CI included writer regression tests and 180-day read-only spot–perpetual backtest. The earlier review findings (strict integer schema version; indexed-column exact replay validation) are fixed and tested.
- Research branch now contains validator hardening PR #152 and SQLite writer PR #149. Latest verified writer source blob on branch: c0080779b210dac26d7a2df37782be346c10c7be. Post-merge branch CI #1309/run 47929073238 is running; verify before declaring branch CI green.
- Writer remains research-only. Append-only triggers/hash are not forensic-grade tamper-proof; JSONL+manifest publication is not crash-atomic as a pair; consumers must require both and verify hash. No production integration, live DB, telemetry or strategy-learning connection exists yet.
- PR #141 documentation branch remains Draft; latest pre-update exact-head PR CI #1303 passed, but this new archive/context update needs fresh CI.
- Microstructure sample remains only two qualifying UTC dates (Dec 2 and Dec 7). A user-started 4.5h capture around 00:59 Moscow Dec 8 may add Dec 8 as third qualifying UTC date if coverage includes >=60 paired closed minutes per symbol. A separate qualifying Dec 9 capture will still be needed for four-date threshold. Correct UI link: https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml. duration_hours=4.5; leave default symbols unchanged. Public read-only data; does not affect FadeHost.
- Production main and last verified FadeHost deployed SHA remain 3f5c599319b72bfce5c8c758a52d47ccaab59742. No production merge/deployment, no Redeploy. Real orders off; add-ons off.


## Latest checkpoint — 2026-12-08 10:26 Moscow
- User-launched capture run #47929786318 completed successfully from main SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`. Raw artifact #16126696009; event report #16126815748. SQLite integrity ok; 7 symbols, 1,687 closed candles, 1,680 paired feature rows, 3,360 derivatives snapshots. Per symbol: 240 feature minutes total, 117 on UTC Dec 7 and 123 on Dec 8. Actual duration about 4h (not 4.5h; run input screenshot showed `4`).
- Verified independent-day coverage from runs #46935600634, #47768373323 and #47929786318: Dec 2, Dec 7, Dec 8 = 3 qualifying UTC days/symbol. Need Dec 9 as fourth day with >=60 paired closed minutes/symbol. Do not lower aggregate gate (4 days, >=60 min/day).
- Standalone event study at fixed 12 bps still insufficient independent clusters (2 clusters); no hypothesis approved. 15m OI sell-pressure SHORT mean net +2.741 bps, n=23, only 2 clusters; exploratory only.
- Aggregation workflow: `.github/workflows/microstructure-multicapture-aggregate.yml`; requires successful run IDs and strict 4-day gate. User must manually dispatch a Dec 9 UTC capture (suggest 03:00 Moscow on Dec 9, duration 2.5h minimum or default 4h), then provide run URL. GitHub connector cannot dispatch workflow_dispatch.
- PR #149 post-merge research CI #1309/run 47929073238 success; PR #141 exact-head docs CI #1311/run 47929180785 success. PR #141 and #151 remain Draft/open.
- Production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production changes/deployment, no Redeploy. Real orders off; add-ons off.


## Latest continuation — 2026-12-08: scan-cap and DB-backup source audit
- Rechecked current production main SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`, current research branch `9026829e5d38cd0de5b65ded5ecceff73e6f997a`, open PRs and PR #141 CI. PR #141 exact-head CI run #1313 / 48010963470 passed on head `f132aff9eea6e6852043497da10f16c5e565c671`; PR remains Draft/open.
- Read-only audit found Strategy B scan selection bias: with add-ons disabled and the three-signal cycle cap reached, `scan_market()` breaks the fixed-order 14-symbol loop after the first three successfully persisted signals. Later symbols are not evaluated, so the accepted set is not ranked across the whole universe and earlier symbols receive priority. This may reduce REST calls/cycle duration; do not remove the cap blindly. Next step is an offline comparison of first-three behavior vs full-universe ranking, including API request count, scan duration, rate-limit errors and memory, before any runtime proposal.
- Read-only audit found `backup_and_verify_db()` logs a failed source `PRAGMA integrity_check` but continues to create/verify a backup; it does not run source `PRAGMA foreign_key_check`. This is a startup migration-guard weakness, not evidence that the actual FadeHost DB is corrupt. Next step: isolated tests and actual deployed DB evidence before any fail-closed production change.
- Confirmed current production CI already runs `tests/test_signal_audit_atomicity.py`, Strategy B quality/REST/reversal tests, WebSocket reconnect tests and replay tests. Do not duplicate those tests or repeat the stale claim that atomicity coverage is missing.
- Added audit record `chat_history/2026-12-08-scan-cap-and-db-guard-audit.md` and updated research roadmap. No runtime, DB/schema, Strategy B formulas, risk/leverage/SL/TP, add-ons, exchange behavior, real-order setting or FadeHost deployment changed. Production and last verified deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`; real orders off; C/D/E off; no Redeploy.


# 2026-12-08 — live database diagnostic and scan/backup review

## User-provided deployed bot diagnostic
The user ran the existing read-only Telegram command `/diag_db` on the deployed bot and supplied:

- `integrity: ok`
- `fk_violations: 0`
- `active_signals: 0`
- Counts: `market_candles=106458`, `market_health=0`, `personal_trades=0`, `settings=0`, `signal_events=760`, `signals=539`, `sqlite_sequence=2`, `subscribers=1`, `trade_events=0`, `trade_executions=0`, `trade_history=0`, `trades=0`, `user_balances=1`, `user_dialogs=0`, `user_risk_profiles=1`, `user_settings=1`, `users=1`.
- Interpretation: the deployed SQLite database passed its integrity check and reported no foreign-key violations at the diagnostic time. This is a useful baseline, not a backup-restore test, migration test, or guarantee of future integrity.
- `active_signals=0` means no active signal rows at that moment; it does not by itself indicate that the bot is stopped.
- 106,458 market candles and 539 signal rows are counts, not database file size or proof of trading performance.

## Production source review (main SHA 3f5c599319b72bfce5c8c758a52d47ccaab59742)
- `backup_and_verify_db()` checks source `PRAGMA integrity_check` but only logs a warning if it is not `ok`; it then proceeds to backup. It does not check source `PRAGMA foreign_key_check`. The user’s actual DB currently reports clean checks, so this is a defensive code weakness, not evidence of present DB corruption.
- `scan_market()` iterates the fixed `SYMBOLS` order and, when add-ons are disabled, stops B-only scanning after `MAX_SIGNALS_PER_CYCLE` persisted signals. This means the first three saved signals may be returned without comparing every symbol in the universe. This also reduces REST calls and scan duration; do not remove the cap blindly. Next step is a bounded offline/controlled comparison of scan completeness, ranking, REST request count, rate limits, duration and memory before any runtime change.
- Strategy B quality scoring is already centralized in `_strategy_b_quality_score()`; `vol_ratio` is part of the helper signature. Existing `tests/test_strategy_b_quality.py` covers live validation behavior when the volume bonus is absent. Do not repeat stale claims that the quality formula is duplicated without rechecking the current source.
- Production CI already includes Strategy B quality/REST/reversal and signal-audit atomicity regression tests. Avoid duplicate tests without a specific uncovered behavior.
- No production code, DB/schema, Strategy B thresholds, risk/leverage/SL/TP, add-ons, exchange behavior or FadeHost deployment was changed as part of this diagnostic review. Last verified deployed SHA remains 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders remain disabled; C/D/E remain disabled.

## Next safe work
1. Add isolated tests around source DB preflight behavior (integrity and FK checks) before proposing a narrowly scoped startup backup-guard change.
2. Keep any DB guard change in a separate PR, run exact-head CI and review failure behavior before deployment.
3. Study the scan cap without changing production: quantify how often early three-signal termination occurs and its cost/benefit; preserve API rate limits and the 256 MB FadeHost memory ceiling.
4. Do not ask the user to run more diagnostic commands unless a specific new read-only check is needed. User is non-technical and requires direct links and step-by-step instructions for any manual action.



## Production database backup guard merged — 2026-12-08 13:15 Moscow
- User-provided deployed /diag_db result: integrity=ok, fk_violations=0, active_signals=0; counts include 106,458 market candles, 539 signals, 760 signal events, one subscriber, one user, one risk profile and one user settings row. Point-in-time SQLite check only; not a restore drill or performance evidence.
- Reviewed production scan_market(): fixed symbol order; B-only scan stops after MAX_SIGNALS_PER_CYCLE persisted signals. This can prevent comparing every symbol; removing cap blindly risks extra BingX requests, scan latency and memory. Keep research-only until measured against rate limits, runtime and RSS.
- PR #153 (https://github.com/danil0555/gold-bot/pull/153) merged to production main as 3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8. It requires exactly one integrity_check=ok row and zero foreign_key_check violations before a migration backup is made; failure returns no backup, and existing init_db() aborts before schema changes. Added tests for FK violation rejection, non-ok integrity rejection, and clean backup content verification. Exact-head PR CI #1322/run 48028809072 and push CI #1321/run 48028805510 passed; dedicated tests passed in both.
- Production main.py current file blob SHA after merge: 29d04d8d04611b1908afee45510ddf15598226a8. No strategy, signal scoring, risk/leverage/SL/TP, add-ons, exchange behavior or order execution changes.
- IMPORTANT: GitHub production source is updated, but FadeHost has NOT been redeployed/verified. Last confirmed deployed runtime SHA remains 3f5c599319b72bfce5c8c758a52d47ccaab59742. User must perform a controlled FadeHost Redeploy to apply PR #153; preserve the existing DB file and do not reset/replace it. After deployment, verify startup and run read-only /diag_db again. Real orders remain disabled and C/D/E remain disabled.


### FadeHost deployment safety gate after PR #153
Do NOT Redeploy until checking actual FadeHost environment variables. Production main.py sets DB_PATH from env DB_PATH, default relative trading_bot_v9.db; BACKUP_DIR defaults beside DB_PATH. FadeHost App Hosting docs state deploy resets the app checkout under /data/app while only /data volume survives. The user's live DB path is unknown from repository data. User must inspect FadeHost app Settings → Environment variables; verify DB_PATH and BACKUP_DIR are both in persistent /data (not /data/app or a relative checkout path). Hide BOT_TOKEN and all secrets in screenshots. If DB_PATH is blank/relative or points inside /data/app, stop and establish safe backup/storage migration before deploy. PR #153 is merged in GitHub main but NOT yet deployed. Last verified runtime remains 3f5c599.
