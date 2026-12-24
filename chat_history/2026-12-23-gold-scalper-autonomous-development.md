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


## Autonomous continuation checkpoint — 2026-12-23 (PR #293 / #295)
- PR #293 merged into `research/telegram-mini-app` at merge SHA `f1f461bd99537c3dddcc870e101aa84044758fa8`; it adds `[previews]` to `miniapp/gold-collector/wrangler.toml`. Its Cloudflare Preview build `a9cb5b1c-78d2-46a6-a662-13f7f20545e6` failed and was not deployed; second failure cause not yet diagnosed.
- PR #294 was closed as a stale-base duplicate; its changes were superseded by PR #295.
- PR #295 merged into `research/telegram-mini-app` at `96b9ec8de14dd1ef7565a5b2f957ce9e07771a20` (squash). Exact head: `17b5a11b3f93d631e6ee2f753d3f1f3d8cf05610`.
- CI exact-head results: Collector #51371675460 SUCCESS; read-only API #51371675197 SUCCESS; Mini App #51371675384 SUCCESS. Chromium and mobile WebKit browser tests passed; live proxy smoke was skipped intentionally.
- PR #295 ensures the scheduled paper cycle is attempted even when public-data collection fails, isolates collection-error logging failure, and preserves stale-quote fail-closed behavior. Regression tests cover call order and absence of paper processing without the D1 binding.
- Cloudflare Preview build for PR #295: `fa1ab20c-f0df-4587-b04a-21059a903062`, FAILED / Not deployed. Cause remains unknown; inspect its logs before changing configuration.
- No remote D1 migration 0003, Worker deployment, Pages publication, main-branch change, FadeHost change or real trading operation was performed. The deployed Worker remains an older version; merged research code is not live.
- Next: verify historical replay harness presence, continue isolated test hardening, and wait for Cloudflare build logs. Deployment/migration require separate explicit authorization.


## PR #296 — post-entry M1 barrier alignment — 2026-12-23
- Reviewed the paper-cycle TP/SL candle selection and found that flooring the exchange entry time to the minute admitted the candle that began before an intra-minute fill. Its high/low could include pre-entry price movement and falsely close a newly opened virtual position.
- Changed the first eligible candle boundary to the ceiling of the exchange entry timestamp to the next M1 open; only candles with `open_time >= expectedFirstOpen` are evaluated. Exact minute-boundary entries still evaluate that minute; intra-minute entries begin with the next complete minute.
- Added regression coverage: containing candle crosses both TP and SL but is ignored; the next full candle is evaluated and can trigger TP. Existing exchange-clock-skew test remains.
- PR #296: https://github.com/danil0555/gold-bot/pull/296; exact head `7a3694c3dada1b180beaf9d088d3eb62977dc7b2`; squash merge SHA `6d400147fc5b6d737f17bbf780d2ea6db70b4920`, target `research/telegram-mini-app`.
- Exact-head CI: Collector #51373872849 SUCCESS; read-only API #51373872944 SUCCESS; Mini App #51373873047 SUCCESS. Browser tests passed Chromium and mobile WebKit. Live proxy smoke was skipped.
- No Worker deployment, remote D1 migration, Pages publication, main/FadeHost/production DB change, secret change, private API call or real order.
- Next: deterministic historical replay harness with provenance-aware fixtures and explicit sparse-quote limitations; adversarial D1 failure/concurrency tests; inspect Cloudflare Preview logs before any config changes. Migration 0003 and Worker deployment remain approval-gated.


## PR #297 — deterministic historical snapshot replay — 2026-12-23
- Added offline deterministic replay harness miniapp/gold-collector/replay-paper-history.mjs, fixture tests test-paper-replay.mjs, and input/limitations specification REPLAY_FORMAT.md.
- Replay inputs are timestamped, chronological closed M1/M5 candles, as-of public contract specs, and timestamped public Bid/Ask snapshots. Validation rejects unsupported symbols, misaligned/duplicate/out-of-order bars, inconsistent OHLC, missing/non-numeric values, null fee/timestamps, future data, invalid Bid/Ask, stale execution snapshots, incomplete M5 continuity, and excessive row/input sizes.
- Forecast generation only occurs at closed five-minute boundaries with sufficient closed M1 and continuous M5 history. Decision quote and later entry quote must be distinct; the decision snapshot cannot fill the trade. LONG uses Ask entry/Bid exit; SHORT uses Bid entry/Ask exit. Position size respects the 10 USDT notional cap, contract precision and contract minimums.
- Reuses production post-entry barrier resolver and net close accounting. Candle containing intra-minute entry is excluded; same-candle TP/SL ambiguity remains SL-first. One active/pending trade blocks later entries until the exit snapshot is received. Pending entry or exit without sufficient replay evidence remains unresolved instead of being assigned a fabricated fill.
- Added regression cases for intra-minute pre-entry candle crossing both barriers, valid following full candle TP, pending entry at replay boundary, future quote/M5 rejection, missing fee/time, row-count bounds, and a later forecast while prior position is not yet released.
- Net P&L is reported after fees and provisional slippage. A fixture deliberately demonstrates that a gross TP can still be a net loss; tests assert net accounting instead of treating TP as profit.
- Exact PR head 77deed5093017a094014d70e3da89e7e7dd2cff7; PR #297 squash merged into research/telegram-mini-app at 95e1d5ea53a269413b65001a23964408ef1f7d05.
- Exact-head CI all passed: Collector #51378512027, read-only API #51378511832, Mini App prototype #51378511706. Browser validation passed Chromium and mobile WebKit; live deployed-proxy smoke was skipped by design.
- Replay execution evidence is explicitly RECORDED_ONE_MINUTE_BID_ASK_SNAPSHOT_PROXY; it is not tick data or an exchange-confirmed fill. Sparse minute snapshots cannot reconstruct intraminute spread/depth, queue position, latency or market impact. No profitability claim or live performance result is made.
- No remote D1 migration 0003, Worker deployment, Pages publication, main, FadeHost, production DB, secrets, private API or real orders changed.

## Next work after PR #297
1. Test replay accounting across LONG/SHORT and TP/SL/TIME_EXIT/DATA_GAP; add fee/slippage sensitivity and profit-factor edge cases.
2. Add D1 failure injection and concurrent scheduled-cycle tests including atomic batch rollback, duplicate transitions, logging failure and stale data.
3. Establish documented export/provenance from actual D1 data and only then run chronological replay; never interpret synthetic fixtures as performance.
4. Inspect the actual Cloudflare Preview log for build fa1ab20c-f0df-4587-b04a-21059a903062 before attempting a fix. Preview failures remain unresolved and no deployment occurred.
5. Remote D1 migration 0003 and Worker deployment still require separate explicit user approval and reviewed plan.


## PR #298 — replay chronology and close-accounting guards — 2026-12-23
- PR #298: https://github.com/danil0555/gold-bot/pull/298; exact head `5ee1e4ef0ae3ae8e7afcfdc1b038c865044bcdd1`; squash merge SHA `d925521438dfe871881599ca9480c9cda5222740` into `research/telegram-mini-app`.
- Replay fixture validation now checks exchange `observed_at` timestamps are monotonic as well as collection `collected_at`; regression test rejects out-of-order exchange timestamps.
- Paper close accounting now accepts only LONG/SHORT and fails closed on invalid side. Added SHORT P&L test and invalid-side rejection.
- Exact-head CI: Collector #51379514621 SUCCESS; read-only API #51379514677 SUCCESS; Mini App #51379514678 SUCCESS. Chromium and mobile WebKit passed; live proxy smoke skipped by design.
- Cloudflare Preview build `84263740-14da-4141-b83b-7ee6f31cabc2` FAILED / Not deployed. Root cause unknown; actual build logs required before any config/code change.
- Research branch only. No remote D1 migration 0003, Worker deployment, Pages publication, main/FadeHost/production DB change, secrets, private API or real orders.
- Next: broaden exit-reason accounting tests, D1 batch failure/concurrency injection, provenance-safe real D1 export/replay, and diagnose Cloudflare Preview from logs.


## Session continuity and autonomous continuation — 2026-12-23 (latest)
- User reiterated that each substantial chat/session must preserve the project purpose, decisions, boundaries, verified state, and resume point in `chat_history/`; minimize repeated user instructions and operate autonomously within existing authorization. This session preference is also saved to ChatGPT memory. Do not claim repository history was saved until a documentation commit/PR is confirmed.
- Re-read `chat_history/INDEX.md` and the current GOLD SCALPER session file before continuing. The history protocol already says to update the current session summary rather than create a new file for every short “continue” exchange.
- Current project objective remains an isolated public-data GOLD SCALPER research collector and Mini App backed by its own Cloudflare Worker + D1. No private BingX account API, real orders, leverage, production bot/runtime/database changes, FadeHost changes, Pages publication, or Strategy A/B/risk changes are authorized by the GOLD SCALPER scope.
- PR #300 remains open: https://github.com/danil0555/gold-bot/pull/300, head `12dd539db0d9af51374b4619388dc3a6c80d94fb`, base `research/telegram-mini-app`. It adds scheduler D1 failure-path tests. At the latest check query, two validation jobs passed, one validation job remained in progress, and Cloudflare Workers Builds check failed (build `69744681-eef7-4d76-92b8-e40794d1b0a7`). Do not call PR #300 fully green or merged until verified.
- Cloudflare Workers Builds is already installed/connected to the repository and reports a failed build for PR #300. This confirms that “connect it again” is not an appropriate next instruction. Build details URL: https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/services/view/gold-scalper-shadow-collector/production/builds/69744681-eef7-4d76-92b8-e40794d1b0a7 . The build log itself has not yet been inspected in this session; root cause remains unverified.
- Existing GitHub Actions manual deployment run #51388398269 (workflow_dispatch, run #267, branch `research/telegram-mini-app`, SHA `65f7ed33c3bf6c6409de54db1880891fbf6b1f59`) failed at D1 migrations with Cloudflare error 7403: account invalid or unauthorized. Tests and credential-presence checks passed; deploy and health steps were skipped. Retrying unchanged credentials is not useful. Workflow reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from GitHub Environment `miniapp-worker-production`, not repository-level secrets. User changed Account ID to `e117f99f700ebcf96c1d1833ac57fe72`; attempt 3 still returned 7403. Never ask user to paste a token.
- Current known remote state: D1 `gold-scalper-research`, UUID `8f2c116c-6342-4e90-b34f-70d162207d00`; migrations 0001/0002 applied; migration 0003 not confirmed applied. Worker `gold-scalper-shadow-collector` URL https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev ; latest research paper-ledger deployment is not live. Do not claim /health validates the new code.
- Important correction: Workers Builds failure and manual deployment D1 authorization failure are distinct symptoms. Do not assume changing branch, switching to Workers Builds, or manually applying D1 SQL will fix both. Inspect existing build logs and workflow/configuration evidence first. Do not change Workers Builds branch or enable automatic production deploy until the target branch, build root/config, and approval behavior are verified. No remote migration/deploy without separate explicit user approval.
- Immediate resume point: (1) check whether remaining PR #300 validation completed; (2) inspect Cloudflare build `69744681-eef7-4d76-92b8-e40794d1b0a7` logs using existing integration/read-only evidence; (3) compare the actual current Worker build configuration and repo `wrangler.toml`/deployment workflow; (4) diagnose, document a single safe deployment route. Avoid repeating credential/token UI walkthroughs unless new evidence proves a user action is required.
- This session did not modify Cloudflare settings, secrets, D1, Worker deployment, Pages, main branch, FadeHost, production DB, private APIs, or trading settings.


## Autonomous continuation checkpoint — PR #300 / #301 — 2026-12-23
- PR #300 scheduler D1 failure-path tests were merged into `research/telegram-mini-app` by squash at `e8188edd092c0391fecac8e0496339cfc596b835`. Exact head `12dd539db0d9af51374b4619388dc3a6c80d94fb`; all three GitHub Actions `validate` checks passed. Cloudflare Workers Builds check failed (build `69744681-eef7-4d76-92b8-e40794d1b0a7`); this was not treated as a successful Worker deployment. The PR merge endpoint accepted the research-branch merge; no production branch was targeted.
- PR #301 documentation-only session continuity changes were merged into `research/telegram-mini-app` at `906c4db248c5606c79d7aab1e094a9e8bf48f719`. It adds this session's constraints, deployment failure evidence, and resume instructions. Its Cloudflare Workers Builds check also failed (build `4d13cc00-c7de-4c6c-be34-4839fea9395d`); no Worker deployment is claimed.
- The deployment note confirms Workers Builds dashboard configuration was last reported as production branch `feature/gold-scalper-module`, root `miniapp/gold-collector`, blank build command, deploy command `npx wrangler deploy`. The current integrated code is on `research/telegram-mini-app`; this branch mismatch is a credible configuration issue, but it does not by itself explain why preview checks fail on documentation/test PRs. Do not change the dashboard branch or deployment command without inspecting the actual failed build log and verifying preview-vs-production behavior.
- PR #300 added two regression paths: collection-error logging failure does not block the isolated paper lifecycle, and a D1 batch failure in the paper cycle is contained by the scheduled handler. All validation checks passed before merge.
- Latest research branch includes PR #300 tests and PR #301 history. Latest confirmed merge SHAs: #300 `e8188edd092c0391fecac8e0496339cfc596b835`; #301 `906c4db248c5606c79d7aab1e094a9e8bf48f719`. These merges do not modify `main`.
- Cloudflare manual deployment remains blocked by distinct D1 API error 7403 in GitHub Environment `miniapp-worker-production`; no credential value was exposed. Do not retry unchanged secrets. No remote migration 0003, Worker deploy, Pages publication, secret edit, production DB/main/FadeHost change, private BingX API, or real order was performed.
- Next: inspect the two Cloudflare build detail pages/logs if accessible with existing read-only integration; compare their failure stage and exact Wrangler cwd/config resolution. If dashboard logs are not accessible to the integration, record the blocker rather than asking the user to repeat UI navigation. Continue independent offline tests and replay validation in isolated files. Remote migration/deployment still requires separate explicit user approval.


## Autonomous continuation checkpoint — PR #302 and Cloudflare diagnosis — 2026-12-23
- PR #302: https://github.com/danil0555/gold-bot/pull/302, head `ed5782016c0388652a048803ffb28da9941824ad`, base `research/telegram-mini-app`. Adds a LONG/SHORT × TP/SL/TIME_EXIT/DATA_GAP accounting matrix and fixes two stale CI guards: the README's safe FadeHost isolation statement no longer trips the production-isolation grep, and the deploy workflow branch assertion now matches `research/telegram-mini-app` instead of obsolete `feature/gold-scalper-integrated`.
- First PR #302 validation attempt exposed both stale guards; all source tests and SQLite schema/repository tests passed before the guard failed. The guard corrections are in the current head. Current exact-head checks: read-only API validation SUCCESS; GOLD shadow collector validation SUCCESS; Mini App browser validation was still IN_PROGRESS at last poll (Chromium/WebKit installation). Do not merge until the remaining exact-head check finishes and all required checks are reviewed.
- Cloudflare official docs (updated Dec 2026) establish that Workers Builds Git/CI settings are stored in Cloudflare Workers Builds, not in `wrangler.toml`; non-production branches run Preview command when previews are enabled. Existing pre-Worker-Previews connections retain a legacy preview model using production settings; switching to Worker Previews is one-way. Therefore do not alter dashboard settings or assume a preview command/config from repository files.
- Official Builds API documentation states that the Builds API rejects account-owned API tokens even when permissions appear correct; it requires a user-owned token with Account-level Workers Builds Configuration: Edit and Workers Scripts: Read for the Worker-owning account. This is distinct from the account-owned token used by the GitHub Actions D1/Worker deploy workflow. Do not ask the user to paste any token; do not conflate D1 error 7403 with Workers Builds log access.
- Cloudflare build detail URLs remain inaccessible through the current web integration. The exact build log is still required to identify the failed stage; no root cause is asserted. The configured production branch last reported in the deployment note is `feature/gold-scalper-module`, while integrated source is on `research/telegram-mini-app`; this branch mismatch is a verified configuration discrepancy but not proven to be the cause of the build failures.
- No Cloudflare settings, secrets, remote D1, Worker, Pages, main, FadeHost, production DB, private BingX API or real orders were changed. No remote migration 0003 or deployment occurred.
- Next: finish PR #302 exact-head browser check; merge only after all validations pass. Then continue isolated data/replay integrity work. For Cloudflare, pursue log access only through an authorized user-owned Builds API token or user-visible build history; do not reconfigure Preview or production branch without a reviewed deployment plan and explicit approval for deployment.


## 2026-12-23 — MVP scope reduction and PR #302 completion
- PR #302 merged by squash into `research/telegram-mini-app`; merge SHA `5141cbbc1e0ca5ef511273b0fc022787e2aa9aac`; head `ed5782016c0388652a048803ffb28da9941824ad`.
- Exact-head GitHub validation: read-only API SUCCESS, collector SUCCESS, Mini App browser SUCCESS (Chromium and mobile WebKit). Cloudflare Workers Builds Preview FAILED / Not deployed, build `b360a89c-3217-4bdb-8f47-e468ff2b1d99`.
- PR adds deterministic LONG/SHORT accounting matrix for TP, SL, TIME_EXIT and DATA_GAP, including gross direction, fee+slippage composition, net arithmetic and reason preservation; it also fixes stale CI guard assumptions.
- Reviewed runtime logic: server forecast uses closed M1 history, EMA 9/21/50, ATR(14), momentum/trend/breakout score and quote/contract-spec readiness; a trade is allowed only with sufficient score, fresh Bid/Ask, valid recent contract specs, minimum quantity/notional and spread guard. Fixed position notional 10 USDT, no leverage. LONG Ask/Bid; SHORT Bid/Ask. Forecast horizon 5–15 minutes based on score. D1 ledger enforces one active trade; opposite forecasts remain observations. TP/SL evaluated against eligible closed M1 candles, SL-first ambiguity; timeout and DATA_GAP handled conservatively. Close accounting deducts fees and provisional slippage. Mini App reads server state from GET /api/paper/state.
- MVP cut: defer extended analytics/chart polish, large historical/OOS study, advanced reports and multi-day performance evaluation. Retain all safety checks, accounting, freshness and data-gap handling.
- Still not launch-ready: Cloudflare Preview failure has no diagnosed root cause; previous GitHub Actions D1 migration failed with Cloudflare 7403. Need working authorized deployment path, explicit approval for remote migration 0003 and isolated Worker deployment, then smoke tests for /health, /api/paper/state, Cron persistence and Mini App.
- No remote migration/deployment, Pages publication, secrets changes, main/FadeHost/production DB changes, private BingX API or real orders. Historical replay/OOS validation deferred; no profitability claim.


## User decision — retain full GOLD SCALPER scope
- User clarified that no feature or validation scope should be removed. The earlier MVP-reduction proposal is superseded. Preserve the full original feature set, historical replay/validation, analytics and UI goals; optimize sequencing and avoid repeated checks instead.
- PR #302 merged at `5141cbbc1e0ca5ef511273b0fc022787e2aa9aac`; all three exact-head GitHub validation checks passed. Cloudflare Preview still failed / not deployed. D1 migration workflow previously failed with 7403.
- Acceleration approach: reuse passing CI results, do not rerun unchanged suites, parallelize independent research/code work, focus critical path on Cloudflare access/build diagnosis, prepare deployment/smoke tests ahead of time, and run final integrated validation after infrastructure unblocks.
- No remote D1 migration 0003, Worker deployment, Pages publication, secrets change or production/main/FadeHost modification is authorized by the user's scope decision.


## 2026-12-23 — PR #303 CI trigger repair and PR #304 fill-time integrity
- PR #303 merged by squash into `research/telegram-mini-app` at `e465a7b93a66bc2abe6914a8410d605902fa17bf`. Exact-head collector validation run #51398460222 passed all six validation steps. The collector push trigger now follows the active research branch rather than the retired feature branch.
- During further review, identified a delayed-cycle edge case: a quote can remain eligible under the 90-second stored receipt-age guard even though the Worker records the virtual fill after the M1 candle has begun. Using only the exchange quote timestamp could allow pre-fill movement in that candle to trigger TP/SL.
- PR #304 (`fix/gold-paper-entry-candle-boundary`) changes the barrier resolver to use the later of exchange quote time and recorded fill time, and adds a regression test for the delayed-cycle case. First CI attempt failed in historical replay because its fixture expected the candle containing the later recorded fill to trigger TP. This exposed an outdated fixture assumption, not a reason to revert the conservative fix. Fixture was updated to add a subsequent complete M1 candle and exit quote; exact-head CI after this correction is pending verification.
- Collector parseQuote freshness remains 15 seconds at ingestion; paper-cycle stored quote receipt freshness is 90 seconds. They are separate safeguards.
- No Cloudflare configuration, remote D1 migration 0003, Worker deployment, Pages, secrets, main/FadeHost/production DB, private API or real orders changed.


### PR #304 completion
- PR #304 merged by squash into `research/telegram-mini-app` at `2b16c3856e9eb4b95720084e5bcda227117c55dd` (exact head `2159d4bc78b4569f0c1749cad27a147293f44afd`).
- All three exact-head CI workflows passed: GOLD collector #51399262350, read-only API #51399262060, Mini App prototype #51399261898. Chromium and mobile WebKit passed. The deployed-proxy live smoke test was skipped by workflow configuration, not passed.
- Fix is now integrated in research branch: eligible TP/SL candle starts at or after max(exchange quote timestamp, recorded simulated fill time); delayed-cycle regression coverage and replay fixture corrections passed.
- Full GOLD SCALPER scope remains intact; MVP scope cut is superseded. No deployment, remote D1 migration 0003, Pages, secrets, main/FadeHost/production DB, private API or real orders.


### PR #305 completion and PR #306 statistics correction
- PR #305 merged by squash at `8e515e97f02c0a1571cf7fe8667b17dd9ffde894`; all three exact-head CI workflows passed: collector #51399775047, read-only API #51399774992, Mini App prototype #51399774995 (Chromium + mobile WebKit).
- Added D1 batch failure injection after the first statement and verified rollback of forecast, trade, account reservation and event journal. Test-only, research branch.
- PR #306 opened for a statistical correctness issue: the previous aggregate API counted break-even closes as losses. New implementation exposes `breakeven` separately and computes win rate over decisive outcomes only. Exact-head workflows #51400016781, #51400017309 and #51400016792 are running; do not merge until all pass.


## 2026-12-23 — PR #306 CI stall and virtual-account accounting review
- Rechecked PR #306 exact head `85e783261f4de9a602e202ff84b3a656a0dc9527`. Read-only API run `51400016792` and collector run `51400016781` passed. Mini App prototype run `51400017309` remained `in_progress` with its only active step `Install Chromium and WebKit for browser tests`; subsequent Chromium, mobile WebKit, syntax, live-proxy and security steps had not started. GitHub run metadata last updated at `2026-12-23T17:54:54Z`, so this appears stalled rather than actively progressing. Job-log download returned BlobNotFound through the connector; no retry or merge was performed. Cloudflare Workers Builds check for this SHA failed / Not deployed (build `30058fbc-9a4c-4410-b87c-0d338e8df6ff`). PR #306 remains open, not merged.
- Reviewed `0003_paper_ledger.sql`, `paper-cycle.js`, `paper-store.js`, and collector README. The ledger records a 100 USDT initial balance and 10 USDT fixed position notional; README explicitly says no leverage. It does not define 10 USDT as margin/collateral. Close transaction adds full net PnL to `balance_usdt`, whose schema check requires non-negative balance. An extreme adverse SHORT result below zero would make the D1 transaction fail/roll back, potentially leaving the trade OPEN and account reservation held.
- Do not silently clamp balance to zero, delete the CHECK, or invent an exchange-style liquidation rule. The account-level loss/capital policy must be explicit first. Proposed interpretations to decide: (A) full 100 USDT account equity backs the 10 USDT notional, with account bankruptcy handling; (B) 10 USDT is isolated collateral and losses are capped to that reserve. The current specification supports neither isolated-margin assumption nor leveraged liquidation. User has not selected a model; implementation is intentionally unchanged.
- No code, production settings, Cloudflare resources, remote D1 migrations, Worker deployment, Pages, secrets, main/FadeHost, private API or real orders changed in this session.


## 2026-12-23 — Mini App LONG/SHORT shadow signals unlocked

User explicitly approved enabling both LONG and SHORT outputs for testing before the overall project is complete, with no intention to trade on them yet. This is a shadow-observation requirement, not permission for real or simulated orders.

Implemented on `research/telegram-mini-app`:
- `miniapp/gold/forecast-stream.js`: removed the fixed ±0.20 directional cutoff. Every finite non-zero technical composite now emits LONG (positive) or SHORT (negative); exact zero/invalid score remains NEUTRAL. Forecast model version is `technical-bias-shadow-v2`; records carry `mode: SHADOW_TEST_ONLY` and `execution: NOT_SIMULATED`.
- `miniapp/gold/forecast-stream.test.mjs`: added checks for weak positive/negative scores, zero, invalid score, and shadow-only metadata.
- `miniapp/gold/index.html`: removed the OOS lock message and clearly labels the feature as experimental, uncalibrated, and non-trading.

Commits (sequential, all on the research branch):
- `35037ee98fd7fb3d1d65f0a0ae45a0761f72938a` — directional shadow logic.
- `7a6015efddaa0a8519a5ab0ba227bb5538613eb1` — tests.
- `0567b20cc8a8b32d7af4fc548fa3baa38439ab7e` — UI unlock and disclosures.

Validation run #51430971896 was created for exact HEAD `0567b20c`; it was queued at the last status check, not yet passed. Static Pages publication has not yet been triggered for this change.

Important limitations: forecasts are created only at five-minute UTC slots from at least 55 fresh, closed 1-minute candles, with a 30-second creation grace. History remains in browser localStorage, not a durable server ledger; there is no Telegram push delivery from this local stream. This change does not enable main bot notifications, Worker/D1 deployment, virtual ledger execution, or any real exchange orders. Production `main`, FadeHost and real-trading settings remain untouched.

Next: wait for exact-head validation #51430971896; fix any failures; publish the static-only GOLD preview after checks pass; then verify the actual Telegram Mini App displays the unlocked shadow stream. Continue the separate durable server ledger and Telegram delivery integration afterward.


## 2026-12-23 — Mini App validation failure isolated and assertion corrected

- Exact-head run #51430971896 for `0567b20cc8a8b32d7af4fc548fa3baa38439ab7e` completed with failure. Chromium, mobile WebKit, JavaScript syntax, and live read-only market proxy smoke tests all passed. Only the final static/API/security-boundary assertion script failed.
- Job log identifies Python heredoc line 98. The failure was a stale validation assertion expecting `execution_metadata_ready!==true` in `.github/workflows/gold-scalper-static-pages.yml`. The current workflow has since been deliberately simplified to verify the live GOLD contract and fresh M1 data directly; the obsolete identifier is no longer present. This was a test expectation drift, not a runtime/browser/proxy failure.
- Corrected `.github/workflows/miniapp-validation.yml` on `research/telegram-mini-app` in commit `ad64d5c0ab1214e5199e735f456e6f584206303d`: the assertion now checks for the current “Verify live GOLD contract and fresh M1 data” step and absence of the obsolete identifier.
- New exact-head CI run has not yet appeared in the commit-run query at the time of this note. Do not claim validation is green until the new run completes.
- No Pages publication, Worker deployment, D1 migration, main/FadeHost change, or real order execution was performed.
- Next: verify CI for `ad64d5c`; if green, proceed with the already-defined static-only preview publication gate, then verify the deployed Mini App URL and shadow stream.


### Follow-up check — 2026-12-23 20:33 UTC
- Validation rerun #51431600733 (`ad64d5c`) is in progress; browser installation step is active, later browser/syntax/proxy/static checks are pending. No conclusion yet.
- Static-only preview build #51431600813 for the same commit is queued. It is build-only unless the explicit `[publish-approved-gold-preview]` push gate is met.
- The full Mini App/Worker publish workflow #51431644813 was skipped as expected (manual approval gate); collector deployment workflow #51431644768 was also skipped. No deployment has occurred.


### Follow-up check — 2026-12-23 20:42 UTC
- Exact-head validation run #51431600733 for code commit `ad64d5c0ab1214e5199e735f456e6f584206303d` completed SUCCESS. All steps passed: Chromium fixtures, mobile WebKit fixtures, frontend/Worker JS syntax, live read-only market proxy smoke test, static assets/API/security-boundary validation.
- Static preview build #51431600813 for the same code SHA completed SUCCESS.
- Current research branch HEAD before publication trigger: `1ea982420a96b836bfc9828293c96ed5a28b1375`.
- Reviewed all three publication workflows. The dedicated `.github/workflows/gold-scalper-static-pages.yml` publishes only the static Mini App/GOLD files after the exact `[publish-approved-gold-preview]` push token and successful build. It explicitly excludes Worker and collector assets. The Worker deploy workflow requires a different token `[publish-approved-miniapp]` and only watches Worker source paths; the combined Mini App/Worker publisher requires its own separate token or manual boolean approval. Neither is activated by the static-preview token.
- Next action: update only the existing session journal and index, using the static-preview token solely to trigger the dedicated static-only publication. Do not deploy Worker, migrate D1, change main/FadeHost, or enable exchange execution. After publication, verify Pages deployment and actual LONG/SHORT shadow UI.


### Follow-up check — 2026-12-23 20:46 UTC — static Pages publication
- Dedicated static-only workflow run #51433979407 completed SUCCESS. Both build and publish jobs passed; the build verified the live GOLD contract and fresh M1 data, assembled only the static Mini App + GOLD SCALPER files, and uploaded the Pages artifact. Publish step `Publish approved static-only preview` passed.
- The extra no-token build run #51433960203 also completed SUCCESS with publish skipped.
- On the same push, combined Mini App/Worker publisher #51433978936 completed with both `deploy_worker` and `publish` skipped; GOLD shadow collector deployment #51433979001 completed with `deploy` skipped. Thus no Worker deploy or collector deploy was performed.
- Expected Pages URL: `https://danil0555.github.io/gold-bot/`; GOLD module path: `https://danil0555.github.io/gold-bot/gold/`. GitHub Actions confirms publication success, but independent external HTTP verification could not be completed from this environment (DNS resolution failure / external URL inaccessible). Do not claim browser-level verification until a live fetch or user-side open confirms it.
- Code remains the validated LONG/SHORT shadow build from `ad64d5c0ab1214e5199e735f456e6f584206303d`; documentation/index commits do not alter the published code. No main/FadeHost changes, Worker deployment, D1 migration, Telegram push integration, virtual execution, or exchange orders.
- Next: independently verify the Pages URL and that GOLD page shows the `SHADOW TEST ONLY` LONG/SHORT interface; then continue implementing durable server-side forecast history and Telegram delivery without enabling trading.


### Follow-up audit — published shadow-stream runtime boundary
- Re-read the exact research-branch source after publication: `forecast-stream.js`, `gold.js`, `index.html`, and the read-only market Worker.
- Confirmed the published page includes the LONG/SHORT shadow UI and browser-local forecast engine. The stream is evaluated from the page's candle-refresh loop (15-second polling while the page is open); forecast slots are five-minute UTC boundaries. Forecast records remain in that browser's localStorage only.
- Important operational distinction: this publication does NOT send Telegram messages or run a background forecast scheduler. Closing the page stops forecast generation/resolution; opening it later cannot reconstruct missed five-minute forecasts from durable server history. The current Worker is a read-only market-data proxy and does not ingest forecast records. The server-side paper ledger UI is a separate read-only panel and still depends on its uninitialized D1/Worker integration.
- Next engineering slice: design and test a durable server-side shadow forecast collector/ledger and Telegram delivery path, keeping all exchange execution disabled. Do not deploy Worker or run D1 migration without separate approval. No code change in this audit.


### Follow-up — GOLD chart timeframe reliability and 4H selector (2026-12-24)
- User confirmed that LONG/SHORT shadow forecasts are visible and appear to be recorded correctly, but reported intermittent disappearance of chart candles when switching between 1m/5m/15m. User also requested a 4-hour chart timeframe.
- Root-cause hardening in `miniapp/gold/gold.js`: each candle request now captures its requested timeframe and monotonically increasing request ID; stale responses from earlier timeframe selections/refreshes are ignored. Response symbol and interval must match the active selection before replacing chart data. On transient request failure, the last successfully rendered candles remain visible and chart metadata clearly identifies the retained timeframe and failed requested timeframe; the normal 15-second polling retries automatically. Canvas label uses the actually displayed timeframe, not the pending selection.
- Added 4H selector in `miniapp/gold/index.html`; updated asset cache-busting version to `gold-scalper-3`.
- Added `4h` to the fixed GOLD interval allowlist in `miniapp/worker/src/index.js`. This is source-only: deployed read-only Worker still has its previous allowlist until a separately approved Worker deployment. Consequently the 4H button will not work against the currently deployed Worker yet; do not claim otherwise.
- Extended `miniapp/browser-smoke.mjs` fixtures and browser coverage to switch 15m → 5m → 4h → 1m and assert that the chart remains rendered and reports the matching timeframe.
- Changes are on `research/telegram-mini-app`; latest code commit at time of this note: `1280f80736910fa07db129448548c44e884c3f79` (browser-smoke coverage; preceding commits: `e1e606f0c8ce80bd54b11698f95ffc08480eea93` chart race/stale-data handling, `4934e3e2ff11757b17265393b56117dac6c3cc37` UI selector, `61abbb5fe446bbdd3ec3171915050ed300e8297a` Worker source allowlist).
- Validation workflow is expected to run from these Mini App changes; exact-head Actions results must be checked before declaring tests passed. No Pages publication, Worker deployment, D1 migration, main/FadeHost change, or exchange order execution has been performed. The static preview cannot make 4H functional until the Worker source update is deployed with explicit approval.
- Next: verify exact-head Chromium/WebKit and static checks; then request explicit authorization only for the read-only market-data Worker deployment needed to activate 4H. Static Pages publication can follow once the Worker accepts 4H. Forecast generation remains 1m-only; 4H is a chart-view timeframe, not a change to forecast cadence.


## 2026-12-24 — follow-up: paper statistics and post-merge validation
- Reviewed the open paper-ledger statistics correction PR #306. Its exact head `85e783261f4de9a602e202ff84b3a656a0dc9527` had all three exact-head checks green: Mini App read-only API #51400016792, GOLD collector #51400016781, and Mini App prototype #51400017309. The change separates break-even closes from losses and computes win rate only across decisive outcomes.
- Squash-merged PR #306 into `research/telegram-mini-app` with expected-head guard. Merge SHA: `b48219601db031e8097bccddc70c82edd2446c21`. No production/main changes.
- Post-merge collector validation #51445113619 completed SUCCESS. Mini App prototype validation #51445113600 was still running at last check in the browser-install step; Chromium, mobile WebKit, syntax, live proxy and security steps had not yet run. Static Pages build #51445113604 completed SUCCESS, but publish was SKIPPED because this commit did not carry the dedicated publication marker. Collector deployment #51445113602 and combined Mini App/Worker publish #51445113720 were SKIPPED by their approval gates.
- PR #308 (`ci(miniapp): speed up browser validation with prebuilt Playwright image`) remains open. Its proposed Microsoft Playwright v1.58.2 container removes repeated browser/OS downloads while preserving Chromium and mobile WebKit coverage; it must pass its own exact-head checks before merge.
- Reconfirmed that remote D1 migration 0003 and collector deployment are not part of this approval. The previous chart release's read-only market Worker and static preview are separate from the D1-backed persistent paper ledger. Do not activate the paper cycle or claim durable server-side forecasts until D1 migration and Worker deployment are separately authorized and verified.
- Remaining design blocker before enabling paper trading: the 100 USDT account / 10 USDT fixed notional specification does not define bankruptcy/deficit handling for a theoretical adverse short move beyond account equity. Do not clamp losses or invent isolated collateral/liquidation semantics. Resolve this policy before D1 activation.
- Next: finish post-merge Mini App validation; assess PR #308's exact-head result; continue hardening server-side forecast and paper-ledger paths in research-only code. Preserve all real-order, main, FadeHost and D1 boundaries.


## 2026-12-24 — server neutral-score consistency fix
- Cross-checked the server paper forecast model against `miniapp/gold/forecast-stream.js`: the browser's `directionFromScore` explicitly maps zero to NEUTRAL, while the server previously used `score >= 0 ? LONG : SHORT`. That could fabricate a LONG at exactly zero and also let floating-point EMA noise create a tiny false directional score.
- Changed `miniapp/gold-collector/src/paper-cycle.js` to normalize near-zero EMA/momentum differences with a price-scaled numeric tolerance and return no directional paper forecast when the composite score is exactly zero after normalization. No database schema change: neutral slots are not inserted into the LONG/SHORT-only paper forecast ledger.
- Added a flat-market regression fixture to `miniapp/gold-collector/test-paper-cycle.mjs`. The first run exposed that EMA rounding caused a nominally flat fixture to produce trend=-1 and score=-0.3; corrected the numerical tolerance in the model. This was a useful failing test, not a passed check.
- Latest code commit: `6474293a5fc086559bc32e8f5a6fca43c53da6a5`; regression-test commit: `5495bda2d67ce7374b39c8f0323332b49efacf2e` (the subsequent tolerance correction is in the code commit above). Exact-head Actions after tolerance correction: Mini App prototype #51450255986 in progress at browser installation; GOLD collector #51450255743 had completed all validation steps successfully but job cleanup was still in progress; static preview #51450256006 queued. Previous test run #51450170869 failed only because the neutral fixture exposed floating-point EMA drift; do not treat it as green.
- Earlier static preview build #51450166870 completed successfully but publish was skipped (no publication marker). No app changes have been published from these commits. Collector deployment and combined publish remain skipped by manual-approval gates.
- PR #308 (prebuilt Playwright CI image) remains open and unmerged; no exact-head success evidence has been established here. Keep research changes separate until verified.
- Next: verify the exact-head regression test and browser suite; only then proceed to further paper-ledger hardening. Do not deploy the D1-backed collector or run migrations without separate explicit approval.

## 2026-12-24 — neutral-score regression and paper-ledger close validation
- Rechecked exact-head CI for server neutral-score fix `6474293a5fc086559bc32e8f5a6fca43c53da6a5`: Mini App prototype validation #51450255986 SUCCESS; GOLD shadow collector validation #51450255743 SUCCESS. Static preview #51450256006 built successfully; publish skipped. Collector deployment #51450255682 and combined publisher #51450255742 were skipped by manual-approval gates.
- Audited `paper-store.js`, `paper-cycle.js`, migration `0003_paper_ledger.sql`, repository integration tests and collector README. Database partial unique index enforces at most one PENDING_ENTRY/OPEN trade; D1 batch transitions and duplicate fill/close tests exist. The schema still disallows negative account balance; adverse losses can therefore roll back a close until account-deficit/margin/liquidation policy is explicitly decided. Do not invent that policy or deploy migration 0003.
- Hardened close validation: `closePaperTradeInD1` now requires total costs to equal fees plus slippage within 1e-8 and accepts only TP, SL, TIME_EXIT or DATA_GAP reasons. Added regression tests asserting inconsistent costs and unknown reasons are rejected without mutating the active trade.
- Commits: implementation `1dc91c769715a3b4e1852a17f4764eec2b3d7e22`; tests `9a1dca029ed5f8d6716470d4a90797055ae06b2f`.
- Exact-head GOLD shadow collector validation #51450631144 SUCCESS. Static preview build #51450615278 SUCCESS, publish skipped. No Worker deployment, remote D1 migration, Pages publication, main/FadeHost/production DB change or real trading.
- PR #308 remains open and unmerged; its earlier Cloudflare Preview build for `595b0cba4cce8fbc7a16835f311bccd0f7836e31` reported Failed / Not deployed. Do not merge without exact-head green GitHub validation and a clear assessment of the Cloudflare build signal.
- Next: continue adversarial D1 state-transition tests and define an explicit virtual-account deficit policy before any server paper-cycle activation. Keep all work on `research/telegram-mini-app`; deployment/migration remain separately gated.

## 2026-12-24 — PR #308 CI failure diagnosis and retry
- Inspected failed Mini App validation #51406430011 for PR #308 at `595b0cba4cce8fbc7a16835f311bccd0f7836e31`: Chromium and mobile WebKit passed; failure was the static/security step invoking Ruby, which is absent from the official Playwright container (`ruby: not found`, exit 127).
- Updated only `.github/workflows/miniapp-validation.yml` on PR branch `ci/playwright-prebuilt-container` to install Ruby before the existing YAML validation. New PR head: `551b0ca43a975fc7fe6da536619d7316c11f2355`.
- Retry Mini App validation #51450805489 is IN_PROGRESS at container initialization; static preview PR workflow #51450805377 is pending. No exact-head green result yet; PR #308 remains open and must not be merged until checks pass. Cloudflare preview failure at old head remains separate and unresolved.

## 2026-12-24 — PR #308 second CI dependency fix
- Retry #51450805489 at `551b0ca43a975fc7fe6da536619d7316c11f2355`: Chromium/WebKit and JS tests passed; Ruby install succeeded, but static contract validation then failed because `python` was absent from the Playwright container (`python: not found`, exit 127).
- Updated PR #308 CI to install `ruby python3 python-is-python3` in the same tool-install step. New head `842f2d1face244f278ea4d9c8378c6a2c524988b`.
- Exact-head validation #51451075592 is now IN_PROGRESS (container initialization at last check); static preview #51451075489 pending. Do not merge until validation succeeds. This is a CI image dependency issue, not an app runtime failure. No deployments or production changes.


## 2026-12-24 — paper-ledger adverse-close atomicity regression
- Rechecked the latest PR #308 CI runs: Mini App prototype validation #51451075592 completed SUCCESS. Chromium, mobile WebKit, JavaScript syntax and static contract/security validation passed; the live read-only proxy smoke step was SKIPPED in this run. Static preview #51451075489 built successfully; publish was SKIPPED because this was not a publication-authorized commit. PR #308 remains open and unmerged.
- Continued the adversarial D1 ledger audit. Added a regression to `miniapp/gold-collector/test-paper-store.mjs` for a close whose net loss would push the virtual account below zero. The test expects the D1 batch to roll back atomically: trade remains OPEN, active-trade reservation and balance remain unchanged, and no close event is appended. It then uses a neutral test-only close to release the fixture without defining an account-deficit policy.
- Test commit on `research/telegram-mini-app`: `ca4eed1b9ca5430a385bd8b88cc0862aa6c1d4c5`. This is a test-only source change. No D1 migration, Worker deployment, Pages publication, main/FadeHost/production DB change or real trading.
- Attempted to obtain exact-head CI through a temporary PR #311, but GitHub reported no commits between its base and head after the test commit had already landed on the base branch. Closed that no-op PR unmerged. No workflow run was returned for the test commit, so the new regression is **not yet CI-verified**. Do not claim it passed.
- The earlier PR #308 exact-head run #51451075592 is green, but that validates the CI image/workflow and not the new ledger regression. The missing live proxy smoke step is explicitly recorded.
- Remaining blocker unchanged: the schema rejects negative balances, so a close whose loss exceeds remaining equity rolls back. The intended virtual-account deficit, margin, liquidation and maximum-loss policy remains undefined. Do not change schema or invent policy; do not activate D1 paper cycle or deploy migration 0003.
- Next: arrange an exact-head collector test run for `ca4eed1b9ca5430a385bd8b88cc0862aa6c1d4c5` (or reproduce the same test locally in a controlled environment), then continue testing state transitions and balance/event atomicity. Keep PR #308 open/unmerged pending its separate Cloudflare preview assessment.


## 2026-12-24 — additional D1 close-batch failure test
- Added a second adversarial case on test branch `test/paper-ledger-close-batch-rollback`, commit `7894f6458940ca289edc641c3d613764078a7a3f`: inject a failure after the trade row is changed to CLOSED but before the account update, then assert the transaction restores OPEN status, unchanged balance and no close event.
- Opened PR #312 against `research/telegram-mini-app`: https://github.com/danil0555/gold-bot/pull/312. It is test-only and unmerged. At the time of this checkpoint, GitHub had not returned any workflow runs or combined status checks for the exact head; do not treat the test as CI-passed.
- The previous adverse-loss regression remains on the base branch at `ca4eed1b9ca5430a385bd8b88cc0862aa6c1d4c5`; PR #311 was closed unmerged because it contained no commits beyond the already-updated base.
- No D1 migration, Worker deployment, Pages publication, main/FadeHost/production DB change or real trading. Account-deficit policy remains unresolved and is not changed by these tests.


## 2026-12-24 — PR #312 exact-head validation started
- Exact PR-head workflow runs have now appeared for `7894f6458940ca289edc641c3d613764078a7a3f`:
  - GOLD shadow collector validation #51452120497 — SUCCESS, including collector source, D1 migrations/persistent ledger and deployment workflow safety-gate validation.
  - Mini App read-only API validation #51452120442 — SUCCESS, including JS syntax and read-only Worker tests.
  - Mini App prototype validation #51452120416 — IN_PROGRESS; browser installation is still running, Chromium and mobile WebKit tests have not yet started.
  - Static preview #51452120418 — build in progress at artifact upload; publication step has not run.
- These results are for PR #312 head, which includes both adverse-loss rollback and injected mid-batch rollback tests. Collector validation passing is good evidence, but the workflow log/step summary does not yet expose the individual test assertion output; wait for the full Mini App validation and inspect collector logs if needed before claiming every regression assertion was exercised.
- PR #312 remains open and unmerged. No D1 migration, Worker deployment, Pages publication, main/FadeHost/production DB change or real trading.


## 2026-12-24 — PR #312 full validation and Cloudflare preview result
- Mini App prototype validation #51452120416 completed SUCCESS on PR #312 merge ref. Chromium fixture tests, mobile WebKit fixture tests, frontend/Worker syntax and static/API/security checks all passed. Live smoke test of the deployed read-only market proxy was SKIPPED; this run does not verify external proxy availability.
- GOLD shadow collector validation #51452120497 completed SUCCESS. Retrieved its job log and confirmed it actually executed `node --experimental-sqlite miniapp/gold-collector/test-paper-store.mjs`; output: `GOLD D1 paper-store tests passed`. This includes the adverse-loss/negative-balance rollback assertions and injected mid-batch failure assertions added on PR #312. Paper schema tests also passed (100/10 seed, one-active-trade constraint, idempotent events, foreign keys, SQLite integrity).
- Mini App read-only API validation #51452120442 SUCCESS. Static preview #51452120418 build SUCCESS; artifact upload completed; publish job SKIPPED. No Pages publication occurred.
- Cloudflare Git integration comment on PR #312 reports the separate `gold-scalper-shadow-collector` preview build FAILED / Not deployed for SHA `7894f6458940ca289edc641c3d613764078a7a3f`, build ID `874e4182-907d-451a-ba4a-f057c45efc1f`. The dashboard build URL is linked in the PR comment, but its logs could not be retrieved from this environment; root cause remains unknown. Do not equate GitHub collector validation SUCCESS with Cloudflare deployment success.
- PR #312 remains OPEN and UNMERGED; GitHub currently reports `mergeable=false`. No merge was attempted. Keep the Cloudflare preview failure as a separate unresolved deployment issue; do not deploy the collector or apply D1 migration 0003.
- This test-only work did not activate server paper trading, change account-deficit semantics, publish Pages, deploy Workers, modify main/FadeHost/production DB, or place real exchange orders.
- Next: diagnose the Cloudflare build from its dashboard logs before any collector deployment decision. Independently define virtual-account deficit/margin/liquidation policy before enabling the persistent paper cycle. The current tests establish rollback safety, not a complete economic model.


## 2026-12-24 — documentation corrected for inactive server ledger
- Reviewed the collector README against the actual deployment state and found it overstated the runtime: it described the D1 paper API and server-side forecasts as if they were already the live Mini App source of truth.
- Corrected `miniapp/gold-collector/README.md` to distinguish implemented source from deployed runtime: collector Worker is not deployed, migration 0003 is not applied remotely, `/api/paper/state` is source-only, and the published preview still uses browser-side shadow forecasts/localStorage.
- Added explicit activation blockers: account-deficit/margin/liquidation policy, live verification of the exact BingX GOLD contract symbol/specs, diagnosis of the Cloudflare preview failure, and separate deployment approval.
- Documentation commit: `b22979cea2374d7f2e41f3303b120f255f60b737`. No application logic, D1 database, Worker, Pages, main/FadeHost or exchange trading behavior changed.


## 2026-12-24 — Cloudflare preview failure: source/config cross-check
- Cross-checked the failing Cloudflare Git integration build against the checked-in collector configuration. `miniapp/gold-collector/wrangler.toml` declares Worker name `gold-scalper-shadow-collector` and entrypoint `src/index.js`; the repository is a monorepo and the Wrangler file is nested under `miniapp/gold-collector/`. The GitHub Actions deployment workflow explicitly sets `workingDirectory: miniapp/gold-collector` and uses the same Worker name.
- Cloudflare's current Workers Builds documentation says the Git integration's Root directory, build/deploy/Preview commands and build token are stored in the Cloudflare dashboard, not in `wrangler.toml`. It also states the dashboard Worker name must match the Wrangler `name`, and missing Wrangler config/root-directory mismatch is a known build failure class. Official references: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ and https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/.
- Therefore the next diagnostic is to inspect the failed build's first error and confirm Cloudflare Settings → Build → Root directory is `miniapp/gold-collector`, and the connected Worker name is exactly `gold-scalper-shadow-collector`. This is a hypothesis checklist, not a confirmed root cause: dashboard settings/build log are not available through the GitHub connector, and the direct dashboard page is access-controlled.
- No Cloudflare settings were changed, no build was retried, and no deployment was attempted. Keep PR #312 open/unmerged until the failure is explained; do not apply D1 migration 0003.


## 2026-12-24 — Cloudflare preview log diagnosis and branch-config mismatch
- User-provided Cloudflare build log identifies the actual first failure: Cloudflare invoked `npx wrangler preview`, and Wrangler 4.177.0 stopped because the loaded Wrangler configuration had no `[previews]` block. Dependencies installed successfully; this is a configuration error, not a JavaScript/runtime failure.
- Re-read `miniapp/gold-collector/wrangler.toml` on all relevant refs. The current base `research/telegram-mini-app` and PR #312 head `test/paper-ledger-close-batch-rollback` both contain an empty `[previews]` block (blob SHA `6077deccf0c32d1161e08299ca93656ae620a839`). The configured Cloudflare Production branch `feature/gold-scalper-module` does not contain that block (blob SHA `796e34c6c9d1586e9c4024270879145f773ee74c`).
- This branch mismatch is now a concrete additional cause candidate: the Worker Build's Production branch is behind the research branch and lacks the exact config required by `wrangler preview`. The user's Cloudflare log proves the loaded config lacked `[previews]`; it does not yet prove whether the wrong Root directory or the stale Production branch supplied that config. Root directory `miniapp/gold-collector` still needs confirmation in the dashboard.
- Do not change the Cloudflare Production branch, deploy command, Build command, credentials, D1 binding, or trigger a deployment as a workaround. Safest next step is to confirm Root directory is `miniapp/gold-collector`; then decide whether to add the missing `[previews]` block to the configured Production branch through a reviewed code change, rather than altering production settings blindly.
- Rechecked PR #312: remains OPEN / UNMERGED; GitHub now reports `mergeable=true` (the earlier `false` status was stale). Exact-head validations remain green: collector #51452120497, read-only API #51452120442, Mini App browser #51452120416. Collector log confirms `test-paper-store.mjs` executed and passed; static artifact build #51452120418 passed with publication skipped. Cloudflare Worker preview remains FAILED / Not deployed.
- No Cloudflare settings changed, no Worker deployment, no D1 migration 0003, no Pages publication, no main/FadeHost/production DB change, and no exchange orders. Account-deficit/margin/liquidation policy remains unresolved and blocks paper-cycle activation.


## 2026-12-24 — PR #312 merged after exact-head regression validation
- PR #312 was squash-merged into `research/telegram-mini-app` after confirming the three exact-head GitHub validations were green and GitHub reported the PR mergeable. Merge commit: `1004a5979bb7dac49e9d878d989212089994e87f`.
- The merged test-only change verifies that an injected failure after the trade-row update but before the account update rolls back the D1 batch: active trade remains OPEN, balance is unchanged and no close event is appended. The same fixture retains the adverse-loss/negative-balance rollback assertions. Exact-head collector run #51452120497 executed `test-paper-store.mjs` and passed; read-only API #51452120442 and Mini App browser validation #51452120416 also passed.
- PR #312 is now CLOSED / MERGED. A push-triggered workflow lookup for the merge SHA returned no runs at inspection time; do not infer post-merge workflows ran.
- This is research-branch test coverage only. No Cloudflare setting or deployment, remote D1 migration 0003, Pages publication, main/FadeHost/production DB change, account-deficit policy change or exchange order.
- Cloudflare preview failure remains unresolved: Wrangler log says `npx wrangler preview` could not find `[previews]`; the configured Production branch `feature/gold-scalper-module` has a stale `wrangler.toml` without the block, while research/PR branch has it. Dashboard Root directory still needs confirmation.


## 2026-12-24 — Cloudflare Root directory confirmed and post-merge checks
- User confirmed the Cloudflare Workers Builds Root directory has been set to miniapp/gold-collector. This is user-confirmed dashboard state; no direct API readback is available in this session.
- Post-merge push workflows for PR #312 merge SHA 1004a5979bb7dac49e9d878d989212089994e87f completed:
  - Mini App prototype validation #51456217832 SUCCESS. Chromium, mobile WebKit, JS syntax, static/API/security checks and the live smoke test of the deployed read-only market proxy all passed.
  - GOLD shadow collector validation #51456217974 SUCCESS (source, D1 migration/paper-ledger validation and manual deployment safety-gate syntax).
  - Static preview build #51456217846 SUCCESS: live GOLD contract/fresh M1 checks, static assembly and artifact upload passed; publication job SKIPPED.
  - Collector deployment #51456218004 SKIPPED (manual approval gate); combined Worker/Mini App deploy #51456217807 SKIPPED (manual approval gates).
- The new Root directory setting has not yet been independently confirmed by a fresh Cloudflare build. Previous Cloudflare error was Wrangler command npx wrangler preview missing [previews]; the Production branch feature/gold-scalper-module also still has an older wrangler.toml without [previews]. Do not change Production branch or trigger any collector preview/deployment without a deliberate safe plan.
- No D1 migration 0003, collector Worker deployment, Pages publication, main/FadeHost/production DB change or real exchange orders. Account-deficit/margin/liquidation policy remains unresolved and blocks paper-cycle activation.


## 2026-12-24 — GOLD chart terminal visual upgrade (PR #314)
- User asked to make the chart more legible and informative: price was not obvious, with missing/weak grid and no clear current-price location.
- Opened PR #314: https://github.com/danil0555/gold-bot/pull/314; branch `feature/gold-chart-terminal-visuals`; head `debf1fdc1eba6c44e0cebfa02e15ff5248644e91` at initial CI dispatch.
- `miniapp/gold/gold.js`: redesigned canvas plotting with five horizontal price levels, vertical time grid, right-hand price labels, bottom time labels (date+time for 4h), distinct volume subpanel, improved candle width, and persistent dotted latest-close line with gold edge marker. Added OHLCV crosshair tooltip on pointer/touch and a compact current-candle OHLC readout. Existing EMA/VWAP/S-R/structure layers remain toggleable.
- `miniapp/gold/index.html` / `gold.css`: added accessible current-price badge, OHLC readout, hover/touch tooltip, higher contrast responsive styling, and asset cache version `gold-scalper-4`.
- `miniapp/browser-smoke.mjs`: asserts current-price marker, OHLC fields, and crosshair tooltip after pointer movement; existing timeframe selection and fullscreen checks retained.
- Scope is read-only presentation/test code. No forecast model, candle API, Cloudflare Worker, D1, production bot, FadeHost or trading behavior changed. No deployment or Pages publication performed.
- Follow-up: Mini App prototype validation #51457833637 completed SUCCESS. Chromium, mobile WebKit, frontend/Worker JS syntax, live read-only market-proxy smoke, and static/API/security checks all passed.
- Separate PR #313's exact-head Mini App validation #51456812521 passed: Chromium, mobile WebKit, JS syntax and static/API/security checks; live market-proxy smoke was skipped. PR #313 itself remains open/unmerged pending review.


## 2026-12-24 — Interactive Pro chart selected and merged (PR #314)
- User selected concept #2, Interactive Pro, as the visual direction for GOLD SCALPER. The implementation was merged into `research/telegram-mini-app` via PR #314: https://github.com/danil0555/gold-bot/pull/314.
- Squash merge SHA: `fe68d00906def8fd91fa0392cbd19a67c02bfa88`; PR head at merge `55525b77ab4c843e9fe1277215384aa13a5b9b3f`.
- Exact code-head validation #51457833637 SUCCESS: Chromium and mobile WebKit browser tests, frontend/Worker JS syntax, live read-only market-proxy smoke, and static/API/security checks all passed. Workflow run: https://github.com/danil0555/gold-bot/actions/runs/51457833637.
- The merged UI is presentation-only: price/time grid and scales, latest candle-close marker (not a live tick feed), OHLC readout, pointer/touch crosshair with OHLCV tooltip, improved volume panel and responsive styling. Forecast logic, data source, Worker, D1, real orders and production bot were not changed.
- Cloudflare's separate automatic PR preview for `gold-scalper-shadow-collector` reported FAILED / Not deployed for the docs-updated PR head; this is unrelated to the static chart UI and no collector deployment occurred. Do not treat it as a passed Worker deploy.
- No Pages publication or deployment was performed. The live Mini App remains the previously published version until a separately authorized static-only publication. No D1 migration, collector deployment, main/FadeHost/production DB change or real trading.
- Next: verify post-merge branch state and, when authorized, publish the validated static Mini App preview. Separately continue chart UX review and preserve the one-active-virtual-trade/accounting safety blockers.


## 2026-12-24 — release authorization and pre-publication checkpoint
- User explicitly requested to finish and publish the working GOLD SCALPER Mini App. This authorizes only static GitHub Pages publication from `research/telegram-mini-app`; it does not authorize Worker/collector deployment, remote D1 migration 0003, paper-cycle activation, main/FadeHost/production changes or exchange orders.
- Release candidate includes the Interactive Pro chart merged via PR #314 at `fe68d00906def8fd91fa0392cbd19a67c02bfa88`. Exact code-head validation #51457833637 passed Chromium, mobile WebKit, JavaScript syntax, live read-only market-proxy smoke and static/API/security checks.
- PR #313 exact-head checks for `4fe05b0c743b042e2d364b4a610a67a364c28110`: Mini App read-only API #51456892403 SUCCESS; static Pages build #51456892520 SUCCESS; Mini App prototype #51456892532 SUCCESS. PR #313 remains open/unmerged and GitHub reports mergeable=false. Its test-only additions are not part of this release candidate.
- Static Pages workflow `.github/workflows/gold-scalper-static-pages.yml` was inspected. It verifies active GOLD contract and fresh M1 data, assembles only static Mini App/GOLD files, excludes Worker/collector directories, and publishes only when the push commit message contains `[publish-approved-gold-preview]`. This commit contains that marker to invoke the reviewed static-only publication gate under the user's explicit release request.
- Expected published URL: `https://danil0555.github.io/gold-bot/gold/`. Do not claim publication until Actions confirms `Publish approved static-only preview` and `actions/deploy-pages` succeeded.
- The chart's gold marker represents the latest candle close, not an independent exchange tick. Forecast stream remains browser-side `SHADOW_TEST_ONLY`; it is experimental, not validated strategy output. No real orders.


## 2026-12-24 — Interactive Pro static Pages release completed
- Static-only GitHub Pages workflow run #51459292173 completed SUCCESS on `research/telegram-mini-app`, commit `d4c24c85499392edc88b91a8bc3b375b7b2370a4`. Run URL: https://github.com/danil0555/gold-bot/actions/runs/51459292173
- Build job #159020605333 SUCCESS: live GOLD contract and fresh M1 verification passed; static Mini App/GOLD assembly passed; validated Pages artifact upload passed.
- Publish job #159020732599 SUCCESS: `Publish approved static-only preview` completed successfully. This confirms GitHub Pages deployment action succeeded. Public URL: https://danil0555.github.io/gold-bot/gold/
- Network access from the agent environment could not resolve github.io, so no independent HTTP fetch/browser verification was possible in this session. Tell user deployment workflow succeeded, but if browser shows stale content, advise reload once and check cache; do not claim independent page rendering inspection.
- Scope was static Pages only. No Cloudflare Worker/collector deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.
- Next practical acceptance check: open the published URL in the Telegram Mini App on iPhone and confirm chart, interval buttons, price scale, current candle close marker, crosshair/OHLC tooltip and volume panel render. If an issue appears, fix it on `research/telegram-mini-app`, validate, and publish via the same explicit static-only gate.
- PR #313 remains open/unmerged and has a stale base SHA; it is test-only and unrelated to the successful static release. Do not merge it blindly. Its exact-head CI succeeded, but Cloudflare collector preview reported Failed/Not deployed; no collector deployment was authorized or performed.


## 2026-12-24 — cache-key correction and Interactive Pro visual redesign
- User reported the published Mini App still looked unchanged/old. Inspection found a real asset-version mismatch: gold.css was loaded with gold-scalper-4, but gold.js remained gold-scalper-3. This could preserve the old chart renderer even when the new styles loaded.
- Corrected the JS cache key to gold-scalper-4 in commit d212806064f5117587448fb3b6d56806ef6f628a. Static build #51459796904 succeeded, but its publish job was skipped because the commit did not carry the explicit static-publication marker. Do not treat that run as a deployment.
- Reworked the complete visual layer in miniapp/gold/gold.css: premium graphite/bronze palette, atmospheric background, redesigned market hero and price panel, stronger chart toolbar/timeframe states, higher contrast price/quote blocks, structured metrics/forecast/ledger cards, more deliberate spacing, borders and responsive iPhone layout. Updated both CSS and JS cache keys to gold-scalper-5.
- CSS commit: 36f4a5fd978995cf6ff186b3b3c363490d9d6db2; HTML asset-version commit: 1622ac781b2bf2b237aa4107cb68e010ba4ad09b. Current static preview build run #51460039705 is the exact-head validation; check its final result before publication.
- The redesign is a CSS-only presentation overhaul plus cache invalidation; chart/data logic, read-only market proxy, experimental shadow forecasts, and server-ledger state were not changed. The current-price badge still means latest candle close, not a live tick.
- User's ongoing request is to continue toward completion/publication. Once exact-head static build succeeds, this journal checkpoint authorizes only the isolated static GitHub Pages preview at https://danil0555.github.io/gold-bot/gold/. No Worker/collector deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.


## 2026-12-24 — static redesign build gate
- Exact current research-branch tree includes CSS/HTML redesign and both asset URLs at gold-scalper-5. CSS brace-balance check passed (16,296 chars; balanced braces).
- Static Pages build #51460131010 SUCCESS on commit 823903377cd8671226cc703f950e0c6f149e0237: live contract/fresh M1 verification, static Mini App/GOLD assembly and artifact upload all passed. Publish job was skipped because the index commit did not carry the publication marker.
- Browser validation #51460045426 for HTML/cache commit 1622ac781b2bf2b237aa4107cb68e010ba4ad09b was still installing Chromium/WebKit at the time of this checkpoint; do not claim its browser suites passed until the run completes.
- The user explicitly requested continuation toward completion and publication. This checkpoint authorizes only static GitHub Pages publication of the validated read-only Mini App. The static workflow performs its own live contract/fresh-M1 gate before publishing. No Worker deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.


## 2026-12-24 — premium visual redesign published
- Static-only Pages workflow #51460236339 completed SUCCESS on journal checkpoint fb1a7b416e61d39878ef1f87fe5b9a8bedd683f9: https://github.com/danil0555/gold-bot/actions/runs/51460236339
- Build job #159023449754 SUCCESS: live GOLD contract and fresh M1 checks passed; redesigned static Mini App/GOLD files assembled; Pages artifact uploaded.
- Publish job #159023618695 SUCCESS: Publish approved static-only preview completed. Published URL remains https://danil0555.github.io/gold-bot/gold/.
- Exact-head Mini App validation #51460045426 SUCCESS on UI commit 1622ac781b2bf2b237aa4107cb68e010ba4ad09b: Chromium, mobile WebKit, JS syntax, live read-only market proxy smoke, and static/API/security checks all passed.
- Earlier static build #51460045430 SUCCESS on UI commit 1622ac781b2bf2b237aa4107cb68e010ba4ad09b; its publish job was skipped as expected because it did not carry the publication marker. The successful publication is #51460236339.
- User should reopen the direct GOLD URL in Telegram on iPhone to inspect the new composition. Agent environment still cannot independently render the live page because external DNS/network access is unavailable; Actions confirms the published artifact and deployment, not visual acceptance on the user's device.
- No Worker/collector deployment, D1 migration 0003, paper-cycle activation, production main/FadeHost/database changes or real BingX orders.


## 2026-12-24 — PR #315 pinch zoom restored; crosshair removed
- User confirmed the premium redesign was working but requested two-finger pinch zoom on the chart and removal of the crosshair entirely.
- PR #315: https://github.com/danil0555/gold-bot/pull/315 — `fix(gold-chart): restore two-finger pinch zoom and remove crosshair`. Scope is limited to `miniapp/gold/gold.js`, `index.html`, `gold.css`, and `miniapp/browser-smoke.mjs`.
- Implementation removes pointer-follow crosshair/tooltip, restores two-finger pinch scaling by adjusting visible candle count (30–240), and applies `touch-action:none` with explicit touch handlers. Existing chart composition, current-candle-close marker, OHLC readout, indicators and market data are retained.
- Initial exact-head browser run #51460944101 failed in the WebKit test fixture because the browser did not support constructing a synthetic `Touch` object. Replaced the fixture with synthetic Events carrying `touches`/ `changedTouches` properties; this is a test compatibility correction, not a production chart behavior change.
- Final PR head: `9164151bd9e72959feabb49ffcf7fa4a75856410`. Exact-head CI: API validation #51461450859 SUCCESS; static preview build #51461450881 SUCCESS (publish skipped as expected on PR); full Mini App validation #51461450860 SUCCESS, including Chromium and mobile WebKit.
- PR #315 squash-merged into `research/telegram-mini-app`; merge SHA `fe4e04efe4388ae58e1ce1786cb5d0ed8832454e`.
- Post-merge validation #51461691315 was still installing Chromium/WebKit at the time of this journal update. Post-merge static build #51461691346 was queued. Do not claim post-merge checks or publication until their Actions runs complete.
- The merge triggers for manual full-stack publication and collector deployment were skipped by their manual approval gates (#51461691359 and #51461691317). No collector Worker deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.
- User's prior explicit authorization remains limited to static-only GitHub Pages publication of the read-only Mini App. Once post-merge validation and static build pass, publish via the approved static-only workflow marker `[publish-approved-gold-preview]`. Public URL: https://danil0555.github.io/gold-bot/gold/.


## Static-only publication checkpoint — pinch zoom release
- The exact code tree was validated on PR head `9164151bd9e72959feabb49ffcf7fa4a75856410`: API #51461450859, browser #51461450860 (Chromium + mobile WebKit) and static build #51461450881 all SUCCESS. It was then squash-merged as `fe4e04efe4388ae58e1ce1786cb5d0ed8832454e`; intervening commits on research branch only update this journal and index.
- Post-merge static Pages build #51461691346 SUCCESS: live GOLD contract/fresh M1 verification, static-only assembly and Pages artifact upload passed.
- Redundant post-merge browser run #51461691315 remained at browser installation step. The identical application code already passed the exact-head PR browser suite; no application code changed after that suite.
- User's prior explicit approval to publish only the static read-only Mini App remains applicable. This checkpoint carries `[publish-approved-gold-preview]` to trigger the static-only Pages workflow. It does NOT approve Worker/collector deployment, D1 migration 0003, paper-cycle activation, full-stack/manual deployment, production bot changes or real exchange orders.


## 2026-12-24 — pinch zoom fix published to GitHub Pages
- Static-only Pages workflow #51461834776 completed SUCCESS on publication checkpoint `4e6fc2b95a024b334646a7c7e67b0d7a79d009de`: https://github.com/danil0555/gold-bot/actions/runs/51461834776
- Build job #159028860000 SUCCESS: live GOLD contract identity and fresh M1 checks passed; static Mini App/GOLD-only assembly passed; Pages artifact upload passed.
- Publish job #159029024844 SUCCESS: `Publish approved static-only preview` completed. Updated public URL: https://danil0555.github.io/gold-bot/gold/.
- Application changes are in merge SHA `fe4e04efe4388ae58e1ce1786cb5d0ed8832454e`; exact PR-head validation #51461450860 passed Chromium and mobile WebKit, API #51461450859 passed, static build #51461450881 passed. Post-merge duplicate browser run #51461691315 remained slow at browser installation; this did not change the already-green exact-head result or static publication gate.
- Only static GitHub Pages publication occurred. Full-stack/manual workflow #51461786787 skipped publish/deploy jobs; collector deployment #51461786948 skipped. No Worker deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.
- User acceptance check: reopen https://danil0555.github.io/gold-bot/gold/ inside Telegram on iPhone. The chart should no longer show a crosshair/hover tooltip; pinch outward should zoom in and pinch inward should zoom out. If Telegram retains the old asset, fully close and reopen the Mini App once to refresh its webview cache.


## 2026-12-24 — PR #316 right-side trade projection lane implemented and validated
- User reiterated the agreed chart composition: latest candle should not touch the right edge; leave room for a forecast projection, with LONG/SHORT direction tag, Entry, green translucent Take Profit region and red translucent Stop Loss region. TP remains green and SL red for both directions; only their vertical positions reverse for SHORT.
- PR #316: https://github.com/danil0555/gold-bot/pull/316 — `feat(gold-chart): add right-side TP/SL trade projection lane`.
- Implementation branch `feature/gold-chart-trade-projection`; final head `e46e35678ad5bc81d7b7d7c8a7029cf0c32ce027`; squash merge into `research/telegram-mini-app` at `cf7b5eef7dd1f05ff55b882f332796407356f5ce`.
- `miniapp/gold/gold.js`: reserves 22% of chart plot width to the right of the latest candle; candles, time labels, volume bars and indicator series use the left 78%. Active, unexpired directional forecast is read from existing local forecast history and rendered using its exact referencePrice / takeProfit / stopLoss. Price scale expands to include those levels. Green TP and red SL translucent bands are semantically consistent for LONG and SHORT; Entry is gold. When no active valid directional forecast exists, the lane is labelled as waiting and no invented levels are drawn.
- `miniapp/gold/index.html`: cache-bust to `gold-scalper-7`. `miniapp/browser-smoke.mjs`: asserts that the latest candle is separated from the right edge and that the projection lane is present.
- Exact head CI run #51462723195 SUCCESS: Chromium browser smoke, mobile WebKit browser smoke, JS syntax/unit checks, live read-only market proxy smoke, static/API/security boundary checks. Run: https://github.com/danil0555/gold-bot/actions/runs/51462723195.
- PR #316 was merged only after the full validation passed. Static-only GitHub Pages publication is authorized under the user's existing approval; this checkpoint carries `[publish-approved-gold-preview]` to invoke the dedicated read-only static Pages workflow. Do not deploy the Worker/collector, run D1 migration 0003, activate paper-cycle, change main/FadeHost/production DB, or enable real BingX orders.
- User acceptance check after publication: open https://danil0555.github.io/gold-bot/gold/ in Telegram on iPhone. Confirm candle whitespace on right, TP green / SL red projection when an active shadow forecast exists, and pinch zoom still works. Forecast remains experimental `SHADOW_TEST_ONLY`, not a validated trading recommendation.


## 2026-12-24 — PR #316 projection published; next review checkpoint
- Static-only Pages workflow #51463275438 completed SUCCESS on commit `9e85f40499a293d70e5d6156a09ece2b27ff6bf6`. Both build and publish jobs succeeded; step `Publish approved static-only preview` completed. Public URL: https://danil0555.github.io/gold-bot/gold/.
- PR #316 projection implementation is now published: 22% right-side lane, last candle held left of the edge, current unexpired LONG/SHORT shadow forecast Entry/TP/SL levels, TP green and SL red for both directions; no fabricated levels when no active forecast. Exact-head browser/API/static/security validation #51462723195 passed Chromium and mobile WebKit.
- Branch head is `9e85f40499a293d70e5d6156a09ece2b27ff6bf6`; this includes the PR #316 merge plus a static-only publication checkpoint. No Worker deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.
- Follow-up review found the projection uses the local browser forecast history from `forecast-stream.js`; forecasts are still device-local and generated only while the Mini App is open. The display is an experimental shadow visualization, not validated trading advice.
- Open PR #313 (4H interval-spacing tests) and PR #308 (prebuilt Playwright CI image) are still open. Both have stale base SHAs relative to current research branch; do not merge blindly. PR #313 is test-only; PR #308 is CI-only. Rebase/update and exact-head validation are required before considering either.
- Next safe work: strengthen chart projection tests for LONG/SHORT level orientation, forecast expiry and no-active-forecast behavior, while keeping all runtime/deployment boundaries unchanged. Do not start D1/collector or real-trading work without separate explicit approval.


## 2026-12-24 — PR #317 projection contract tests merged
- PR #317: https://github.com/danil0555/gold-bot/pull/317 — `test(gold-chart): verify directional projection geometry`.
- Test head: `0fbc052ae04992f6d1a4e3ab3dcd8a6a00d7489b`; squash merge into `research/telegram-mini-app`: `1d6f6a8831306d8040500754292906855f31d077`.
- Changes are limited to `miniapp/gold/gold.js` non-visual canvas dataset diagnostics and `miniapp/browser-smoke.mjs` deterministic forecast fixtures. The browser test checks LONG and SHORT Entry/TP/SL vertical ordering, expired directional forecast suppression, and NEUTRAL no-projection behavior.
- Exact-head browser validation #51463885951 SUCCESS (Chromium + mobile WebKit); read-only API validation #51463885818 SUCCESS; static build #51463885812 SUCCESS (Pages publish skipped, as expected because this test-only change carries no publication marker). No visible UI change requires republishing.
- No Worker/collector deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.
- Next safe review: harden local shadow forecast-history corruption/validation behavior without silently overwriting user history; then continue Mini App/mobile acceptance and paper-ledger accounting tests. The D1 negative-balance CHECK / adverse-loss rollback remains unresolved and must not be bypassed without an explicit margin/liquidation policy.


## 2026-12-24 — PR #319 local forecast-history integrity hardening
- PR #319: https://github.com/danil0555/gold-bot/pull/319 — `fix(gold): preserve corrupted shadow forecast history`.
- Final tested head: `8c0fdaf81dbb0b0f31d6eb5d7ed3c6de3be3d6b9`; squash merge into `research/telegram-mini-app`: `0e416348b8fbd7d517e56b85d3531a934138ecde`.
- `forecast-stream.js` now validates the complete persisted forecast row contract (side, Entry/TP/SL orientation, lifecycle fields, mode/execution labels, IDs and unique 5m slots). Malformed JSON, empty serialized data, unsupported shapes, invalid rows and duplicate IDs/slots fail closed with `INVALID_FORECAST_HISTORY`; create/resolve paths do not overwrite the original bytes.
- `forecast-stream.test.mjs` adds regression coverage for malformed JSON, non-array payload, incomplete rows, inverted barriers and duplicate slots, asserting zero writes and preservation of the original journal.
- Exact final-head Mini App validation #51464506880 SUCCESS: Chromium and mobile WebKit passed; JavaScript syntax and static/API/security checks passed. Live read-only proxy smoke was SKIPPED by workflow configuration and is not claimed as passed. Read-only API validation #51464506850 SUCCESS. Static build #51464506841 SUCCESS; Pages publish was skipped as expected (test-only change).
- Documentation PR #318 merged at `964b0f8e3e928515ce49a8b8072268257b607de0`, recording PR #317's chart contract tests. Its static artifact build passed; publish job was skipped.
- No static publication needed for PR #319 (no visible UI changes). No Worker/collector deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change or real exchange orders.
- Next: continue local/server ledger accounting and replay/data-provenance tests; investigate D1 non-negative balance behavior and prepare an explicit margin/insolvency policy proposal without changing schema or runtime. Continue the full original feature scope; do not reduce it.

## 2026-12-24 — paper margin / liquidation policy research gate
- Added `miniapp/gold-collector/PAPER_MARGIN_POLICY.md` and updated `planned_tasks/gold-scalper-autonomous-plan.md`.
- Confirmed code-level blocker: schema `balance_usdt >= 0`; close transaction applies net PnL and clears active pointer in one D1 batch. If a loss crosses zero, DB constraint rejects the account update and the entire batch rolls back, leaving trade OPEN. This preserves atomicity but does not define a complete position lifecycle.
- Clarified that 10 USDT is an exposure/notional cap, not a margin amount or max loss. The code has no explicit leverage, initial-margin reservation, maintenance-margin tier, mark-price liquidation trigger, bankruptcy price or liquidation fee.
- Reviewed BingX official general docs: initial margin = position value / leverage; maintenance margin is tiered by notional; forced liquidation is based on position risk vs maintenance margin plus closing fees and includes mark-price mechanics. General docs do not establish current exact NCCOGOLD2USD-USDT tier. Sources: https://bingx.com/en/support/articles/360045900114-perpetualfuturesbingxmargintradingterms ; https://bingx.com/en/support/articles/16934295548441 ; https://bingx.com/en/support/articles/11263342608015 .
- Recommended research direction: explicit isolated-margin simulation with reserved margin, exact contract tier/maintenance amount, fees, timestamped mark-price evidence, idempotent LIQUIDATED event and batch-atomic settlement. Fail closed if contract-specific data or mark-price evidence is unavailable.
- No migration 0004, remote D1 migration, Worker/Cron deployment, paper-cycle activation, main/FadeHost/production DB change or real exchange orders.
- Next: verify exact contract metadata and availability/cadence of mark-price history, then extend offline replay with evidence-quality and cost/slippage sensitivity tests.

## 2026-12-24 — mark-price data source verified
- Reviewed BingX official API reference (BingX-API/api-ai-skills, swap-market/api-reference.md). It documents public current mark price at `/openApi/swap/v2/quote/premiumIndex` with `markPrice`, `indexPrice`, `updateTime`; and historical mark-price OHLC at `/openApi/swap/v1/market/markPriceKlines`, including 1m intervals and OHLC + open/close timestamps.
- Documented source findings in `miniapp/gold-collector/PAPER_MARGIN_POLICY.md` and `planned_tasks/gold-scalper-autonomous-plan.md`.
- Existing collector `src/index.js` currently persists last-price M1/M5 candles and sampled Bid/Ask bookTicker only; it does not persist mark-price candles. Contract-info documented fields include maxLongLeverage/maxShortLeverage but not maintenance-margin tiers/rates; tradingRules documented fields are order limits/protection settings, not MMR tiers.
- This establishes a viable future public mark-price data path, but 1m OHLC cannot reconstruct exact intraminute dual-price liquidation sequence. Exact NCCOGOLD2USD-USDT maintenance tier/amount still requires independent contract-specific verification.
- No schema migration, collector code, D1, Worker/Cron, production or real-trading changes.

## 2026-12-24 — margin research and mark-price parser groundwork
- PR #321 merged to `research/telegram-mini-app`: `c7b31d4d362d362dc49f16ebeef13055e24029e4`. Added `miniapp/gold-collector/PAPER_MARGIN_POLICY.md`, documenting the adverse-close D1 rollback, the distinction between 10 USDT notional and margin, options and acceptance gates. No runtime/schema changes.
- PR #322 merged: `80da0de8062852cd880f3b83a2278af23e46a991`. Verified BingX public endpoints in official API reference: current mark price `/openApi/swap/v2/quote/premiumIndex`; historical mark-price candles `/openApi/swap/v1/market/markPriceKlines` (1m OHLC). Existing collector only stores last-price M1/M5 candles and Bid/Ask; it does not store mark-price data. Documented contract/trading-rules fields do not provide maintenance-margin rate/tier or maintenance amount.
- PR #323 opened: https://github.com/danil0555/gold-bot/pull/323 — pure mark-price candle parser groundwork only, not wired to collection or D1. Head `0bd7370b31e239ea72ff6a87cf58713f41982bc7`. Parser validates timestamp alignment, OHLC, closeTime bounds and continuity; only newest forming candle can be excluded from a continuous window.
- Exact-head collector validation #51465346872 SUCCESS; read-only API validation #51465346876 SUCCESS. Mini App prototype browser validation #51465346978 remained in progress at last inspection (Chromium/WebKit dependency installation). Earlier pre-final parser iteration collector validation #51465293666 passed, but final head still awaits the exact-head browser result. Static preview build is not yet complete; publish is expected to remain skipped because no publication marker or UI change exists.
- BingX official general docs describe maintenance-margin tiers and mark-price-based liquidation; exact NCCOGOLD2USD-USDT tier/amount is still unverified. A current mark-price endpoint is not a historical series; markPriceKlines provides candle OHLC, not exact intraminute sequence.
- No migration 0004, D1 remote changes, collector/Worker/Cron deployment, paper-cycle activation, main/FadeHost/production DB change or real exchange orders.
- Next: finish exact-head PR #323 browser check, merge only if all required checks pass, then design mark-price persistence as an unactivated schema proposal and continue replay evidence/cost sensitivity tests.

## 2026-12-24 — PR #323 merged; maintenance-margin source boundary clarified
- PR #323 merged to research branch: `4f20c9675403a1c66ca462cc900f88fe9b8e1b15`. Adds a pure 1m BingX mark-price candle parser and regression tests; not wired to live collection or D1 persistence.
- Final-head checks all passed on `0bd7370b31e239ea72ff6a87cf58713f41982bc7`: collector #51465346872 SUCCESS; read-only API #51465346876 SUCCESS; browser prototype #51465346978 SUCCESS including Chromium and mobile WebKit; static preview build #51465346863 SUCCESS, publish SKIPPED (no UI change/approval marker).
- Documentation checkpoint PR #324 merged: `701ff029b06745a53edb9fb1706236ada0052a84`.
- Additional source investigation: the BingX endpoint catalogue identifies `GET /openApi/swap/v1/maintMarginRatio` as private (CCXT endpoint mapping `swapV1PrivateGetMaintMarginRatio`), not public market data. Public contract info / trading rules therefore do not provide the needed MMR tier on the evidence reviewed. Documented this in `PAPER_MARGIN_POLICY.md`.
- Consequence: do not wire private account endpoints into the public read-only collector; do not ask for user API secrets; do not infer MMR from max leverage or BTC/ETH examples. Exact exchange-equivalent GOLD liquidation remains blocked unless an authoritative public contract-specific margin schedule is found. Any future approximation must be explicitly labelled and must not claim BingX-equivalent liquidation.
- No D1 migration 0004, collector deployment, Worker/Cron activation, paper-cycle activation, main/FadeHost/production DB change or real exchange orders.
- Next: research whether BingX publishes public contract-specific maintenance tiers or a public liquidation-level endpoint with the necessary semantics; if not, present the model choice (blocked exact model vs labelled approximation) before any implementation. Continue replay and cost/data-quality testing offline.

- Follow-up research on newly announced BingX Liquidation Map / Trading Data API: five endpoints include liquidationMap/Heatmap/Stats and market OI/long-short ratio. Official announcement says signature verification is required and only latest snapshots are returned; liquidation map/heatmap are estimated potential liquidation volumes, not deterministic per-position liquidation prices or a historical MMR schedule. These cannot replace private `maintMarginRatio` or historical mark-price triggers. Added this distinction to `PAPER_MARGIN_POLICY.md`. Sources: https://bingxservice.zendesk.com/hc/en-001/articles/18417651640079-BingX-Launches-Liquidation-Map-and-Trading-Data-with-Full-Support-on-App-Web-and-API ; https://bingx.com/en/learn/article/what-is-bingx-liquidation-map-and-trading-data-how-to-use .

## 2026-12-24 — GOLD-specific maintenance-margin notice found
- Official BingX notice specifically names `NCCOGOLD2USDUSDT` and says its maintenance-margin rate rules were updated 2026-01-13. It confirms USDⓢ-M maintenance margin formula: notional × MMR − maintenance amount, and liquidation threshold includes maintenance margin plus closing trading fees. Existing positions retain prior rate; latest rate applies to new positions.
- Crucial limitation: the notice text does not contain the numeric GOLD tier table/maintenance amounts; its “previous values” link resolves to a generic/old BTC-USDT page. As of this research, current December 2026 GOLD numeric tiers remain unverified. Do not hardcode a guessed tier.
- Added exact contract-specific notice and limitation to `miniapp/gold-collector/PAPER_MARGIN_POLICY.md`.
- Source: https://bingxservice.zendesk.com/hc/fa/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13 .
- PR #325 merged at `89d54d0636b685bb5ace425488f3b9cda25405cb`. Exact-head API #51465817322 SUCCESS; collector #51465817217 SUCCESS; browser #51465817259 SUCCESS (Chromium + mobile WebKit); static preview #51465817135 SUCCESS, publish SUCCESS (static-only publication marker was present in checkpoint file; no app/runtime changes in this docs PR).
- PR #326 opened for offline replay cost sensitivity; head `713d9ed7fe238889bc1fb42b5a94b95142805f89`. It adds fee 1.5x/2x, slippage 2/3 ticks per side and combined stress scenario calculations. Collector/API/browser/static validation were queued/in progress at last inspection; do not claim passed until completed.
- No D1, collector Worker, Cron, paper-cycle activation, production branch/DB or real orders.

## 2026-12-24 — replay cost sensitivity and GOLD margin evidence checkpoint
- PR #326 merged at `62c574feb5ae8f2157a788f9fbdb10228524fc15`. Offline replay now reports six deterministic fee/slippage scenarios: base, fee ×1.5, fee ×2, slippage 2 ticks/side, 3 ticks/side, combined fee ×2 + 3 ticks/side. Each reports gross PnL, fees, slippage, total costs, net PnL and net profit factor. Exact-head tests #51466050899 collector SUCCESS, #51466050902 read-only API SUCCESS, #51466050870 prototype/browser SUCCESS (Chromium + mobile WebKit), #51466050871 static build SUCCESS; publish job skipped.
- PR #327 merged at `7b1a64feaf2cbd8738eb3ad3b34a1f8bdd0ac505`. It records the official BingX notice specific to `NCCOGOLD2USDUSDT`: MMR rules updated 2026-01-13; formula is notional × MMR − maintenance amount; liquidation threshold includes maintenance margin plus closing trading fees. Numeric current GOLD tiers/maintenance amounts remain absent from notice text and unverified.
- PR #327 exact-head checks: API #51466158342 SUCCESS; collector #51466158393 SUCCESS; static #51466158418 SUCCESS (publish skipped); browser #51466158383 SUCCESS incl Chromium/mobile WebKit.
- Post-merge research head `62c574feb5ae8f2157a788f9fbdb10228524fc15`: collector #51466248337 SUCCESS; static #51466248318 SUCCESS; publish/deploy workflows #51466248342/#51466248433 SKIPPED. Prototype browser run #51466248332 was still in progress at checkpoint; do not claim post-merge browser validation completed.
- Replay cost sensitivity is a what-if on fixed recorded fills; it does not simulate spread widening, depth, market impact, latency, changed fills or path-dependent execution. Snapshot Bid/Ask remains a proxy, not exchange-confirmed fills.
- Next: build stronger fixture/provenance checks and inspect replay assumptions against actual collected data. Exact GOLD numeric margin tier remains a blocker. Do not enable D1 ledger, Worker/Cron, paper cycle or real orders; no production DB/migrations.


## 2026-12-24 — replay provenance and data-quality diagnostics
- PR #328 documentation checkpoint merged at `f90e259c225812c49b5359c4c338ae5ef37ae8f1`. Static preview build #51466506039 SUCCESS; publish job SKIPPED (docs-only).
- PR #329 merged at `0af0b7167ffc660b816d916324be7648fc5e8092`. Added offline-only `replay-data-quality.mjs`: M1/M5 missing-interval counts, exchange-to-receipt quote lag, quote receipt spacing, spread distributions in bps and contract ticks, provenance completeness/conflicts, and explicit LAST_PRICE vs MARK_PRICE distinction.
- Provenance diagnostics require source, endpoint, symbol, capture timestamp, collector version and capture ID for each dataset; candle datasets additionally require LAST_PRICE or MARK_PRICE. Missing provenance remains UNVERIFIED/PARTIAL; mixed symbols/sources/endpoints/bases are conflicts. No source is inferred from filenames or endpoint conventions.
- Added deterministic tests for clean and gapped candle series, quote lag/clock skew, partial provenance, mixed source conflicts and LAST_PRICE-vs-MARK_PRICE warning. Collector CI #51467028526 SUCCESS; read-only API validation #51467028569 SUCCESS.
- Important scope: diagnostics are a separate offline utility, not wired to live collection or replay execution. No real historical fixture was available in this task, so no market-history quality or performance result is claimed. Fields must be populated from actual collector evidence; manually asserting provenance does not authenticate data.
- No D1 schema/migration changes, Worker/Cron deployment, paper-cycle activation, Pages publication, production DB changes or real exchange orders.
- Next: inspect the actual data export/capture path and map persisted columns to this provenance contract; then run diagnostics on an actual immutable fixture. Separately audit quote freshness thresholds and M1 continuity at every replay decision/exit boundary. Keep mark-price liquidation evidence distinct from last-price candle evidence. Current numeric GOLD maintenance-margin tier remains unverified.


## 2026-12-24 — verify collector data path and add read-only D1 export
- PR #330 documentation checkpoint merged at `255b6083276dff5677ab80ae1c2121d3ae29292e`. Static preview build #51467176631 SUCCESS; publish job SKIPPED. Post-merge browser validation #51467099871 SUCCESS; collector validation #51467099836 SUCCESS. Worker deployment and full-stack publish/deploy jobs were SKIPPED.
- Inspected `miniapp/gold-collector/README.md`, `wrangler.toml`, `src/index.js`, migrations 0001/0002/0003, and D1 repository. Collector Worker deployment is not confirmed; README explicitly says collector is not deployed. Source code has a scheduled collector and `/api/paper/state` source route, but neither proves a live endpoint or existing records.
- Remote D1 context confirms only migrations 0001 and 0002 are applied/registered. Migration 0003 (paper ledger and contract_specs) is prepared in repository but not remotely applied. No remote schema changes were made.
- Confirmed current tables: `gold_candles`, `gold_quotes`, `collection_runs`. Candles/quotes do not include `run_id`; collection_runs stores only aggregate run counts. Current schema lacks row-level endpoint/capture/collector-version provenance. The source collector reads public swap klines and bookTicker, but existing rows cannot be cryptographically or relationally attributed to a specific collection run. No MARK_PRICE candle table/series exists.
- Added SELECT-only export instructions in `miniapp/gold-collector/READ_ONLY_EXPORT.md`, linked from README. Queries inventory runs, counts, M1/M5 candles and Bid/Ask snapshots; each statement is read-only. Explicitly warns not to infer row-to-run relationships or treat un-applied 0003 as remote schema.
- PR #331 merged at `0630a7e91e1970dd051051f806c8a14d0893c10d`. Exact-head collector validation #51467471908 SUCCESS; static build #51467471945 SUCCESS (publish SKIPPED); read-only API validation #51467472000 SUCCESS. Prototype browser validation #51467471946 was still installing Chromium/WebKit at last observation; do not claim it passed.
- No D1 migrations, D1 writes, Worker/Cron deploy, paper-cycle activation, Pages publication, production DB, main/FadeHost changes or real orders.
- Next: actual row counts and immutable CSV exports must be obtained from the dedicated Cloudflare D1 console using the SELECT-only guide. If tables are empty, historical replay is blocked until an explicitly approved collector deployment begins accumulating data. If rows exist, preserve raw exports and report their missing provenance honestly; do not fabricate capture IDs or price-basis metadata. Any row-level provenance schema fix requires a separate proposal and explicit authorization before migration.


## Correction — previously observed D1 rows (2026-12-24)
- The preceding export checkpoint said that no actual rows/fixture had been verified. That wording was too broad and is corrected here: in an earlier project session, the user ran read-only SQL against the research D1 and observed M1/M5 candle rows, no M1 continuity gaps, no M5 continuity gaps, no duplicate candle keys, and seven complete M5 windows with zero M1 aggregation mismatches.
- The earlier quote-gap analysis found three approximately 120-second intervals. Each interval contained two Worker runs and one recorded `bingx_code_100410`. This indicates collection attempts and API errors during that historical window; it is not evidence that the collector is currently deployed or still collecting.
- Therefore, historical rows did exist at the time of those earlier queries. What remains unverified in this session is the current row count, whether those rows are still present, and a fresh immutable CSV export with the full quote/candle data needed for replay. The SELECT-only guide is for refreshing that evidence and preserving it.
- Do not claim the D1 is empty. Do not claim a complete provenance-preserving fixture exists until the raw exports and metadata are available. Row-to-run attribution remains unavailable because candle/quote rows have no `run_id`.


## 2026-12-24 — settled funding row identity hardening
- Continued PR #337 on isolated branch `feature/gold-scalper-m1-backfill`; no production/runtime branch changes.
- Static audit found `validateFundingRecord` accepted a funding row with a missing `symbol` and silently assigned the expected GOLD symbol. This weakened source identity validation. Changed it to require exact `NCCOGOLD2USD-USDT` on every settled funding record; missing and mismatched symbols now fail closed.
- Added regression assertions for missing and wrong funding symbols. Commits: source `12e3575ab4cdef0dec8a4366e3f4fb991d839788`; tests `3a1ce9c0aca51b1f64c62352d9418bf54650c796`; corrected test fixture override `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`.
- Exact current PR head: `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`. GOLD collector validation [51640411112](https://github.com/danil0555/gold-bot/actions/runs/51640411112) SUCCESS, read-only API validation [51640411050](https://github.com/danil0555/gold-bot/actions/runs/51640411050) SUCCESS. Mini App prototype [51640411071](https://github.com/danil0555/gold-bot/actions/runs/51640411071) still installing Chromium/WebKit at the last poll; an older duplicate prototype run [51640406750](https://github.com/danil0555/gold-bot/actions/runs/51640406750) was also still running. Do not mark browser CI green until latest-head run completes.
- PR #337 remains Draft/open and targets `feature/gold-scalper-module`; do not merge until all exact-head checks pass and remaining replay readiness gates are resolved.
- Funding/schedule collector remains manual-only. No live funding/schedule capture was executed in this session; the available GitHub connector is read-only for workflow dispatch. The source and regression tests are CI-validated, but real endpoint payload compatibility and returned GOLD funding/schedule values remain unverified.
- No D1 import/migration, D1 writes, Worker/Cron/Pages deployment, secret changes, paper-engine activation, FadeHost/main/production changes, or exchange orders.
- Next: verify latest-head Chromium/mobile WebKit CI; then arrange the bounded manual funding evidence capture via the active workflow only when an authorized dispatch mechanism is available. Preserve the known ambiguity: a single historical fundingRate does not establish GOLD LONG/SHORT cashflow direction; current schedule is not historical suspension evidence; numerical effective-dated GOLD MMR tiers remain unavailable.


## 2026-12-24 — PR #337 exact-head CI completed
- Re-polled GitHub checks for exact head `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`: all 6 check-runs completed with SUCCESS, including GOLD collector validation [51640411112](https://github.com/danil0555/gold-bot/actions/runs/51640411112), read-only API validation [51640411050](https://github.com/danil0555/gold-bot/actions/runs/51640411050), Mini App browser validation [51640411071](https://github.com/danil0555/gold-bot/actions/runs/51640411071) and Cloudflare Workers Builds [159621878936](https://github.com/danil0555/gold-bot/runs/159621878936). Chromium/WebKit browser job is complete and green. The Cloudflare result is a successful branch preview build; it is not evidence of production deployment or Cron activation.
- PR #337 remains Draft/open/unmerged, head `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`, base `feature/gold-scalper-module`. Keep it unmerged pending review of the remaining live evidence gaps.
- No live funding/schedule capture has been run. The available GitHub connector can inspect repository/workflow data but does not expose a workflow-dispatch action; do not claim capture occurred. The manual-only workflow URL is https://github.com/danil0555/gold-bot/actions/workflows/gold-funding-schedule-evidence.yml.
- Next: find an authorized way to execute the bounded, plan-only funding/schedule capture, then inspect current D1 counts and obtain immutable raw exports using the SELECT-only guide. Preserve all unresolved semantics: fundingRate alone does not establish GOLD LONG/SHORT cashflow direction; current rolling schedule is not historical session evidence; effective-dated numerical GOLD MMR tiers remain unverified.
- No D1 writes/migrations, Worker/Cron/Pages deployment, paper engine activation, production/FadeHost/main changes, secret changes or real orders.


## 2026-12-24 — funding capture and static GOLD preview publication
- User manually dispatched the bounded funding/schedule workflow on `feature/gold-scalper-m1-backfill`. Run [51642343419](https://github.com/danil0555/gold-bot/actions/runs/51642343419) completed SUCCESS on head `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`. Artifact ID `17791601400`, SHA-256 `e16ebf8b4af888569a6f4e7f81031b6f9ffb29dadd0826158fe829102d27e93f`, 42 exact-symbol settled funding rows. Positive and negative rates observed; sign alone does not establish GOLD long/short payer direction. Current premiumIndex snapshot was STALE (8,311,225 ms old vs 60,000 ms max). Schedule reported open at capture, but schedule config update timestamp was ~6,012,173,225 ms old and returned a rolling UTC+08:00 seven-day window, not historical sessions. Contract snapshot: size 0.0001; qty precision 4; price precision 2; maker 0.0002; taker 0.0005; min qty 0.0006; min notional 2 USDT. No D1 import/write.
- Inspected microstructure SQLite artifact `17785709988`: 5 collector events, 2 derivatives snapshots, 5 minute_features rows, 0 minute_candles rows. First M1 kline update accepted but had no open timestamp (`has_open_ts=false`; keys T,c,h,l,o,v). This is a concrete parser/normalization gap in the five-minute probe; feature rows/trade counts do not replace candle history.
- Audited current GOLD Mini App source: fixed read-only Worker routes provide contract, klines, schedule, quote and depth. The frontend uses public market data and browser-local calculations/forecast history. No `gold-paper-api` meta endpoint is configured; remote D1 migration 0003 is not applied; main-bot personal signals remain disconnected. Do not call it a fully integrated bot yet.
- Static-only Pages build #51640791188 SUCCESS on research SHA `d48d8f01c267609c47af116ce5d73776098beeb8`, verifying exact active contract, fresh M1 and assembling static artifact; publish was skipped by marker gate. User's previously authorized static-only publication was then triggered with approval-marker docs commit `1fd2fbceee71e73cabaca323180a1a4d493465be`. Dedicated static-only Pages workflow [51642799807](https://github.com/danil0555/gold-bot/actions/runs/51642799807) completed SUCCESS; build, artifact upload and `actions/deploy-pages` passed. Published URL: https://danil0555.github.io/gold-bot/gold/ .
- Collector deploy workflow #51642799941 and combined Worker+Pages workflow #51642799791 were SKIPPED. No Worker/collector deployment, D1 migration/write, paper-engine/Cron activation, main/FadeHost/production changes, secret changes or real orders.
- Next: user should open the updated `/gold/` page inside Telegram and confirm the current visual state. Engineering priority after static preview: fix and test M1 WS open-time parsing in isolated code; separately implement an authenticated, read-only signal/health relay from the existing bot. Server paper ledger remains gated pending approved D1 migration and validated margin/liquidation policy. Keep PR #337 Draft/open/unmerged.


## Correction — M1 kline parser interpretation (2026-12-24)
- Re-inspected `scripts/market_data_collector.py::save_candle` and `tests/test_market_data_collector.py` after the microstructure SQLite review. The collector already supports the observed BingX provider variant where `t/openTime` is absent and `T` is minute-aligned: it buffers the active minute and persists it only when a later minute arrives. `flush_all()` intentionally discards a still-active T-only bar.
- Existing regression tests explicitly cover next-minute transition persistence and active-bar discard. Therefore the probe's `minute_candles=0` is not proof of a parser defect. The artifact records only the first kline event; it does not show whether subsequent aligned T values advanced. This remains a short-capture / channel-delivery question.
- Next diagnostic: longer bounded capture with counters for every kline frame, unique T values, timestamp deltas and pending-bar transitions. Preserve the rule that only closed bars are persisted; do not synthesize or force-close the last active bar.

## 2026-12-24 — Autonomous GOLD forecast + Telegram alert implementation (Draft PR #339)

- New isolated branch: `feature/gold-telegram-alerts`, based on `research/telegram-mini-app`. Draft PR #339: https://github.com/danil0555/gold-bot/pull/339. No merge or deployment.
- Added a separate `gold_forecasts` server history table and opt-in Telegram subscription/outbox schema in migration `0004_telegram_alerts.sql`. Outbox is unique by (forecast_id, Telegram user), so scheduled retries do not create duplicate queue records.
- Added Telegram WebApp initData verification using the bot-token HMAC derivation, strict 10-minute freshness window, duplicate-key rejection and server-derived Telegram user ID. Browser-supplied recipient IDs are not trusted.
- Added subscribe/unsubscribe endpoints, Telegram Bot API sender, bounded retry/backoff, permanent-failure deactivation, and Mini App opt-in controls. Telegram delivery requires the user to have started the bot in a private chat.
- Split scheduled forecast generation from the virtual paper engine. New forecast-only cycle writes to `gold_forecasts`; it does not create virtual trades. `GOLD_PAPER_ENGINE_ENABLED` is explicitly `false` in Wrangler config and the paper engine only runs if deliberately changed to `true`.
- Mini App now has a separate server forecast history panel polling `/api/forecasts`; the older local forecast panel remains labelled as browser-local and stops when the page closes. Telegram notifications are queued/delivered by the Worker Cron independently of the page.
- Guarded collector deployment workflow now expects GitHub environment secret `GOLD_TELEGRAM_BOT_TOKEN` and passes it to Wrangler as a Worker secret. This workflow was not launched. No secret value was read, set or printed.
- Validation workflow includes Node syntax checks, initData HMAC tests, scheduler-mode tests and migration assertions. The initial PR validation run #51644989070 completed SUCCESS before the later refinement commits; latest-head CI still needs confirmation.
- Runtime activation remains blocked on explicit approval and D1 migration application. The existing remote D1 is known to have only migrations 0001/0002; migration 0003 supplies contract_specs plus the isolated paper ledger schema, and migration 0004 adds server forecasts/Telegram. Applying D1 migrations is a write and was not done.
- No Worker/Cron deploy, Pages publish, FadeHost/main runtime change, secret mutation, virtual paper-engine activation, or real exchange orders.
- Forecast algorithm remains research-only and not OOS-validated. Telegram messages explicitly distinguish `SIGNAL` (research filters passed) from `OBSERVATION` (entry blocked), and state that forecasts are not trading recommendations.
- Next: confirm latest-head CI; audit migration ordering/schema and Telegram API behavior; add tests for outbox retry/duplicate handling; then request explicit user approval for guarded D1+Worker activation and the single Telegram bot-token secret. Keep PR #339 Draft/unmerged until review.

## 2026-12-24 validation refinement — PR #339

- Collector validation initially exposed three defects during incremental implementation; each was corrected and rerun:
  - Run #51645430070: health handler assumed a non-null Worker env in a unit test. Fixed with optional access.
  - Run #51645611046: forecast-only test exposed a missing enqueueForecastAlert import. Added the import.
  - Run #51645768655: outbox success test asserted the wrong SQL parameter position. Corrected the assertion to check the SET clause and actual bind order.
- Latest collector validation run #51645890107 on the feature branch completed its source tests, forecast-only cycle test, Telegram initData HMAC tests, outbox success/retry/permanent-failure tests, migration assertions, and deployment-workflow syntax/safety checks successfully.
- Mini App prototype validation run #51645890019 was still running at this checkpoint; Chromium and WebKit/browser checks were pending after dependency installation. Do not claim browser validation passed until its final conclusion is SUCCESS.
- Current code behavior: Worker Cron runs the isolated server forecast cycle by default; GOLD_PAPER_ENGINE_ENABLED is explicitly false. The forecast-only cycle writes gold_forecasts, not paper_forecasts/paper_trades. Telegram outbox only queues for explicitly enabled subscriptions. Mini App server history polls /api/forecasts; opt-in requires Telegram WebApp initData.
- No D1 migrations, Worker/Cron deployment, Pages publication, Telegram secret provisioning, FadeHost changes, paper-engine activation or real orders.

## 2026-12-24 — Telegram outbox concurrency hardening

- Added a leased SENDING state to the Telegram outbox. A Worker invocation must atomically claim an item before sending; concurrent invocations that lose the claim skip it. The lease expires after 60 seconds so a crashed invocation can be retried.
- The migration status constraint now includes SENDING. Tests cover SENT, 429 retry_after scheduling, permanent chat failure/subscription disable, and duplicate concurrent claim rejection.
- Collector validation run #51646130412 completed SUCCESS on the feature branch after this change, including source syntax, all collector/paper/forecast-only tests, Telegram initData and outbox tests, migration assertions, and deployment workflow YAML/safety checks.
- Mini App prototype validation run #51646130303 was still running (browser dependency setup) at this checkpoint. The prior browser run #51645890019 had Chromium pass and WebKit in progress; wait for final result.
- Feature PR #339 remains Draft/open/unmerged. No D1 migrations, Worker/Cron deployment, Pages publication, Telegram secret provisioning, FadeHost changes, paper-engine activation or real orders.


## 2026-12-24 — Mini App static-check correction on PR #339

- Follow-up inspection of Mini App prototype validation #51646130303 confirmed Chromium, mobile WebKit, frontend/Worker syntax and live smoke test of the deployed read-only market proxy all passed. The final static/API/security step failed because an older assertion prohibited `name="gold-paper-api"`, even though the GOLD module now intentionally uses that separate endpoint for the collector while retaining `name="gold-api"` for the read-only market proxy.
- Updated `.github/workflows/miniapp-validation.yml` to require both exact endpoint names and URLs. Commit: `bfa5afc2ab34f9cbcafabd8acf9f3ace5440230b`.
- Exact-head follow-up runs at this checkpoint: collector validation #51646593138 SUCCESS; read-only API validation #51646593176 SUCCESS; Mini App prototype validation #51646584524 was still installing Chromium/WebKit; PR-triggered Mini App validation #51646593115 and static preview build #51646593235 were still running.
- PR #339 remains Draft/open/unmerged. No D1 migrations, Worker/Cron deployment, Pages publication, Telegram secret provisioning, paper-engine activation, FadeHost/main changes or real exchange orders. `GOLD_PAPER_ENGINE_ENABLED=false` remains mandatory.


## 2026-12-24 — PR #339 latest-head CI and migration audit

- Latest PR head at checkpoint: `371674036931a66d2f090976c988e3744c04a175`.
- Exact-head PR checks completed successfully:
  - Mini App prototype validation #51646694404 — SUCCESS; Chromium and mobile WebKit passed, JS syntax and static/API/security checks passed. Live market proxy smoke test is skipped on pull_request events; the equivalent push run #51646584524 on the same code commit `bfa5afc2ab34f9cbcafabd8acf9f3ace5440230b` passed.
  - Mini App read-only API validation #51646694398 — SUCCESS.
  - GOLD shadow collector validation #51646694560 — SUCCESS.
  - Static preview build #51646694366 — SUCCESS; publish job skipped as expected for Draft PR.
- Migration directory verified: `0001_init.sql`, `0002_quotes.sql`, `0003_paper_ledger.sql`, `0004_telegram_alerts.sql`. The last known remote D1 state is 0001/0002 only, but this must be rechecked immediately before any apply. Migration 0003 creates virtual ledger schema and seeds one 100-USDT account with 10-USDT position notional. The Worker paper engine remains explicitly disabled; schema/account creation is not the same as engine activation, but it is still a persistent D1 change requiring informed approval. Migration 0004 adds server forecast and Telegram subscription/outbox tables.
- Deployment workflow is constrained to `research/telegram-mini-app`, with manual dispatch confirmation or the protected marker, and requires Cloudflare account credentials plus protected environment secret `GOLD_TELEGRAM_BOT_TOKEN`. It applies all pending migrations before deploying the dedicated Worker with a one-minute Cron. PR #339 must first be integrated into its base branch; no merge was performed.
- No D1 migrations, Worker/Cron deploy, Pages publication, Telegram secret provisioning, FadeHost/main changes, paper-engine activation or real orders. PR #339 remains Draft/open/unmerged. Public Mini App remains the previous static release.
- Next actions require separate explicit user approvals: merge PR; apply 0003/0004 after checking remote state; configure the bot token directly in GitHub Environment; dispatch isolated Worker/Cron deployment and test Telegram opt-in; separately approve Pages publication. Keep `GOLD_PAPER_ENGINE_ENABLED=false` and real orders disabled.


## 2026-12-24 — PR #339 merge and post-merge verification

- Read the current development journal and project plan, then independently queried GitHub PR #339. It is `closed`, `merged=true`, with merge commit `127985f907f51adbbefe62fea649506bcac5356d` into `research/telegram-mini-app`. This corrects the pre-merge checkpoint below.
- User supplied the Cloudflare Worker Builds settings screen: Production branch `feature/gold-scalper-module`; Deploy command `npx wrangler deploy`; build command `None`. Since PR #339 targeted `research/telegram-mini-app`, it was not the configured Production branch. The prior Cloudflare feature-branch build log was a Preview attempt, not a production deploy.
- Post-merge push workflows for merge SHA: collector validation [#51647782036](https://github.com/danil0555/gold-bot/actions/runs/51647782036) SUCCESS; Mini App prototype [#51647782051](https://github.com/danil0555/gold-bot/actions/runs/51647782051) SUCCESS; static GOLD preview [#51647782002](https://github.com/danil0555/gold-bot/actions/runs/51647782002) build SUCCESS, publish SKIPPED; combined Mini App publish [#51647782165](https://github.com/danil0555/gold-bot/actions/runs/51647782165) SKIPPED; collector deploy [#51647782030](https://github.com/danil0555/gold-bot/actions/runs/51647782030) SKIPPED. Therefore PR merge did not deploy the isolated collector, run Cron, apply migrations or publish Pages.
- Audited migration files. `0003_paper_ledger.sql` creates the paper-ledger and contract-spec tables and inserts one `gold-scalper-default` paper account with 100 USDT initial balance and 10 USDT position notional. The Worker setting `GOLD_PAPER_ENGINE_ENABLED=false` prevents execution but does not prevent schema/account creation if migration 0003 is applied. `0004_telegram_alerts.sql` independently creates `gold_forecasts`, `gold_telegram_subscriptions` and `gold_telegram_outbox`; it does not reference paper tables. However the current guarded deploy workflow runs `wrangler d1 migrations apply ... --remote`, which applies all pending migrations, not only 0004.
- A dedicated read-only audit workflow exists at `.github/workflows/gold-collector-d1-audit.yml`. It only runs `d1 migrations list ... --remote` and a SELECT against `sqlite_master`; no write statements. It is manually dispatchable, but the connected GitHub toolset in this session has no workflow-dispatch action, so it was not run. Last known remote state is migrations 0001/0002 only; this is historical evidence, not a fresh audit.
- No D1 migrations, Worker/Cron deploy, Telegram secret provisioning, static Pages publication, FadeHost/main/production changes, paper engine activation or real exchange orders. Next safe step: user manually dispatches the read-only D1 audit workflow and shares the run result; only then prepare a narrowly scoped activation plan. Keep all write/deploy gates closed until separately approved.


## 2026-12-24 — D1 audit workflow launch and Cloudflare authorization failure

- User reported no green **Run workflow** button. Confirmed cause: manual `workflow_dispatch` controls are only offered for workflow files present on the repository default branch (`main`), while this audit workflow intentionally exists only on `research/telegram-mini-app`.
- Avoided adding a workflow to `main` because that branch is outside the isolated research path and could have production implications. Added a harmless comment to the existing audit workflow; commit `d5a561debf7eaa53c1041fe4976ad03e6b1e10ec` is intended to trigger its existing push/path filter.
- Inspected previous audit run [#51647948307](https://github.com/danil0555/gold-bot/actions/runs/51647948307). The credential-presence step passed (values masked), but `wrangler d1 migrations list gold-scalper-research --remote` failed with Cloudflare API code 7403: account invalid or not authorized to access this service. The schema SELECT was skipped. No D1 reads completed and no writes occurred.
- Collector `wrangler.toml` binds database `gold-scalper-research` to a configured database ID. Root cause still ambiguous between wrong `CLOUDFLARE_ACCOUNT_ID` secret and API token lacking D1 Read permission. Do not ask user to reveal secrets. Next: verify Cloudflare account selector/account ID and add D1 Read permission to the existing API token if absent, preserving all other scopes. Then rerun read-only audit. No migrations, Worker deploy, Cron, token secret rotation, Pages publication, paper engine or real orders.


- **2026-12-24 — D1 audit credential isolation:** Updated `.github/workflows/gold-collector-d1-audit.yml` at commit `92db14bc2650de679e22d8f82a93bcd5607ed8a7`. The read-only audit now requires environment secret `CLOUDFLARE_D1_AUDIT_TOKEN` and uses it for both `d1 migrations list` and the schema-only SELECT. It continues to use the existing `CLOUDFLARE_ACCOUNT_ID`. It no longer reads `CLOUDFLARE_API_TOKEN`, which remains reserved for deployment. No deployment workflow, existing secret, D1 data, migration, Worker, Cron, Pages, or production setting was changed. The new secret has not been created yet; the push-triggered audit may fail safely until it is added. Next user action: create a Cloudflare API token with Account / D1 / Read on the account that owns `gold-scalper-research`, then add its value as Environment secret `CLOUDFLARE_D1_AUDIT_TOKEN` in `miniapp-worker-production`. Never paste the token into chat. After that, retrigger and verify the read-only audit.

- **2026-12-24 — isolated D1 audit correctly fails closed until its new secret exists:** Push run [#51650534519](https://github.com/danil0555/gold-bot/actions/runs/51650534519) used workflow commit `92db14bc2650de679e22d8f82a93bcd5607ed8a7`. The new credential-presence guard failed specifically because `CLOUDFLARE_D1_AUDIT_TOKEN` is not yet set in environment `miniapp-worker-production`; the log confirms the existing `CLOUDFLARE_ACCOUNT_ID` is present (masked). Both D1 commands were skipped. This is expected and safe: no Cloudflare API call, D1 read/write, migration, Worker deploy, or Cron action occurred. Cloudflare's current permission reference confirms the exact required permission is **Account → D1 → Read** (not D1 Edit/Write). Next: create a separate read-only token and save it under that exact Environment secret name; keep existing deploy token unchanged.