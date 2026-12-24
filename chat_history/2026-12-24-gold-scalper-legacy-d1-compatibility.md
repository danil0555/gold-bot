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


## Locked Bid/Ask snapshot rejection — 2026-12-24
- Source review found `parseQuote` rejected crossed books (`ask < bid`) but accepted locked books (`ask === bid`). A zero-spread top-of-book snapshot is not a valid executable Bid/Ask observation for this paper execution model and should not be persisted as a valid quote.
- Changed `miniapp/gold-collector/src/index.js` to reject `ask <= bid`; added regression coverage in `miniapp/gold-collector/test.mjs` for locked quotes while retaining the existing crossed-book test.
- Code commit `e8c66c0eeda29b8e69239f2adfa53b2370812373`; regression-test commit `3ddce84c81e3c1abe5067f97150303805cff201b`; validation-workflow manual-dispatch enablement commit `4fa8b6f0f235b95bc42ec50ad885c3763d7a25e6`.
- Collector Validation exact current HEAD `4fa8b6f...`: run [51643029923](https://github.com/danil0555/gold-bot/actions/runs/51643029923) SUCCESS. The code/test commit's Collector Validation [51642988840](https://github.com/danil0555/gold-bot/actions/runs/51642988840) also SUCCESS. Preview artifact [51643030025](https://github.com/danil0555/gold-bot/actions/runs/51643030025) was still in progress at checkpoint; Mini App run [51642988899](https://github.com/danil0555/gold-bot/actions/runs/51642988899) was still in progress on code/test SHA.
- Added `workflow_dispatch` to `.github/workflows/gold-collector-validation.yml` so this validation can be manually run on demand in future; push-path validation also ran successfully. No deployment workflow was dispatched.
- Branch current HEAD at checkpoint: `4fa8b6f0f235b95bc42ec50ad885c3763d7a25e6`. PR #279 is CLOSED/MERGED (merge commit `ac08b0ed44521bf1cbb165587868579df9a50b37`); the active feature branch remains the working line for subsequent commits.
- No D1 migrations, Worker deployment, Pages publication, export token or engine activation. Remote D1 remains on 0001+0002 per latest verified schema evidence; actual immutable export/replay still requires the read-only dashboard export. Next: continue static/offline audit, then process the user's unmodified CSV exports if made available; full holdout still lacks per-row run linkage, decision timestamps and historical contract metadata.
