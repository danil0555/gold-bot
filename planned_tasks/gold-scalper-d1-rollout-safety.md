# GOLD SCALPER — D1 rollout safety addendum

Updated: 2026-12-24
Repository: danil0555/gold-bot
Branch: feature/gold-scalper-module

## Verified state
- The user-observed remote D1 schema has only migrations 0001 and 0002 applied.
- The observed collection_runs table lacks contract_specs_seen and contract_specs_history_seen.
- Current collector success inserts require both columns.
- Migration 0003 adds those columns but also creates and seeds the paper ledger (100 USDT initial/balance, 10 USDT notional) and creates forecast/trade/event, contract metadata and engine journal tables.
- Migration 0004 adds history-export indexes.
- Migration 0005 adds decision_at, required by the export's decision-time basis.
- Local test-paper-schema.py applies migrations 0001–0005 in order and validates schema/ledger constraints; this does not change remote D1.

## Activation safety
- The scheduled Worker invokes the virtual engine only when GOLD_PAPER_ENGINE_ENABLED is exactly the string true.
- Checked-in Wrangler config pins GOLD_PAPER_ENGINE_ENABLED = false.
- Collector CI checks both the exact-string gate and the false Wrangler default.
- Migration and engine activation are now decoupled in code. Keep the engine off.
- The deployment workflow applies every pending D1 migration and then deploys the Worker. It is a combined schema/deployment operation, not a harmless test rerun.
- History export additionally requires the Worker secret GOLD_HISTORY_EXPORT_TOKEN; it has not been configured.

## Latest verified Actions
- Current HEAD before this addendum: d74c38dfa385f6e9232b3a906655984304d1913d.
- Preview artifact run 51539467612: SUCCESS.
- Worker deployment run 51539467602: SKIPPED.
- Collector validation 51539438455, preview 51539438505, Mini App validation 51539438673 on e4c3806: all SUCCESS.
- No remote migration, Worker deployment, token configuration, paper activation, Pages publication or exchange order.

## Next implementation task
Added local migration-upgrade/preflight test miniapp/gold-collector/test-d1-upgrade-preflight.py and wired it into Collector CI (commit 29865fcfdac1bb0b020c9c1f85ad053a04f230b7; run 51539952269 was still in progress at checkpoint). It mirrors the observed 0001+0002 remote schema, applies 0003–0005 in sequence, and asserts: the two missing columns are added; decision_at and export indexes exist; paper account seed is present but no engine code is executed; collection-run inserts with and without explicit metadata counters behave as expected; and the Worker runtime flag remains false by default.

Then continue code review of the history exporter/downloader. Actual remote migrations, Worker deployment and export-token setup remain blocked on separate explicit approval. The next performance evidence must come from an immutable export of actual D1 rows, not synthetic fixtures.

## Durable BingX rate-limit handling — 2026-12-24
- Found that the existing 5-minute cooldown in bingx-client.js was held only in isolate memory and could disappear after a Cloudflare Worker isolate restart.
- Added getPersistedRateLimitCooldown() in src/index.js. Before any BingX request, collection checks the existing collection_runs table for a completed error whose message starts with bingx_code_100410 within the previous five minutes.
- When active, the whole collection run is skipped until five minutes after the rate-limited run completed. The skip error uses a different prefix so it cannot refresh its own cooldown indefinitely.
- No new migration or D1 table is needed; query uses only existing columns status/completed_at/error.
- Added tests for active cooldown, no recent event, and query marker. Collector validation run 51540388885 passed all steps, including source, D1 migration and deploy workflow safety validation.
- Added the D1 upgrade preflight to the manual deploy workflow's pre-migration validation, so the exact observed 0001+0002 to 0003–0005 local upgrade test gates remote migration execution.
- Latest deployment workflow validation after this addition is pending under the new commit; remote migration/deploy remains unapproved and untouched.


## Immutable holdout report artifacts — 2026-12-24
- The holdout CLI previously wrote its JSON report with normal write semantics and could silently replace an existing report at the same path.
- Changed run-historical-holdout.mjs to exclusive file creation (`flag: wx`); a pre-existing output now fails closed.
- Added CLI regression coverage asserting a second run exits with EEXIST and leaves the original report bytes unchanged.
- Runner commit c0f9a707d7dce26e69b533f020a68d6ed56c95c3; test commit 6042a2323123a7f93b1dd8e025ffa0c7fecd6b20; README commit 8497dd5a4664482cf77774d39a80208b8fa77414.
- Exact-head Actions were not returned by the commit-run lookup at the time of this note; do not claim validation until a run result is observed.


## Correct full holdout warm-up export — 2026-12-24
- Found a mismatch: the holdout validator requires 22 continuous closed M1 and M5 candles at the split, but the history exporter originally fetched only about one M1 and one M5 interval before the collection-run lookback start (roughly 3/7 minutes before requested start).
- Updated `src/history-export.js` to fetch 22 closed M1 bars and 22 closed M5 bars before `runFrom`, retaining the existing decision-time and collected-before-range-end filters.
- Expanded `test.mjs` with exact lower-bound assertions for M1/M5 count and page queries; changed the fixture range so it can assert full 22-bar lookback rather than clipping at epoch zero.
- Commits: exporter bc9ede65ec48ccadc5d6ff09911d0ec4fe84ece3; test 06fafe21af50ceb6f4f9731e667fd8f4b758e303; README 09b4b404fd3d03fdbe5869acd39c1ee3b367c5ba.
- At checkpoint: preview for exporter commit succeeded (run 51541001298); Collector Validation for test commit 51541035331 was queued; Mini App Validation 51541035322 queued; preview 51541035383 pending; Worker deployment 51541035308 skipped. Await exact-head CI before claiming test success.

- Follow-up CI initially exposed a wrong expected `runQueryFrom` value in the new test (the implementation correctly subtracts the 50-second maximum run duration). Corrected the expected bound and all related SQL parameter assertions in test commit d1adeed094a8089c80cca296ecd0499e7c5babf1. Exact-head Collector Validation run 51541177780 was queued at the last check; wait for its result.

- Corrected test commit `4c3f42b168a57aa0cd5160d98bd96c26c79c9729` passed Collector Validation run 51541288377 (all three jobs/steps successful, including source tests, D1 migration checks and deployment workflow safety checks). Worker Deployment run 51541288375 was SKIPPED. Mini App Validation run 51541288480 and preview artifact run 51541288393 were still in progress at the checkpoint.


## 2026-12-24 verified checkpoint
- Feature branch HEAD at documentation checkpoint: `f42f7f8181cc84aa4443171221e5c77177f37fc5`; latest code validation SHA: `4c3f42b168a57aa0cd5160d98bd96c26c79c9729`.
- Collector Validation 51541288377: SUCCESS.
- Mini App Validation 51541288480: SUCCESS.
- Read-only Preview artifact build 51541288393: SUCCESS (artifact only; not published).
- Worker Deployment 51541288375: SKIPPED.
- The full 22-bar M1/M5 warm-up export correction is validated. The endpoint still requires the later D1 schema (metadata fields/tables and decision_at) and a configured export token; neither is present remotely per the latest user-provided schema state.
- Actual immutable D1 export and chronological OOS replay remain outstanding. Do not represent synthetic fixtures or CI success as market-performance evidence.

## Next safe task
1. Use the existing SELECT-only D1 export guide to obtain raw M1/M5 candle and quote rows from the currently available schema, without changing D1.
2. Run the existing data-quality diagnostics on that actual export. Clearly mark run-level decision-time provenance, contract metadata, and full replay as unavailable under the old schema; do not infer them.
3. Keep the full history-export endpoint blocked until the user separately approves the migration/deployment/token prerequisites. Migration 0003 is coupled to paper-ledger schema/seed, so it is not a harmless hotfix.
4. Keep paper engine disabled, real orders disabled, and production untouched.


## Legacy D1 collector compatibility — 2026-12-24
- User's latest read-only `collection_runs` aggregation: 807 error runs, 336 success runs; 16,254 candles and 336 quotes were recorded by successful runs; 89 runs include BingX `100410`.
- Error grouping: 665 failures from attempting to insert absent `contract_specs_seen`; 53 explicit `100410` klines responses; 37 additional `100410` records without full text; 34 in-memory endpoint cooldown skips; 11 invalid/stale book ticker; 5 missing `contract_specs` table; 3 incomplete/gapped M5 candles.
- This is a mixed failure set, not one root cause. In particular, 665 schema errors explain most failed runs, while BingX rate limits are independent.
- Updated `src/index.js` to inspect `PRAGMA table_info(collection_runs)` and construct the success-run INSERT from columns actually present. It enforces the base 0001+0002 columns and includes the two optional metadata counters only when available.
- The scheduled decision-time UPDATE now runs only when `decision_at` exists. This prevents a second legacy-schema failure after collection and preserves decision-time writes on newer schemas.
- No migration was applied. No Worker deployment was triggered. `GOLD_PAPER_ENGINE_ENABLED` remains exactly false in Wrangler and the runtime opt-in guard is unchanged.
- Added regression coverage for legacy column detection and unsafe table-name rejection. Collector Validation run 51546336377 on test/code head `e8243279a1c10630d9be07fd651d38f23d04d467` completed SUCCESS: source validation, D1 migration/paper-ledger validation and manual deployment workflow safety validation all passed. Worker Deployment run 51546336405 was SKIPPED.
- Mini App Validation run 51546336429 was still running at checkpoint; Preview artifact run 51546336440 was pending at checkpoint.
- BingX official API docs describe `100410` as a rate-limit block with a five-minute cooldown; BingX FAQ advises pausing/reducing requests, checking endpoint-specific quotas, and using queues/caching/WebSocket. The precise quota dimension/root cause for the observed klines errors remains unverified. Do not treat the five-minute cooldown as a root-cause fix.
- Next: inspect the completed Mini App/preview Actions; then add a dedicated mocked scheduled-collection integration test if needed. Only after code/test review should any deployment be considered, and remote D1/Worker changes remain blocked on separate explicit approval.


## Scheduled-collection legacy-schema integration test — 2026-12-24
- Added a mocked end-to-end `scheduled()` test in `miniapp/gold-collector/test.mjs` using the exact base `collection_runs` columns observed in remote D1 (0001+0002). It mocks BingX public responses for contracts, trading schedule, M1/M5 klines and book ticker, then exercises the Worker scheduled handler with the paper engine explicitly false.
- Assertions require a successful legacy `collection_runs` INSERT, confirm optional metadata counters are omitted, confirm `decision_at` UPDATE is skipped when absent, and confirm the quote INSERT still occurs.
- Test commit: `0ba0cab69f34fdfef98338658ad8712a0c2b91d7`.
- No exact-head Actions run was returned for this new commit at the checkpoint. The prior Collector Validation run 51546336377 SUCCESS validated the preceding schema-introspection test/code commit `e8243279a1c10630d9be07fd651d38f23d04d467`, not this new scheduled-handler integration test. Do not mark the new test validated until a run for 0ba0cab concludes.
- Mini App Validation run 51546336429 on e824327: SUCCESS, including Chromium, mobile WebKit, Worker syntax, live read-only market proxy smoke test and static/API/security checks. Preview artifact run 51546336440 had no job result at checkpoint; Worker Deployment 51546336405 was SKIPPED.
- Latest code test commit is `0ba0cab69f34fdfef98338658ad8712a0c2b91d7`; latest docs/history commits follow it. No remote D1 or Worker operation was performed.


## Exact-head legacy D1 scheduled test passed — 2026-12-24
- The first integration test run failed only because the D1 test double's bound statement omitted `.run()`. Fixed the mock in commit `8ec420a21072f3647c69ef3aaee516330d8e8629`.
- Collector Validation [51546723111](https://github.com/danil0555/gold-bot/actions/runs/51546723111): all substantive steps SUCCESS, including `node miniapp/gold-collector/test.mjs`, D1 migration/paper-ledger validation and deploy workflow safety validation. This is the first successful validation of the scheduled() integration test against the legacy 0001+0002 schema mock.
- Preview artifact [51546723106](https://github.com/danil0555/gold-bot/actions/runs/51546723106): SUCCESS; built/uploaded artifact only, no publication.
- Mini App Validation [51546723057](https://github.com/danil0555/gold-bot/actions/runs/51546723057) still in progress at the checkpoint; must be rechecked.
- Worker Deployment [51546723069](https://github.com/danil0555/gold-bot/actions/runs/51546723069): SKIPPED.
- BingX official docs: `100410` has a 300-second affected-endpoint block (UID 1s/IP 10s; endpoint isolation; retries during cooldown do not extend it). BingX support FAQ characterizes it as too many invalid requests in a short time and advises correcting the request and reviewing endpoint/UID/IP quotas. The actual quota dimension/root cause for our klines calls remains unknown; do not infer that the one-minute Cron is itself the cause.
- Next: recheck Mini App Validation, then design evidence-based rate-limit instrumentation/request strategy. Do not deploy Worker or apply remote D1 migrations without separate explicit approval.


## Exact-head legacy-schema and Mini App validation — 2026-12-24
- Collector Validation [51546723111](https://github.com/danil0555/gold-bot/actions/runs/51546723111): SUCCESS, including the mocked scheduled() collection integration test against the old 0001+0002 schema.
- Mini App Validation [51546723057](https://github.com/danil0555/gold-bot/actions/runs/51546723057): SUCCESS across Chromium, mobile WebKit, JS syntax, live read-only market proxy smoke test, static/API/security checks.
- Preview artifact [51546723106](https://github.com/danil0555/gold-bot/actions/runs/51546723106): SUCCESS (build/upload only; not published).
- Worker Deployment [51546723069](https://github.com/danil0555/gold-bot/actions/runs/51546723069): SKIPPED.
- This confirms code/test validity, not live collector deployment or active data collection. Actual D1 export/replay, root-cause analysis of BingX 100410, schema upgrade and controlled rollout remain outstanding.


## BingX request-path inspection — 2026-12-24
- Verified source cadence: five sequential public requests per scheduled collection (contracts, trading schedule, M1 klines, M5 klines, bookTicker); the two klines calls share the endpoint path.
- Current source has an in-isolate 100410 cooldown plus a persisted five-minute D1 guard based on recent `bingx_code_100410:` error rows. This is code-level evidence only; no live deployment/health confirmation.
- Do not change the every-minute cron spec or parallelize requests without evidence identifying the quota dimension and observed invocation overlap. Do not treat 100410 as solved until a fresh post-deployment collection history confirms stable successful runs.
- Immediate blocker: immutable read-only export of actual D1 candles, quotes and collection_runs. Existing remote 0001+0002 schema has no row-level run linkage or contract metadata history, so it supports limited integrity diagnostics but not the complete decision-time holdout replay.


## Locked Bid/Ask snapshot rejection — 2026-12-24
- Source review found `parseQuote` rejected crossed books (`ask < bid`) but accepted locked books (`ask === bid`). A zero-spread top-of-book snapshot is not a valid executable Bid/Ask observation for this paper execution model and should not be persisted as a valid quote.
- Changed `miniapp/gold-collector/src/index.js` to reject `ask <= bid`; added regression coverage in `miniapp/gold-collector/test.mjs` for locked quotes while retaining the existing crossed-book test.
- Code commit `e8c66c0eeda29b8e69239f2adfa53b2370812373`; regression-test commit `3ddce84c81e3c1abe5067f97150303805cff201b`; validation-workflow manual-dispatch enablement commit `4fa8b6f0f235b95bc42ec50ad885c3763d7a25e6`.
- Collector Validation exact current HEAD `4fa8b6f...`: run [51643029923](https://github.com/danil0555/gold-bot/actions/runs/51643029923) SUCCESS. The code/test commit's Collector Validation [51642988840](https://github.com/danil0555/gold-bot/actions/runs/51642988840) also SUCCESS. Preview artifact [51643030025](https://github.com/danil0555/gold-bot/actions/runs/51643030025) was still in progress at checkpoint; Mini App run [51642988899](https://github.com/danil0555/gold-bot/actions/runs/51642988899) was still in progress on code/test SHA.
- Added `workflow_dispatch` to `.github/workflows/gold-collector-validation.yml` so this validation can be manually run on demand in future; push-path validation also ran successfully. No deployment workflow was dispatched.
- Branch current HEAD at checkpoint: `4fa8b6f0f235b95bc42ec50ad885c3763d7a25e6`. PR #279 is CLOSED/MERGED (merge commit `ac08b0ed44521bf1cbb165587868579df9a50b37`); the active feature branch remains the working line for subsequent commits.
- No D1 migrations, Worker deployment, Pages publication, export token or engine activation. Remote D1 remains on 0001+0002 per latest verified schema evidence; actual immutable export/replay still requires the read-only dashboard export. Next: continue static/offline audit, then process the user's unmodified CSV exports if made available; full holdout still lacks per-row run linkage, decision timestamps and historical contract metadata.


## BingX 100410 classification hardening — 2026-12-25
- Fresh official BingX docs checked 2026-12-25: error 100410 has distinct REST cases. A temporary endpoint block is indicated by an unblock timestamp and/or HTTP Retry-After and lasts up to 300s; stop polling until that boundary. Instant endpoint throttling without an unblock timestamp should use bounded exponential backoff plus jitter. WebSocket request throttling is a separate connection-level case. Sources: [BingX API error-code reference](https://developers.bingx.com/) and [BingX API FAQ](https://bingx.com/en/support/articles/18616973128975); public reference detail also in [BingX API skills error codes](https://github.com/BingX-API/api-ai-skills/blob/main/skills/references/error-codes.md).
- Previous collector code incorrectly applied a blanket 300-second cooldown to every 100410, even when no server unblock time was supplied. This over-classified instant burst throttling as a temporary endpoint ban.
- Updated `miniapp/gold-collector/src/bingx-client.js`: temporary blocks now use the server-provided Retry-After/unblock timestamp exactly and do not retry during the block; instant throttles get at most two exponential-backoff retries (250ms, 500ms base with injected jitter), then only a 1-second in-isolate guard.
- Updated `miniapp/gold-collector/src/index.js`: persisted cooldown now reads the error classification. Explicit instant events do not create a five-minute cross-isolate cooldown; explicit blocked events persist their exact retry boundary; older/unclassified historical 100410 rows retain a conservative five-minute fallback.
- Updated `miniapp/gold-collector/test.mjs`: covers exact timed-block boundary, cross-isolate instant-vs-blocked classification, bounded instant retry count/delays, and same-isolate guard. The first Collector CI on intermediate commit `78fb1edf...` failed because the existing legacy cooldown assertion had not yet been updated for the new `kind: legacy` field. That assertion was corrected in `414fe725ecc01fbf8876d6fa2cbc82d07a8235e7`; a follow-up source comment commit is `d47cf70652b178aa76f381e395b895846698e714`.
- Current branch head: `d47cf70652b178aa76f381e395b895846698e714`. Collector CI on `8b5ce8e...` failed at the earlier stale assertion. Build artifact on `414fe725...` is pending at checkpoint [51828192791](https://github.com/danil0555/gold-bot/actions/runs/51828192791); guarded deploy [51828192940](https://github.com/danil0555/gold-bot/actions/runs/51828192940) was skipped. No Collector or Mini App validation run was yet returned for exact head `d47cf706...`; do not mark this change validated.
- This changes only the isolated public-data collector client, collector cooldown logic and its tests. It does not activate the paper engine, alter real trading, or create a quote after failed collection: scheduled failure path still records a zero-candle/zero-quote error run. No remote Worker deployment, D1 migration, Pages publication or secret change.
- Next: trigger/obtain Collector Validation on exact head `d47cf706...` and confirm all 100410 tests pass. Then continue read-only D1 export/replay data diagnostics. Remote D1 export token, migration 0003–0005 and Worker rollout remain approval-gated.


## Final CI confirmation — 2026-12-25
- Corrected two test-only issues found by CI: (1) legacy cooldown test expected the old return shape; (2) instant-throttle delay assertion did not account for injected random=0 jitter factor (0.5x). Also corrected a real regex escaping defect in the persisted timestamp parser, and added a regression for old persisted messages containing the server's `retry after <epoch-ms>` timestamp.
- Final code/test SHA: `e360c582137c703916eb298ecaf0726aebcfaac2`.
- Exact-head GOLD shadow collector validation [51828408905](https://github.com/danil0555/gold-bot/actions/runs/51828408905): SUCCESS, including collector source tests, D1 schema/paper-ledger validation and deployment safety assertions.
- Exact-head Mini App validation [51828408964](https://github.com/danil0555/gold-bot/actions/runs/51828408964): still in progress at the time of this documentation update; not required to validate the collector retry implementation. Preview artifact [51828408929](https://github.com/danil0555/gold-bot/actions/runs/51828408929): status to be checked separately. Guarded deploy [51828408932](https://github.com/danil0555/gold-bot/actions/runs/51828408932): SKIPPED.
- Collector CI proved the new unit/regression suite passes on the exact code/test SHA. It did not exercise a live BingX 100410 response or a deployed Worker/D1. No deployment/migration was done.


## Exact-head scheduled error-run test passed — 2026-12-25
- Collector Validation [51828601958](https://github.com/danil0555/gold-bot/actions/runs/51828601958) completed SUCCESS on exact code/test SHA `b7c91b4ec346e015e024228ce846f522a93fd6a7`. This includes the new scheduled-handler test that simulates instant 100410 on M5 after successful M1 retrieval and asserts: error run inserted; status=error; candle_count=0; quote_count=0; no bookTicker call; no candle/quote INSERT batch.
- The immediately preceding Collector Validation on `e360c582137c703916eb298ecaf0726aebcfaac2` also passed [51828408905](https://github.com/danil0555/gold-bot/actions/runs/51828408905); b7c91b4 adds the scheduled integration test.
- Mini App Validation [51828601867](https://github.com/danil0555/gold-bot/actions/runs/51828601867) and Preview artifact [51828602000](https://github.com/danil0555/gold-bot/actions/runs/51828602000) remained in progress at the final check. Guarded Worker deployment [51828601877](https://github.com/danil0555/gold-bot/actions/runs/51828601877) was SKIPPED.
- Documentation follow-ups after the code/test head: plan `5fbf0373...`, journal `69fd46d0...`, index `314a24ae...`. These are docs-only and do not alter the validated source/test tree.
- Current branch head after documentation: `314a24ae85911dd946c4604aff9eae8b91b89e26`. PR #279 remains CLOSED/MERGED; feature branch remains active for isolated follow-up.


## Manual read-only D1 schema inventory — 2026-12-26
- The next safe evidence step is a remote schema inventory, not a remote export or migration. The old schema boundary is still unverified against the live database in this run; the last recorded user-observed state was migrations 0001+0002 only.
- Added `miniapp/gold-collector/d1_readonly_schema_audit.py`: fixed SQL only (`SELECT name, type, sql FROM sqlite_master ...`), hard-bound to the dedicated D1 UUID in `wrangler.toml`, HTTPS D1 `/query` only, and fail-closed unless the response explicitly reports numeric `rows_written = 0` and valid `rows_read`. No `/export`, `/import`, migrations, deployment or write SQL.
- Added `miniapp/gold-collector/test_d1_readonly_schema_audit.py`: verifies fixed query/endpoint, zero-write evidence, missing/non-numeric/nonzero write metrics, API failure, duplicate schema rows, invalid credentials and exact D1 UUID match with Wrangler config.
- Added manual-only `.github/workflows/gold-d1-read-only-schema-audit.yml`; no push, PR or schedule trigger. Added `miniapp/gold-collector/D1_READ_ONLY_SCHEMA_AUDIT.md` with least-privilege token and manual-run instructions.
- Updated `.github/workflows/gold-collector-validation.yml` to run the new offline tests and statically enforce manual-only/non-mutating audit workflow boundaries.
- Commits: script `933628b9feca0969edc2cbf3804cb92c8482a058`; test `312c234832a87eb5aae0911531a960df822144f7`; manual workflow `4241aaf971de002c5b68549ea94cc709ba94e3dd`; validation wiring `d497cdec4941f35f107a91d228dca514fe2597bd`; UUID binding test `6858081b22df3d2c133395a0c770371dff498def`; docs `ecc5b343a869147beb39cf616904dc8bf3f8de3b`; final regression `e5ba2fc48027dcada0fa8e726659fa76a5690e7e`.
- Exact-head CI for `e5ba2fc...`: Collector Validation [51989671613](https://github.com/danil0555/gold-bot/actions/runs/51989671613) in progress; Mini App [51989671596](https://github.com/danil0555/gold-bot/actions/runs/51989671596) in progress; preview artifact [51989671590](https://github.com/danil0555/gold-bot/actions/runs/51989671590) pending; Worker deployment [51989671595](https://github.com/danil0555/gold-bot/actions/runs/51989671595) skipped. Do not mark the latest exact-head run green until it completes.
- PR #279 is CLOSED/MERGED (merge `ac08b0ed...`). PR #337 remains DRAFT/open from `feature/gold-scalper-m1-backfill` to this branch; it is 424 commits ahead and 27 behind at the inspected comparison and contains a broad, multi-area research bundle. Do not merge it wholesale; review/select individual changes only.
- Blocker/next: the audit requires a dedicated GitHub secret `CLOUDFLARE_D1_READ_TOKEN` scoped to D1 Read only. No secret was created/changed. Once the user adds it, manually run the new workflow on `feature/gold-scalper-module`; download the 7-day artifact and compare live schema with migrations 0001–0005. Actual market-row export remains a separate approval-gated operation.
- No remote D1 operation, Worker deployment, Pages publication, engine activation, secret change or exchange order was performed.


### Final CI checkpoint — 2026-12-26
- Exact source/test HEAD `e5ba2fc48027dcada0fa8e726659fa76a5690e7e` Collector Validation [51989671613](https://github.com/danil0555/gold-bot/actions/runs/51989671613): SUCCESS. This executes the new Python schema-audit regression suite as well as existing collector, D1 preflight, paper ledger and deployment safety tests.
- Exact source/test HEAD preview artifact [51989671590](https://github.com/danil0555/gold-bot/actions/runs/51989671590): SUCCESS (artifact only, no publication).
- Exact source/test HEAD Mini App Validation [51989671596](https://github.com/danil0555/gold-bot/actions/runs/51989671596): still in progress at final check; Chromium/WebKit installation underway. Do not claim it passed.
- Exact source/test HEAD Worker deployment [51989671595](https://github.com/danil0555/gold-bot/actions/runs/51989671595): SKIPPED.
- Documentation commits after tested source/test SHA: plan `9a87b139c91e1c73ace37ad7546ffb2642d9d1e2`, journal `55910ac1e85fc6307394850fb10cb1be6cca09b8`, index/current documentation HEAD `6a56f1608278855fb6bf1ea438eb0d5d668e5702`. No source code changed after exact-head Collector Validation.


### Follow-up Mini App live-smoke correction — 2026-12-26
- Mini App Validation [51989671596](https://github.com/danil0555/gold-bot/actions/runs/51989671596) on `e5ba2fc...` failed only at the live read-only market-proxy smoke step. Logs show the GOLD 1m endpoint returned the expected upstream-limited 503 for BingX `100410` (`retry_after=30s`, `source=bingx_100410`); the smoke script incorrectly treated `goldKlines.__upstream_limited` as a hard failure, although the BTC klines branch already treated the same documented degraded state as non-fatal. Earlier checks (ticker, depth, GOLD contract identity) completed before the failure.
- Corrected only the GOLD-specific smoke-test branch in `.github/workflows/miniapp-validation.yml`: validate CORS on both success and error responses; accept a well-formed 503 `upstream_rate_limited` response with positive retry-after as degraded upstream availability; continue to fail on malformed/other errors. When limited, local GOLD OHLCV contract tests remain the validation evidence.
- Fix commit: `6616de5c9693afd5f8abdea8b64b1113a552c2b7`. Follow-up Mini App Validation [51989892744](https://github.com/danil0555/gold-bot/actions/runs/51989892744) was queued/in progress at checkpoint; do not mark it green until completed. Preview artifact [51989892719](https://github.com/danil0555/gold-bot/actions/runs/51989892719) pending; Worker deployment [51989892679](https://github.com/danil0555/gold-bot/actions/runs/51989892679) not a production action and must be confirmed skipped.



## Read-only D1 table-inventory comparison — 2026-12-27
- Added offline comparison of the remote D1 table-name inventory against an ephemeral SQLite database built by applying the checked-in migrations 0001–0005 in order.
- The audit now reports missing/unexpected table names, whether the table inventory matches, and SHA-256 fingerprints of every local migration. It explicitly limits comparison to table inventory: columns, constraints and indexes are not asserted equivalent.
- Safety: remote DDL returned by sqlite_master is never executed; only local migration files are applied to an in-memory SQLite database. The remote query remains the same fixed SELECT and the script still fails closed unless D1 reports numeric rows_written=0.
- Files changed: miniapp/gold-collector/d1_readonly_schema_audit.py; miniapp/gold-collector/test_d1_readonly_schema_audit.py.
- Implementation SHA: 76b701eaf615d169b3a43e47debe9a43aca51cf1. Regression test / current code SHA: ef4dbfe1be61034b1f318732d25cb3e0241af530.
- Exact-head push runs: Collector Validation 52153803323 (queued); Mini App Validation 52153803313 (queued); preview artifact 52153803306 (pending); guarded Worker deployment 52153803330 (in progress; must confirm skipped). Do not claim CI success until the exact SHA runs complete.
- Prior exact-head status for previous branch SHA 85162d1: preview artifact 51989979246 SUCCESS; guarded Worker deployment 51989979244 SKIPPED. No Collector/Mini App exact-head run was present for 85162d1.
- Manual prerequisite remains: dedicated Cloudflare D1 Read-only token in CLOUDFLARE_D1_READ_TOKEN, then manual-only workflow. No secrets modified and no remote D1 query run.
- Next: verify all exact-head Actions results; then, once the dedicated read-only token is supplied by the user, run schema inventory and inspect the artifact before any separate approval for market-data export. Actual historical replay and shadow activation remain blocked.
