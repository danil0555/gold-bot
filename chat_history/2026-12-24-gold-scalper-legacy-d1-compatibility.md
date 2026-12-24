# GOLD SCALPER — legacy D1 collector compatibility

Date: 2026-12-24
Branch: feature/gold-scalper-module

## User-provided live D1 evidence
The user's read-only aggregate query returned:
- `error`: 807 runs, 0 candles, 0 quotes, 89 rate-limit errors, latest completion 1798100988339.
- `success`: 336 runs, 16,254 candles, 336 quotes, latest completion 1798057127543.

The user's read-only error grouping returned:
- 665: `D1_ERROR: table collection_runs has no column named contract_specs_seen`.
- 53: explicit BingX `100410` response from `/openApi/swap/v3/quote/klines`.
- 37: `bingx_code_100410` without full endpoint text.
- 34: `bingx_endpoint_cooldown` skips for the klines endpoint.
- 11: `invalid_or_stale_book_ticker`.
- 5: `D1_ERROR: no such table: contract_specs`.
- 3: `incomplete_or_gapped_candles_5m`.

This confirms multiple independent causes. The dominant 665 errors are the old D1 schema missing the new metadata counter; rate limiting is a separate issue. The 5 missing contract_specs table errors are consistent with the optional contract metadata table not existing before migration 0003.

## Code change
- `src/index.js` now reads `PRAGMA table_info(collection_runs)` using a table-name allowlist guard.
- Successful collection INSERT now builds its column/value list from the actual columns present. It requires the base 0001+0002 columns (`run_id`, `started_at`, `completed_at`, `status`, `candles_seen`, `quotes_seen`, `error`) and writes `contract_specs_seen` and `contract_specs_history_seen` only when available.
- The scheduled `decision_at` UPDATE is conditional on that column existing. Thus the observed 0001+0002 schema no longer causes a follow-up error after a successful collection, while upgraded schemas still receive the new metadata and decision timestamp.
- Existing optional `contract_specs` and `contract_specs_history` table checks remain in place.
- No D1 migration, Worker deployment, secret change, paper-engine activation, Pages publication or exchange order was performed.

## Tests and CI
- Added test coverage for legacy column detection, absence of optional metadata fields, presence of the required error column, and rejection of an unsafe table identifier.
- Exact test/code SHA: `e8243279a1c10630d9be07fd651d38f23d04d467`.
- Collector Validation run [51546336377](https://github.com/danil0555/gold-bot/actions/runs/51546336377): SUCCESS. `Validate collector source`, `Validate D1 migrations and persistent paper ledger`, and `Validate manual deployment workflow syntax and safety gates` all passed.
- Worker Deployment run [51546336405](https://github.com/danil0555/gold-bot/actions/runs/51546336405): SKIPPED.
- Mini App Validation run [51546336429](https://github.com/danil0555/gold-bot/actions/runs/51546336429) and Preview artifact run [51546336440](https://github.com/danil0555/gold-bot/actions/runs/51546336440) were pending at the last inspection; do not claim their outcomes until rechecked.

## BingX 100410 interpretation
- Current BingX API documentation describes `100410` as a rate-limit block with a five-minute cooldown. The official support FAQ recommends reducing/pausing requests, checking endpoint-specific quotas, and using queues, caching and WebSocket where appropriate.
- The precise quota dimension and root cause of this collector's klines responses remain unverified. A five-minute cooldown is defensive handling, not a root-cause fix.
- No change was made to the Cron frequency or request strategy in this pass; do not speculate that the 1-minute schedule alone explains the block.

## Next steps
1. Recheck Mini App Validation and Preview artifact Actions.
2. Add a mocked scheduled-collection integration test if code review finds the schema helper test insufficient.
3. Review the endpoint-specific request cadence and BingX rate-limit headers/messages before changing the collection architecture.
4. Keep remote D1 migrations, Worker deployment, history-export token configuration and paper engine activation blocked pending separate explicit approval.
5. Obtain an immutable read-only export of actual candle/quote rows and run data-quality/replay analysis only after safe export path is available.


## Follow-up scheduled-handler integration coverage
- Added a mocked end-to-end scheduled collection test on the legacy D1 schema in `miniapp/gold-collector/test.mjs` (commit `0ba0cab69f34fdfef98338658ad8712a0c2b91d7`). The test mocks the four public BingX data stages (contracts, trading schedule, M1/M5 klines, book ticker) and a D1 binding with only the base 0001+0002 `collection_runs` columns.
- It asserts that scheduled collection writes a success run using only existing columns, persists the quote, omits the absent contract metadata counters, and skips the `decision_at` update when that column is missing. Paper engine is explicitly false.
- No exact-head Actions run was returned for commit `0ba0cab69f34fdfef98338658ad8712a0c2b91d7` at the checkpoint. Prior Collector Validation `51546336377` and Mini App Validation `51546336429` are SUCCESS on the earlier code/test commit `e8243279a1c10630d9be07fd651d38f23d04d467`; they do not validate this new integration test.
- Mini App Validation 51546336429 completed SUCCESS across Chromium, mobile WebKit, Worker syntax, live read-only market proxy smoke test and static/API/security checks. Preview artifact run 51546336440 still had no job result at checkpoint. Worker deployment 51546336405 remained SKIPPED.
- No remote D1 migration, Worker deployment, secret change, paper activation, Pages publication or exchange order was performed.


## Exact-head scheduled integration test validation — 2026-12-24
- The first scheduled-handler integration test run exposed an incomplete D1 mock: its bound statement lacked `.run()`. Collector Validation run 51546544397 failed at the test harness (`TypeError ... bind(...).run is not a function`), not at production Worker code.
- Added the missing bound-statement `.run()` mock in test commit `8ec420a21072f3647c69ef3aaee516330d8e8629`.
- Exact-head Collector Validation run [51546723111](https://github.com/danil0555/gold-bot/actions/runs/51546723111): all three substantive steps completed SUCCESS — collector source/tests, D1 migration/paper ledger validation, and manual deployment workflow safety validation. This validates the legacy-schema scheduled handler integration test.
- Exact-head Preview artifact run [51546723106](https://github.com/danil0555/gold-bot/actions/runs/51546723106): SUCCESS; static artifact built and uploaded, not published.
- Exact-head Mini App Validation run [51546723057](https://github.com/danil0555/gold-bot/actions/runs/51546723057) was still in progress at this checkpoint; recheck before recording its conclusion.
- Worker Deployment run [51546723069](https://github.com/danil0555/gold-bot/actions/runs/51546723069): SKIPPED.

## BingX 100410 official interpretation update
- Current BingX API docs specify a fixed 300-second block on the affected endpoint after its rate limit is exceeded; documented windows are UID 1 second and IP 10 seconds, with endpoint isolation and no timer extension from retries during cooldown.
- BingX support FAQ describes 100410 as too many invalid requests in a short time and advises correcting invalid requests, checking endpoint/UID/IP quota dimensions, and reducing duplicate requests through queueing, caching and applicable WebSocket subscriptions.
- The observed klines error text in D1 is generic `Too many requests, please retry later`; current stored rows do not establish which quota dimension or invalid-request condition triggered the block. The one-minute Cron interval alone is not proven to be the cause.
- No BingX request architecture or Cron change was made pending better evidence. No private API, API keys, exchange orders or account data are involved.


## Final Mini App validation result — 2026-12-24
- Exact-head Mini App Validation [51546723057](https://github.com/danil0555/gold-bot/actions/runs/51546723057) completed SUCCESS. Chromium and mobile WebKit browser suites passed; frontend/Worker JS syntax passed; deployed read-only market proxy smoke test passed; static assets, API contract and security boundary checks passed.
- Collector Validation [51546723111](https://github.com/danil0555/gold-bot/actions/runs/51546723111) completed SUCCESS, including the legacy-schema scheduled integration test.
- Preview artifact [51546723106](https://github.com/danil0555/gold-bot/actions/runs/51546723106) completed SUCCESS; artifact build/upload only, no publication.
- Guarded Worker Deployment [51546723069](https://github.com/danil0555/gold-bot/actions/runs/51546723069) was SKIPPED. These checks do not prove the collector Worker is deployed or currently collecting.
- Next major evidence blocker remains a preserved export of actual D1 rows. Current remote schema 0001+0002 cannot support the complete decision-time/contract-history holdout pipeline; raw export may still support limited integrity diagnostics, with provenance limitations explicitly reported.


## BingX request-path inspection — 2026-12-24
- Inspected the current feature-branch collector source and Wrangler schedule. One scheduled collection attempts five serial public API requests: contract metadata, trading schedule, M1 klines, M5 klines, and bookTicker. The two klines calls target the same endpoint path with different interval parameters.
- The client has an in-isolate endpoint cooldown and recognizes BingX code 100410; the scheduled collector additionally persists the failure in `collection_runs` and checks recent persisted 100410 failures before starting a new collection. The persisted guard is a fixed five-minute pause and only recognizes the current `bingx_code_100410:` error prefix.
- Wrangler cron is every minute. This confirms request shape/cadence in source, not actual deployed invocation count, BingX quota dimension, or current Worker health. The historical error rows cannot identify whether UID, IP, endpoint quota, invalid-request frequency, or overlapping invocations caused the original blocks.
- No speculative Cron change, endpoint substitution, request parallelization, D1 migration, Worker deployment, secret change, or production action was made. Next evidence step is a preserved read-only export of actual D1 rows; the existing 0001+0002 schema cannot provide run-to-row provenance or contract-spec history needed for a full holdout replay.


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


## 2026-12-24 — PR #337 browser validation and backfill hardening

- Rechecked the PR after the previous checkpoint. The latest completed validation set on the then-current PR head passed: Collector Validation [51551155087](https://github.com/danil0555/gold-bot/actions/runs/51551155087) SUCCESS; Mini App read-only API [51551154925](https://github.com/danil0555/gold-bot/actions/runs/51551154925) SUCCESS; Mini App prototype [51551155104](https://github.com/danil0555/gold-bot/actions/runs/51551155104) SUCCESS for Chromium, mobile WebKit, JS syntax and static/API/security checks. The prototype run's live read-only market-proxy smoke step was SKIPPED, so it is not evidence of a fresh proxy check.
- Cloudflare's PR integration comment reported its Worker preview build for commit `b3f6936` as Failed / Not deployed. This is separate from GitHub Actions; it did not deploy the Worker. No production deployment was performed.
- Offline code review found two test-coverage gaps in the isolated backfill CLI: unknown flags carrying values were silently ignored, and the 1.5-second inter-page request-start spacing was not directly asserted by a multi-page test.
- Hardened `parseArgs` to reject unknown flags, reject duplicate value flags, and require `--help` to be used alone. Added tests for those cases.
- Added a 302-bar mocked pagination test that verifies 300+2 page sizing and at least 1,500 ms between request starts. No network request was used by these tests.
- Code commit: `f49f7198683806bc78310398e2c109ec71b56ceb`; test commit / current code-test head: `1c50c71973cc2e11ab44a5d973728fc01cdc6960`.
- Exact-head CI for `1c50c719...` has started: Collector Validation [51551771293](https://github.com/danil0555/gold-bot/actions/runs/51551771293) was executing its final checkout cleanup after all substantive validation steps passed; Mini App read-only API [51551771363](https://github.com/danil0555/gold-bot/actions/runs/51551771363) was queued; Mini App prototype [51551771292](https://github.com/danil0555/gold-bot/actions/runs/51551771292) was still running. These are pending until their final conclusions are checked.
- PR #337 remains Draft, open and unmerged. No BingX live fetch, D1 import, Worker/Cron/Pages deployment, secret change, paper activation, production bot change or exchange order occurred. The candidate still has no quote/mark-price/contract/collection-run provenance and is not approved for D1 import.
- Next: verify all exact-head Actions; continue static review. Do not run `--fetch` until the user supplies a bounded historical period, and do not import the candidate into D1.


### Exact-head Collector/API checks — 2026-12-24

- On code/test head `1c50c71973cc2e11ab44a5d973728fc01cdc6960`, Collector Validation [51551771293](https://github.com/danil0555/gold-bot/actions/runs/51551771293) completed SUCCESS; all substantive collector, migration/ledger and deployment-safety validation steps passed.
- On the same head, Mini App read-only API validation [51551771363](https://github.com/danil0555/gold-bot/actions/runs/51551771363) completed SUCCESS, including JS syntax and read-only Worker tests.
- Mini App prototype validation [51551771292](https://github.com/danil0555/gold-bot/actions/runs/51551771292) remained IN_PROGRESS at the last check while installing Chromium/WebKit; browser and static checks must still be confirmed.
- The documentation/index commits advanced PR head to `f1e4c535bdd1fa8bcae69bc6bfe7fab33fa5bdc4`; they do not change the tested source files. PR #337 remains Draft/unmerged.


### Final PR-head CI confirmation — 2026-12-24

The documentation-only updates advanced the PR head to `209efcad8960d142d8a719aadfc0e4a859a1b3dc`. All three validation workflows ran against this exact PR head and completed successfully:
- Collector Validation [51551949313](https://github.com/danil0555/gold-bot/actions/runs/51551949313) SUCCESS; source, migrations/schema tests and manual-deployment safety gates passed.
- Mini App read-only API [51551949356](https://github.com/danil0555/gold-bot/actions/runs/51551949356) SUCCESS; syntax and read-only Worker tests passed.
- Mini App prototype [51551949236](https://github.com/danil0555/gold-bot/actions/runs/51551949236) SUCCESS; Chromium, mobile WebKit, JS syntax and static/API/security checks passed. Its live deployed market-proxy smoke step was SKIPPED.
- Cloudflare Git integration separately reported Worker `gold-scalper-shadow-collector` build Failed / Not deployed for the same commit. This is not a GitHub Actions failure and no deployment occurred. The PR changes only the backfill utility, its tests, validation workflow and documentation; no Worker source/config is changed in this PR. Cloudflare build logs are behind the account dashboard, and the precise cause is not available from the GitHub comment alone.
- PR #337 remains Draft, open and unmerged. Code/test head remains `1c50c71973cc2e11ab44a5d973728fc01cdc6960`; final docs/PR head is `209efcad8960d142d8a719aadfc0e4a859a1b3dc`.
- No live BingX fetch, D1 import/migration, Worker/Cron/Pages deployment, secret change, paper activation, production bot change or exchange order was performed.


### Additional strict numeric-field validation — 2026-12-24

- Continued static review found JavaScript numeric coercion would treat a null or blank volume field as zero. For exchange OHLCV data, silently accepting a missing volume is unsafe even though zero volume itself is valid.
- Updated `validateCandle` to reject null, undefined and blank numeric fields before conversion; finite numeric strings remain accepted for BingX payload compatibility.
- Added regression tests for null and whitespace-only volume. No live network request was used.
- Code commit: `cea5a96b3af0ee3bb5c15a5d309ef228aae2951c`; test commit/current code-test head: `3f27e05ec832a580cb6152c8c3c85c085a5cddfa`.
- At the time of this note, no Actions runs or commit status checks had yet appeared for the new head. The previous PR head `209efcad8960d142d8a719aadfc0e4a859a1b3dc` had all three validations green (Collector, read-only API, browser prototype); that result does not validate this latest numeric-field change.
- PR remains Draft/unmerged. No BingX fetch, D1 write/migration, Worker/Cron/Pages deployment, secret change, paper activation, production change or exchange order.


### Updated Actions conclusions for numeric-field hardening — 2026-12-24

- Collector Validation [51552693737](https://github.com/danil0555/gold-bot/actions/runs/51552693737) completed SUCCESS on the current code/test head `3f27e05ec832a580cb6152c8c3c85c085a5cddfa`. Its source-validation step ran `node --check` and `test-backfill-m1.mjs`, including null/blank volume regressions; schema and deployment-safety checks also passed.
- Mini App read-only API [51552693854](https://github.com/danil0555/gold-bot/actions/runs/51552693854) completed SUCCESS.
- Mini App prototype [51552693772](https://github.com/danil0555/gold-bot/actions/runs/51552693772) was still installing Chromium/WebKit at last check; browser steps remain pending.
- PR #337 remains Draft/unmerged. Latest docs-only PR head at this checkpoint: `9bec32790d5673f33141191cc550af05015d7d9e`; source/test head is `3f27e05ec832a580cb6152c8c3c85c085a5cddfa`.


## 2026-12-24 — 24-hour M1 backfill window approved; live fetch blocked by runtime networking

- User explicitly approved a bounded 24-hour historical M1 check.
- Frozen UTC interval: `from=1798017360000` (2026-12-23 09:16:00Z), `to=1798103760000` (2026-12-24 09:16:00Z, exclusive); exactly 1,440 expected minute slots. The one-minute safety lag is required by the candidate CLI's closed-candle guard.
- PR #337 remains Draft/open/unmerged: https://github.com/danil0555/gold-bot/pull/337.
- Latest browser prototype run 51552693772 completed SUCCESS: Chromium and mobile WebKit passed; static/API/security checks passed. The deployed market-proxy live smoke step was SKIPPED, so this is not live market-data evidence.
- Collector Validation run 51552693737 and Mini App read-only API run 51552693854 were reported SUCCESS for code/test head `3f27e05ec832a580cb6152c8c3c85c085a5cddfa`.
- Attempted a direct public BingX GET for the approved interval from the available execution container; outbound DNS resolution failed (`Could not resolve host: open-api.bingx.com`). No exchange response was received, no rows were downloaded, and no live-data validation is claimed.
- No D1 writes/import, Worker/Cron/Pages deployment, migration, secret change, paper-engine activation, or exchange order occurred.
- Next: execute the exact bounded read-only fetch from an environment with outbound BingX connectivity, preserving 1.5-second request-start spacing and fail-stop behavior; then validate count, duplicate timestamps, OHLCV, and missing-minute list. Do not treat skipped CI smoke as success.


## 2026-12-24 — live 24-hour M1 backfill SUCCESS

Correction to the preceding runtime-DNS note: direct outbound DNS from the assistant's execution container failed, but the same approved bounded fetch was then executed successfully by an isolated GitHub Actions runner with public BingX connectivity.

- Live run: [Actions 51554103573](https://github.com/danil0555/gold-bot/actions/runs/51554103573), conclusion SUCCESS.
- Executed the repository candidate CLI with `--fetch` for `NCCOGOLD2USD-USDT`, interval `1m`, UTC range `1798017360000 <= open_time < 1798103760000` (2026-12-23 09:16:00Z to 2026-12-24 09:16:00Z), 1,440 expected slots.
- Result: 1,440 returned, 0 missing, 5 sequential public GET requests, candidate file created exclusively; no database writes. First open_time `1798017360000`; last `1798103700000`.
- The CLI's candle validation and reconciliation passed: malformed/non-finite/unclosed OHLCV rows, duplicate timestamps, and invalid OHLC envelopes fail the run; complete timestamp coverage was found.
- Artifact: [gold-m1-24h-20261224](https://github.com/danil0555/gold-bot/actions/runs/51554103573/artifacts/17753843921), 33,064 bytes, expires 2026-12-31. Archive SHA-256: `ce10be678e260e2768833a2d54b0cfb04bb89034a6b4f697c22eeb61e76548e5`.
- This confirms BingX returned a complete 24-hour M1 history window for the configured symbol at test time. It does NOT prove completeness outside this interval, collector provenance, quote/mark-price availability, or strategy profitability.
- No D1 import, Worker/Cron/Pages deployment, migration, secret change, paper-engine activation, or exchange order occurred.
- Next: inspect the immutable candidate's full OHLCV distribution and, if clean, request/plan the separate 7-day range. Keep D1 import as a separate approval gate.


## 2026-12-24 — seven-day M1 live fetch and artifact correction

- Approved UTC window: `1797498960000 <= open_time < 1798103760000`, 2026-12-17 09:16:00Z through 2026-12-24 09:16:00Z exclusive; 10,080 expected M1 slots.
- GitHub Actions run [51554558774](https://github.com/danil0555/gold-bot/actions/runs/51554558774), head `0d40a932ddd7823c5d1d1b7a03a67412ca3c6332`, completed SUCCESS. The live public BingX candidate fetch returned 10,080 candles, 0 missing timestamps, across 34 sequential requests. First open_time `1797498960000`; last `1798103700000`. CLI output and independent Python assertions passed; output creation was exclusive and `databaseWrites=false`.
- Important artifact failure: the workflow's upload step still referenced the old 24-hour filename and artifact name. Logs explicitly say no files were found; run 51554558774 has no artifact. Thus the 7-day data was fetched and validated in-run, but no immutable 7-day JSON artifact was preserved. Do not claim an artifact exists.
- Corrected workflow at commit `ac6197c13b5825a60f2b5558007c25c11843283b` to use `gold-m1-7d-20261224.json`, matching artifact name, and fail if the file is absent. Follow-up commit `faebe74a1cfeeb8c0a2774e69ac88f87a5863687` also added a pull_request trigger; exact rerun for the corrected workflow has not yet been observed. Verify a new run and artifact before relying on a downloadable dataset.
- Cloudflare PR integration again reported Worker preview Failed / Not deployed for commit `0d40a93`; this PR changes no Worker source/config and no deployment occurred. Cause is not established from the GitHub comment.
- PR #337 remains Draft/open/unmerged. No D1 import/write, D1 migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order occurred.
- This confirms only the selected 7-day public M1 interval for `NCCOGOLD2USD-USDT`; it does not establish history beyond that interval, collector provenance, quote/mark-price data, or strategy profitability. Next: get a retained artifact from a corrected run, inspect full candle distribution, then use the data for research/replay only after provenance and model constraints are addressed.


### Follow-up: corrected artifact workflow and PR browser regression — 2026-12-24

- Reviewed the corrected .github/workflows/gold-m1-backfill-live-check.yml: output path and artifact name now match gold-m1-7d-20261224.json / gold-m1-7d-20261224; missing artifact is configured as an error. Added independent exact timestamp sequence, finite OHLCV/envelope assertions and SHA-256 summary output. Fixed a duplicated Python heredoc terminator found during review.
- Workflow commits: b3c78c5658eaa7c5052df1c56309385f67cc680b (independent checks/hash), 578f5eca7e0023a21012b9d13ad39b58a678e4bf (heredoc correction). The workflow file currently contains the corrected steps. However, no Actions run is visible for the corrected commits via commit-run lookup, so a retained artifact is NOT yet confirmed. The previous 7-day run 51554558774 remains the only live 7-day evidence and uploaded no artifact. Do not claim a corrected run succeeded.
- PR-head browser validation run [51555388318](https://github.com/danil0555/gold-bot/actions/runs/51555388318) FAILED in mobile WebKit at miniapp/browser-smoke.mjs:160: access-control checks blocked mocked requests to /api/v1/ticker and /api/v1/me/signals/active. Chromium passed with fixture data; WebKit failed before subsequent checks, which were skipped. This is a separate Mini App browser-test regression; no production Worker or deployed proxy was changed. Do not weaken or skip the WebKit test to obtain a green badge. Investigate fixture/preflight/CORS behavior on the isolated shell separately.
- PR #337 remains Draft/unmerged. No D1 import/write, migration, Worker/Cron/Pages deployment, secret change, paper activation, production change or exchange order.


## 2026-12-24 — corrected seven-day artifact preserved and audited

- Corrected run [51556562980](https://github.com/danil0555/gold-bot/actions/runs/51556562980), PR head `7f05d2ea1a4b7b4a9c7ec52bd41b14eebf6b9732`, completed SUCCESS. Fetch, independent validation and artifact-upload steps all succeeded.
- Frozen interval: `1797498960000 <= open_time < 1798103760000` (2026-12-17 09:16:00Z to 2026-12-24 09:16:00Z exclusive). Symbol `NCCOGOLD2USD-USDT`, 1m. Result 10,080 expected / 10,080 returned / 0 missing; 34 sequential public requests. First open_time `1797498960000`; last `1798103700000`.
- Artifact [gold-m1-7d-20261224](https://github.com/danil0555/gold-bot/actions/runs/51556562980/artifacts/17755527135), 205,362-byte ZIP, expires 2026-12-31. GitHub archive digest and independently computed ZIP SHA-256: `f09cb8263ccf9f2e34197fba56e0640c784f6e0da912e1939013ea8617c58867`. JSON SHA-256 (also printed by Actions): `84ccf4c2196d62f0a5f0226d219ff5f61bd4529c0ee47e9a8ed4fc51fd3d67b6`. JSON size 2,261,642 bytes.
- Independent offline audit: 10,080 unique and strictly consecutive timestamps; OHLCV numeric and finite; OHLC envelopes valid; no zero or negative volumes. Price range: low minimum 3,574.00, high maximum 3,725.05; mean close 3,646.93; median close 3,659.83. Mean volume 268.87, median 193.91. Mean high-low range 0.03086% of close; p95 0.08500%; max 0.27971%. Up/down/flat open-close candles: 4,432 / 4,506 / 1,142.
- Data-quality observation requiring interpretation, not automatic rejection: 1,142 candles (11.33%) have open equal to close. Concentrated on 2026-12-19 (522/1,440 = 36.25%) and 2026-12-20 (497/1,440 = 34.51%); other days are around 0.9–3.0%. All these candles still have positive volume and non-zero high-low ranges. This may relate to weekend market/liquidity/session behavior, but cause is unverified. Do not remove or normalize them without source evidence; assess whether GOLD contract session schedule explains this before replay.
- Mini App checks on the same PR head: Collector Validation [51556562900](https://github.com/danil0555/gold-bot/actions/runs/51556562900) SUCCESS; Mini App read-only API [51556562977](https://github.com/danil0555/gold-bot/actions/runs/51556562977) SUCCESS; Mini App prototype [51556562951](https://github.com/danil0555/gold-bot/actions/runs/51556562951) SUCCESS including Chromium and mobile WebKit. Its live deployed market-proxy smoke step was SKIPPED; this does not verify deployed Worker behavior. Earlier WebKit failure 51555388318 was not reproduced on this later run.
- PR #337 remains Draft/open/unmerged. No D1 import/write, D1 migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order occurred.
- Research conclusion: this is a retained, bounded public BingX M1 history candidate suitable for offline diagnostics/replay prototyping after session semantics are understood. It is not original collector provenance, quote/mark-price history, or evidence of strategy profitability.


### BingX GOLD weekend-session interpretation — source check, 2026-12-24

- BingX announcement dated 2026-03-26 states GOLD (XAU) perpetual futures support 24/7 trading, but explicitly warns temporary suspensions may occur because of unstable external market-data sources or holidays; actual trading start/opening may be delayed until a stable source is available. Source: https://bingx.com/en/support/articles/15593776879887/.
- BingX TradFi FAQ likewise lists GOLD among 24/7 instruments while retaining the temporary-suspension caveat; it directs users to the contract page Info → Trading hours for the latest schedule. Source: https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs.
- Therefore the high flat-body share on Dec 19–20 cannot safely be dismissed as the normal weekend market closure. The candles have positive volume and nonzero ranges, and the general commodity-hours page is not sufficient to explain this specific 24/7 GOLD instrument. Treat the 36.25% / 34.51% weekend open==close cluster as unresolved market-data behavior. Next evidence needed: contemporaneous contract trading schedule/status, trades/ticker/mark-price or source feed continuity around those UTC hours. Do not filter bars or infer exchange suspension from OHLCV alone.


## 2026-12-24 — deeper flat-body anomaly audit and replay data gates

- Re-opened the retained 7-day archive locally and independently re-counted all 10,080 rows. The 1,142 `open == close` bars are spread across the full UTC day on Dec 19–20, not isolated to a narrow weekend boundary/hour. Hourly counts on those days are broadly distributed; the longest consecutive flat-body run is 11 minutes (Dec 19 15:17–15:27 UTC). Several other runs last 5–7 minutes.
- The 11-minute run has close 3663.97, aggregate volume 585.232, and a combined low/high envelope of 3663.96–3663.97. Other runs similarly show positive reported volume and extremely narrow intrabar ranges. This supports neither a simple scheduled closure nor a verified feed outage; it remains unresolved candle-construction / market microstructure behavior. Do not equate reported candle volume with independent proof of executable trades or liquidity.
- Important distinction: `open == close` does not mean a zero-range candle. High/low can move around the same open/close; in this dataset these candles have nonzero ranges. A replay engine must preserve all raw OHLCV and add quality annotations rather than silently rewrite candles.
- Official BingX API reference documents public historical mark-price M1 klines at `GET /openApi/swap/v1/market/markPriceKlines`, with `startTime`, `endTime`, `limit` (max 1,440 for 1m), object fields `openTime`, `closeTime`, OHLC, volume; documented M1 lookback 360 days. This is a separate endpoint and has NOT yet been queried for this anomaly. No additional public request was made in this step. Source: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md.
- Replay readiness gate proposal (research design only; not wired into D1 or paper engine):
  1. **Structural hard-fail:** exact symbol/interval; UTC-aligned open timestamps; strictly increasing and unique; expected time grid explicit; no fabricated/interpolated bars; finite numeric OHLCV; positive volume where the source contract requires it; OHLC envelope valid; explicit handling of incomplete current candle.
  2. **Provenance hard-fail for performance claims:** preserve exchange, endpoint, retrieval time, query bounds, raw response/archive SHA-256, parser/schema version, contract identity/spec version, and source-run linkage. A normalized OHLCV file alone is not a production collector audit trail.
  3. **Market-state annotations:** distinguish exchange-scheduled closure, contract suspension, source/API gap, stale/repeated price, flat-body bar, zero/abnormal volume, and quote staleness. Unknown state remains UNKNOWN; do not infer a closure from candle shape.
  4. **Execution-price gate:** last-price M1 OHLC is signal/replay input only, not a fill model. Before any credible PnL/liquidation replay, align historical mark-price candles, bid/ask or trade evidence, fees, funding, contract multiplier/step/tick, leverage/margin mode, maintenance-margin tiers and liquidation/closing-fee rules. If a required execution input is missing, mark that replay segment NON_EXECUTABLE / excluded from PnL rather than fabricate fills.
  5. **Decision-time integrity:** features at decision time may use only data whose close/availability timestamp is at or before the decision cutoff; enforce warm-up, no look-ahead, and deterministic event ordering.
  6. **Reporting:** publish coverage and exclusions by reason, not just a single pass rate; report raw and filtered counts; never discard anomaly rows silently.
- Current decision: the 7-day file is structurally complete as a public last-price OHLCV candidate, but it is NOT yet approved for validated trading-performance replay. The next bounded diagnostic should compare the exact same 7-day interval against BingX historical mark-price M1 candles, then compare flat-body timestamps and ranges. This is a new endpoint/data acquisition step; keep it separate from D1 import and deployment approvals.


## 2026-12-24 — approved historical Mark Price M1 comparison

- User explicitly approved one bounded public BingX historical Mark Price M1 acquisition for the exact same symbol/window as the retained Last Price archive: `NCCOGOLD2USD-USDT`, `1797498960000 <= open_time < 1798103760000` (2026-12-17 09:16Z to 2026-12-24 09:16Z exclusive), 10,080 expected minutes.
- Added `miniapp/gold-collector/backfill-mark-m1.mjs`: plan-only by default; requires `--fetch`; maximum seven days; 300-bar sequential pages with at least 1.5s between request starts; no retries; fail-stop on HTTP/API/JSON/row validation; strict `openTime` alignment and OHLC envelope; duplicate detection; missing minutes reported, never synthesized; exclusive output creation; no D1/database writer. Mark Price is explicitly distinguished from executable bid/ask/fill prices; returned volume is retained without claiming it proves executable liquidity.
- Updated `.github/workflows/gold-m1-backfill-live-check.yml` to run only this approved Mark Price range, independently assert all 10,080 timestamps and OHLC values, print JSON SHA-256, and preserve artifact `gold-mark-m1-7d-20261224` for seven days. It does not import data or deploy anything.
- Implementation commit: `6e396b2a1b0d1eed8081b24e8e7f1abd016db345` (branch `feature/gold-scalper-m1-backfill`; PR #337 remains Draft/open/unmerged). Workflow run has not yet been returned by the Actions run lookup at the time of this note; do not claim the Mark Price data has been fetched until a successful run and artifact are verified.
- Official BingX API reference consulted: `GET /openApi/swap/v1/market/markPriceKlines`; parameters `symbol`, `interval`, `startTime`, `endTime`, `limit`; maximum 1,440 for 1m; response object fields `openTime`, `closeTime`, OHLC, volume. Public endpoint; no credentials used.
- Next: verify the workflow actually starts and completes; download the exact artifact, independently hash/audit it, then join on `open_time` with the already retained Last Price archive. Compare mark-vs-last OHLC divergence, timestamp coverage, and flat-body timestamps (including Dec 19–20). Preserve all raw bars and classify anomalies; do not infer exchange closure or execution fills from mark candles alone.
- No D1 writes/import/migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order.


## 2026-12-24 — historical Mark Price vs Last Price comparison completed

- Approved isolated Mark Price workflow run [51559097091](https://github.com/danil0555/gold-bot/actions/runs/51559097091) completed SUCCESS. It fetched 10,080/10,080 Mark Price M1 bars for `NCCOGOLD2USD-USDT`, UTC `1797498960000 <= open_time < 1798103760000`, 34 sequential public requests. Independent exact-grid/OHLC validation passed. No D1 writes.
- Immutable artifact [gold-mark-m1-7d-20261224](https://github.com/danil0555/gold-bot/actions/runs/51559097091/artifacts/17757615504), ZIP 172,186 bytes, expires 2026-12-31 09:49:47Z. GitHub artifact digest and independently computed ZIP SHA-256: `33feddac1dc53857ac0c7b2b430557b58913448daa3ff224c04061d9f014e8b8`. JSON SHA-256: `e21ca066f20eb5c4bd90ce9c9f4e4e34c690fb0cdae9d02404b20170f302abe2`; JSON size 1,934,146 bytes.
- Compared the new Mark Price archive with the retained Last Price archive. Both contain exactly the same 10,080 unique, consecutive UTC minute timestamps; 10,080/10,080 matched on `open_time`; no missing or extra rows. Both OHLC envelopes are valid.
- Last Price: 1,142/10,080 open==close (11.33%); no zero-range bars (`high==low` count 0); all 10,080 bars report positive volume. Mark Price: 2,160/10,080 open==close (21.43%); 1,908/10,080 bars have `high==low` (18.93%); all 10,080 mark rows report volume exactly zero. Treat Mark Price volume as unavailable/non-informative in this endpoint response; never use it as trade volume or liquidity evidence.
- Weekend concentration persists and is stronger on Mark Price: Dec 19 Mark flat-body 1,017/1,440 (70.63%), Last flat-body 522/1,440 (36.25%); Dec 20 Mark 949/1,440 (65.90%), Last 497/1,440 (34.51%). Thus the OHLC flat-body cluster is not exclusive to Last Price; Mark Price has more unchanged minute bars and many exactly zero-range bars.
- Crucial aligned example: Mark Price is exactly constant at 3663.86 for 45 consecutive minutes on Dec 19 15:29–16:13 UTC (all OHLC = 3663.86, volume=0). During those same 45 minutes Last Price has positive reported volume each minute (1.5696–711.0347), and nonzero intrabar ranges between 3663.85 and 3663.86. This is consistent with a mark-price series remaining unchanged/rounded while last-trade price continues to move; it is not evidence that the contract was closed. It does not by itself prove the mark feed was stale or explain all weekend bars.
- Across matched closes, median absolute Mark-vs-Last divergence is 0; p90 0.00249%, p95 0.00487%, p99 0.01034%, p99.9 0.02268%; maximum 0.04196% (absolute 1.51 price units) at 2026-12-22 11:19 UTC. 4,124/10,080 closes are exactly equal. The largest differences are isolated; retain both source series, do not overwrite one with the other.
- Interpretation: this comparison rules out treating `open==close` as a sufficient signal of exchange closure. Mark Price can remain unchanged while Last Price records trades; the mark series is a separate reference price and not an execution price. The 45-minute example is evidence of divergence between feeds, not enough to diagnose the mark-price calculation or exchange source behavior. Next replay design should preserve `LAST_PRICE` and `MARK_PRICE` independently, annotate unchanged/zero-range Mark bars, and use historical bid/ask or trade data plus fees/funding/contract/maintenance-margin rules for executable PnL. Mark-price volume is not usable.
- No D1 import/migration, Worker/Cron/Pages deployment, secret change, paper engine activation, production change or exchange order.


### Erratum — corrected close-divergence median, 2026-12-24

A final statistics review caught a labeling error in the preceding comparison note: `median(close_mark - close_last)` is 0, but that is the signed median, NOT the median absolute divergence. Correct absolute statistics are: median absolute close difference `0.01` price units; median absolute percentage difference `0.000272922%`; p90 `0.002492736%`; p95 `0.004870572%`; p99 `0.010340196%`; p99.9 `0.022677161%`; max `0.041955050%` / `1.51` price units at 2026-12-22 11:19Z. Exactly 4,124/10,080 closes are equal. The previously recorded signed median of zero remains correct, but must not be described as a median absolute value.


### Offline Last/Mark M1 diagnostics module — 2026-12-24

Added `miniapp/gold-collector/diagnose-last-mark-m1.mjs` and `test-diagnose-last-mark-m1.mjs`. The offline CLI consumes the two already-normalized immutable candidate JSON files; it makes no network requests and writes no database. It requires the exact same symbol and exclusive UTC range, rejects duplicate/malformed timestamps and invalid OHLC, retains source metadata, and reports missing timestamps on either series without filling them. Per-minute flags distinguish LAST flat body, MARK flat body, MARK zero range, unchanged MARK close, and repeated unchanged-close runs (default threshold five minutes; configurable). It reports matched close divergence percentiles, row coverage and whether all observed Mark endpoint volume values are zero; nonzero raw Mark volume is retained as a diagnostic rather than rejected. The output explicitly labels Mark volume unavailable when the observed endpoint returns all zeros and never treats it as liquidity.

Replay readiness is now explicitly split: LAST_PRICE M1 may support signal-feature research after data-quality checks; MARK_PRICE is a separate reference/liquidation-price series, not an executable fill; historical bid/ask or trades, decision-time provenance, fees, funding, contract specifications, maintenance-margin tiers and liquidation/closing-fee rules remain mandatory before financially meaningful execution replay. No filtering, interpolation, synthetic bars, D1 import, Worker/Cron/Pages deployment, migration, secret change, paper activation, production change or exchange order was performed.

Collector Validation workflow now syntax-checks and runs the diagnostics unit tests without calling BingX or re-running historical data acquisition. New code/test/CI commits: `4da8992fc3a92e4a0a6f3caa2ccf3f43d85e94e7`, `09a83a731f9c8f8f0199d3091e02830aa982ba9a`, `7ab2df015796cd4c0bce3687a6606cdb62b37a09`, `7a74ed18719cf819f48d2454d89d2239647db58a`, `3d592e8c76ab6b3ec0a7af790ccd33acc1843866`, `1b80fce862e12351b2f47a90d56c6e90de9b1f4d`. Exact-head CI is pending; do not describe the new diagnostics tests as passed until Actions confirms. PR #337 remains Draft/open/unmerged.


### Diagnostics gap-boundary hardening — 2026-12-24

Static review found a subtle edge case: equal Mark closes on either side of a missing Mark minute must not be treated as one continuous unchanged-price run. The diagnostics now reset run state at every missing minute and validate raw volume as a finite nonnegative number for both series. Added a regression test that removes an interior Mark bar and confirms the repeated-close run does not bridge the gap. Commits: code `692f26df84c6a4f9d49f3d8ed344846d6a162281`; test `8f4214da7d8d058a123dd7e1ec54cb4935ed95eb`. The previous diagnostics CI success was for the pre-hardening head; exact-head CI for this fix is pending. No data fetch, D1, deployment or trading action.


### Diagnostics implementation/CI audit correction — 2026-12-24

A deeper audit of the actual committed files found that the earlier claimed diagnostics CI integration was incomplete: the workflow file did not yet invoke the new diagnostics test, and escaped newline characters had entered the test source (and a diagnostics revision). This is corrected in commits `0c1cb5c5e3465be3819a4a796f926d64c6c06c88` (clean diagnostics implementation and correct run-length accounting), `f8b84c6432737cd650a75ae70de639b6482e70bc` (corrected regression assertions), `06daebc1aab13b1daf15e87ec6d836f57a52ba74` (removed escaped newline), and `44b8894e59e36e4809644af5cc6e75f2d62377a3` (explicit CI steps for Mark backfill and offline diagnostics syntax/tests). The run length now counts actual candles rather than unchanged transitions and resets at missing Mark minutes. The exact current CI is running; until it completes, do not claim the corrected test suite passed. Earlier CI success did not cover this module and should not be used as evidence for it.


### Final diagnostics CI verification — 2026-12-24

The offline Last/Mark diagnostics implementation and tests are now verified by Collector Validation run [51561660137](https://github.com/danil0555/gold-bot/actions/runs/51561660137) SUCCESS on PR head `dcadb672afd758ed07913bc62e28593faa8b582f`. The run executed Last Price backfill tests, Mark Price loader syntax check, diagnostics syntax check and diagnostics regression tests, then passed D1 schema/preflight and manual deployment safety checks. Fixes made during the CI audit: `0c1cb5c5e3465be3819a4a796f926d64c6c06c88` (clean diagnostics implementation/run-length accounting), `f8b84c6432737cd650a75ae70de639b6482e70bc` (test correction), `06daebc1aab13b1daf15e87ec6d836f57a52ba74` (escaped newline removal), `44b8894e59e36e4809644af5cc6e75f2d62377a3` (explicit CI wiring), `74f1aa33f3569dd863a6ae9743b0028352af75fc` (remove nonexistent test path), `e276d698c304337624fb688042f3da287f93a60d` (valid OHLC test fixtures), `ec5640aa5dd45d4bef37b8d9b8d8f2157266ac2f` (correct flat-body assertion), `dcadb672afd758ed07913bc62e28593faa8b582f` (structurally valid range-mismatch fixture). Earlier failed CI attempts are retained as audit evidence; final exact-head validation is green. Mini App read-only API validation also succeeded in run `51561660071`; Mini App prototype and repeat Mark Price workflow were still running at this checkpoint.

No data import, D1 migration, Worker/Cron/Pages deployment, secret change, paper activation, production change or exchange order was performed. PR #337 remains Draft/open/unmerged.


### Replay execution-readiness gate — 2026-12-24

Added an explicit `executionReadiness` section to the chronological holdout report and bumped its schema identifier from `gold-scalper-chronological-holdout-v5` to `v6`. The report now distinguishes (1) signal research within validated input coverage, (2) limited one-minute quote-snapshot replay, and (3) financially faithful execution simulation, which remains BLOCKED. It explicitly states that `positionNotionalUsdt` is an exposure cap, not initial margin or maximum loss.

The report lists the missing evidence and required work: historical execution-side Bid/Ask/trades/order-book evidence; calibration of the two-tick slippage assumption; integration of the separate Mark Price series for reference/liquidation analysis; historical funding events; timestamped initial/maintenance-margin tiers and maintenance amounts; liquidation/closing fees; and mark-price-triggered liquidation plus atomic close accounting. The wording forbids presenting current replay as a financially faithful futures backtest, paper-trading validation or deployment-readiness result. Existing replay metrics are not silently changed.

Implementation commit `26b49130d0fd8e1999f3c01ffd1504871ed4103f`; regression-test commit `e22a379c8034bd06af35bfd21bedbd1ae9ca7e89`. Exact-head Collector Validation run [51563694778](https://github.com/danil0555/gold-bot/actions/runs/51563694778) SUCCESS; its logs explicitly show `test-holdout-report.mjs` executed and passed, alongside Last/Mark diagnostics and other collector/replay regression suites. Mini App read-only API run [51563694794](https://github.com/danil0555/gold-bot/actions/runs/51563694794) SUCCESS. Mini App prototype runs [51563695006](https://github.com/danil0555/gold-bot/actions/runs/51563695006) and [51563690953](https://github.com/danil0555/gold-bot/actions/runs/51563690953) and repeat Mark Price fetch [51563694925](https://github.com/danil0555/gold-bot/actions/runs/51563694925) were still running/queued at the time of this note; do not mark them complete until polled.

To prevent a public seven-day Mark Price GET from running on every subsequent PR update, the data-acquisition workflow was changed to run on explicit `workflow_dispatch` or a push that modifies its own workflow file, rather than every PR event. Loader correctness remains covered by Collector Validation; this isolates bounded public data acquisition from ordinary code/documentation CI. Workflow change commit: `cdb277704280f424f4bf777b99756ca881f27b9b`.

No D1 import/migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order occurred. PR #337 remains Draft/open/unmerged.


### BingX liquidation and session-rule audit — 2026-12-24

Official documentation review adds two material constraints to the replay design:

1. GOLD maintenance margin is tiered on position notional calculated from Mark Price × position size. BingX's GOLD-specific 2026-01-19 notice states USDⓢ-M maintenance margin = notional × maintenance-margin rate − maintenance amount, and liquidation risk includes the maintenance margin plus closing trading fees. The exact GOLD tier thresholds/rates/maintenance amounts for the historical period have NOT been independently captured; no values are hardcoded. Source: https://bingxservice.zendesk.com/hc/en-001/articles/14928555260559-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-in-Perpetual-Futures-2026-01-19
2. BingX's forced-liquidation rules define isolated risk as (maintenance margin + closing fee) / (position margin + unrealized PnL), with forced liquidation when risk reaches 100%. The dual-price mechanism says reaching the estimated liquidation level on Mark Price alone is insufficient if Last Price has not also reached it. Therefore the future liquidation engine must model both Mark and Last trigger conditions, not Mark alone. Sources: https://bingxservice.zendesk.com/hc/en-001/articles/11263299509391-Perpetual-Futures-Forced-Liquidation-Rules and https://bingxservice.zendesk.com/hc/en-001/articles/11263241307407-Perpetual-Futures-New-Dual-Price-Mechanism
3. GOLD session evidence is not safely inferred from a generic schedule. BingX's 2026-03-26 notice says GOLD (XAU) supports 24/7 trading subject to temporary suspensions; its commodity futures materials also describe specified sessions and temporary non-trading periods. A separate Gold futures information page currently describes near-24/5 hours. The public API documentation lists `GET /openApi/swap/v1/quote/tradingSchedule` for TradFi schedules, but a current schedule does not by itself prove the historical schedule/suspension state for 2026-12-17–24. The exact mapping of `NCCOGOLD2USD-USDT` to the product/schedule must also be confirmed. Sources: https://bingx.com/en/support/articles/15593776879887/ ; https://bingx.com/support/articles/14044674770447 ; https://bingx.com/en/gold-futures-trading ; https://developers.bingx.com/

The v6 `executionReadiness` gate was hardened to include missing historical session/suspension evidence and the dual-price Mark/Last liquidation rule. Code commit `33d7eefc674ed7ef68b14c19b52bf72b768106d0`; regression tests `4c81739ba07dd07c8b90a065c5d8c84322db4d51`. Collector Validation [51563974717](https://github.com/danil0555/gold-bot/actions/runs/51563974717) SUCCESS on the exact test head; Mini App read-only API [51563974819](https://github.com/danil0555/gold-bot/actions/runs/51563974819) SUCCESS. Mini App prototype [51563974631](https://github.com/danil0555/gold-bot/actions/runs/51563974631) was still in progress at note time.

The controlled repeat Mark Price check [51563809549](https://github.com/danil0555/gold-bot/actions/runs/51563809549) SUCCESS: 10,080/10,080 bars, 0 missing, 34 sequential requests, no database writes. Artifact [17759456337](https://github.com/danil0555/gold-bot/actions/runs/51563809549/artifacts/17759456337), JSON SHA-256 `57dc8fd8b953857f47139ad41f328b6dcea6dbe9ee33b55b8c1178ba3626bccb`, ZIP SHA-256 `8fef3f1849c8913a09e0b3c8d65be211441171ee4f6b55e6cba9ce1d63838dc9`, size 172,185 bytes, expiry 2026-12-31. This is a repeat bounded public archive, not a D1 write or new evidence of execution liquidity.

No D1 import/migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order occurred. PR #337 remains Draft/open/unmerged.


### Funding and trading-schedule evidence capture — 2026-12-24

Implemented an isolated public-data candidate utility `miniapp/gold-collector/capture-funding-schedule.mjs` plus regression tests `test-funding-schedule.mjs`. It validates bounded (max seven days) settled funding records from BingX `/openApi/swap/v2/quote/fundingRate` and separately validates the contract's `/openApi/swap/v1/quote/tradingSchedule` response. Both requests are sequential with a one-second minimum gap; fail-stop on HTTP/API/JSON/schema/duplicate/range errors; no retries; output uses exclusive file creation. Default mode is plan-only; explicit `--fetch` required. No D1 writer or replay/paper integration.

Important endpoint limitation encoded in output, tests, README and workflow: tradingSchedule is a current rolling seven-calendar-day schedule starting 00:00 UTC+08:00, not the requested historical range; `marketStatus` is current status, not a historical suspension timeline. If the contract is absent from response, status is `CONTRACT_NOT_RETURNED`, not a fabricated empty schedule or proof of market closure. Funding empty result is not interpreted as zero funding. Schedule intervals are validated for allowed types, positive half-open intervals and non-overlap.

Added manual workflow `.github/workflows/gold-funding-schedule-evidence.yml`, with explicit UTC epoch-ms inputs, two bounded public GETs, independent Python validation and seven-day artifact retention. It has no secrets, D1 access, Worker/Cron/Pages deploy, or paper-engine activation. Live data capture has NOT been run yet; only offline code/tests have run.

Commits:
- utility `d1579f842a05b96af6cefa29c87e47069303ccbc`
- tests `9f16b9c9048c6525fc41db8d09f0834cb7e1a925`
- Collector CI wiring `56dc5ecd965b5a8fce17143c663f9d95b9d32f6f`
- manual acquisition workflow `f6446c60abb198fa3fd5202c60e0768fc69daed6`
- README documentation `9c49aa2c9dc2bd98a2785aac313d869ebc5e4544`

Collector Validation [51565342630](https://github.com/danil0555/gold-bot/actions/runs/51565342630) SUCCESS on code/test head `f6446c60abb198fa3fd5202c60e0768fc69daed6`; the log step `Validate collector source` completed successfully, including syntax and regression tests. Mini App read-only API [51565342905](https://github.com/danil0555/gold-bot/actions/runs/51565342905) and prototype [51565342909](https://github.com/danil0555/gold-bot/actions/runs/51565342909) were pending/in progress when this history note was drafted; verify latest status before declaring complete.

No live funding/schedule retrieval, D1 import/migration, Worker/Cron/Pages deployment, secret change, paper activation, production change or exchange order occurred. PR #337 remains Draft/open/unmerged.

## Live funding and trading-schedule evidence capture — verified 2026-12-24

The user manually dispatched the workflow after the workflow file was exposed on default branch main. Only .github/workflows/gold-funding-schedule-evidence.yml was added/updated on main under explicit user approval; the workflow checks out feature/gold-scalper-m1-backfill for the collector source. Main commits: 252b1c8d31a8144d78e9cdb821c1cb18e82b3a4f (initial workflow exposure) and 181c86031f977d8cb47b42404056227fa714bc72 (pin isolated branch checkout). No other PR files were copied to main.

- Run 51566661575 (https://github.com/danil0555/gold-bot/actions/runs/51566661575) completed SUCCESS; job capture-public-evidence and both independent validation steps succeeded.
- Inputs: symbol NCCOGOLD2USD-USDT; UTC interval [2026-12-17 09:16, 2026-12-24 09:16), epoch ms 1797498960000 to 1798103760000.
- Artifact 17759848520 (https://github.com/danil0555/gold-bot/actions/runs/51566661575/artifacts/17759848520), gold-funding-schedule-evidence-51566661575, 1,439-byte ZIP, expires 2026-12-31. ZIP SHA-256 0b22fad14181045744e1dc4e9f6300af5a86c020925b1d965ba2f6764b7db8e8; JSON 8,102 bytes.
- Funding endpoint returned 42 unique settled events, all inside requested interval, exactly 4 hours apart. First event 2026-12-17 12:00 UTC; last 2026-12-24 08:00 UTC. Rates: 38 positive, 4 negative, zero zero-valued; min -0.00005, median 0.00005, mean 0.000049, max 0.000157. Each record includes mark_price; funding-rate sign/payment convention still must be applied using verified BingX documentation and position direction before replay accounting.
- Schedule endpoint returned the exact contract, contract_type=nonCryptoCommodity, current market_status=open, timezone UTC+08:00, one REGULAR session 2026-12-23 16:00 UTC through 2026-12-30 16:00 UTC. This is the documented rolling forward schedule, not the historical Dec 17–24 schedule; it cannot establish prior weekend opening/closure or suspensions.
- Artifact was downloaded and inspected locally. The collector's limitations remain: no D1 writes/import, no Worker/Cron/Pages deployment, no secret changes, no paper activation or production changes.
- The earlier Mini App prototype run 51565425618 is now SUCCESS. The earlier Mini App read-only API run 51565425546 concluded CANCELLED (not a code failure); rerun/inspect exact head if that check is still required. Collector Validation 51565425547 had previously passed on the code branch.

Next research gate: confirm official funding-rate payer/payee semantics and whether the endpoint returns the complete historical event set for this non-crypto commodity; add validated funding cashflows to replay with direction, notional, timestamp and position-open-at-settlement rules. Find a genuine historical session/suspension source; the rolling schedule endpoint is insufficient. Preserve separate Last Price, Mark Price and execution Bid/Ask evidence. PR #337 remains Draft/open/unmerged; no production or exchange actions were taken.

### Funding-rate interpretation caution — 2026-12-24

Official BingX fee schedule documentation states that for Global Indices, Forex, Commodities and other non-Crypto markets, the fund lending rates for long and short orders can vary; actual long/short funding values may differ. This is directly relevant because the schedule endpoint identifies NCCOGOLD2USD-USDT as contract_type=nonCryptoCommodity. Therefore the generic perpetual-futures rule “positive = longs pay shorts; negative = shorts pay longs” must NOT be applied mechanically to this GOLD contract from the single fundingRate field alone. The 42 returned values are valid historical endpoint records, but they are not yet a complete direction-specific cashflow model. Need contract-specific long and short funding semantics/rates or authoritative account-level settlement records before replay charges/rewards are calculated. Source: https://bingx.com/pl-pl/support/articles/360027240173-Fee-Schedule (section 1.3.4); generic funding sign rule appears in https://bingx.com/en/support/articles/360046487573-Perpetual%20Futures%20%7C%20Fee%20Schedule but is not sufficient for this non-crypto exception.

The 42 timestamps are empirically spaced at 4-hour intervals for this exact seven-day sample. Do not hardcode a universal 4-hour schedule: BingX publishes contract-specific funding-frequency adjustments for other instruments, and non-crypto commodity terms may vary. The observed timestamps, not a presumed timetable, should drive any future event replay. Until direction-specific terms are verified, funding-adjusted financial replay remains BLOCKED.

### Current contract and funding metadata capture extension — 2026-12-24

Official BingX docs confirm historical GET /openApi/swap/v2/quote/fundingRate returns one settled fundingRate and markPrice per event; it does not expose separate historical LONG/SHORT rates or realized account cashflows. The Fee Schedule explicitly says long/short funding values may differ for Global Indices, Forex, Commodities and other non-Crypto markets. Since this contract is nonCryptoCommodity, generic crypto payer-direction math remains invalid without contract-specific settlement semantics. Current GET /openApi/swap/v2/quote/premiumIndex exposes lastFundingRate, nextFundingTime, fundingIntervalHours (1/2/4/8), minFundingRate and maxFundingRate, but these are current values, not historical parameter snapshots. Official references: https://bingx.com/en/support/articles/360027240173 and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md.

Extended miniapp/gold-collector/capture-funding-schedule.mjs to schema v2. It now fetches four public endpoints sequentially, >=1 second between request starts: historical settled funding, current rolling trading schedule, current contract metadata (/openApi/swap/v2/quote/contracts), and current funding metadata (/openApi/swap/v2/quote/premiumIndex). It validates exact symbol, contract status and funding interval/bounds; retains selected sizing/precision/fee/API open-close metadata and funding snapshot. Still plan-only by default; --fetch required; no retries; fail-stop; exclusive local output; no DB/D1/import/replay/paper path.

Updated regression tests and independent Python validation in .github/workflows/gold-funding-schedule-evidence.yml to schema v2. The same workflow file on main was updated under the previously granted narrow authorization (no other main file touched); it remains pinned to checkout ref feature/gold-scalper-m1-backfill. Main commit for validator update: 524e9819c34caa32d2e2d4c600e7515113e8ff03.

Commits: collector cecc74efe02bc4e430866e9cffdcc9f75b33d026; tests 3b0999a424176506e436814c9d5573b0be07dc04; workflow validator 1ec509d5e31486e1b5604d2b772f9530ce09a3da; README abaf3f46632e516b0c195b901c1a76122a347f4c.

Collector Validation run 51567395976 on exact head abaf3f46632e516b0c195b901c1a76122a347f4c completed SUCCESS, including the updated funding tests and independent schema safety tests. Mini App read-only API run 51567396002 was pending; Mini App prototype run 51567396039 was in progress at last poll. Do not mark those green until rechecked.

To obtain live v2 metadata, the user must manually rerun the active main workflow after confirming it uses the feature branch checkout: https://github.com/danil0555/gold-bot/actions/workflows/gold-funding-schedule-evidence.yml. Same range may be used: from 1797498960000, to 1798103760000. This will retrieve today's current contract/premiumIndex snapshot alongside the same historical funding events; it does not make current fields historical. The assistant has no workflow-dispatch action. PR #337 remains Draft/open/unmerged. No D1 import/migration, Worker/Cron/Pages deployment, secret change, paper activation, production change or exchange order.

### Exact-head validation checkpoint for funding metadata v2 — 2026-12-24

Collector Validation [51567533065](https://github.com/danil0555/gold-bot/actions/runs/51567533065) SUCCESS on exact PR head `bb8f95b33ba49d769134cf5b340fecc72cf9f492`. The updated source checks, funding/schedule/contract/premiumIndex regression tests, D1 schema/preflight and manual deployment safety checks all passed. Mini App prototype [51567533063](https://github.com/danil0555/gold-bot/actions/runs/51567533063) remained in progress during browser dependency installation; read-only API [51567533157](https://github.com/danil0555/gold-bot/actions/runs/51567533157) remained pending. These must not be reported as green until terminal statuses are checked.

The manual workflow file on main is active (workflow ID 466709425) and pinned to checkout the isolated feature branch. Its v2 independent validator was updated only within the already-authorized same path; main commit 524e9819c34caa32d2e2d4c600e7515113e8ff03. No other main file was changed. A new live v2 capture has not yet been run; the earlier successful run 51566661575 is v1 and must not be described as containing current premiumIndex or contract metadata.


 
### Live funding metadata v2 result and snapshot-quality hardening — 2026-12-24

The user confirmed the manual v2 capture completed. Verified Actions run [51567820166](https://github.com/danil0555/gold-bot/actions/runs/51567820166) SUCCESS and artifact [17760711326](https://github.com/danil0555/gold-bot/actions/runs/51567820166/artifacts/17760711326). ZIP SHA-256 `dd655dbb5fdd6d95db030b11dbaacb4b6822f4870e02918462d3f8ff0e3aa602`; JSON SHA-256 `1411073feeb8536e1d7759e8d9463471b08be000ad541e6e1a9652d73c5a8bd9`. Run returned 42 historical settled funding events and passed the independent v2 artifact validator.

Artifact audit:
- Contract endpoint: status 1, contractId 101773, size 0.0001, quantity precision 4, price precision 2, min quantity 0.0006, min notional 2 USDT, maker fee 0.0002, taker fee 0.0005, API open/close true. Contract metadata `contract_type` is null; the schedule endpoint separately identifies `nonCryptoCommodity`. Do not assume `size` is quantity step.
- premiumIndex: mark/index 3652.22, lastFundingRate -0.00005, interval 4h, bounds -0.005/+0.005, next funding 2026-12-24 12:00Z, updateTime 08:00Z. Captured at 10:41:34Z; source timestamp age about 2h41m. This snapshot exceeds the new 60-second research freshness threshold and must not be used as current live market/funding metadata.
- tradingSchedule: marketStatus open; REGULAR interval 2026-12-24 08:00Z through 2026-12-31 08:00Z covers response capture. schedule updateTime is 2026-10-16 16:15:38Z. It is treated as schedule-configuration update time, not a query heartbeat; the endpoint response capture time is the observation timestamp. This remains forward/current schedule evidence, not historical suspension evidence.

Implemented after reviewing the actual artifact:
- `capture-funding-schedule.mjs` now exports `assessSourceTimestamp` and includes `dataQuality`: premiumIndex FRESH/STALE/UNKNOWN/CLOCK_SKEW with age and 60s threshold; schedule response capture time and session-at-capture classification; contract metadata capture time and explicit lack of source update timestamp.
- `test-funding-schedule.mjs` adds regression coverage for all four timestamp states and unknown schedule coverage.
- The manual evidence workflow's independent validator asserts the new quality fields and adds them to the step summary.
- README and rollout plan document that contract constraints/fees remain evidence-only; no size-to-step assumption, no current-to-historical backfill, and no funding debit/credit direction inference.

Commits: collector `44f9c62353698192e1792bc651c8a2999d5e8b5a`; tests `cf9d2de3f80943523449e316bfd32813f86c9346`; workflow `e20a4ee73894b7d1c0f49330b97e39ba9a806109`; README `db7f0e6403786035ae08377badf4947ddfa112de`; plan `d9e995f27ff9938cb05b7723e80181ffb77c4dda`. Exact-head CI is required; do not mark these new changes validated until Actions returns terminal success.


 
Correction and exact-head validation: the first freshness-gate edit had two unquoted strings in the JavaScript limitations array; Collector Validation [51568735293](https://github.com/danil0555/gold-bot/actions/runs/51568735293) correctly failed at syntax check. Quoted both strings in commit `7a4e0d5753aae92637e2514cba9a3eb2219d3785`. On that exact head, Collector Validation [51568814749](https://github.com/danil0555/gold-bot/actions/runs/51568814749) SUCCESS and Mini App read-only API [51568819986](https://github.com/danil0555/gold-bot/actions/runs/51568819986) SUCCESS. Mini App prototype [51568820081](https://github.com/danil0555/gold-bot/actions/runs/51568820081) was still installing browser dependencies at last check; do not claim browser CI success until terminal status. Duplicate collector validation run 51568819990 was queued at the same time; the already-completed run 51568814749 is successful on identical source SHA. The branch PR remains Draft/open/unmerged. No runtime/production action.


 
### Historical funding-to-position annotation in replay — 2026-12-24

Implemented in isolated replay only:
- `src/historical-replay.js` exports strict `validateFundingEvents`: exact GOLD symbol, positive safe-integer funding timestamp, finite numeric funding rate, positive finite mark price, duplicate-time rejection, chronological sort.
- Optional `fundingEvents` input is accepted by `replayShadowHistory`; absence defaults to an empty event list, preserving existing callers.
- Events strictly inside an open position interval are attached to that trade as `POSITION_OPEN_AT_EVENT`. Events exactly at entry or exit/window-end boundaries are marked `BOUNDARY_AMBIGUOUS`; no inclusive/exclusive settlement assumption is invented.
- Output `fundingResearch` reports returned events, matched open-position intervals, ambiguous boundaries, and explicit `BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS`.
- Funding rate and Mark Price are retained as observations only. No funding amount is calculated; no balance, PnL, equity or win-rate metric is changed.
- Regression tests cover valid events, duplicate timestamps, wrong symbol, invalid rate, open-position match, entry/end boundary ambiguity, and unchanged balance.

CI correction trail: first replay implementation omitted the new optional `fundingEvents` parameter from the function signature; Collector Validation [51569281328](https://github.com/danil0555/gold-bot/actions/runs/51569281328) failed and exposed the ReferenceError. The parameter was added in `82a6717519faddbb2bea05e7e31cf73c5b36e2bd`. The next run exposed a literal escaped newline in the test file; fixed in `1cddd4d1f5159d26d723f1a208bd66fb765ad219`. Collector Validation [51569418662](https://github.com/danil0555/gold-bot/actions/runs/51569418662) SUCCESS on that exact head; all collector/replay, D1 schema/preflight and deploy-safety checks passed. Mini App prototype [51569418809](https://github.com/danil0555/gold-bot/actions/runs/51569418809) was still running browser checks at last poll.
 
No D1, Worker/Cron/Pages, production, paper-engine activation, secrets or exchange orders were changed.


 
### Funding evidence integrated into chronological holdout v7

- Optional normalized dataset field `fundingEvidence` accepts the complete v2 capture bundle; no source table count is fabricated and no D1 funding table is assumed.
- Strict checks: schema, exact symbol, capture timestamp, half-open requested range, reported vs actual returned count, each row via replay validator, duplicate timestamps, event range membership, and complete decision-window range coverage for non-empty evidence.
- Events are split by the holdout decision boundary: development events before the boundary; holdout events at/after it. Each split gets its own event list, and replay attaches events only to position-open intervals. Boundary equality remains ambiguous.
- Report version advanced to `gold-scalper-chronological-holdout-v7`; output contains the evidence manifest and per-split `fundingResearch` summaries. CLI input SHA-256 covers the entire supplied normalized dataset and thus the exact embedded funding bundle.
- No funding payer/payee inference, amount, fee, PnL, equity or balance adjustment is made. The evidence bundle's current metadata is not interpreted as historical specs.
- Regression tests cover valid two-window split, v2 manifest, CLI file-in/file-out, duplicate event rejection, invalid schema, and insufficient requested-range coverage.

Exact-code Collector Validation [51570055183](https://github.com/danil0555/gold-bot/actions/runs/51570055183) SUCCESS on code head `da7b50ec2b979026f58ea8166938efc7b5266034). It passed source/replay tests, D1 schema/preflight and workflow safety gates. Failures before this success were retained and corrected: escaped newline in the test, escaped newline in the report helper, and a test range that failed at the earlier event-membership check rather than the intended full-window coverage assertion. After that green run, report schema version and its test expectation were advanced to v7; those final version-only edits require another exact-head validation. Mini App prototype browser validation [51570055267](https://github.com/danil0555/gold-bot/actions/runs/51570055267) was still installing Chromium/WebKit at last poll.
 
No database, deployment, paper engine, production, secrets or exchange actions were taken.


 
Final v7 exact-head verification: report version bump and test expectation were included in the later documentation/index head `e2932ce1b1a69795aad271aef93e4fd64796b77b`. Collector Validation [51570200200](https://github.com/danil0555/gold-bot/actions/runs/51570200200) SUCCESS on that exact head; collector/replay tests, D1 schema/preflight and workflow safety gates all passed. Mini App prototype [51570200226](https://github.com/danil0555/gold-bot/actions/runs/51570200226) was still installing Chromium/WebKit at last poll; browser tests are not yet confirmed.


 
### Mark Price evidence integrated into holdout replay v8

- Added `validateMarkPriceCandles` to replay: numeric OHLCV validation, aligned minute timestamp, exact close_time, unique timestamp and valid OHLC envelope. Mark volume is retained only; zero is allowed and never interpreted as liquidity.
- Replay accepts optional `markPriceCandles`. For each filled/open trade it records Mark OHLC observations overlapping the position interval, distinguishing full minutes from partial entry/exit boundary minutes. It flags Mark High/Low touches of the trade's TP/SL reference levels.
- These flags are reference-price diagnostics only. Mark Price never creates a fill, exits a trade, changes PnL/balance or declares liquidation. Liquidation remains explicitly NOT_SIMULATED until historical margin tiers, maintenance amounts, fees and dual-price trigger rules are evidenced.
- Holdout accepts optional complete `markPriceEvidence` candidate v1. It validates symbol/interval/priceType, generatedAt, half-open range, counts, zero missing list, exact consecutive 1m grid, OHLC envelopes, uniqueness and full replay decision-window coverage.
- Candidate is partitioned at the chronological split and sent to the corresponding independent development/holdout replay. Report summary includes Mark diagnostics and top-level evidence manifest. CLI provenance SHA-256 covers full normalized input and embedded Mark archive.
- Report schema advanced to `gold-scalper-chronological-holdout-v8`.
- Tests added for Mark observations, invalid OHLC, duplicate timestamps, complete evidence manifest, split partitioning, CLI file-in/file-out, incomplete grid and insufficient range coverage.
- No D1 writes, production deploy, Worker/Cron/Pages deployment, paper engine activation, secret changes or exchange orders.
- CI for exact current head is pending; do not claim green until the Collector Validation run on the final head completes.


 
Mark Price replay CI correction and validation:
- Initial Collector Validation [51570688162](https://github.com/danil0555/gold-bot/actions/runs/51570688162) failed only because the negative test's declared row count did not match its range, so it failed at the earlier count-integrity guard instead of the intended consecutive-grid assertion. Production validation behavior was correct; the test fixture was changed to keep row count/range consistent while placing one candle outside the grid.
- Corrected exact-code Collector Validation [51570791191](https://github.com/danil0555/gold-bot/actions/runs/51570791191) SUCCESS on code head `6b71d3bb53f672d096c706a25ac21a841a5139a3`; source/replay tests, D1 migration/preflight, and deployment workflow safety gates all passed.
- Mini App prototype [51570791184](https://github.com/danil0555/gold-bot/actions/runs/51570791184) remained in Chromium/WebKit installation at last poll; browser result not yet known.


 
Final v8 validation and next margin-data blocker:
- Collector Validation [51570791191](https://github.com/danil0555/gold-bot/actions/runs/51570791191) SUCCESS on code SHA `6b71d3bb53f672d096c706a25ac21a841a5139a3`; all source/replay tests, D1 preflight and workflow safety checks passed.
- Mini App prototype [51570797381](https://github.com/danil0555/gold-bot/actions/runs/51570797381) SUCCESS on the same code SHA. Chromium, mobile WebKit, JS syntax, static assets/API/security checks passed; live smoke against deployed read-only proxy was skipped. Read-only API validation [51570797366](https://github.com/danil0555/gold-bot/actions/runs/51570797366) SUCCESS.
- Margin tier source research: BingX's GOLD notice dated 2026-01-19 says the GOLD maintenance-margin schedule changed effective 2026-01-18 UTC, but the article itself gives the formula and links to a dynamic tier table rather than publishing the numerical GOLD tiers/maintenance amounts in article text. Formula: USDT-M maintenance margin = Mark notional × tier MMR − maintenance amount; liquidation additionally accounts for closing fees. Source: https://bingxservice.zendesk.com/hc/en-001/articles/14928555260559-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-in-Perpetual-Futures-2026-01-19
- Official BingX Swap API reference documents `GET /openApi/swap/v1/maintMarginRatio?symbol=...`, returning a `tiers` array; general reference declares HMAC-SHA256 authentication, and does not provide a historical tier archive or specify tier row fields in that section. Source: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-trade/api-reference.md
- No authenticated API call, account credential access or secret use was performed. Therefore numeric historical GOLD tiers remain unverified; current dynamic table cannot be safely backfilled to Jan 2026 or earlier. Need timestamped official tier snapshots / archived table evidence before liquidation accounting. Current GOLD article also says existing positions retain their prior margin rate after the update, so one current tier schedule cannot be retroactively applied to all positions.
- General official liquidation rules define isolated risk ratio using maintenance margin + closing fee divided by position margin + unrealized PnL. Source: https://bingx.com/en/support/articles/16934295548441-%D9%81%D0%B8%D1%8E%D1%87%D0%B5%D1%80%D0%B7%D0%BF%D0%B5%D1%80%D0%BF%D0%B5%D1%87%D1%83%D0%B0%D0%BB%D0%BA%D0%B0%D0%BB%D0%B8%D0%B4%D0%B0%D1%86%D0%B8%D1%8F
- PR branch still isolated; no D1/Worker/Cron/Pages deployment, paper engine activation, secret changes or exchange orders.


 
Final v8 validation after strengthening Mark candidate generation-time integrity:
- Added fail-closed check that candidate `generatedAt` must be at/after the exclusive range end; regression test covers stale candidate metadata.
- Collector Validation [51571094424](https://github.com/danil0555/gold-bot/actions/runs/51571094424) SUCCESS on exact code head `a695173dc81785a686ddf864d024b312467172a4`. Collector/replay tests, D1 preflight and workflow safety checks all passed.
- Mini App prototype [51571095509](https://github.com/danil0555/gold-bot/actions/runs/51571095509) was still installing Chromium/WebKit at last poll. The prior same-shell browser validation [51570797381](https://github.com/danil0555/gold-bot/actions/runs/51570797381) had SUCCESS on the earlier Mark Price code head; latest run is not yet complete.


 
### Follow-up: GOLD maintenance-margin rule chronology and endpoint authentication (2026-12-24)

A fresh check of BingX's official material found a second GOLD maintenance-margin change, effective 2026-05-19 (UTC+1), in addition to the previously documented 2026-01-18 change. The May notice explicitly says existing positions retain the maintenance-margin rate they had when opened; the latest schedule applies to new positions only. It restates USDT-M maintenance margin as Mark notional × MMR − maintenance amount, with closing fees included in liquidation threshold. Official notice: https://bingxservice.zendesk.com/hc/en-001/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19

This means the historical tier model needs effective-dated rule versions and position-open-time binding, not just a daily/current tier snapshot. We cannot safely apply the May schedule to positions opened before the change, nor infer the exact grandfathered tier from the current API.

Important API clarification confirmed against the official BingX API reference:
- `GET /openApi/swap/v1/maintMarginRatio` is documented in the **Perpetual Swap Trade** API reference, whose header states HMAC-SHA256 authentication.
- It requires common `timestamp`, API key header, signature, and authenticated request handling; rate limit 5/s per UID.
- Its documented response only specifies `data.tiers` as an array of tier objects; it does not document individual tier field names in the reference text and does not provide historical version retrieval.
- It is not a public market-data endpoint. We have not called it, accessed user credentials, or created/changed secrets.
Official API sources: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-trade/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/references/authentication.md

BingX's May notice links to an old maintenance-margin page, but the public page renders a dynamic generic contract route and the fetched page did not expose numerical GOLD rows. Therefore numeric historical tier rows and the exact January/May table deltas remain unavailable from verified text evidence. No tier values are hardcoded.

Operational conclusion: keep liquidation simulation BLOCKED. Next viable route is to ask the user to export/share a read-only screenshot or document of GOLD tier tables from BingX's trading information UI (including current and any available previous values), or obtain an official archived rule table. No account API key is required for a user-provided screenshot/document. The evidence needs tier bounds, MMR, maintenance amount, effective date/time and contract identifier. Existing positions must retain the rule version active at their entry.


 
README now documents the two verified GOLD maintenance-margin change dates, grandfathering behavior, authenticated tier endpoint limitation, required effective-dated tier evidence fields, and the explicit no-hardcoding / NOT_SIMULATED gate. This is documentation only; replay behavior is unchanged.


### Follow-up: scope-check of later BingX GOLD / TradFi notices (2026-12-24)

A further official-source search was performed for maintenance-margin changes after 2026-05-19 and for related GOLD-labelled instruments. No later notice specifically naming the exact perpetual contract `NCCOGOLD2USD-USDT` or GOLD(XAU) maintenance-margin tiers was verified in this search. This is a bounded search result, not proof that no later private/platform-side adjustment exists.

Important scope distinctions:
- BingX's 2026-09-30 TradFi risk-control explanation describes temporary restrictions near market open/close, possible dynamic leverage limits for new positions, and restrictions on reducing margin before close. It says existing positions are not affected by those temporary leverage restrictions. This is relevant operational context, but it does not publish historical MMR tier rows or maintenance amounts for `NCCOGOLD2USD-USDT`. Source: https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- BingX notices changing funding frequency for `PAXG(GOLD)` and `XAUT(GOLD)` in Standard Futures are separate products, not evidence for the `NCCOGOLD2USD-USDT` non-crypto commodity perpetual. Do not merge their funding schedules or margin parameters into this contract. Sources: https://bingx.com/en/support/articles/17555168725519 and https://bingxservice.zendesk.com/hc/en-001/articles/17552475080079-BingX-Adjusts-XAUT-GOLD-Funding-Rate-Settlement-Frequency-Standard-Futures
- Other XAU currency pairs (for example XAUINR / XAUJPY / XAUCHF) also have their own notices and must not be treated as the same contract.

The May 19 GOLD(XAU) grandfathering rule remains critical: position entry time selects the applicable tier version. Temporary risk controls, standard-futures funding notices and other XAU symbols are separate evidence classes. No numerical MMR/maintenance-amount rows were found, so liquidation remains `NOT_SIMULATED`. No authenticated endpoint, account credential, secret, production service, database, paper engine or exchange order was accessed or changed.



### Critical product-specific margin rule: Commodity Perpetual close-session uplift (2026-12-24)

A further official BingX product article was found for Commodity Perpetual Futures (the product family of the GOLD(XAU)USDT market page). It states:
- Five minutes before market close, the maintenance margin rate increases by 2.5% on top of its current value; the article's example changes 1.000% to 1.025% (a 1.025 multiplier, not +2.5 percentage points).
- This uplift affects existing positions, unlike the May 19 tier-table update's grandfathering of existing positions against the new base tier schedule.
- During a non-trading session, opening/closing positions and new/modified orders are not supported, while funding deductions may continue and can still contribute to liquidation risk.
- GOLD/SILVER's first-five-minutes 20x Take-Profit cap was removed effective 2026-01-16.
- The GOLD(XAU)USDT trading page describes the liquidation line as requiring both Last Price and Mark Price to reach it.
Sources: https://bingx.com/support/articles/14044674770447 and https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT

Implementation consequence: the replay needs a timestamped session-close calendar and a separate temporary MMR uplift applied to open positions during the five-minute pre-close window, in addition to the effective-dated base tier version bound at position entry. The 2.5% rule must be encoded as the documented example's relative uplift (rate × 1.025), not as +0.025 percentage points. The actual contract mapping between product page GOLD(XAU)USDT and API symbol `NCCOGOLD2USD-USDT` / contract_id `101773` still requires authoritative confirmation before applying the rule in code. The article's funding-frequency wording is generic and is not used to override the observed 4-hour settled-event history or current contract metadata.

This discovery supersedes the earlier assumption that no public product-specific close-session margin adjustment was known. Numeric base tier bounds/MMR/maintenance amounts and historical session times are still missing; liquidation remains `NOT_SIMULATED`. No production, D1, Worker/Cron, Pages, paper-engine, secrets or exchange actions were taken.


### Public GOLD(XAU)-USDT page visibility check — 2026-12-24

The unauthenticated public trading-page content was inspected after the multilingual help-center search. It confirms the dual-price liquidation wording but exposes no usable MMR tier schedule or maintenance amounts; indexed values for price/funding are placeholders and maximum leverage may render as 0X. These are missing/session-dependent display values, not actual contract parameters. No authenticated API was called and no credentials were used. This does not unblock liquidation simulation.

Source: https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT


### MMR archive route verification — 2026-12-24

Followed the official GOLD(XAU) MMR notice's “previous values” link; it resolves to the BTC-USDT old-maintenance-margin route. BingX's official margin terms state detailed leverage/margin and funding-history tables are available after login. The public maintenance-margin route returns no static tier rows in the unauthenticated page response. This reinforces the evidence boundary: no public GOLD historical tier archive has been recovered. Do not access private/account endpoints or request credentials. A manual UI export may establish current displayed tiers but cannot reconstruct historical effective-dated changes by itself. Liquidation remains NOT_SIMULATED.

Sources: https://bingx.com/en/support/articles/360045900114-perpetualfuturesbingxmargintradingterms ; https://bingx.com/en/tradeInfo/swap-trade-info?type=swap-maintenance-margin ; https://bingx.com/en/tradeInfo/perpetual/old-maintenance-margin-ratio/BTC-USDT


### Public historical-trades endpoint — research gate (2026-12-24)

Official BingX API documentation lists the unauthenticated USDⓢ-M endpoint `GET /openApi/swap/v1/market/historicalTrades`. Required inputs are `symbol` and a current Unix-millisecond `timestamp`; optional inputs are `fromId`, `recvWindow`, and `limit` (default 500, maximum 1000). The response contains transaction `id`, `price`, `qty`, `quoteQty`, `time`, and `isBuyerMaker`; documented rate limit is 1 request/second. This is a plausible source for trade-level execution/markout evidence, unlike OHLCV bars.

Important limits: the public reference does not specify a guaranteed historical lookback, whether `fromId` advances or retreats, ID continuity, stable ordering, retention, or whether the exact GOLD API symbol is accepted. Therefore it is not yet evidence of a complete seven-day trade archive. The separate recent-trades endpoint is not a substitute: its documented limit is max 1000, and the BingX-API reference records a production observation where requested limit values were not reliably enforced. Do not treat returned row count as coverage.

Next validation must be a narrowly bounded, public, read-only probe for the exact API symbol `NCCOGOLD2USD-USDT`: validate response envelope/types, timestamp units/order, ID monotonicity and page overlap/gaps, repeated-call behavior, actual oldest returned time, and request spacing >=1 second. Fail closed on empty/malformed data, duplicate IDs, non-monotonic pages, rate limits, or uncertain cursor semantics. Only after a successful probe should a separate manual-only bounded collector be designed. Keep it independent of Worker/Cron/D1 and do not infer fills solely from trade prints; pair trade prints with contemporaneous Bid/Ask/depth before calibrating slippage.

Sources: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md (Historical Trades §10, Recent Trades §3); https://developers.bingx.com/.

No network probe, D1 write/import/migration, Worker/Cron/Pages deployment, secret change, paper-engine activation, production change or exchange order was performed in this research step. The current Mini App remains unchanged.


### Historical Trades probe implementation (2026-12-24)

Added `miniapp/gold-collector/probe-historical-trades.mjs` and mocked tests. Default mode is plan-only; `--fetch` makes exactly one public GET to `/openApi/swap/v1/market/historicalTrades` for `NCCOGOLD2USD-USDT`. Request limit is hard-capped at 20; timeout 10s; no retries, no credentials, no parallel requests. Validates API envelope, nonempty array, decimal string IDs, unique IDs, positive numeric price/qty/quoteQty, millisecond timestamps, and boolean `isBuyerMaker`. Reports observed ID/time ordering but does not assume which direction is canonical. Creates output exclusively (`wx`).

Added `.github/workflows/gold-historical-trades-probe.yml`, `workflow_dispatch` only, no push/schedule trigger. It runs offline tests before making one bounded request and uploads the evidence artifact for seven days. The existing Collector Validation workflow now runs the mocked tests and checks that the new workflow is manual-only. This workflow has not yet been dispatched: no live GOLD trades have been retrieved. A successful artifact would confirm endpoint acceptance and a small current sample only, not historical coverage or pagination semantics.

Commits: probe `45fff92421b8fb49edf9a1e7633a35b2fbfcbd89`; tests `cdd2685ec6453d9e312bcde35997706055dac097`; manual workflow `55a11cd462ae3f33ddac70673c01197567ec0188`; output newline fix `900c1fd1594eedd55e5b099d9422e4691ab0b4e5`; validation integration `9fd06c3b98f995c32ecf3506cf8230d7b2cc8f5f`.

No D1/Worker/Cron/Pages/main/FadeHost changes, no secrets, no paper engine, and no exchange orders.


### Historical Trades workflow unblock and CI follow-up — 2026-12-24

The user explicitly authorized adding only `.github/workflows/gold-historical-trades-probe.yml` to `main`, with no other PR #337 files copied. A subsequent read confirms that exact workflow exists on both `main` and `feature/gold-scalper-m1-backfill`; the main-branch file blob is `9821ce474d0d2191f93a1c7482891e45557e3572`. It remains `workflow_dispatch` only, contents:read, and checks out the selected feature revision. GitHub's manual-run documentation confirms this default-branch requirement and the branch selector flow. No other main file was changed in this follow-up.

Exact PR head `6d09f80d52302b822e506c7776ebb45b48cf58de` Actions completed: Mini App read-only API validation SUCCESS (run `51590671341`), Mini App prototype validation SUCCESS (run `51590671370`), GOLD shadow collector validation FAILURE (run `51590671238`). The failure was isolated to the Historical Trades test: `test-probe-historical-trades.mjs` rejected a valid decimal ID in its first fixture, at the decimal-ID check. No later collector/D1/deployment checks ran in that job. The source validator was made explicit using an ASCII digit-range check rather than a regex, in commit `e4741a1ddc19fc50d9f11eefb280fe539717db2c`. This is a feature-branch-only change. The new head's workflow run list had not yet populated at the time of this note; do not claim the fix passed until an exact-head run is observed.

PR #337 remains Draft/open/unmerged. The main workflow file is present, so the user can now open the workflow and choose `feature/gold-scalper-m1-backfill`; however the live BingX request has NOT been made. The workflow, when manually dispatched, runs offline tests first, then exactly one public GET for `NCCOGOLD2USD-USDT`, max 20 rows, 10-second timeout, no retries or credentials, and uploads a seven-day artifact. No D1 writes/import/migration, Worker/Cron/Pages deployment, secret changes, paper-engine activation, production/FadeHost changes or exchange orders were performed.


### Historical Trades probe CI green — 2026-12-24 (exact feature head)

The user's authorization to continue is recorded. PR #337 is still OPEN, Draft, unmerged, mergeable; latest observed head at this check: `3af5c4fcfd7f5493f90ff82c819a0cedcfd95e72`. Exact-head Actions are now all SUCCESS:
- Collector Validation run `51592519615` (run 839), including source tests, D1/schema preflight and manual deployment safety checks.
- Mini App read-only API validation run `51592519630` (run 581).
- Mini App prototype validation run `51592519645` (run 1581), Chromium and mobile WebKit passed; live deployed proxy smoke was SKIPPED, not tested.

The earlier Collector Validation failure on head `6d09f80d52302b822e506c7776ebb45b48cf58de` was fixed by explicit ASCII-digit trade-ID validation in the probe. Latest feature file blob SHA for `probe-historical-trades.mjs`: `474be854a81747ff71257bdea23f4b8c6ab8b5f4`; test blob SHA: `41fe812f643b49507ecbf3df9c57ae1baaedce43`. Source/test review confirms: plan-only default; fixed symbol `NCCOGOLD2USD-USDT`; one public GET only when `--fetch`; CLI limit 1..20; 10s timeout; no retry; validates decimal ID, unique IDs, positive price/qty/quoteQty, Unix-ms timestamp and boolean `isBuyerMaker`; exclusive JSON output. These are one-snapshot observations, not complete history or executable fills.

The manual workflow is verified ACTIVE on default branch `main` (workflow ID `466866144`, path `.github/workflows/gold-historical-trades-probe.yml`). It is still `workflow_dispatch` only and has no automatic trigger. No matching manual workflow run/artifact has been established in the current check; user has not reported dispatch. The UI workflow URL is https://github.com/danil0555/gold-bot/actions/workflows/gold-historical-trades-probe.yml. Select branch `feature/gold-scalper-m1-backfill`, then Run workflow. Do not claim a live BingX response until run + artifact are verified.

No Mini App code, production, FadeHost, D1, Worker, Cron, Pages, secrets, paper engine, or exchange orders were changed/activated. PR remains Draft.


### Historical trade ID precision hardening — 2026-12-24

A further code review found the validator converted any ID to String before checking digits. That would silently accept a JSON numeric ID even though the BingX response contract documents IDs as strings; large numeric IDs can lose integer precision during JSON parsing. The validator now requires `typeof id === "string"` before checking ASCII digits, and a regression test rejects numeric IDs. Feature-only commits: source `e8bd8c40698ea3788799fd7f859bd352ab674a7d`; test `6c077500d2b59b38715125bc4d4d35b07ef83041`. This is a conservative schema-validation hardening, not evidence about live API responses.

The preceding code/test head `3af5c4fcfd7f5493f90ff82c819a0cedcfd95e72` had all three Actions green (Collector `51592519615`, read-only API `51592519630`, prototype `51592519645`). The newer ID-string hardening head `6c077500d2b59b38715125bc4d4d35b07ef83041` had no workflow runs returned at the last poll; exact-head CI remains pending/unverified. PR #337 remains Draft/open/unmerged.

Manual Historical Trades workflow remains active on main, ID `466866144`, and workflow_dispatch-only. No run/artifact is verified. User must select `feature/gold-scalper-m1-backfill` and click Run workflow to make the one bounded public BingX GET. No Mini App, D1, Worker/Cron/Pages, secrets, production/FadeHost, paper engine, or exchange orders were changed/activated.


### 2026-12-24 — exact-head CI and adjacent workflow audit

- Rechecked PR #337 head `a26732c5be5717193488991dc4687c92d3049213`: Collector Validation run [51594140599](https://github.com/danil0555/gold-bot/actions/runs/51594140599) SUCCESS; Mini App read-only API [51594140657](https://github.com/danil0555/gold-bot/actions/runs/51594140657) SUCCESS; Mini App prototype [51594140707](https://github.com/danil0555/gold-bot/actions/runs/51594140707) SUCCESS. PR #337 is still open, Draft, unmerged; GitHub currently reports mergeable=true.
- The prototype run's deployed proxy smoke remains SKIPPED. These checks do not publish the Mini App or deploy the Worker.
- The same push also triggered `gold-funding-schedule-evidence.yml` run [51594133158](https://github.com/danil0555/gold-bot/actions/runs/51594133158), conclusion FAILURE. GitHub's jobs endpoint returned an empty job list for this run, so the precise failure stage is not established. Static inspection of the feature-branch YAML shows inconsistent indentation in the embedded Python heredoc around `quality` and `GITHUB_STEP_SUMMARY` writes; treat this as a likely workflow defect, not a confirmed root cause. Do not rely on this failed run as funding evidence. No rerun or workflow edit was made.
- The manual Historical Trades workflow remains untriggered: no run ID or artifact was found in the known workflow history. The user has not confirmed dispatch. No endpoint response or historical coverage can be inferred.
- Current official BingX swap-market reference still describes Historical Trades as a public endpoint requiring symbol + current millisecond timestamp, with optional fromId/limit, response ID as string, and 1 request/second. It does not specify retention or cursor traversal semantics. Source: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
- No D1 writes/import/migration, Worker/Cron/Pages deployment, secret change, paper activation, production bot change, or exchange order occurred.


### 2026-12-24 — funding workflow indentation repair

- Confirmed the feature-branch `.github/workflows/gold-funding-schedule-evidence.yml` had a malformed embedded Python heredoc: four `quality` assertions were dedented out of the Python script/YAML block, and three `f.write()` statements were outside the summary-file context manager. This was a real source defect; however, the prior failed run's jobs endpoint returned no jobs, so its exact failure stage/root cause is still not proven.
- Repaired the Python block on `feature/gold-scalper-m1-backfill` only. The validation now keeps schema/range/funding/contract/premiumIndex/schedule checks within the heredoc, hashes the artifact using a context-managed file handle, and writes all summary lines inside the summary-file context manager. It also reports source timestamp quality and schedule-at-capture metadata.
- Feature-only commit: `8893194330ad2f0d7f097800b3c3e399f202fa17`; workflow blob `2e41d80037772d636e2aa3d26abc4e86c65e6076`.
- Inspected the producer `capture-funding-schedule.mjs`: it emits the referenced `dataQuality.premiumIndex.max_age_ms`, `age_ms`, `dataQuality.tradingSchedule.response_captured_at` and `session_at_capture`, plus `contractMetadata.source_update_timestamp = NOT_PROVIDED`; the new assertions match those emitted fields.
- No Actions run was returned for the repair commit at the time of this checkpoint, and the previous run's jobs endpoint remains empty. Therefore the repair is committed but not CI-verified yet. Do not claim a successful rerun or new funding artifact.
- PR #337 remains Draft/open/unmerged. The three prior successful checks were on code/test SHA `a26732c5be5717193488991dc4687c92d3049213`; they do not prove this workflow-only repair. No D1 writes/import/migration, Worker/Cron/Pages deployment, secret changes, production/FadeHost changes, paper activation, or exchange orders.


### 2026-12-24 — historical-trades decimal precision hardening

- Rechecked the official BingX swap Historical Trades reference: `id`, `price`, `qty`, and `quoteQty` are documented as strings; `time` is millisecond int64 and `isBuyerMaker` boolean. Source: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
- The probe already required string IDs, but its decimal validator also accepted JSON numbers and non-decimal Number syntaxes. Tightened it to accept only plain positive decimal strings for price/qty/quoteQty, avoiding binary floating-point precision loss and rejecting exponent/hex forms.
- Feature-only source commit: `881613c8d088138aade577a24caa92949abdba6e`; regression tests commit: `6a7a8f9cb4f72994ae8a4aa032d2f704d4f0f839`.
- Tests added for numeric price, exponent-form quantity, and hexadecimal quoteQty rejection. Exact-head Actions have not returned runs yet; this change is not CI-verified. PR #337 remains Draft/open/unmerged. The latest connector snapshot reports `mergeable=false`, but no merge-conflict diagnosis has been established; treat mergeability as unresolved.
- No live Historical Trades request, D1 write, deployment, secret change, paper activation, production change, or exchange order.


### Validation-regex correction — 2026-12-24

A source re-read caught an escaping error in the first decimal-string hardening commit: the regular expression was written with doubled backslashes, which would not match ordinary decimal strings. Corrected the source to the intended ASCII decimal grammar `^\\d+(?:\\.\\d+)?$` (single regex escapes in the JavaScript file). Re-read the exact GitHub file and exercised the equivalent regex against decimal/integer, exponent, and hexadecimal samples; plain decimal/integer forms pass, exponent and hex forms fail. Source correction commit: `228f5bb7f845dc753eeac4d281aa46dd51d00827`. This small regex check is not a substitute for running the complete Node test suite; exact-head Actions are still absent. PR #337 remains Draft/open/unmerged; raw GitHub API reports `mergeable_state=unknown`, not a confirmed conflict. No live request or artifact exists.


### 2026-12-24 — decimal validation without floating-point coercion

Static review found a precision defect in the newly added positive-decimal validator: converting exchange decimal strings to JavaScript `Number` can round valid values and reject extremely small/large decimal strings through underflow/overflow. Replaced that conversion with lexical positivity validation (`/[1-9]/`) after strict plain-decimal syntax validation; values remain strings end-to-end. Added regressions for zero-only decimals, a very small positive decimal, and a very large positive decimal. Feature commits: validator `19b1e0eb009dca39f02929157a1770dafab71612`; tests `1542945ca31f125124ef42f0b99a5b622fcd2307`. This is a static source review only: exact-head Node/Actions execution has not yet been observed. The manual Historical Trades workflow remains undispatched and no live API sample/artifact exists. PR #337 remains draft/open/unmerged; latest metadata reports mergeable true. No D1, Worker/Cron/Pages deployment, secrets, paper activation, production changes or exchange orders.


### 2026-12-24 — decimal validator CI correction and verification

The first exact-head run for decimal precision hardening exposed a stale test expectation, not a validator defect: the test passed `price: "NaN"` and expected `/positive/`, while strict decimal grammar correctly rejects it earlier with `decimal string`. Corrected the assertion in `test-probe-historical-trades.mjs`, commit `c21323623510f8b4802cd65ab53fd4886ce2a72f`.

Exact HEAD `c21323623510f8b4802cd65ab53fd4886ce2a72f` verification observed:
- GOLD shadow collector validation push run `51599833954` SUCCESS.
- GOLD shadow collector validation PR run `51599841715` SUCCESS.
- Mini App read-only API PR run `51599841685` SUCCESS.
- Mini App prototype push run `51599833972` and PR run `51599841712` were still in progress at the last poll; do not mark the full three-workflow matrix green until both conclude.
- Earlier HEAD `910271017d2c898df4407a2f94dd04bbc3de1fe7` prototype and API PR runs succeeded; collector validation failed solely on the stale `/positive/` assertion, now corrected.

Cloudflare's GitHub App separately reported a failed `Workers Builds: gold-scalper-shadow-collector` check on `910271017d2c898df4407a2f94dd04bbc3de1fe7` (check run `159484487443`). This is not a GitHub Actions validation failure and does not establish a successful deployment; no Worker deployment is claimed. Need inspect the Cloudflare build failure reason before treating that integration check as resolved.

The manual Historical Trades workflow remains undispatched and no live sample/artifact exists. PR #337 remains draft/open/unmerged. No D1 import/migration, Worker/Cron/Pages deployment, secret change, paper activation, production change or exchange order.


### 2026-12-24 — CI follow-up and Cloudflare build boundary review

Re-polled exact current documentation HEAD `f6e0cb481f3e421c4f5006958b95eff997f2c86c`:
- GOLD shadow collector validation PR run `51599947917`: SUCCESS.
- Mini App read-only API validation PR run `51599947981`: SUCCESS.
- Mini App prototype validation PR run `51599948127`: still IN_PROGRESS at last poll, waiting at Chromium/WebKit installation; browser tests and remaining checks not yet complete.
Thus 2/3 required workflows are green on this exact HEAD; do not call the whole matrix green yet.

Inspected PR check runs for prior head `910271017...`: Cloudflare GitHub App check `Workers Builds: gold-scalper-shadow-collector` run/check `159484487443` failed, but the public check summary exposes only build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16` and no failure details. Its details link is Cloudflare dashboard-only; cannot infer root cause from public GitHub metadata. Do not retry/deploy or change Cloudflare settings without explicit permission.

Inspected `miniapp/gold-collector/wrangler.toml`: it declares worker `gold-scalper-shadow-collector`, `main = src/index.js`, a per-minute cron (`* * * * *`), D1 binding `GOLD_RESEARCH_DB` to `gold-scalper-research`, and paper engine var false. This is repository configuration only; it is not evidence that the worker is deployed or cron is active. No Worker deployment, cron edit, D1 mutation or production operation was performed.

PR #337 remains open, draft, unmerged; latest metadata at poll: mergeable true, mergeable_state unstable. Historical Trades manual probe still undispatched; no real API response/artifact. No production, D1, secrets, paper activation, Pages or exchange-order changes.


### 2026-12-24 — validation matrix completed on prior code HEAD; latest documentation HEAD rechecking

Confirmed all three PR validation workflows completed SUCCESS on code HEAD `f6e0cb481f3e421c4f5006958b95eff997f2c86c`: collector `51599947917`, read-only API `51599947981`, prototype `51599948127`. This is the first fully green three-workflow matrix after the decimal validator correction.

Documentation commits advanced PR HEAD to `58dedb310df80e8ae193fcf7cf776d2f9d1bcb64`; exact-head Actions were re-triggered. At last poll on `58dedb31...`: read-only API run `51600230638` SUCCESS; collector run `51600230611` QUEUED; prototype run `51600230606` IN_PROGRESS. Do not mark the latest PR HEAD fully green until both remaining runs finish. PR #337 remains draft/open/unmerged.

Static Worker source/README review confirms the code path is designed to write candles/quotes/run records to D1 when invoked and Wrangler config declares a per-minute Cron; README explicitly says migration 0003 is unapplied and Worker has not been deliberately deployed with the paper engine. This reinforces the safety boundary: no deploy, Cron operation, D1 write/migration, or paper activation has been performed here. Cloudflare build check failure remains opaque from public GitHub metadata (build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16` only); cannot diagnose without dashboard build logs.

Historical Trades manual probe remains undispatched and has no live response/artifact. No secrets, production, Pages or exchange-order changes.


### 2026-12-24 — exact latest HEAD CI confirmation

Polled Actions after documentation checkpoint `ee6c626d500dbf3ce967d52d4b0f843614aeb445`. All three required PR workflows are SUCCESS on this exact HEAD: read-only API `51600341675`, Mini App prototype `51600341692`, GOLD shadow collector `51600341815`. PR #337 remains draft/open/unmerged. The earlier fully green code validation on `f6e0cb48` and subsequent exact-head validations are now both complete. This establishes automated CI only, not a live Worker deployment or Pages publication.

Cloudflare Workers Build failure `159484487443` remains unclassified: GitHub's public check summary gives only build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16`; Cloudflare dashboard build logs require the connected account session, and no Cloudflare connector is available here. Do not retry deployment or alter Worker/Cron/D1. Manual Historical Trades probe remains undispatched. No production, D1, secrets, paper activation, Pages or exchange-order changes.


### 2026-12-24 — latest HEAD CI and deployment-gate inspection

On PR HEAD `759e63094bc79210936661d2c2d4c3615bea95ee`, read-only API run `51602511465` SUCCESS and collector run `51602511528` SUCCESS. Prototype run `51602511555` remains IN_PROGRESS; its only active step at last poll was installing Chromium and WebKit. PR #337 remains draft/open/unmerged.

Inspected `.github/workflows/miniapp-worker-deploy.yml` and `miniapp/worker/wrangler.toml`. The Mini App proxy deployment workflow is gated to branch `research/telegram-mini-app`; manual dispatch requires explicit boolean `confirm_worker_deploy=true` and protected GitHub environment `miniapp-worker-production`, while push deployment additionally requires `[publish-approved-miniapp]`. The current PR feature branch is not a deployment target. This confirms no Mini App proxy deployment was triggered by these feature-branch documentation commits. Separate collector Wrangler config still declares per-minute Cron/D1 binding; no deployment or remote D1 operation was performed.

Cloudflare Workers Builds check `159484487443` remains opaque from public GitHub summary; it points to Cloudflare dashboard build `d5489f5e-605b-4f16-aebd-f2a2328b0f16`. No Cloudflare account connector/dashboard logs are available in this session, so root cause cannot be established. Do not retry build/deploy or change settings without authorization. Manual Historical Trades probe remains undispatched. No secrets, production, Pages, paper activation, D1 mutation or exchange orders.


### 2026-12-24 — exact latest HEAD CI confirmation and bounded research review

PR #337 exact HEAD `57f690f38caea9cd1c50cf475a024a67b82a6524` has all three required GitHub Actions PR validations completed successfully:
- Mini App read-only API: run `51602641428`, job `validate`, SUCCESS.
- GOLD shadow collector: run `51602641468`, job `validate`, SUCCESS.
- Mini App prototype: run `51602641550`, job `validate`, SUCCESS.
No failed steps were reported in these jobs. A separate push-event run list for this SHA was empty. PR remains open and Draft; no merge occurred.

Static review of the Mark Price M1 backfill candidate confirms: exact fixed symbol `NCCOGOLD2USD-USDT`, 1-minute candles, max seven-day range, closed-minute guard, 300-bar pages, >=1.5s between request starts, 10s per-request timeout, no retry, strict timestamp/OHLCV validation, explicit missing-grid accounting, exclusive output creation, and no D1 writer. The dedicated workflow's specified seven-day sample requires 34 public read requests (not one request); the workflow is scoped to the feature branch and only runs on workflow-file push or manual dispatch. This is a research artifact, not a production data import.

Reviewed historical replay: Mark Price candles and funding observations are kept as annotations; Mark touches do not close positions or represent fills, funding cashflow remains blocked pending GOLD-specific directional settlement semantics, and liquidation remains not simulated because numerical margin tiers and dual-price trigger evidence are unavailable. These limitations must remain in force.

Historical Trades probe remains manual-only and undispatched; no live response or artifact is available. PR #337 remains draft/open/unmerged. The current CI result proves automated validation only, not a live Worker, Cron, D1, or Mini App deployment. No D1 writes/migrations, Worker/Cron deployment, Pages publication, secrets, paper-engine activation, production changes, or exchange orders were performed.


### 2026-12-24 — Cloudflare preview check remains failed on exact HEAD

Exact HEAD `78815c8ff262776b7f3fafdf036cf85e6caca525` has all three GitHub Actions PR validations SUCCESS: read-only API `51607941207`, collector `51607941218`, prototype `51607941304`. However GitHub check-runs API separately reports Cloudflare Workers and Pages check `Workers Builds: gold-scalper-shadow-collector` FAILED on this same SHA. Build ID: `344dc5e6-d01d-4474-a918-2fc9ffe8ba25`; details URL: https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/services/view/gold-scalper-shadow-collector/production/builds/344dc5e6-d01d-4474-a918-2fc9ffe8ba25. Public GitHub check output exposes only build ID and Worker name, no diagnostic. Cloudflare dashboard page is not accessible to the current session, and no Cloudflare connector is available. Root cause remains UNKNOWN; do not infer a code/config fix or claim deployment. Cloudflare status is Not deployed.

Static review confirms the collector Wrangler config names the isolated Worker and D1 binding and declares a per-minute Cron; README explicitly says remote migrations 0003–0005 have not been applied and the Worker has not been deliberately deployed with the paper engine. Deployment workflow remains separately approval-gated and targets `feature/gold-scalper-module`, not this research branch. Do not trigger it. No D1 mutation/migration, Worker/Cron deploy, Pages publish, secrets, paper activation, production change or exchange order.

PR #337 remains Draft/open/unmerged. The latest exact-head GitHub Actions matrix is green but Cloudflare preview build is not. Next diagnostic requires the authenticated Cloudflare build log shown at the details URL above; until then no speculative repair. Historical Trades manual probe remains undispatched, with no live artifact.


### 2026-12-24 — Cloudflare Preview failure diagnosis refined from supplied log

User supplied the Cloudflare build log timestamped 2026-12-24 14:47 UTC. Python dependency installation from repository-root `requirements.txt` completed successfully; the failure is at `npx wrangler preview`, which exits because the active Wrangler config lacks a required `previews` block. This is a Preview-command/configuration failure, not a Python dependency failure and not evidence that collector JavaScript tests fail.

Verified exact branch configuration:
- `feature/gold-scalper-m1-backfill`: `miniapp/gold-collector/wrangler.toml` has no `[previews]`.
- Cloudflare Production branch `feature/gold-scalper-module`: same config also has no `[previews]`.
- `research/telegram-mini-app`: its config has an empty `[previews]` block, but this branch is neither PR #337 head nor Cloudflare Production branch.
- PR #337 head is `82984535ea8d578136e1d4a260a595aa4f0aef45`, base `feature/gold-scalper-module`; PR remains open, Draft, unmerged, mergeable=true, mergeable_state=unstable.

Official Cloudflare docs (updated 2026-12-16) establish that Preview uses the config from the current branch; an empty `previews` block is valid. Preview settings do not inherit production bindings/vars. D1 bindings must be explicitly configured under `previews` and pointed to a Preview-safe database; Cron Triggers and production routes must not be put under `previews`. Thus an empty block would satisfy Wrangler's immediate config check but would leave Preview without the top-level D1 binding and paper-engine var; Cron is not activated for Preview. Do not copy the production D1 binding into Preview.

The supplied log also reports Python dependency installation from the repository-level `requirements.txt`, while `miniapp/gold-collector` has no local `requirements.txt`. Cloudflare docs say Root directory determines where build commands run. This is a second configuration clue, but the log alone does not prove which saved Root directory setting was active for that build; re-check the saved Build settings before concluding it was unset.

No code/config fix was pushed because a commit to the connected non-production branch may automatically create/update a Cloudflare Worker Preview. User has not separately authorized a Preview deployment. Do not change Production branch, Build settings, deploy/Preview command, D1 bindings, Cron, or deploy Worker. Next safe action: verify Cloudflare Settings > Build values (Root directory, Build command, Preview command, Production branch, Preview Builds toggle) against the expected project path; do not press retry/deploy. If a Preview is later explicitly authorized, use an empty `[previews]` block only for a no-binding/no-Cron preview, or configure a separate test D1 binding before testing D1-dependent routes.

Exact PR Actions on HEAD `82984535ea8d578136e1d4a260a595aa4f0aef45`: collector `51608408059` SUCCESS, read-only API `51608408048` SUCCESS, prototype `51608407999` SUCCESS. These are GitHub CI results only; Cloudflare Preview still failed and no Worker was deployed. No D1 writes/migrations, Cron operation, Pages publication, secrets, paper-engine activation, production changes, or exchange orders.


### GOLD contract quantity normalization + exact-head validation — 2026-12-24

A source audit of the public BingX GOLD contract metadata identified a unit mismatch in the paper accounting model. The observed contract metadata reports `size=0.0001` and `tradeMinQuantity=0.0006`; independent public trade checks showed `price × qty` agrees with `quoteQty` to cent rounding. For this linear USDT-M GOLD contract, quantities are therefore treated as base-asset coin units; multiplying them again by the raw `size` would distort notional, fees and PnL. The implementation now stores raw BingX `size` separately as `exchange_size` and sets the accounting multiplier `contract_size=1.0`.

Added migration `0006_normalize_coin_quantity_contract_size.sql` to add `exchange_size` to `contract_specs` and `contract_specs_history`, preserve prior raw `contract_size` values into the new field, and normalize those two metadata tables to multiplier 1.0. Collector parsing, D1 upsert/history writes, README and schema/preflight tests were updated. The paper-engine and historical-replay regression suites pass with the normalized metadata. The migration has only been exercised against local SQLite fixtures; it has NOT been applied to remote D1. No live D1 rows were read/exported in this checkpoint.

A sequence of CI fixture corrections was required: the legacy metadata fixture was isolated under a separate symbol, the history assertion was corrected to query the row it inserted, and the D1 upgrade preflight was scoped to the observed 0001+0002 schema upgrading through 0003–0005 while migration 0006 is independently exercised by the paper schema test. Final exact-head validation for `cb784a2ded0602b39f849fcf4fa8785bc0ecc451`:
- GOLD shadow collector validation [51638329190](https://github.com/danil0555/gold-bot/actions/runs/51638329190) — SUCCESS, including collector source, paper-store, shadow-engine, historical replay, D1 schema/migration tests and manual deploy safety gates.
- Mini App read-only API validation [51638329057](https://github.com/danil0555/gold-bot/actions/runs/51638329057) — SUCCESS.
- Mini App prototype validation [51638329133](https://github.com/danil0555/gold-bot/actions/runs/51638329133) — SUCCESS, Chromium and mobile WebKit; live deployed market-proxy smoke step SKIPPED.
- Cloudflare Workers Builds check for the same branch resolved to Preview path and completed SUCCESS: build UUID `58c0aacc-8191-4e3e-a775-7ed99e2e54ab`, branch `feature/gold-scalper-m1-backfill`. This is a Preview build, not a Production deployment.

PR #337 remains Draft/open/unmerged: https://github.com/danil0555/gold-bot/pull/337. Current observed head at this checkpoint: `cb784a2ded0602b39f849fcf4fa8785bc0ecc451`. Preview isolation remains required; `GOLD_PAPER_ENGINE_ENABLED=false`, no Production D1 binding on Preview, and no exchange orders.

Outstanding gate: obtain a separate user-owned Cloudflare API token with D1 Read only, then perform a bounded read-only export/schema/data-quality audit of the actual remote `gold-scalper-research` D1 database. Existing Preview diagnostic token does not have D1 Read. Do not apply migration 0003, 0004, 0005 or 0006 to remote D1, do not enable the paper engine, and do not deploy Production. Historical liquidation/maintenance-margin simulation remains NOT_SIMULATED until contract-specific historical MMR tiers, maintenance amounts, funding/fees and liquidation rules are sourced.


### Mini App mobile WebKit fixture CORS regression resolved — 2026-12-24

A later exact-head prototype run on the documentation-only commit `b4b7694c3b4b2d5b99ccf82854a8ba094ace9471` failed in mobile WebKit because the isolated browser fixture's OPTIONS response omitted a preflight header. The fixture read `request.headers()`, which did not include every preflight header. Commit `879ccb07b8c97fccbd34b31e93f83799386b803d` switches to Playwright `request.allHeaders()`, preserving the existing Access-Control-Allow-Private-Network handling. This is a test-fixture change only; production Mini App and Worker behavior were not changed.

Exact-head validations on `879ccb07b8c97fccbd34b31e93f83799386b803d`:
- Mini App prototype PR run [51638976465](https://github.com/danil0555/gold-bot/actions/runs/51638976465) SUCCESS — Chromium and mobile WebKit.
- Mini App prototype push run [51638969172](https://github.com/danil0555/gold-bot/actions/runs/51638969172) SUCCESS.
- GOLD shadow collector [51638976460](https://github.com/danil0555/gold-bot/actions/runs/51638976460) SUCCESS.
- Mini App read-only API [51638976422](https://github.com/danil0555/gold-bot/actions/runs/51638976422) SUCCESS.
- Cloudflare Workers Builds check SUCCESS as Preview, build UUID `ab6eefc9-5817-4955-b2da-792762519f29`; no Production deployment.

The separate 2.5-hour public GOLD+BTC microstructure capture [51633817290](https://github.com/danil0555/gold-bot/actions/runs/51633817290) is still in progress; no final artifact/report exists yet. The initial 5-minute probe's `minute_candles` table was empty despite the channel subscription acknowledgement; the longer capture is expected to determine whether this was simply insufficient boundary coverage or a feed/parser issue. Do not claim kline persistence until its artifact is validated.


## 2026-12-24 — read-only D1 schema audit prepared; waiting for D1 Read credential

- Added `scripts/d1_readonly_schema_audit.py` and unit tests. The script uses a single fixed `SELECT name,type,sql FROM sqlite_master` against the known research database UUID `8f2c116c-6342-4e90-b34f-70d162207d00`.
- Added workflow `.github/workflows/gold-d1-read-only-schema-audit.yml`, restricted to the feature branch and a one-time sentinel file. It expects GitHub Actions secret `CLOUDFLARE_D1_READ_TOKEN`; it does not run until that secret and the sentinel are provided.
- The script calls only the D1 `/query` endpoint; it does not use `/export`, `/raw`, import, migrations, database management, or Worker deployment. It verifies API `rows_written=0`, never prints the token, and uploads a bounded schema artifact. No remote query has been run yet.
- Cloudflare's current API docs explicitly accept `D1 Read` for the `/query` endpoint. The database export endpoint requires `D1 Write`, so it is intentionally excluded. Sources: https://developers.cloudflare.com/api/d1/methods/query/ and https://developers.cloudflare.com/d1/observability/debug-d1/
- Unit tests passed in GOLD collector validation [51639718556](https://github.com/danil0555/gold-bot/actions/runs/51639718556): mocked SELECT-only response accepted, any nonzero rows_written rejected. Added workflow YAML and static endpoint/safety checks.
- Next user action: create a separate user-owned token scoped to this account with only Account `D1 Read` (no D1 Write), then add its secret value in GitHub Actions as `CLOUDFLARE_D1_READ_TOKEN`. Do not replace the existing Preview token. After confirmation, trigger the one-time schema inventory; only then design bounded candle/quote row exports from observed schema.
- PR #337 remains Draft/open/unmerged. No D1 remote writes/migrations, Preview binding changes, Worker deploy, Production deploy, paper-engine activation, or exchange orders.
