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


## 2026-12-24 — isolated M1 backfill candidate

- Created separate branch `feature/gold-scalper-m1-backfill`; no Worker, Cron, D1, Pages, secret, production bot, or exchange order changes.
- Added `miniapp/gold-collector/backfill-m1.mjs`, an independent public BingX M1 history candidate builder. It is not imported by the Worker or paper engine.
- Default is plan-only with no network/file writes. Explicit `--fetch` is required for public GET requests. Bounds: at most seven days, chunks of 300 M1 bars, sequential requests with a 1.5-second minimum start gap, no retries, immediate stop on HTTP/API errors (including 100410), malformed rows, invalid OHLCV or duplicate timestamps.
- Candidate output is normalized, lists missing minute timestamps without interpolation, and uses exclusive file creation (`wx`). It has no D1 writer and makes no quote/mark-price/contract/run provenance claims.
- Added `test-backfill-m1.mjs` for CLI parsing, OHLCV/timestamp validation, duplicate detection, missing-minute reconciliation, request parameters and fail-stop handling. Added the test to Collector Validation and documented use in README.
- Initial code commits: tool `28fc4ddb49f9ed7a6d1fcca3ce2bcf186f1db806`; tests `77d341068add5792f1e46d50ccd0368667091a48`; CI `dc4536761ffbfe2b4c1b3194f5de9e6d39752ba0`; README `806149cb3e80ada0df9f0a0274acb77155f743f4`.
- BingX official API documentation landing page was checked: https://bingx-api.github.io/docs/. The implementation uses the same public v3 klines path already used by the collector, but no live request has been sent and API acceptance of the bounded historical parameters has not yet been verified against the GOLD contract.
- Next: open a draft PR to `feature/gold-scalper-module`, run exact-head CI, fix any issues. Do not execute `--fetch` until the user explicitly chooses a historical date range; do not import the candidate into D1.

- CI first run for PR #337 failed in the new test fixture, not in production code: its hard-coded timestamp (2027-era epoch) was rejected by the CLI's real-clock closed-minute guard. Fixed test fixture to derive a safely closed UTC minute from current time (commit `adfdce7446cb4953ecb7538e5d9de69ab9b9f360`). Re-run exact-head CI pending.
- Official BingX API reference checked: `/openApi/swap/v3/quote/klines` supports `startTime`, `endTime`, `limit`; response is an array of objects with `time`, `open`, `high`, `low`, `close`, `volume`; 1m max limit 1440 and documented rate limit 1 request/second/IP. Our 300-bar pages and 1.5-second gap are conservative. This does not confirm that the GOLD symbol is currently queryable or validate live response for that contract. Source: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md


## 2026-12-24 — CI correction and current validation

- The first rerun of run `51550501776` was against its original merge ref (`9224ced...`), whose test fixture still had the old timestamp; its failure did not test the later correction.
- The corrected fixture commit `adfdce7446cb4953ecb7538e5d9de69ab9b9f360` passed Collector Validation run `51550636568` (all steps successful).
- Further hardened CLI parsing: repeated `--fetch` now fails explicitly; test added. Code commit `7eb4f5f71d762a3b7167dd15776f1828782e90ec`; test commit `e89cdb9416a05429d8e8fc66430574fc87e58e25` (current code/test head at validation).
- Latest-head Collector Validation run `51551057608` passed, including collector source, D1/paper-ledger validation and manual deployment workflow safety checks. Latest-head Mini App read-only API validation run `51551057691` passed. Mini App prototype validation run `51551057829` was still running browser dependency setup at the time of this note; do not claim it passed until its final conclusion is checked.
- PR #337 remains Draft and unmerged. No live BingX fetch, D1 import, Worker/Cron/Pages deployment, secret change, paper activation, production change or trade occurred.


## 2026-12-24 — PR #337 backfill validation checkpoint

- Latest completed PR-head validations: Collector Validation [51551155087](https://github.com/danil0555/gold-bot/actions/runs/51551155087) SUCCESS; Mini App read-only API [51551154925](https://github.com/danil0555/gold-bot/actions/runs/51551154925) SUCCESS; Mini App prototype [51551155104](https://github.com/danil0555/gold-bot/actions/runs/51551155104) SUCCESS for Chromium/WebKit, JS syntax and static/API/security checks. The live proxy smoke-test step was SKIPPED.
- Cloudflare PR preview integration reported build Failed / Not deployed for commit `b3f6936`; this did not deploy the Worker and is not a GitHub Actions conclusion.
- Offline hardening commit `f49f7198683806bc78310398e2c109ec71b56ceb` rejects unknown CLI flags and mixed `--help` arguments. Test commit `1c50c71973cc2e11ab44a5d973728fc01cdc6960` adds direct coverage for 302-bar pagination and the minimum 1.5-second request-start gap.
- Exact-head validation for `1c50c719...` is running: Collector [51551771293], Mini App API [51551771363], Mini App prototype [51551771292]. Check final conclusions before marking green.
- PR #337 remains Draft/unmerged. No live BingX fetch or D1 import; no Worker/Cron/Pages deployment, secret change, paper activation, production change or order.
- Next gates: finish exact-head CI; investigate/record Cloudflare preview failure separately; obtain a user-selected bounded period before any public BingX `--fetch`; retain the no-D1-import gate.


### 2026-12-24 exact-head CI update

- Code/test head `1c50c71973cc2e11ab44a5d973728fc01cdc6960`: Collector Validation [51551771293](https://github.com/danil0555/gold-bot/actions/runs/51551771293) SUCCESS; Mini App read-only API [51551771363](https://github.com/danil0555/gold-bot/actions/runs/51551771363) SUCCESS.
- Mini App prototype [51551771292](https://github.com/danil0555/gold-bot/actions/runs/51551771292) was still running browser dependency installation at last check.
- PR documentation head is now `f1e4c535bdd1fa8bcae69bc6bfe7fab33fa5bdc4`; no source changes after the tested code/test head. Keep merge gate until browser validation finishes and Cloudflare preview failure is understood.


### Final PR #337 validation — 2026-12-24

Final PR head `209efcad8960d142d8a719aadfc0e4a859a1b3dc` has all GitHub Actions validation green:
- Collector [51551949313](https://github.com/danil0555/gold-bot/actions/runs/51551949313) SUCCESS.
- Mini App read-only API [51551949356](https://github.com/danil0555/gold-bot/actions/runs/51551949356) SUCCESS.
- Mini App prototype [51551949236](https://github.com/danil0555/gold-bot/actions/runs/51551949236) SUCCESS for Chromium, mobile WebKit and static/API/security checks; live deployed market-proxy smoke step SKIPPED.
Cloudflare Git integration reported the `gold-scalper-shadow-collector` build Failed / Not deployed. The GitHub comment does not expose the cause; no deployment occurred, and this PR does not modify Worker source/config. Do not treat this as a successful Worker preview or production deployment.
PR #337 remains Draft/unmerged. The bounded BingX `--fetch` path remains unexecuted pending user-selected dates; candidate remains not approved for D1 import. No D1/Worker/Cron/Pages/production/secret/paper-engine change was made.


### Additional OHLCV validation hardening — pending CI

- Static review found `Number(null)` and `Number(" ")` both coerce to zero, which could silently convert missing volume into a valid zero-volume candle.
- Backfill parser now rejects null/undefined/blank numeric fields while accepting finite numeric strings; regression tests cover null and blank volume.
- Code commit `cea5a96b3af0ee3bb5c15a5d309ef228aae2951c`; test commit `3f27e05ec832a580cb6152c8c3c85c085a5cddfa`.
- Previous head CI was green; exact-head Actions/status for this change had not appeared at note time. Do not treat prior green CI as validating this new change.


### Current numeric-field hardening CI status

- Collector [51552693737](https://github.com/danil0555/gold-bot/actions/runs/51552693737) SUCCESS on code/test head `3f27e05ec832a580cb6152c8c3c85c085a5cddfa`, including the backfill test suite and schema/deployment safety checks.
- Mini App read-only API [51552693854](https://github.com/danil0555/gold-bot/actions/runs/51552693854) SUCCESS.
- Mini App prototype [51552693772](https://github.com/danil0555/gold-bot/actions/runs/51552693772) still running browser dependency installation at last check.
- No live BingX fetch or D1 import is authorized/performed. Keep PR Draft until browser validation finishes and bounded target-symbol query is reviewed.


## 2026-12-24 — bounded M1 backfill execution gate

The user approved one 24-hour M1 history check: `1798017360000 <= open_time < 1798103760000` (UTC; 2026-12-23 09:16 to 2026-12-24 09:16, exclusive), exactly 1,440 expected slots. The current tool's closed-candle guard requires this one-minute safety lag. Code/test CI and browser checks passed, but the live proxy smoke step was skipped. A direct BingX request from the available execution runtime failed DNS resolution, so the fetch remains unexecuted and no market-data result exists. Resume only from a runtime with outbound BingX access; preserve sequential requests, at least 1.5 seconds between starts, no retries, and fail-stop on API errors. Do not import to D1 or change Worker/Cron/Pages, migrations, secrets, or paper-engine state without separate approval.


## 2026-12-24 — 24-hour M1 live fetch completed

The approved interval `1798017360000 <= open_time < 1798103760000` (UTC, exactly 1,440 minute slots) was fetched successfully from public BingX via isolated GitHub Actions run 51554103573. Result: 1,440 returned candles, zero missing minutes, five sequential requests, validated OHLCV/timestamps, immutable artifact retained for seven days. Direct assistant-container DNS failure was bypassed using the isolated GitHub runner; no secrets were used. This confirms only the selected 24-hour interval for `NCCOGOLD2USD-USDT`, not other dates, quote/mark-price data, collector provenance, or strategy performance. No D1 write/import, deployment, migration, or paper-engine activation occurred. Artifact URL: https://github.com/danil0555/gold-bot/actions/runs/51554103573/artifacts/17753843921; archive SHA-256: `ce10be678e260e2768833a2d54b0cfb04bb89034a6b4f697c22eeb61e76548e5`.


## 2026-12-24 — bounded seven-day M1 backfill evidence
- Live BingX run [51554558774](https://github.com/danil0555/gold-bot/actions/runs/51554558774) SUCCESS for `NCCOGOLD2USD-USDT`, 2026-12-17 09:16Z to 2026-12-24 09:16Z exclusive: 10,080/10,080 M1 candles, zero missing minutes, 34 sequential requests; no D1 writes.
- Workflow bug: upload step used stale 24-hour filename/name; GitHub logs confirm no artifact was uploaded. Corrected to 7-day filename/name and `if-no-files-found: error` in commit `ac6197c13b5825a60f2b5558007c25c11843283b`; added PR trigger in `faebe74a1cfeeb8c0a2774e69ac88f87a5863687`. A successful corrected rerun and retained artifact are still required.
- Next safe task: obtain the corrected immutable artifact, verify its hash and complete OHLCV distribution, then perform data-quality/replay-readiness analysis. Do not interpolate gaps or claim quote/mark-price/contract/run provenance. Keep D1 import, migrations, Worker/Cron/Pages deployment, secrets and paper engine blocked pending separate approval.
- PR #337 remains Draft/open/unmerged; Cloudflare preview is Failed/Not deployed (no deployment). No production or exchange actions.


### 2026-12-24 follow-up — artifact retention and browser gate
- 7-day live fetch [51554558774](https://github.com/danil0555/gold-bot/actions/runs/51554558774) returned 10,080/10,080 candles with zero missing minutes, but uploaded no artifact due to stale path. Corrected workflow now uses matching JSON/artifact names, if-no-files-found: error, independent full timestamp/OHLCV checks, and SHA-256 summary. Corrected commits: b3c78c5658eaa7c5052df1c56309385f67cc680b, 578f5eca7e0023a21012b9d13ad39b58a678e4bf. No new run/artifact is yet confirmed; do not infer one from the code change alone.
- Mini App prototype [51555388318](https://github.com/danil0555/gold-bot/actions/runs/51555388318) failed only at mobile WebKit mocked API access-control checks for ticker and active-signals requests; Chromium fixture run passed. Investigate CORS/preflight test harness before considering CI green.
- Continue research-only. D1, deployment, secrets, paper engine and orders remain blocked.


## 2026-12-24 — seven-day M1 artifact available; replay-readiness observations
- Corrected live run [51556562980](https://github.com/danil0555/gold-bot/actions/runs/51556562980) SUCCESS: 10,080/10,080 consecutive 1m candles, zero missing timestamps, 34 requests; exact interval 2026-12-17 09:16Z to 2026-12-24 09:16Z exclusive. Artifact [gold-m1-7d-20261224](https://github.com/danil0555/gold-bot/actions/runs/51556562980/artifacts/17755527135), expires 2026-12-31. ZIP SHA-256 `f09cb8263ccf9f2e34197fba56e0640c784f6e0da912e1939013ea8617c58867`; JSON SHA-256 `84ccf4c2196d62f0a5f0226d219ff5f61bd4529c0ee47e9a8ed4fc51fd3d67b6`.
- Offline audit: 10,080 unique/consecutive rows; valid finite OHLCV and envelopes; no zero/negative volume. Low 3,574.00; high 3,725.05; mean close 3,646.93; median close 3,659.83; mean volume 268.87. 1,142 open==close candles (11.33%), concentrated Sat Dec 19 (36.25%) and Sun Dec 20 (34.51%), while all retain positive volume and nonzero ranges. Determine exchange contract trading-session semantics before replay; do not filter these bars speculatively.
- Exact-head CI on `7f05d2ea1a4b7b4a9c7ec52bd41b14eebf6b9732`: Collector 51556562900 SUCCESS; Mini App API 51556562977 SUCCESS; browser prototype 51556562951 SUCCESS including mobile WebKit. Live deployed proxy smoke SKIPPED.
- Next: verify BingX GOLD trading schedule/session hours and the weekend flat-body cluster; then define replay input quality gates. Preserve dataset as immutable research artifact only. D1 import/migration, deployment, secrets, paper activation and exchange orders remain blocked.


### 2026-12-24 — BingX session-hours research
BingX's 2026-03-26 announcement lists GOLD (XAU) as 24/7, with temporary suspensions possible due to unstable external data sources or holidays; its TradFi FAQ recommends checking Info → Trading hours for the live contract schedule. Thus the 36.25% / 34.51% open==close candle cluster on Dec 19–20 is not explained by an ordinary scheduled weekend closure. Keep it as an unresolved feed/session anomaly; acquire trade/ticker/mark-price and contract-status evidence before replay. Sources: https://bingx.com/en/support/articles/15593776879887/ and https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs.


### Replay-readiness gate and flat-body anomaly follow-up — 2026-12-24

- Offline audit reconfirmed 1,142/10,080 `open == close` bars, broadly distributed over Dec 19–20 UTC rather than concentrated at a session boundary; longest consecutive run 11 minutes. All observed bars retain positive reported volume and nonzero high-low range. Cause remains UNKNOWN; do not filter or relabel as market closure.
- BingX documents public M1 historical mark-price klines at `/openApi/swap/v1/market/markPriceKlines` (max 1,440 rows/request, 360-day M1 lookback). Not queried yet; it is a separate endpoint from the already approved last-price backfill.
- Next bounded research action: fetch exactly the same 7-day interval from the mark-price endpoint in an isolated validation workflow, sequentially and fail-stop; compare timestamp coverage and open/close/high/low behavior with the retained last-price dataset. No D1 writes.
- Proposed replay gates: (a) structural timestamp/OHLCV validation; (b) immutable raw-source provenance and hashes; (c) explicit UNKNOWN/session/suspension/stale/flat-body/volume annotations; (d) no look-ahead; (e) executable PnL requires historical mark price plus quote/trade/fill assumptions, fees, funding, contract specs and maintenance/liquidation rules; (f) report excluded intervals and reasons. Last-price candles alone are not executable fill prices.
- Do not apply D1 migrations/import, activate paper engine, deploy Worker/Cron/Pages, change secrets or production, or place orders. PR #337 stays Draft/open/unmerged until data comparison and remaining gates are reviewed.


### Approved historical Mark Price M1 comparison

- User explicitly approved one bounded public BingX historical Mark Price M1 acquisition for the exact same symbol/window as the retained Last Price archive: `NCCOGOLD2USD-USDT`, `1797498960000 <= open_time < 1798103760000` (2026-12-17 09:16Z to 2026-12-24 09:16Z exclusive), 10,080 expected minutes.
- Added `miniapp/gold-collector/backfill-mark-m1.mjs`: plan-only by default; requires `--fetch`; maximum seven days; 300-bar sequential pages with at least 1.5s between request starts; no retries; fail-stop on HTTP/API/JSON/row validation; strict `openTime` alignment and OHLC envelope; duplicate detection; missing minutes reported, never synthesized; exclusive output creation; no D1/database writer. Mark Price is explicitly distinguished from executable bid/ask/fill prices; returned volume is retained without claiming it proves executable liquidity.
- Updated `.github/workflows/gold-m1-backfill-live-check.yml` to run only this approved Mark Price range, independently assert all 10,080 timestamps and OHLC values, print JSON SHA-256, and preserve artifact `gold-mark-m1-7d-20261224` for seven days. It does not import data or deploy anything.
- Implementation commit: `6e396b2a1b0d1eed8081b24e8e7f1abd016db345` (branch `feature/gold-scalper-m1-backfill`; PR #337 remains Draft/open/unmerged). Workflow run has not yet been returned by the Actions run lookup at the time of this note; do not claim the Mark Price data has been fetched until a successful run and artifact are verified.
- Official BingX API reference consulted: `GET /openApi/swap/v1/market/markPriceKlines`; parameters `symbol`, `interval`, `startTime`, `endTime`, `limit`; maximum 1,440 for 1m; response object fields `openTime`, `closeTime`, OHLC, volume. Public endpoint; no credentials used.
- Next: verify the workflow actually starts and completes; download the exact artifact, independently hash/audit it, then join on `open_time` with the already retained Last Price archive. Compare mark-vs-last OHLC divergence, timestamp coverage, and flat-body timestamps (including Dec 19–20). Preserve all raw bars and classify anomalies; do not infer exchange closure or execution fills from mark candles alone.
- No D1 writes/import/migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order.


### Completed Mark Price comparison — 2026-12-24

- User-approved run [51559097091](https://github.com/danil0555/gold-bot/actions/runs/51559097091) SUCCESS: Mark Price M1 10,080/10,080, no missing timestamps, 34 sequential requests; artifact [17757615504](https://github.com/danil0555/gold-bot/actions/runs/51559097091/artifacts/17757615504). ZIP SHA-256 `33feddac1dc53857ac0c7b2b430557b58913448daa3ff224c04061d9f014e8b8`; JSON SHA-256 `e21ca066f20eb5c4bd90ce9c9f4e4e34c690fb0cdae9d02404b20170f302abe2`.
- Exact timestamp join with Last Price archive: 10,080/10,080. Last `open==close`: 1,142 (11.33%); Mark `open==close`: 2,160 (21.43%); Mark `high==low`: 1,908 (18.93%). All Mark volume values are zero; do not treat as volume/liquidity.
- Dec 19 15:29–16:13 UTC: Mark OHLC fixed at 3663.86 for 45 minutes, while Last Price moved 3663.85–3663.86 with positive volume every minute. This shows unchanged Mark bars do not imply closed trading; exact feed cause remains unresolved.
- Matched close divergence: median absolute 0%, p95 0.00487%, p99 0.01034%, max 0.04196% / 1.51 price units at Dec 22 11:19 UTC. Keep both series separate.
- Next: build offline diagnostics that compare and annotate LAST_PRICE vs MARK_PRICE, but do not infer fill prices from either OHLC series. Acquire historical bid/ask/trades only if separately approved; require fee/funding/contract/maintenance-margin inputs before executable PnL/liquidation replay. Preserve anomalies and source provenance.
- D1, migrations, deployment, secrets, paper activation, production and orders remain blocked.


### Erratum — corrected close-divergence median, 2026-12-24

A final statistics review caught a labeling error in the preceding comparison note: `median(close_mark - close_last)` is 0, but that is the signed median, NOT the median absolute divergence. Correct absolute statistics are: median absolute close difference `0.01` price units; median absolute percentage difference `0.000272922%`; p90 `0.002492736%`; p95 `0.004870572%`; p99 `0.010340196%`; p99.9 `0.022677161%`; max `0.041955050%` / `1.51` price units at 2026-12-22 11:19Z. Exactly 4,124/10,080 closes are equal. The previously recorded signed median of zero remains correct, but must not be described as a median absolute value.


### Next gate — historical diagnostics and replay readiness

- Offline comparison utility `miniapp/gold-collector/diagnose-last-mark-m1.mjs` now accepts the immutable Last Price and Mark Price candidate JSONs, enforces exact matching symbol/range and structural validity, and emits per-minute anomaly flags plus coverage/divergence summaries. It does not fetch, repair, filter, synthesize or import data.
- Unit tests are wired into Collector Validation; exact-head Actions are pending.
- Keep signal research on LAST_PRICE distinct from MARK_PRICE reference/liquidation analysis. Neither OHLC stream establishes executable fills. Still missing for financially correct replay: historical bid/ask or trades, decision-time source provenance, fees, funding, contract metadata, current maintenance-margin tiers and liquidation/closing-fee rules.
- Do not apply D1 migrations/import, deploy Worker/Cron/Pages, change secrets, activate paper engine, alter production, or place orders without separate explicit approval.


- Follow-up hardening: unchanged Mark-close runs reset at missing Mark timestamps; raw volume is validated but preserved. Regression covers a missing interior minute. Code `692f26df84c6a4f9d49f3d8ed344846d6a162281`, test `8f4214da7d8d058a123dd7e1ec54cb4935ed95eb`; exact-head CI pending.


- Audit correction (2026-12-24): earlier CI workflow did not invoke the new diagnostics tests, and an escaped newline was present in the test source. Fixed in commits `0c1cb5c5e3465be3819a4a796f926d64c6c06c88`, `f8b84c6432737cd650a75ae70de639b6482e70bc`, `06daebc1aab13b1daf15e87ec6d836f57a52ba74`, `44b8894e59e36e4809644af5cc6e75f2d62377a3`. Collector Validation now explicitly runs Mark backfill and diagnostics checks; wait for exact-head result before considering them verified.


- Diagnostics CI audit closed: Collector Validation `51561660137` SUCCESS on PR head `dcadb672afd758ed07913bc62e28593faa8b582f`; tests for Last/Mark diagnostics ran and passed, followed by D1 schema/preflight and deployment safety checks. Earlier failed attempts were due to missing workflow test path and invalid synthetic test fixtures; corrections are documented in chat history. Mini App API check `51561660071` SUCCESS; prototype and repeat Mark data fetch pending at checkpoint.


### Replay financial-integrity gate — updated 2026-12-24

- Chronological holdout report schema is now v6 and includes `executionReadiness`: signal research within validated coverage; one-minute quote-snapshot replay as limited research only; financially faithful execution simulation BLOCKED.
- `positionNotionalUsdt` is an exposure cap, not initial margin or maximum loss.
- Blockers: no tick-level execution-side Bid/Ask/trades/order-book/queue history; two-tick slippage is an uncalibrated assumption; Mark Price history is not yet integrated into replay/liquidation logic; historical funding is absent; timestamped initial/maintenance-margin tiers, maintenance amounts, liquidation/closing fees and mark-price liquidation rules are absent.
- Required before financially faithful replay: separate Mark Price integration; sufficient-resolution executable market evidence; funding accounting; historical margin/leverage/maintenance/liquidation rules; tested mark-price liquidation and atomic close accounting.
- Tests passed in Collector Validation run [51563694778](https://github.com/danil0555/gold-bot/actions/runs/51563694778) on test head `e22a379c8034bd06af35bfd21bedbd1ae9ca7e89`; read-only API validation [51563694794](https://github.com/danil0555/gold-bot/actions/runs/51563694794) SUCCESS. Browser and repeat Mark acquisition statuses remained pending at documentation time; verify before closing.
- The seven-day Mark data-acquisition workflow now uses manual dispatch or a push changing its workflow definition, not routine PR updates. Collector CI independently covers loader and diagnostics logic.
- Continue offline report/replay correctness work. Do not import data, migrate D1, deploy Worker/Cron/Pages, change secrets, activate paper engine, alter production or place orders without separate explicit approval.


### Official margin, liquidation and trading-session evidence — 2026-12-24

- GOLD maintenance margin is tiered from Mark Price × position size, less a tier-specific maintenance amount. Forced liquidation risk includes maintenance margin plus closing fees; isolated risk ratio is (maintenance margin + close fee) / (position margin + unrealized PnL), with liquidation at risk >=100%. Do not hardcode a current or historical GOLD tier without capturing the exact applicable table/version and effective time.
- BingX dual-price mechanism requires both Mark Price and Last Price to reach the estimated liquidation level; Mark Price alone is not sufficient. The future engine must evaluate both price streams, while executable close fills remain based on executable market evidence.
- GOLD hours sources are not a single unambiguous historical schedule: one notice says 24/7 with temporary suspension caveats; other commodity/GOLD materials describe market sessions. Public docs list `GET /openApi/swap/v1/quote/tradingSchedule`, but a current schedule is not a historical status archive. Confirm the exact mapping of `NCCOGOLD2USD-USDT` and obtain timestamped historical schedule/suspension evidence before assigning weekend/flat-candle meaning.
- Official sources: https://bingxservice.zendesk.com/hc/en-001/articles/14928555260559-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-in-Perpetual-Futures-2026-01-19 ; https://bingxservice.zendesk.com/hc/en-001/articles/11263299509391-Perpetual-Futures-Forced-Liquidation-Rules ; https://bingxservice.zendesk.com/hc/en-001/articles/11263241307407-Perpetual-Futures-New-Dual-Price-Mechanism ; https://bingx.com/en/support/articles/15593776879887/ ; https://bingx.com/support/articles/14044674770447 ; https://bingx.com/en/gold-futures-trading ; https://developers.bingx.com/
- v6 readiness gate now explicitly blocks financial replay on missing dual-price liquidation and historical session/suspension inputs. Exact Collector Validation [51563974717](https://github.com/danil0555/gold-bot/actions/runs/51563974717) and read-only API [51563974819](https://github.com/danil0555/gold-bot/actions/runs/51563974819) SUCCESS; prototype [51563974631](https://github.com/danil0555/gold-bot/actions/runs/51563974631) was pending at note time.
- Repeat Mark Price archive [17759456337](https://github.com/danil0555/gold-bot/actions/runs/51563809549/artifacts/17759456337) verified 10,080/10,080, no gaps; JSON SHA-256 `57dc8fd8b953857f47139ad41f328b6dcea6dbe9ee33b55b8c1178ba3626bccb`. No database import.


### Funding and session evidence collector — implemented 2026-12-24

- Added `capture-funding-schedule.mjs` for bounded settled funding events and current trading schedule. Default plan-only; explicit `--fetch`; max seven days; sequential requests; no retries; strict schema/range/dedup validation; exclusive output; no DB writes.
- Added tests and Collector Validation wiring; manual-only GitHub Actions workflow `gold-funding-schedule-evidence.yml` requires explicit UTC epoch-ms range.
- Critical limitation: BingX tradingSchedule returns a rolling seven-calendar-day window starting 00:00 UTC+08:00, not arbitrary historical dates. Its marketStatus is current only. This cannot reconstruct historic suspensions for Dec 17–24. Missing contract response remains unresolved mapping/eligibility.
- Funding records are historical settled events, but empty response must not be interpreted as zero funding until endpoint support is confirmed.
- No live fetch yet. Next: manually capture bounded funding evidence for the same archive period; separately capture current schedule only as a forward-looking snapshot; inspect symbol eligibility. If endpoint rejects this symbol, resolve exact contract mapping through official contract metadata rather than substituting another symbol.
- Before financial replay, integrate validated historical funding payments and a timestamped historical schedule/status source. Keep schedule snapshot separate from historic truth. No D1 import, Worker/Cron/Pages deployment, paper activation or production changes without explicit approval.

### Live funding/schedule capture — completed 2026-12-24

- Manual workflow run 51566661575 (https://github.com/danil0555/gold-bot/actions/runs/51566661575) SUCCESS. Artifact 17759848520 (https://github.com/danil0555/gold-bot/actions/runs/51566661575/artifacts/17759848520), ZIP SHA-256 0b22fad14181045744e1dc4e9f6300af5a86c020925b1d965ba2f6764b7db8e8.
- Same fixed seven-day interval as Last/Mark M1 archive; funding endpoint returned 42 unique settled events spaced exactly 4h apart, 38 positive / 4 negative, rate min -0.00005, median 0.00005, mean 0.000049, max 0.000157. Events span 2026-12-17 12:00 through 2026-12-24 08:00 UTC.
- Exact contract mapping confirmed by schedule endpoint: NCCOGOLD2USD-USDT, nonCryptoCommodity; current market status open. Returned one REGULAR forward session 2026-12-23 16:00 to 2026-12-30 16:00 UTC (UTC+08:00 schedule timezone). This is not a historical session or suspension record and must not be used to infer Dec 17–24 past market availability.
- Next: verify BingX funding payer/payee sign semantics from official docs; confirm settled funding endpoint completeness/support for this commodity; implement cashflow accounting only with position direction, notional and whether a position was open at each funding timestamp. Do not equate funding rate with an automatic debit for every position.
- Historical trading-hours/suspension evidence remains BLOCKED; obtain an authoritative timestamped historical source or retain this as an explicit replay limitation.
- Earlier Mini App prototype run 51565425618 SUCCESS; read-only API run 51565425546 CANCELLED (not a failure conclusion). Collector Validation 51565425547 SUCCESS on prior exact head; re-run all relevant CI on the latest branch head after documentation changes if needed.
- Main-branch scope under explicit approval: only .github/workflows/gold-funding-schedule-evidence.yml, commits 252b1c8d31a8144d78e9cdb821c1cb18e82b3a4f and 181c86031f977d8cb47b42404056227fa714bc72. PR #337 otherwise remains Draft/open/unmerged.

### Funding cashflow semantics — unresolved blocker (2026-12-24)

Official BingX fee schedule section 1.3.4 explicitly says Global Indices, Forex, Commodities and other non-Crypto markets may have different funding rates for long and short orders. Since NCCOGOLD2USD-USDT is confirmed as nonCryptoCommodity, do NOT infer long/short payer from the generic crypto perpetual sign convention. The 42 fundingRate events are historical observations, but direction-specific cashflow cannot yet be derived. Require contract-specific long/short funding terms or authoritative realized funding settlement records before implementing PnL adjustments. Source: https://bingx.com/pl-pl/support/articles/360027240173-Fee-Schedule.

The sample events are 4h apart, but this is an observed historical cadence only; do not hardcode it as a permanent rule. Use actual event timestamps and preserve gaps. Funding-adjusted financial replay remains BLOCKED until sign/payer semantics and contract-specific rate interpretation are confirmed.

### Funding/contract metadata capture v2 — implemented

- Collector now captures four sequential public endpoints (>=1s spacing): settled historical funding, current schedule, current contract metadata, current premiumIndex funding parameters. Tests and independent workflow validation updated to schema v2.
- Current premiumIndex provides current interval (1/2/4/8h), min/max/current rate, nextFundingTime; contract endpoint provides current status, size, precision, min order, fee and API open/close flags. These values must not be backfilled into historical replay.
- Historical fundingRate endpoint provides one rate per event, not separate long/short rates or realized cashflows. BingX's Fee Schedule says long/short funding values can differ for non-Crypto markets. Do not apply generic crypto sign convention to GOLD/nonCryptoCommodity until contract-specific side semantics or realized settlement evidence is obtained.
- Collector Validation run 51567395976 SUCCESS on head abaf3f46632e516b0c195b901c1a76122a347f4c. API run 51567396002 pending and prototype 51567396039 in progress at last poll.
- To collect live v2 metadata, manually rerun the active main workflow; no dispatch tool available. No database or production path is present.

### Exact-head validation checkpoint for funding metadata v2 — 2026-12-24

Collector Validation [51567533065](https://github.com/danil0555/gold-bot/actions/runs/51567533065) SUCCESS on exact PR head `bb8f95b33ba49d769134cf5b340fecc72cf9f492`. The updated source checks, funding/schedule/contract/premiumIndex regression tests, D1 schema/preflight and manual deployment safety checks all passed. Mini App prototype [51567533063](https://github.com/danil0555/gold-bot/actions/runs/51567533063) remained in progress during browser dependency installation; read-only API [51567533157](https://github.com/danil0555/gold-bot/actions/runs/51567533157) remained pending. These must not be reported as green until terminal statuses are checked.

The manual workflow file on main is active (workflow ID 466709425) and pinned to checkout the isolated feature branch. Its v2 independent validator was updated only within the already-authorized same path; main commit 524e9819c34caa32d2e2d4c600e7515113e8ff03. No other main file was changed. A new live v2 capture has not yet been run; the earlier successful run 51566661575 is v1 and must not be described as containing current premiumIndex or contract metadata.


 
### Funding evidence snapshot-quality gate — 2026-12-24

- v2 live evidence run [51567820166](https://github.com/danil0555/gold-bot/actions/runs/51567820166) SUCCESS; artifact [17760711326](https://github.com/danil0555/gold-bot/actions/runs/51567820166/artifacts/17760711326), archive SHA-256 `dd655dbb5fdd6d95db030b11dbaacb4b6822f4870e02918462d3f8ff0e3aa602`, JSON SHA-256 `1411073feeb8536e1d7759e8d9463471b08be000ad541e6e1a9652d73c5a8bd9`.
- Actual contract snapshot: status 1; contract ID 101773; size 0.0001; quantity precision 4; price precision 2; minimum quantity 0.0006; minimum notional 2 USDT; maker 0.0002; taker 0.0005; API open/close true. `contractMetadata.contract_type` is null; `tradingSchedule.contract.contract_type` is `nonCryptoCommodity`. Do not infer quantity step from `size`.
- Current premiumIndex snapshot: mark/index 3652.22; last funding rate -0.00005; interval 4h; min/max -0.005/+0.005; next funding 2026-12-24 12:00Z; updateTime 08:00Z. Captured 10:41:34Z, so source timestamp age is about 2h41m and exceeds the new 60-second research freshness threshold. Do not use these mark/index/rate values as current live state. Historical settled funding rows remain usable as historical observations, subject to unresolved direction-specific settlement semantics.
- Schedule response: marketStatus open and one REGULAR session covering capture time (Dec 24 08:00Z–Dec 31 08:00Z). Its updateTime is 2026-10-16 16:15:38Z; treat this as schedule configuration update time, not a query heartbeat. Response capture time is the observation timestamp. This is not a historical suspension archive.
- Added `assessSourceTimestamp` and `dataQuality` annotations to funding evidence output: premiumIndex status FRESH/STALE/UNKNOWN/CLOCK_SKEW, age and 60s threshold; schedule capture time/session coverage; contract metadata capture time and explicit absence of source timestamp. Regression tests cover all freshness states and unknown schedule coverage. Workflow validator now asserts these fields.
- Contract constraints and fees remain evidence-only; no replay/engine integration yet. No direction-specific funding cashflows, no quantity-step interpretation, no historical fee/spec backfill.
- No D1 writes/migrations, Worker/Cron/Pages deploy, paper activation, production change, secret change or exchange orders.


 
### Exact-head validation for snapshot-quality gate

- Syntax correction: initial freshness implementation failed Collector Validation because two new limitation strings were unquoted. Corrected in `7a4e0d5753aae92637e2514cba9a3eb2219d3785`.
- Collector Validation [51568814749](https://github.com/danil0555/gold-bot/actions/runs/51568814749) SUCCESS on exact code head `7a4e0d5753aae92637e2514cba9a3eb2219d3785`; all source, funding regression, D1 schema/preflight and deployment safety steps passed.
- Mini App read-only API [51568819986](https://github.com/danil0555/gold-bot/actions/runs/51568819986) SUCCESS on the same head.
- Mini App prototype [51568820081](https://github.com/danil0555/gold-bot/actions/runs/51568820081) was still installing Chromium/WebKit at last check. Browser CI remains pending.
- Earlier failed Collector run [51568735293](https://github.com/danil0555/gold-bot/actions/runs/51568735293) is retained as a syntax-correction failure, not hidden. No deployment, DB, paper engine, production or exchange action.


 
### Historical funding event annotations in replay

- [x] Strictly validate historical GOLD funding event rows and reject duplicates/malformed values.
- [x] Attach events strictly inside open-position intervals to replay trades as observations.
- [x] Mark events exactly at entry/exit/window-end as boundary-ambiguous; do not assume settlement boundary semantics.
- [x] Keep funding cashflow blocked; no LONG/SHORT payer inference, PnL or balance mutation.
- [ ] Integrate validated funding events into normalized holdout export/CLI with explicit provenance and range reconciliation.
- [ ] Obtain authoritative GOLD-specific direction-dependent settlement calculation or exchange settlement records before calculating cashflows.

Validation: Collector Validation [51569418662](https://github.com/danil0555/gold-bot/actions/runs/51569418662) SUCCESS on exact code head `1cddd4d1f5159d26d723f1a208bd66fb765ad219`. Earlier failed runs 51569281328 and 51569354110 identified, respectively, a missing function parameter and a literal escaped newline in the test; both were corrected before the successful run. Browser validation [51569418809](https://github.com/danil0555/gold-bot/actions/runs/51569418809) was still in progress at last poll.


 
### Funding-aware chronological holdout v7

- [x] Accept optional complete v2 funding evidence bundle in normalized holdout input.
- [x] Validate symbol/schema/range/count/records/duplicates and full decision-window coverage.
- [x] Split event observations by holdout boundary and pass each list into its independent replay.
- [x] Include evidence manifest and per-split funding research summary in report v7; CLI provenance hashes the full input bytes.
- [x] Keep funding cashflows blocked and balances unchanged.
- [ ] Re-run exact-head CI after report-version v7 update.
- [ ] Obtain authoritative direction-specific GOLD settlement semantics or realized settlement records before calculating cashflows.


- [x] Exact-head Collector Validation after v7 version update: [51570200200](https://github.com/danil0555/gold-bot/actions/runs/51570200200) SUCCESS on `e2932ce1b1a69795aad271aef93e4fd64796b77b`.
- [ ] Browser validation run [51570200226](https://github.com/danil0555/gold-bot/actions/runs/51570200226) was still in Chromium/WebKit installation at last poll.


 
### Mark Price-aware chronological holdout v8

- [x] Accept optional complete Mark M1 candidate v1 in normalized holdout input.
- [x] Strictly validate metadata, half-open range, full consecutive minute grid, missing list, OHLC and duplicate timestamps.
- [x] Split Mark observations at the development/holdout boundary and align separate reference-price candles to open-position intervals.
- [x] Report Mark TP/SL reference-level touches without treating them as executable fills or exits.
- [x] Keep Mark Price liquidation unmodeled; no margin tiers/fees/dual-price liquidation assumptions or PnL/balance mutations.
- [x] Advance report schema to v8; tests cover evidence, split and CLI.
- [ ] Exact-head Collector Validation and Mini App browser validation for v8.
- [ ] Obtain timestamped historical leverage/initial-margin/maintenance-margin tiers and maintenance amounts, liquidation/closing fees, plus authoritative dual-price trigger behavior before any liquidation simulation.


- [x] Exact-code Collector Validation: [51570791191](https://github.com/danil0555/gold-bot/actions/runs/51570791191) SUCCESS on `6b71d3bb53f672d096c706a25ac21a841a5139a3`.
- [ ] Mini App browser validation: [51570791184](https://github.com/danil0555/gold-bot/actions/runs/51570791184) was still installing Chromium/WebKit at last poll.


 
- [x] Exact-code Mini App prototype validation: [51570797381](https://github.com/danil0555/gold-bot/actions/runs/51570797381) SUCCESS on `6b71d3bb53f672d096c706a25ac21a841a5139a3`; Chromium/mobile WebKit and static/API/security checks passed; deployed proxy live smoke skipped.
- [x] Read-only API validation: [51570797366](https://github.com/danil0555/gold-bot/actions/runs/51570797366) SUCCESS.
- [ ] Obtain timestamped GOLD maintenance-margin tiers and maintenance amounts. Current BingX GOLD notice effective 2026-01-18 describes formula but not numeric tier rows; documented API `/openApi/swap/v1/maintMarginRatio` returns tier array under HMAC-authenticated API reference and has no historical archive. No credentials/API calls used.
- [ ] Reconstruct historical tier schedule boundaries and existing-position grandfathering; do not apply current schedule retroactively.


- [x] Recheck Mark candidate generation timestamp against its full range end; reject stale metadata.
- [x] Collector Validation [51571094424](https://github.com/danil0555/gold-bot/actions/runs/51571094424) SUCCESS on exact code SHA `a695173dc81785a686ddf864d024b312467172a4`.
- [ ] Latest Mini App prototype [51571095509](https://github.com/danil0555/gold-bot/actions/runs/51571095509) still running browser installation at last poll; previous shell validation 51570797381 passed.


 
### Effective-dated GOLD maintenance-margin tiers

- [x] Confirmed second GOLD margin-rule change effective 2026-05-19 (UTC+1); existing positions retain their prior rate, new positions use latest schedule.
- [x] Confirmed `/openApi/swap/v1/maintMarginRatio` is in the HMAC-authenticated Swap Trade API (timestamp + API key + signature); response docs expose only a `tiers` array, without tier field schema or historical version archive.
- [x] Confirmed linked old-tier web page does not expose numeric GOLD tier rows in fetched page content.
- [ ] Obtain verified numeric GOLD tier table(s), including notional bounds, MMR, maintenance amount, contract identifier and effective timestamps, for each schedule version (at minimum Jan and May 2026, plus later changes).
- [ ] Bind each virtual position to the tier version effective at its entry; do not retroactively apply current tiers to existing positions.
- [ ] Keep liquidation simulation BLOCKED until tiers, fees, initial margin and dual-price trigger rules are evidenced.


- [x] Document effective-dated tier-version requirements and the authenticated API limitation in `miniapp/gold-collector/README.md`.


### Scope controls for later BingX risk notices

- [x] Search official BingX material for later GOLD(XAU) maintenance-margin changes after 2026-05-19; no later notice naming exact contract `NCCOGOLD2USD-USDT` was verified in this bounded search (not proof of no platform-side changes).
- [x] Record 2026-09-30 TradFi risk-control notice as temporary session/leverage restrictions, not as a numeric historical maintenance-margin tier table.
- [x] Separate PAXG(GOLD), XAUT(GOLD), and XAUINR/XAUJPY/XAUCHF notices from `NCCOGOLD2USD-USDT`; do not transfer their funding schedules, margin tiers or fee rules.
- [ ] Obtain the numeric effective-dated GOLD(XAU) tier tables and exact contract mapping for every applicable version, including grandfathering at position entry.
- [ ] Obtain authoritative contract-specific historical temporary leverage/initial-margin restrictions and any applicable fee changes before execution or liquidation simulation.

Sources:
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingx.com/en/support/articles/17555168725519
- https://bingxservice.zendesk.com/hc/en-001/articles/17552475080079-BingX-Adjusts-XAUT-GOLD-Funding-Rate-Settlement-Frequency-Standard-Futures



### Commodity Perpetual session-close margin uplift

- [x] Find official Commodity Perpetual Futures rule: maintenance margin rate increases by 2.5% five minutes before market close and affects existing positions; published example is 1.000% → 1.025% (multiply current rate by 1.025).
- [x] Record that funding deductions may continue during non-trading sessions while opening/closing orders are unavailable.
- [x] Record removal of GOLD/SILVER first-five-minutes 20x TP cap effective 2026-01-16.
- [ ] Verify authoritative mapping of product page GOLD(XAU)USDT to API `NCCOGOLD2USD-USDT` / contract_id `101773` before applying this rule in replay.
- [ ] Obtain historical market close/session boundaries and apply the 1.025 MMR multiplier for the five-minute pre-close window to existing positions, while separately binding each position to its base tier version at entry.
- [ ] Test overlap of base-tier changes, session-close uplift, funding deductions, fees and dual-price liquidation; do not activate liquidation until all inputs are evidenced.

Source: https://bingx.com/support/articles/14044674770447


## 2026-12-24 contract identity follow-up

- [x] Record the official chain: 2026-01-13 margin notice names `NCCOGOLD2USDUSDT`; 2026-02-09 rename notice changes displayed GOLD to GOLD(XAU) without changing the traded instrument; current official trading page is GOLD(XAU)USDT; public contracts capture reports API symbol `NCCOGOLD2USD-USDT`, asset `NCCOGOLD2USD`, contract_id `101773`.
- [x] Classify the name/API-symbol relationship HIGH-CONFIDENCE, but keep the exact public page-to-contract_id link NOT_DIRECTLY_CROSS_LINKED because no public source fetched so far contains both page name and contract_id together.
- [x] Record Commodity Perpetual constraints: no open/close/new/modified orders during non-trading sessions; funding may continue; MMR ×1.025 during the five minutes before close, affecting existing positions; dynamic max leverage for new positions before close; GOLD/SILVER initial 20x TP cap removed 2026-01-16.
- [x] Record conflicting funding descriptions: generic Commodity FAQ sign convention vs Fee Schedule non-crypto exception permitting different LONG/SHORT rates. Direction-specific funding cashflows remain BLOCKED pending GOLD-specific settlement semantics or realized records.
- [ ] Obtain numerical effective-dated GOLD MMR tiers and maintenance amounts; authenticated endpoint remains intentionally uncalled.
- [ ] Obtain historical trading sessions/closures/suspensions and time-varying leverage/fee rules.
- [ ] Establish a direct authoritative page-to-contract_id join before applying product-specific rule snapshots to contract_id 101773 in executable risk simulation.
- [ ] Keep liquidation NOT_SIMULATED until all above, initial margin, close fees and dual-price trigger conditions are represented and tested.

Evidence links: https://bingxservice.zendesk.com/hc/fa/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13 ; https://bingx.com/ru/support/articles/15132815911951 ; https://bingx.com/en/tradfi/perpetual/GOLD(XAU)-USDT ; https://bingx.com/en/support/articles/14044674770447 ; https://bingx.com/en/support/articles/360027240173


### GOLD(XAU) 24/7 schedule qualification — 2026-12-24 follow-up

The updated BingX TradFi FAQ (displayed as updated 2026-08-03; article note says updated 2026-04-01) explicitly lists GOLD (XAU) among instruments enabled for 24/7 trading, while warning that temporary suspensions can still occur due to unstable market data sources or holidays. It directs users to Info → Trading hours for the latest schedule. This is stronger and more product-specific than generic commodity-futures descriptions of weekly market hours. Do not assign a routine weekly closure to GOLD(XAU) by analogy with other commodities; model it as 24/7 with possible exceptional, time-bounded suspensions unless a historical schedule proves otherwise.

The same FAQ describes TradFi funding as settled every 4–8 hours and gives the usual positive-long-pays / negative-short-pays convention. However, the separate Fee Schedule non-crypto section says long/short funding values may differ for commodities. Preserve this source conflict: the generic FAQ does not by itself establish the actual historical LONG/SHORT cashflow for this exact contract. Use observed settled event timestamps; do not hardcode a cadence or infer amounts/direction until GOLD-specific terms or realized settlement records resolve the discrepancy.

The FAQ also describes time-dependent restrictions near weekly market boundaries and event-driven leverage reductions for new positions. Because GOLD(XAU) is listed as 24/7, do not assume those weekly close windows occur for this product. They may matter only during an actual exceptional suspension/market-close event if BingX applies the commodity rule there; historical trigger timestamps and contract-specific applicability are not yet available. The five-minute pre-close ×1.025 MMR rule remains a conditional rule, not a continuously active uplift.

Source: https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs


### Maintenance-margin archive endpoint follow-up — 2026-12-24

Rechecked both official maintenance-margin announcements and followed their “previous values” links. The Jan 13 announcement explicitly names `NCCOGOLD2USDUSDT`; the May 19 announcement names `GOLD(XAU)`. Both state that existing positions retain their prior MMR schedule and only new positions in a symbol with no current open position take the updated schedule. Both describe the USDⓢ-M formula `notional × MMR − maintenance amount` and say the numeric maintenance amount is published on the maintenance-margin rules page.

The “previous values” links on both announcements currently resolve/redirect to the generic old-maintenance-margin page for `BTC-USDT`, not a GOLD-specific page. The fetched page text contains no GOLD tier table. This is now a reproducible official-link failure, not merely a failed search. Do not copy BTC tier values or use the generic CFD XAUUSD margin example as a substitute: that is a different product (CFD, not NCCOGOLD2USD-USDT Perpetual).

The 2026-08-03 updated TradFi FAQ explicitly lists GOLD(XAU) as 24/7, while warning that temporary suspensions may still occur. It says TradFi funding is settled every 4–8 hours and gives the generic positive-long-pays/negative-short-pays convention. Preserve the previously documented conflict with the separate Fee Schedule non-crypto clause that long/short funding values may differ for commodities. Therefore: use observed event timestamps; do not hardcode a 4h schedule or calculate directional funding cashflows from a single scalar rate until the exact contract settlement semantics are resolved.

The FAQ also describes generic pre-close restrictions for instruments with weekly sessions, but GOLD(XAU) is explicitly 24/7. Do not schedule routine weekly close windows for GOLD. Exceptional suspension/closure periods may still occur; only apply close-window MMR uplift or trading restrictions when an actual timestamped GOLD suspension/session boundary is evidenced. The separate 2026-09-30 TradFi risk-control notice gives temporary leverage limits for new positions (including GOLD XAU) in affected periods, but it does not provide historical event timestamps or the MMR tier table. It must not be used as a permanent leverage setting.

Additional negative finding: official generic CFD XAUUSD margin examples/tier values are explicitly CFD product data, denominated in USDx and with a different execution/margin model. They are not applicable to this USDⓢ-M Perpetual contract and must not enter replay.

Remaining hard blockers: (1) numeric GOLD effective-dated MMR tiers and maintenance amounts; (2) direct contract/page identity evidence for contract_id 101773; (3) timestamped exceptional suspension history and dynamic leverage events; (4) contract-specific long/short funding settlement semantics. Authenticated `maintMarginRatio` remains intentionally uncalled and no API credentials were accessed. Liquidation remains NOT_SIMULATED.

Official sources checked:
- https://bingxservice.zendesk.com/hc/nl/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingxservice.zendesk.com/hc/nl/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19
- https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingxservice.zendesk.com/hc/en-001/articles/17088838065807-CFD-Margin-Calculation


### 2026-12-24 — additional GOLD risk-control gates

- [x] Record official 2026-09-30 TradFi risk-control notice: temporary session-boundary restrictions and dynamic leverage reductions apply to new positions; existing positions are unaffected.
- [x] Record source inconsistency: the notice lists GOLD(XAU) at both 200x and 50x in separate temporary-leverage tables. Neither number is a reliable default or historical parameter; activation timestamps are absent.
- [x] Confirm the current GOLD(XAU)-USDT trading page describes a dual-price liquidation trigger requiring both Last Price and Mark Price to reach the liquidation line.
- [ ] Obtain authoritative, effective-dated GOLD MMR tier rows and maintenance amounts. Public API reference lists a `tiers` array but does not document its inner schema; authenticated endpoint remains intentionally uncalled.
- [ ] Obtain historical timestamps for exceptional suspensions and temporary leverage/session restrictions.
- [ ] Implement/test dual-price liquidation trigger together with tiered maintenance margin, remaining margin and closing fees before any liquidation simulation.

Do not infer liquidation from a Mark-only or Last-only touch. Existing replay Mark annotations are reference diagnostics only. Sources: https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX ; https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT ; https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-trade/api-reference.md


### 2026-12-24 — correction to leverage evidence classification

- [x] Correct interpretation of BingX 2026-09-30 risk-control notice: 200x is a pre-close temporary limit; 50x is a separate macroeconomic-event temporary limit. Both affect new positions only and lack historical activation timestamps. They are separate conditional event classes, not conflicting values for one scenario.
- [x] Record that 2026-03-02 `XAUT(GOLD)USDT` leverage notice is not proven to identify `GOLD(XAU)` / contract_id 101773. Do not join by name similarity.
- [x] Confirm 2026-03-26/27 notice explicitly includes `GOLD(XAU)` in 24/7 support, subject to temporary external-feed/holiday suspensions.
- [ ] Obtain event timestamps and actual effective leverage/position limits from authoritative historical records before using conditional risk controls in replay.

Sources: https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX ; https://bingxservice.zendesk.com/hc/en-001/articles/15334157632655-BingX-Will-Update-the-Tiered-Leverage-Limit-for-Some-Perpetual-Futures-Trading-Pairs ; https://bingxservice.zendesk.com/hc/en-001/articles/15593776879887-BingX-Supports-24-7-Trading-of-TradFi-Instruments-Including-Gold-and-Crude-Oil


### 2026-12-24 — MMR public-source audit checkpoint

- [x] Recheck public BingX MMR notices in multiple language locales and generic leverage/margin documentation; no numeric GOLD tier thresholds, MMR rates or maintenance amounts found.
- [x] Reject generic TradFi FAQ “up to 500x” as a product-wide GOLD parameter; the same FAQ states actual leverage depends on position size and margin tier.
- [x] Reject third-party DeFiLlama snapshot as MMR evidence; its Trading Parameters omit max leverage and tier values.
- [ ] Obtain authoritative numerical effective-dated GOLD MMR tiers/maintenance amounts via a genuinely public source or a user-visible manual contract-info export (current snapshot only; historical archive still required).

Liquidation stays `NOT_SIMULATED`.


### 2026-12-24 — public trading-page inspection

- [x] Inspect unauthenticated GOLD(XAU)-USDT Perpetual page for visible margin parameters.
- [x] Confirm public page states the dual Last Price + Mark Price liquidation trigger.
- [x] Record that indexed page content returns placeholders for price/funding and 0X leverage rather than a usable tier schedule; do not treat placeholders as actual values.
- [ ] Obtain effective-dated numerical GOLD MMR tiers, notional breakpoints and maintenance amounts from a verified contract-specific source.

No new financial parameters are available from the public page. Liquidation remains NOT_SIMULATED.
Source: https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT


### 2026-12-24 — MMR table access boundary

- [x] Follow the official GOLD(XAU) “previous values” link; it resolves to the BTC-USDT old-maintenance-margin route, not a GOLD tier archive.
- [x] Inspect the official public `swap-maintenance-margin` route; static response contains no rendered tier rows.
- [x] Verify BingX's official margin terms say detailed leverage/margin and funding-history tables require login.
- [ ] Obtain a current GOLD contract tier snapshot through a user-visible interface export if the user chooses to provide one; do not request credentials or API keys.
- [ ] Obtain historical effective-dated tier versions independently; a current screenshot/export is insufficient for historical replay.

No numerical parameters were added. Liquidation remains NOT_SIMULATED. Sources: https://bingx.com/en/support/articles/360045900114-perpetualfuturesbingxmargintradingterms ; https://bingx.com/en/tradeInfo/swap-trade-info?type=swap-maintenance-margin ; https://bingx.com/en/tradeInfo/perpetual/old-maintenance-margin-ratio/BTC-USDT


## 2026-12-24 — GOLD contract unit correction verified in local tests

- BingX GOLD public contract snapshot: `size=0.0001`, `tradeMinQuantity=0.0006`; public trade `price × qty` agrees with `quoteQty` to cent rounding. For this linear USDT-M symbol, treat quantity as coin units and use `contract_size=1.0` in notional/fees/PnL. Preserve the raw exchange metadata as `exchange_size`.
- Migration `0006_normalize_coin_quantity_contract_size.sql` adds `exchange_size` to `contract_specs` and `contract_specs_history`, preserving raw old values and normalizing metadata multiplier to 1.0.
- Exact-head tests all passed on `cb784a2ded0602b39f849fcf4fa8785bc0ecc451`: Collector [51638329190](https://github.com/danil0555/gold-bot/actions/runs/51638329190), read-only API [51638329057](https://github.com/danil0555/gold-bot/actions/runs/51638329057), Mini App prototype [51638329133](https://github.com/danil0555/gold-bot/actions/runs/51638329133). Cloudflare Preview build UUID `58c0aacc-8191-4e3e-a775-7ed99e2e54ab` also SUCCESS.
- These tests use local SQLite fixtures; they do not prove the actual remote D1 schema or rows. Migration 0006 and earlier migrations have NOT been applied remotely.
- Next: add a separate user-owned Cloudflare API token with D1 Read only, then run bounded read-only export and audit. Do not request D1 Edit until a separate Preview staging DB is genuinely needed. Do not run any remote migration or enable paper mode; Production remains untouched.


## 2026-12-24 — read-only D1 schema inventory implementation

The next safe step is now prepared in code. `scripts/d1_readonly_schema_audit.py` calls only Cloudflare's D1 `/query` endpoint with a fixed SELECT from `sqlite_master`; it verifies `rows_written=0`, suppresses the token, and emits a bounded schema artifact. The new workflow is `.github/workflows/gold-d1-read-only-schema-audit.yml`, gated by a one-time sentinel push and secret `CLOUDFLARE_D1_READ_TOKEN`. Tests and workflow safety checks run in collector CI [51639718556](https://github.com/danil0555/gold-bot/actions/runs/51639718556) SUCCESS.

Cloudflare docs: `D1 Read` is accepted for the D1 `/query` endpoint; the database `/export` endpoint requires `D1 Write`, so export endpoint is deliberately not used. Create a separate user-owned token with exactly Account > D1 Read, no D1 Write, and add as GitHub Actions secret `CLOUDFLARE_D1_READ_TOKEN`. Keep existing Preview token unchanged. No remote D1 query has yet run; no migration has been applied.
