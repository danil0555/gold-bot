# GOLD SCALPER development log — 2026-12-23

## Scope and guardrails
Work is restricted to feature/gold-scalper-module, miniapp/gold-collector/**, and isolated GOLD research files. No changes to the main bot, main.py, FadeHost runtime, production database, Strategy A/B, live risk, private BingX account API, real orders, leverage, secrets or Pages publication.

## Verified market-data integrity
- User ran M1 continuity SQL: no rows returned.
- User ran M5 continuity SQL: no rows returned.
- User ran duplicate candle-key SQL: no rows returned.
- User compared complete M5 candles to their five constituent M1 candles: 7 complete windows, 0 mismatches.
- Latest quote-gap analysis found three ~120-second intervals. Each interval contained two Worker runs and one recorded bingx_code_100410. This indicates API errors during scheduled collection, not absence of Cron invocations. Sparse one-minute book snapshots cannot reconstruct intraminute fills or stop/target path.

## Code changes in this checkpoint
- Added miniapp/gold-collector/migrations/0003_paper_ledger.sql.
  - Seeds one paper account at 100 USDT, fixed notional 10 USDT.
  - Adds forecast, trade and event tables with constraints and indexes.
  - Adds a partial unique index that enforces at most one globally active virtual trade (PENDING_ENTRY or OPEN).
  - Adds a unique event key for idempotent writes.
- Added miniapp/gold-collector/test-paper-schema.py.
  - Applies migrations 0001–0003 in an in-memory SQLite database.
  - Verifies account defaults, active-trade uniqueness, event-key idempotency and SQLite integrity.
- Added miniapp/gold-collector/src/paper-store.js with D1 batch-based forecast creation, fill, NOT_FILLED, close and snapshot methods. Execution sides and quantity are derived by the server; insufficient balance is rejected; duplicate closes cannot apply P&L twice.
- Extended migration 0003 with contract_specs and immutable contract-rule snapshots on each paper trade. The collector parses and persists public BingX contract size, quantity/price precision, minimum quantity/notional and maker/taker fee rates when complete. It continues market-data collection if optional contract metadata is incomplete; the repository blocks paper trade creation without required sizing and taker-fee specs.
- Paper fill quantity is calculated server-side from 10 USDT notional, contract size and quantity precision, rounded down, and checked against the trade's immutable min quantity/notional snapshot. The fill stores a separate default 15-minute timeout from actual fill time.
- Added atomic expiry for pending entry windows. It marks the pending trade NOT_FILLED, clears the active-trade pointer and records an idempotent event without changing balance. Added Promise.all regression coverage to verify only one competing forecast creates a pending trade.
- Added miniapp/gold-collector/test-paper-store.mjs, an integration suite using Node 22 node:sqlite to test real SQLite transaction behavior for the D1 repository.
- Updated validation workflow and manual deploy preflight to syntax-check the repository and run both schema and repository tests.
- Added implementation plan at planned_tasks/gold-scalper-autonomous-plan.md.

## Safety / deployment
- Added a collector guard that checks whether contract_specs exists before writing the optional metadata row. This protects the already-running public candle/quote collector until the remote D1 migration is explicitly applied.
- No remote D1 migration was applied.
- The protected deployment workflow was skipped by its approval gate; no deliberate manual deployment was triggered. Cloudflare Builds may still auto-build the configured branch, but the new repository module is not imported by the live collector yet.
- No Pages publication or production changes.
- The new migration will be applied only by the separately approval-gated D1 migration workflow, not by the code commit itself.

## CI evidence
- Run #79: https://github.com/danil0555/gold-bot/actions/runs/51353677211 — success; repository integration tests and schema checks passed.
- Run #80: https://github.com/danil0555/gold-bot/actions/runs/51353695623 — success at SHA eaec8912cf43e0f7ae48d643b1202c947342676b.
- Run #82: https://github.com/danil0555/gold-bot/actions/runs/51353955036 — success at SHA 1f9bfedb6ae60413c0d8db1156bed84ae2ccb06a; added SHORT Bid/Ask integration coverage.
- Run #86: https://github.com/danil0555/gold-bot/actions/runs/51354287237 — success at SHA 79d7c7599eeee39553e788e3362cd2dd45432ece; contract metadata parser and schema tests passed.
- Run #94: https://github.com/danil0555/gold-bot/actions/runs/51354674087 — success at SHA 870f6b3024b3284b237a8bb09b0e0ef3fe87ed03; full schema and D1 repository tests passed after adding contract snapshots, quantity rounding and separate trade timeout.
- Run #97: https://github.com/danil0555/gold-bot/actions/runs/51354842385 — success at SHA 5aecd2b53cdc0202591a119112c2a22922a3775a; pending-entry expiry and concurrent forecast test passed.
- Run #99: https://github.com/danil0555/gold-bot/actions/runs/51354987050 — success at SHA 4a0fe4ed66862d24489db9f6b995ce39b283dac0; minimum-quantity rejection against immutable trade contract snapshot passed.
- Run #98: failed only in a newly added min-quantity test because the fixture changed the live contract_specs row after the trade had already snapshotted its rules. The fixture was corrected to mutate the trade snapshot itself; run #99 was queued at the checkpoint.
- Run #80's deploy workflow was skipped by the explicit manual-approval gate.

## Next
Snapshot contract specs into each virtual trade and derive rounded quantity from contract size/precision. Then implement the scheduled five-minute shadow engine and read-only state/history API. The new D1 migration remains unapplied remotely.


## Follow-up checkpoint — 2026-12-23 17:25 local
- Re-read the current feature-branch plan, session log, collector, D1 repository and PR history before continuing. PR #279 is merged into research/telegram-mini-app, not production main. The active feature branch remains feature/gold-scalper-module.
- Latest verified branch commit before this log update: a1e6ece2032981f6661938565e526018074aa039 (documentation-only). Latest earlier exact-head collector validation run 51355197022 passed on d99b2310082fc4e14ada12e930100715ddd03fa5; Mini App prototype run 51355197349 passed on the same SHA.
- Corrected an implementation mismatch against the user's agreed short holding horizon: src/paper-store.js previously defaulted to 15 minutes and allowed a maximum of 60 minutes. It now defaults to 10 minutes and clamps caller-supplied maxHoldingMs to 10 minutes (commit 0aee00e8cf1746e96ca9c845e6f8bbfd8599b2cc). The regression test now expects timeout_at = filledAt + 600000 (commit 5ba2c6798b4f017ffbab54eebff6369d76ce4162).
- Exact-head collector validation for 5ba2c67 was queued at the time of this log; collector and Mini App workflows for parent commit 0aee00e were still running. No pass is claimed yet.
- Important deployment distinction: workflow runs named "Deploy GOLD shadow collector (manual approval only)" ended skipped, as intended by their safety gate. No migration 0003 was applied remotely and no deliberate deployment or Pages publication was performed.
- Next: verify CI for 5ba2c67; then implement the scheduled server-side engine. Keep its forecast logic separate and historically testable; enforce stale-data rejection, Ask/Bid execution sides, contract-derived sizing/fees, SL-first ambiguity handling, and a hard 10-minute timeout. Public endpoints must remain read-only.

- CI follow-up: run 51355626955 failed at the paper-store regression assertion because the test still expected 901100 (15 minutes), while the corrected code returned 601100 (10 minutes). Updated test commit 5ba2c6798b4f017ffbab54eebff6369d76ce4162; exact-head collector validation run 51355640015 then passed. This is a fixed test expectation, not a remaining code failure.
- Mini App prototype validation run 51355627070 was still in progress at the time of this note; its result must be checked separately.
- Documentation refresh commits: plan 262b8e0df388c734f0ccdebc699cf8ef93590298, session log 5032d4b3a8c3b4e848b92177cb845a6c7656a030, index cfb47fd1a2605d35d64c7d1eb3af8197c698c5d4. These docs commits do not change runtime code.


## Follow-up checkpoint — server engine and Mini App API (2026-12-23)
- Implemented `miniapp/gold-collector/src/shadow-engine.js` and wired it into the isolated Worker's minute Cron after each collection attempt.
- The engine manages pending entries and open trades every minute. It expires pending entries even when market collection fails; actual fills/closes are blocked unless quote and contract data are fresh.
- Candidate forecast is evaluated only in the first minute of a five-minute cycle and uses 22 continuous closed M1 and 22 continuous closed M5 bars. Experimental v1 is M5 EMA 8/21 trend alignment + M1 EMA 5/13 momentum + candle direction + volume confirmation.
- Entry zone ±0.10 ATR, pending expiry 90 seconds, TP 1.25 ATR, SL 0.90 ATR, maximum holding 10 minutes. LONG entry Ask/exit Bid; SHORT entry Bid/exit Ask. Fees use contract taker fee; slippage is one price tick per side. No leverage and no exchange orders.
- Added a historical OHLC resolver that applies SL-first if both TP and SL are touched in one candle. The live engine does not infer intraminute execution from candle highs/lows; it acts on fresh quote snapshots only.
- Added `paper_engine_runs` to migration 0003 and records engine decisions, including NO_SETUP and data-quality reasons.
- Added `GET /api/v1/paper/snapshot` as a read-only API. It exposes account, active trade, recent forecasts/trades and aggregate stats. Public methods are GET/OPTIONS only. CORS permits the production Pages origin and loopback origins for local browser testing.
- Added integration tests covering candidate generation, stale quote/spec guards, SL-first ambiguity, pending forecast, LONG Ask fill, 10-minute timeout, LONG Bid stop exit, fees/slippage and the D1-backed read-only API.
- Connected a server-ledger panel in the isolated GOLD Mini App. It reads the separate Worker API and displays balance, active trade, closed history and statistics. The existing browser-local forecast preview remains separate and is not the server ledger. No Pages publication was performed.
- Increased collector request windows to 30 M1 and 26 M5 bars. Caught and fixed a parser mismatch: a 26×5m window spans 130 minutes, so the former 2-hour age limit rejected its oldest bars. Max accepted age is now 3 hours; the regression test still rejects a 4-hour-old candle.
- CI evidence: run 51357338608 passed exact-head collector validation on SHA 91a6c75a622c82ca34167dfe0e80667cd7181f4e, including the new D1 engine/API tests. Run 51357091707 passed Mini App validation on SHA 984278cda58ae03e8f139fe819245a1f29af94ec before the server-ledger panel changes.
- A later Mini App WebKit run 51357503187 failed because the local browser smoke test origin was not in the API CORS allowlist. Added loopback-only CORS for localhost/127.0.0.1 and a regression test. Latest follow-up collector/Mini App runs were queued at documentation time; results are not yet claimed.
- Protected deployment workflows continue to be skipped by their manual approval gate. Migration 0003 remains unapplied remotely; no deliberate Worker deployment, Pages publication or production/main-bot change was made.
- Next: verify CI for the CORS and three-hour parser fixes, then add timestamped contract-spec history and deterministic quote-snapshot replay. A minute-level quote series cannot support tick-level execution claims or a profitability claim.


## Follow-up checkpoint — historical replay and CORS correction (2026-12-23)
- Added `contract_specs_history` to migration 0003 and made the collector append timestamped contract-size, precision, minimum and fee metadata on successful collection cycles. The current `contract_specs` row remains the live sizing source; history is for reproducible replay.
- Added `src/historical-replay.js`. It replays the v1 model on closed M1/M5 candles and stored one-minute Bid/Ask snapshots, selects the latest contract metadata at or before each forecast time, simulates the 90-second pending window, one-active-trade rule, Ask/Bid fills/exits, 10-minute timeout, taker fees, one-tick-per-side slippage, net P&L, drawdown and quote-gap diagnostics.
- Added synthetic replay tests covering a LONG candidate, pending entry, Ask fill, Bid stop exit, fees/slippage, forecast lifecycle and fail-closed missing fee metadata. This is fixture testing only; the replay has not yet been run against live D1 history.
- Replay is deliberately limited to `NCCOGOLD2USD-USDT` and filters input rows to that symbol. It cannot reconstruct tick-level fills or intraminute spread/queue changes.
- Added replay/schema tests to GOLD collector CI. Latest exact-head collector run 51359070954 and Mini App run 51359071150 were queued at the time of this log; no pass is claimed yet.
- Corrected the local WebKit smoke-test issue: the browser test origin is not the production Pages origin, and the live Worker correctly rejects it under strict CORS. Instead of weakening production CORS, the isolated GOLD page now skips the remote paper API on localhost/127.0.0.1. Production Pages remains the only allowed CORS origin.
- Current code includes the 3-hour candle parser age needed for 26 M5 bars (130 minutes), plus a regression test rejecting a 4-hour-old candle.
- Cloudflare Builds may be configured for automatic branch deploys; this environment cannot confirm the current live Worker version. The approval-gated deploy workflow was skipped. No deliberate manual Worker deployment, remote D1 migration 0003 or Pages publication was performed.
- Next: verify CI, then run historical replay against actual research D1 exports after migration 0003 is separately approved. Keep all conclusions descriptive until a genuine out-of-sample sample exists.


Follow-up: tightened ambiguous-bar replay exits. When an M1 bar touches both SL and TP, replay still resolves SL-first but now uses the worse of the stop level and the first stored executable Bid/Ask after that bar, avoiding an optimistic fill at the stop when the next snapshot has gapped adversely. Added a fixture assertion for this adverse-quote bound; CI is pending.


## Follow-up checkpoint — conservative replay and execution guards (2026-12-23)
- Historical replay now detects a single closed M1 bar that spans both TP and SL and resolves it SL-first. Its estimated exit is the worse of the stop level and the first stored executable Bid (LONG) / Ask (SHORT) after that bar, preventing optimistic stop fills across a quote gap. The result is explicitly labelled as a quote-bound estimate, not a tick-verified intrabar fill.
- Added tests for both cases: next quote is beyond TP but ambiguous bar still resolves SL; adverse post-bar quote gaps beyond SL and worsens the estimated exit.
- Tightened historical replay and engine freshness checks to reject future-dated candle/quote/contract metadata beyond a 5-second clock tolerance.
- Corrected an execution edge case: an already OPEN virtual trade can close with a fresh executable quote using its immutable contract/fee/precision snapshot even if current contract metadata is stale. A PENDING_ENTRY still requires fresh current contract metadata before filling.
- Added regression coverage for future timestamps and for closing an OPEN trade with stale current specs but fresh quote.
- Latest relevant CI runs remained queued at documentation time: collector validation 51359983674 (SHA 290d50efaf5be1579e5b093031d91191408c9648), collector validation 51359960030 (SHA d24c8fedbaf31936ab42a9c36d5a62f39e957a32), and Mini App validation 51359977670 (SHA 9404396342ce3353dacdea4ff5c42da5e0a70419). No pass is claimed for the latest replay changes.
- No remote D1 migration 0003, deliberate Worker deployment or Pages publication. Cloudflare Builds may still auto-deploy the configured branch; current live version is not verifiable from this chat.


## Latest checkpoint — execution guards and replay metrics (2026-12-23)
- Reviewed the server engine lifecycle. An OPEN trade now closes using its immutable per-trade contract snapshot and only requires a fresh executable quote; it does not remain stuck merely because the current contract metadata later becomes stale. A PENDING_ENTRY still requires both fresh quote and fresh contract metadata.
- Added lower and upper timestamp bounds (5-second future-clock tolerance) for quote snapshots and contract metadata; added equivalent future-candle rejection to engine market loading and historical replay. This prevents future-dated records from silently passing stale-data guards.
- Historical replay ambiguous-bar SL-first handling uses the worse of the stop level and the first stored executable Bid/Ask after the bar. Added an adverse-gap fixture assertion.
- Replay metrics now distinguish conventional gross profit factor from net profit factor and label drawdown as realized-only (closed-trade equity); added fixture assertions for realized drawdown and net profit factor equal to zero when the sample has losses but no net wins.
- Exact code/test commit with the latest metric assertions: `2e9933b6037e7ba33d4444112378e8d7f3c6eced`. Validation runs `51360156072` (collector) and `51360156137` (Mini App) were queued when checked. The latest verified successful collector validation remains run `51359434072` on commit `51c0b88ae25dc9441ce5a71c4b322afc8e34a0a6`; it predates the later replay/clock-guard refinements.
- Current branch head at this checkpoint: `715c4fc4268d53b7bad62195082e261ef1d76ab0` (docs-only descendant of the code/test commit above).
- Remote D1 migration 0003 remains unapplied; the historical replay has not yet been run against live D1 history. No deliberate Worker deployment, Pages publication or production/main changes were made.


## Latest CI checkpoint — replay metrics assertion (2026-12-23)
- Corrected the synthetic replay assertion: a sample with net losses and no net wins has net profit factor 0, not null. Null is reserved for a sample with no net losses (undefined denominator).
- Latest test commit: a9c236b3da0b02826f234fae4453ea06944fb95e.
- Exact-head collector validation run 51360294028 and Mini App validation run 51360293982 were queued when checked. No success is claimed for this exact head yet.


## 2026-12-24 continuation — decision-time export, CI correction, D1 mismatch

I resumed from the previous chat and inspected the active `feature/gold-scalper-module` branch rather than comparing the collector against `research/telegram-mini-app`. That branch distinction matters: the feature collector really does insert the new per-run metadata counters.

### Branch and decision-time changes
- Branch head at start: `43436db308b80cb80143c854def5f53a9f0e6902` (message: `test(gold-scalper): align preview workflow assertion with current step`).
- The latest feature commits implement decision-time semantics across the export and replay path: source runs are selected by `collection_runs.decision_at`; the export exposes `decisionTimeBasis: collection_runs.decision_at`; quote/candle/spec data are tied back to decision-event runs; failed runs are represented in the audit; incomplete/missing decision timestamps fail closed.
- The branch migration directory contains 0001 through 0005. Migration 0003 adds the two source counters, contract specs/history, paper engine journal and seeded paper account/ledger. Migration 0004 adds indexes. Migration 0005 adds `decision_at`.
- The user's remote D1 console result remains authoritative for live state: only 0001 and 0002 are applied. The remote schema lacks the counter fields and `decision_at`, matching the observed D1 error. This is a schema/code version mismatch, not a bug in the current branch's SQL field names.
- Applying 0003 is coupled to creation/seeding of the paper ledger, and the scheduled Worker invokes the shadow engine. It must not be treated as a narrow schema-only repair. No migration or deployment was performed.

### CI and correction
- On `43436db...`, preview artifact run 51437186752 passed; Mini App run 51437186647 failed only in the final static assertion stage after browser smoke tests (Chromium/WebKit), JS syntax, and live market proxy smoke all passed; guarded collector deploy run 51437186658 was skipped.
- The failed assertion was obsolete: it required `actions/configure-pages`, but the pinned research Pages workflow does not use that action. It uses the upload-pages-artifact/deploy-pages actions. Updated the assertion in `.github/workflows/miniapp-validation.yml`.
- Correction commit: `f8993e1e74ac18cde1056bbb01a39bf24791c15e`. Exact-head preview artifact run 51535644536 passed. Exact-head Mini App run 51535644557 was still running at the time of this note. Guarded collector deployment run 51535644586 was skipped.
- No D1 migration, Worker deployment, Pages publication, secret change, paper-cycle activation, or real order was performed.

### Next
Verify run 51535644557, then finish the paginated local export downloader and offline replay review. Keep all remote D1/Worker actions separately gated.


## 2026-12-24 follow-up — export downloader and replay fixture correction

- Added `miniapp/gold-collector/download-history-export.mjs`, a token-authenticated HTTPS-only paginated downloader for the read-only history export. It maintains independent cursors for all five source streams, verifies stable range/count manifests across pages, rejects duplicate rows/cursor stalls, reconciles downloaded rows to sourceCounts, and writes with exclusive-create semantics so it cannot overwrite an existing export.
- Added `test-history-export-downloader.mjs` and wired syntax/test plus migration 0004/0005 checks into Collector CI. Added usage documentation to the collector README. No token, remote API, or deployment was configured.
- The first CI pass exposed a stale SQL assertion in `test.mjs`; corrected it to match the actual SELECT-only missing-decision query. The next pass exposed a flawed ambiguous-bar fixture: the bar opened 20 ms before the simulated fill and therefore correctly could not be used as a post-entry bar. Moved the ambiguous bar to the next full M1 interval, added an intermediate quote/decision to preserve the 90-second continuity gate, and aligned the adverse-quote fixture to the same decision event. The implementation's conservative SL-first logic was not weakened.
- Exact code/test SHA `df01cae45b33bb2846756a47d4edce89fcd3a377`: Collector CI run 51536386014 SUCCESS; preview artifact run 51536386021 SUCCESS; Mini App run 51536385976 still running at note time; collector deployment run 51536386033 SKIPPED.
- README-only commit `acf7b2b1e90fa33ccaac398cf0703dce75d66e7c` documents the downloader command and reiterates that no migration, deployment or paper activation occurs.
- No remote D1 migration, Worker deployment, Pages publication, secret change, paper-cycle activation, or real order was performed.

### Next
Verify Mini App run 51536385976, then keep the D1 migration/export endpoint activation separately gated. The downloader is ready for an authorized deployed endpoint but cannot access the current remote schema because migrations 0003 and 0005 are not applied.


## 2026-12-24 safety hardening — default-off paper engine

Reviewing the actual scheduled handler showed that it invoked `runShadowEngine` unconditionally. Because migration 0003 creates and seeds `paper_accounts`, applying it could activate virtual forecast/trade processing on the next Cron run. This was an additional activation coupling beyond the schema mismatch.

I changed `src/index.js` so the engine is invoked only when the Worker environment has the exact string `GOLD_PAPER_ENGINE_ENABLED=true`. The collection path and decision-time update are kept outside the opt-in gate. Added tests for missing/false/uppercase/Boolean values, CI assertions, and README documentation. No Worker variable was configured.

Commits: handler fix `222f285aa1da8212cb0a2ec9ff6e3163e0fdadab`; gate tests `8b62c70b732c8141b349d187bc856f4fe35b817e`; README `646999b11589221c19e8cd16627ae29d3e494088`; CI assertions `edc160cb6da42b77abdba5daf34bc54505e0a769`.

At checkpoint, Actions 51539194540 (Collector validation), 51539194495 (Mini App validation), and 51539194506 (preview artifact) were running; collector deployment 51539194696 was skipped. No remote action or paper activation occurred.


Follow-up deployment hardening: pinned `GOLD_PAPER_ENGINE_ENABLED = "false"` in `wrangler.toml`, added a Collector CI assertion for the default, and documented it. Commits `3999d609eaae00c9448db29d163d5f7d393f3e1b`, `b9f582e1d56b9a9352e8ed655a0dbcfdeb3406c7`, `e4c38061bbc50fac9adcdeda30560c4303d3bc1e1`. No remote change.
