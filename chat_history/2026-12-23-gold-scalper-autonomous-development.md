# GOLD SCALPER development log — 2026-12-23

## Scope and guardrails
Work is restricted to feature/gold-scalper-integrated, miniapp/gold-collector/**, and isolated GOLD research files; integration target is research/telegram-mini-app, never main. No changes to the main bot, main.py, FadeHost runtime, production database, Strategy A/B, live risk, private BingX account API, real orders, leverage, secrets or Pages publication.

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
- Extended migration 0003 with contract_specs. The collector now parses and persists public BingX contract size, quantity/price precision, minimum quantity/notional and maker/taker fee rates when complete. It continues market-data collection if optional contract metadata is incomplete; the future paper engine must fail closed and not fill without required specs.
- Added miniapp/gold-collector/test-paper-store.mjs, an integration suite using Node 22 node:sqlite to test real SQLite transaction behavior for the D1 repository.
- Updated validation workflow and manual deploy preflight to syntax-check the repository and run both schema and repository tests.
- Added implementation plan at planned_tasks/gold-scalper-autonomous-plan.md.

## Safety / deployment
- No remote D1 migration was applied.
- The protected deployment workflow was skipped by its approval gate; no deliberate manual deployment was triggered. Cloudflare Builds may still auto-build the configured branch, but the new repository module is not imported by the live collector yet.
- No Pages publication or production changes.
- The new migration will be applied only by the separately approval-gated D1 migration workflow, not by the code commit itself.

## CI evidence
- Run #79: https://github.com/danil0555/gold-bot/actions/runs/51353677211 — success; repository integration tests and schema checks passed.
- Run #80: https://github.com/danil0555/gold-bot/actions/runs/51353695623 — success at SHA eaec8912cf43e0f7ae48d643b1202c947342676b.
- Run #82: https://github.com/danil0555/gold-bot/actions/runs/51353955036 — success at SHA 1f9bfedb6ae60413c0d8db1156bed84ae2ccb06a; added SHORT Bid/Ask integration coverage.
- Run #86: https://github.com/danil0555/gold-bot/actions/runs/51354287237 — success at SHA 79d7c7599eeee39553e788e3362cd2dd45432ece; contract metadata parser and schema tests passed.
- Run #80's deploy workflow was skipped by the explicit manual-approval gate.

## Next
Snapshot contract specs into each virtual trade and derive rounded quantity from contract size/precision. Then implement the scheduled five-minute shadow engine and read-only state/history API. The new D1 migration remains unapplied remotely.


## Integration and server-cycle checkpoint — 2026-12-23 17:30 UTC+3
- Created `feature/gold-scalper-integrated` directly from the current `research/telegram-mini-app` head. This avoids the divergent 219-commit branch history and preserves the newer chart, performance, and position-monitor UI already on the research branch.
- Opened PR #291: https://github.com/danil0555/gold-bot/pull/291. Closed PR #290 as a divergent duplicate; no changes from #290 were merged. PR #291 is clean against the research base. It does not target `main`.
- Added `src/paper-cycle.js` and wired it after successful collection in the Worker Cron. Forecast IDs are anchored to the last closed M1 candle's close boundary (not cron wall-clock timing), require current continuous M5, and are idempotent.
- Server cycle uses closed M1 candles only; 55-candle minimum; EMA/ATR momentum research heuristic; 5/7/10/15 minute forecast horizons; fresh quote receipt age <=90s; exchange timestamp clock delta <=15s; max spread 5 contract ticks; fresh contract specs <=24h; fixed 10 USDT notional contract-minimum preflight.
- Pending entries use LONG Ask / SHORT Bid and expire to NOT_FILLED without changing balance. Open trades use closed M1 barrier detection, LONG Bid / SHORT Ask, SL-first if both barriers occur in one candle, conservative barrier-or-worse exit pricing, contract-size-aware PnL, public taker fee rate and a provisional one-tick-per-side slippage assumption. Missing/stale quotes block fills and exits.
- Added read-only `GET /api/paper/state` with CORS for public virtual-account snapshot, and wired GOLD Mini App to poll and display balance, net PnL, active trade, win rate and history.
- Replaced the old local leverage/margin PnL panel with the server-backed 100/10 USDT no-leverage ledger panel. Removed the browser-local forecast stream from the primary GOLD SCALPER UI; latest forecasts and history now come from the server D1 journal.
- Updated `miniapp/browser-smoke.mjs` to fixture the paper API and assert server-ledger UI, including no leverage/margin controls.
- Fixed CI issues discovered during exact-head validation: test module path, stale branch-name grep in deployment workflow validation, and fee metadata null handling. Earlier collector run #51356417730 failed only on the stale grep; later run #51357400098 passed at SHA c633aee02c4b69d00557f805473e333f5078a366. Exact-head PR checks at SHA 51bde72b72d042f3299d769d4d1af49bf268776c are queued and must finish green before merge.
- Deployment workflow is still skipped by its explicit approval gate. Migration 0003 is NOT applied remotely; the new server-side cycle/API are not active in the deployed Worker. Cloudflare Workers Builds still targets the old feature/gold-scalper-module branch. No Worker deployment, remote D1 migration, Pages publication or production main change was performed.

- Follow-up UI refinement: removed the duplicate browser-local five-minute forecast card; the server-backed panel now renders the latest server forecast and forecast history as well as virtual account/trade history. Updated browser smoke and static validation assertions accordingly.

- Execution hardening after the first paper-cycle implementation: D1 migration 0003 now stores `entry_observed_at` from BingX, and M1 barrier evaluation aligns to that exchange timestamp rather than Worker time. Missing/late M1 history after an open entry triggers a `DATA_GAP` close at the next fresh executable quote instead of guessing the missing path.
- Scheduled state transitions now tolerate overlapping Worker invocations; repository tests use concurrent forecast creation, fill and close attempts to verify only one active trade and one P&L application. Actual filled notional is stored after quantity precision rounding and cannot exceed the 10 USDT cap.


## Post-merge verification — 2026-12-23 18:23 UTC+3
- Retrieved PR #291 metadata and exact head: `feature/gold-scalper-integrated` at `67bedb022443c71d2fc0369d01e68c0fd6050497`, base `research/telegram-mini-app` at `c1cd9057d9a2a1cb7e12dc3bfcdf5492f972a148`; PR was open, non-draft and mergeable.
- Exact-head GitHub Actions all passed: collector validation #51361348272; read-only API validation #51361348483; Mini App prototype validation #51361348315. Chromium + mobile WebKit passed; live proxy test was intentionally skipped.
- Retrieved old collector failure log #51360156072: the historical-replay fixture asserted net profit factor should be null with no winning trades, but superseded module branch returned 0. The integrated PR head has a separate successful collector test run. Old Mini App run #51360156137 succeeded.
- Cloudflare Workers Builds PR comment reported preview build FAILED / Not deployed for `67bedb0` (build id `d605f8cb-0c00-4b1a-81e8-9deedd3a8459`). No Worker deployment occurred. Failure logs still need inspection.
- Squash-merged PR #291 into `research/telegram-mini-app` with expected head SHA guard. Merge commit: `b0753574410019756300d67dad4b54c47a12fe92`. PR #291 is closed/merged. This is a research branch integration, not production `main`.
- Post-merge workflow query for the merge SHA returned no push runs. Exact PR-head checks above are the validation evidence; do not claim new merge-commit CI ran.
- Re-read deploy workflow on research branch: deployment job only targets `feature/gold-scalper-integrated` and requires explicit boolean approval or special commit marker. No approval was supplied, so no migration/deploy was initiated.
- Remote migration 0003 remains unconfirmed/unapplied per latest deployment notes; Worker Builds remains configured to old `feature/gold-scalper-module`. Next: diagnose Cloudflare preview failure, reconcile build branch safely, verify remote migration state, then request explicit approval before remote migration/deploy. No Pages publish, production main, FadeHost or real trading changes.



## Follow-up hardening — 2026-12-23
- PR #293 exact-head SHA `c7330ed5ff1c54ceae1fb9d79fbb030d7f2b3d34`: collector validation #51369914697 SUCCESS, read-only API #51369915217 SUCCESS, Mini App validation #51369914727 SUCCESS. The Cloudflare bot subsequently reported Preview Build `a9cb5b1c-78d2-46a6-a662-13f7f20545e6` FAILED / Not deployed. Its new logs are not yet available; PR #293 remains draft/open. This does not represent a production deploy.
- Reviewed the integrated Worker scheduled handler. It previously returned immediately when `collect(env)` failed, so pending-entry expiry and paper-state reconciliation did not run on that Cron tick. Added `runScheduledCycle`: it records collection failure (logging errors are isolated), then still runs the paper cycle if the dedicated research D1 binding exists. Existing quote freshness checks continue to fail closed, preventing fills/exits from stale quotes; pending expiry does not require a live quote.
- Added regression assertions to the existing CI-invoked `test-paper-cycle.mjs` for order of operations and no-DB behavior. Follow-up branch: `fix/gold-scalper-cycle-on-collection-error`. Awaiting exact-head CI and PR creation; no merge/deployment/migration performed.
- All work remains restricted to GOLD SCALPER files and the research branch. No main.py, FadeHost, production DB, Strategy A/B, live risk, private API, real orders, leverage, secrets or Pages changes.


## PR #294 exact-head CI checkpoint — 2026-12-23
- Opened draft PR #294: https://github.com/danil0555/gold-bot/pull/294; head SHA `9daf610097a5719aef5fcff3599e5dc177df41c6`, target `research/telegram-mini-app`.
- Collector validation #51371009318 SUCCESS; read-only API validation #51371009373 SUCCESS; Mini App prototype validation #51371009316 remains IN_PROGRESS at last poll, still installing Chromium/WebKit. Do not merge until this final check completes.
- PR #294 contains the Worker scheduled-cycle recovery, regression assertions in the existing collector CI test, and updated plan/session index. No remote D1 migration, Worker deployment, Pages publication or `main` changes.
