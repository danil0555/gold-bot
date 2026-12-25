# GOLD SCALPER replay readiness audit — 2026-12-25

## Scope

Read-only review of the GOLD research schema, deployed collector persistence path, offline replay harness, challenger and integrated validation. Objective: determine whether the accumulated D1 observations can support an honest incumbent-vs-challenger historical comparison.

## Confirmed

- Integrated Mini App/offline challenger validation run #51679521254 completed SUCCESS on SHA `83d0ec1b1fbfff4f74d73153f1c2860a1654c5cd`.
- Repository migrations 0001–0004 define `gold_candles`, `gold_quotes`, `collection_runs`, latest-value `contract_specs`, `gold_forecasts`, Telegram subscriptions and outbox.
- Active `collect()` persists M1/M5 swap K-lines, public `bookTicker` snapshots and contract metadata.
- Contract metadata is upserted by symbol on each collection cycle. It is not a historical timeline.
- Market-data rows do not carry endpoint, collector version, capture ID or a foreign key to `collection_runs`.
- Active collection does not persist mark-price candles. Mark-price parsing helpers in `src/index.js` are not called from the current `collect()` persistence path; stored `gold_candles` are last-price K-lines.
- Quotes are sampled top-of-book observations, not ticks or exchange-confirmed fills.
- Replay requires contract metadata timestamped no later than each decision boundary. A single latest metadata row cannot be copied backward across the historical dataset without an explicit assumption that would weaken the evidence.

## Documentation correction

Updated `miniapp/gold-collector/READ_ONLY_EXPORT.md` to remove obsolete claims that only migrations 0001/0002 were applied and the collector was not deployed. The corrected guide documents the current tables, safe SELECT-only exports, price-basis and provenance limits, and why the current schema is not yet suitable for a defensible multi-day execution replay.

Commit: `4c89ec8a25f2e18ede7ff5f85cdf92d725ebfbf8`.

## Decision

Do not run the historical replay as a profitability test against the current data shape. Do not invent capture IDs, endpoint metadata, historical contract specs or mark-price history. The data can support read-only inventory, continuity/coverage and forecast-frequency diagnostics, but not a fully defensible multi-day execution replay.

## Next work

1. Design an append-only contract-spec history table and capture-provenance records.
2. Design a read-only D1 export workflow that produces a versioned artifact without printing secrets or writing to D1.
3. Extend the replay report to distinguish verified evidence from explicitly unresolved assumptions.
4. Only after design review, request separate approval for any D1 migration or Worker deployment.

## Safety

No D1 reads or writes were executed by this audit. No migrations, Worker/Cron deploys, Pages publication, FadeHost/main changes, secret changes, Paper Engine activation, real exchange orders or PR merge occurred. `GOLD_PAPER_ENGINE_ENABLED=false` and real trading remains disabled.


## Provenance design proposal

Added `miniapp/gold-collector/REPLAY_PROVENANCE_DESIGN.md` in commit `df58f46aa0035a93e33852685dbf2b64d981dd4a`. The proposal defines append-only contract-spec history and capture lineage mapping tables, collector changes, replay fixture v2, and validation requirements. This is documentation only; no migration or Worker deployment was performed.


## Follow-up — D1 audit #21 and read-only export workflow

- Read-only D1 audit run #21 succeeded: [51733363968](https://github.com/danil0555/gold-bot/actions/runs/51733363968), commit `7e782b66d1d0eac236c8b11407c1b602c92aa0b3`.
- Verified: D1 reports no migrations to apply; Worker API token active and target Worker visible; deployed collector health reports `scheduled-read-only-forecast`, `paper_engine_enabled=false`, Telegram delivery configured; forecast API reachable; Telegram bot identity matches `@ZolotoAnalitiiikBot`.
- D1 inventory at audit time: 2,412 collection runs (1,283 successful); 1,700 M1 candles; 370 M5 candles; 1,283 quote snapshots; 90 forecasts (83 SIGNAL). Post-deploy window: 461 runs, 446 successful, 15 failed.
- Error distribution: 665 legacy `contract_specs_seen` schema failures (latest before the post-deploy window); 103 detailed BingX `100410` K-line rate limits; 53 additional `100410` records; cooldown failures and 11 stale/invalid book-ticker failures. Do not treat this as a strategy-quality or profitability measure.
- Telegram audit: one enabled subscription; 77 outbox rows, all counted as sent by the audit aggregate. No user identifiers exported.
- Static preview build run #368 succeeded and uploaded a `github-pages` artifact; its `publish` job was skipped. No Pages publication occurred.
- Added `miniapp/gold-collector/export-d1-readonly.mjs` and `.github/workflows/gold-collector-d1-export.yml` to create a paginated, SELECT-only research artifact. Telegram subscription/outbox tables are excluded. Export labels last-price candles and latest-only contract metadata as limitations; it does not invent provenance.
- Initial export run #1 failed because the SELECT-only guard was over-escaped. Corrected the guard in commit `7efdacbfd1dd48e9c807a50d7b13a5e2f9cae49d`. Export run #2 is queued at checkpoint: [51733957219](https://github.com/danil0555/gold-bot/actions/runs/51733957219). Do not treat export as complete until this run succeeds and its artifact is inspected.
- Collector validation and static build passed on the first exporter commit. Mini App browser validation was still running at checkpoint. Worker deploy and Pages publish jobs were skipped on both commits.
- No D1 writes, migrations, Worker/Cron deployment, Pages publication, Paper Engine activation, real orders, secret changes, main/FadeHost changes or PR merge.

## Next steps

1. Confirm export run #2 succeeds; inspect artifact row counts and JSON shape, then run offline coverage/gap diagnostics.
2. Keep the replay explicitly PARTIAL/UNVERIFIED where source/capture provenance or historical contract specs are absent.
3. Build/validate additive provenance and contract-spec-history changes on the research branch only. Any remote D1 migration or Worker deployment still requires separate explicit approval.
4. Only after trustworthy chronological data exists, compare incumbent with `gold-m5-volume-challenger-v1` using out-of-sample windows and fee/slippage stress. Do not tune production thresholds or claim profitability from the current sample.


## Export workflow validation correction — 2026-12-25

- Export run #1 [51733865078](https://github.com/danil0555/gold-bot/actions/runs/51733865078) failed on an over-escaped SELECT-only regex. Corrected in commit `7efdacbfd1dd48e9c807a50d7b13a5e2f9cae49d`.
- Export run #2 [51733957219](https://github.com/danil0555/gold-bot/actions/runs/51733957219) successfully queried all six datasets (1,704 M1, 371 M5, 1,287 quotes, 91 forecasts, 2,416 collection runs, one latest contract-spec row) but failed the JSON parse check because the output ended with a literal backslash-n sequence. No artifact was uploaded.
- Corrected the JSON newline in commit `2b14df61092a2e5399e54716fc6486d67cd730e0`. Export run #3 [51734043834](https://github.com/danil0555/gold-bot/actions/runs/51734043834) was in progress at checkpoint; inspect final status and artifact before treating export as complete.
- Mini App validation run #51733851964 passed on exporter commit `f08946d0`. Collector validation run #51733957141 passed on SELECT-guard correction commit `7efdacbfd`. No deployment jobs ran; Worker deploy and Pages publish remain skipped/gated.


## Export artifact verified and offline coverage diagnostics — 2026-12-25

- Read-only export run #3 succeeded: [51734043834](https://github.com/danil0555/gold-bot/actions/runs/51734043834). Artifact `gold-d1-readonly-export`, ID `17828206713`, 183,779-byte ZIP, SHA-256 `4381be2dd66628014cba3b401b90723e05531d9329c4e07265bc7cb9e412b8b4`; downloaded and parsed locally. JSON payload size 1,780,054 bytes.
- Export counts at 2026-12-25 05:44:31 UTC: 1,705 M1 candles, 371 M5 candles, 1,288 quotes, 91 forecasts, 2,417 collection runs, one latest contract-spec row. Telegram subscription/outbox tables are absent as intended.
- Full retained history has one large M1 gap of 710 minutes (709 missing slots): 1,705/2,414 expected minute slots = 70.6% coverage. M5 has one 620-minute gap (123 missing slots): 371/494 expected slots = 75.1%. No duplicate candle primary keys or invalid M1/M5 interval labels were found.
- Full quote history has 1,288 unique snapshots, 106 intervals longer than 90 seconds, and a maximum gap of 44,281.2 seconds. Quotes are snapshots, not ticks.
- Crucially, after the current Worker deployment boundary (2026-12-24 21:57 UTC in the candle rows), the retained M1 segment has 466/466 continuous minute candles and M5 has 93/93 continuous five-minute candles. There are 451 quote snapshots; 15 quote intervals exceed 90 seconds, with a maximum gap of about 120.4 seconds. The 15 post-deploy collection errors are all BingX `100410`.
- Forecast history in the export: 91 rows, 84 SIGNAL and 7 OBSERVATION, all model version `gold-shadow-ema-atr-v1`. Every forecast's referenced M1 candle, M5 candle and exact quote snapshot exists in the exported tables. Each quote snapshot is approximately 47.1–47.7 seconds after the forecast boundary; it must be treated as a post-decision quote, not silently backdated to the boundary.
- The only contract-spec row was collected at 2026-12-25 05:43:47 UTC, after the forecast sample. It cannot establish historical contract metadata as-of prior decisions. The active collector still does not persist mark-price candles or row-level capture lineage.
- Decision: the recent post-deploy candle segment is continuous enough for further *technical signal diagnostics*, but it is only about 7h45m and does not resolve historical contract metadata, execution fills, mark-price/liquidation evidence, or full capture provenance. Do not run or label this as a financial execution replay or profitability test. Challenger's incumbent forecast path also needs valid as-of contract metadata; do not inject the latest snapshot backward.
- Export run #1 failed on the SELECT guard; run #2 fetched rows but failed JSON newline validation; run #3 passed after both fixes. These are engineering fixes, not D1 data mutations.


## Append-only provenance implementation — research branch only — 2026-12-25

- Added additive migration draft `miniapp/gold-collector/migrations/0005_capture_provenance.sql` (commit `6e014d48780c3a66116305d5effa79f45ad5a15c`). It creates capture manifests, per-capture candle/quote row mappings, and append-only contract-spec history. Composite foreign keys make orphan mappings fail closed.
- Updated `src/index.js` (commits `e3abfada`, `a60356bb`, `d95928ba`) to create one run ID per scheduled cycle, reuse it for success/error rows, insert the run parent before provenance children in the same D1 batch, record source endpoint and receipt time per dataset, map every returned closed candle/quote including rows already present in deduplicated base tables, and append every valid contract-spec snapshot. Candle source is explicitly `LAST_PRICE`.
- Added `test-capture-provenance.py`: SQLite migration, repeated observation mapping, historical contract as-of selection, FK fail-closed and idempotent additive migration. Passed in Collector Validation run [51734679254](https://github.com/danil0555/gold-bot/actions/runs/51734679254).
- Added `test-collector-provenance.mjs`: mocked BingX/D1 integration checks one shared run ID, four capture manifests, 14 candle mappings, quote mapping, contract history and LAST_PRICE labeling. Passed in the same validation run.
- Updated `gold-collector-validation.yml` and manual deploy preflight to run the new tests; no approval gate was changed. Latest preflight/validation run [51734687636](https://github.com/danil0555/gold-bot/actions/runs/51734687636) was still running at checkpoint.
- Updated `export-d1-readonly.mjs` to export the four lineage/history datasets when present and mark them explicitly unavailable before migration. Export run [51734605723](https://github.com/danil0555/gold-bot/actions/runs/51734605723) succeeded; all four optional datasets were correctly marked unavailable because migration 0005 has not been applied.
- Collector CI on commit `b547659f` passed (run [51734612585](https://github.com/danil0555/gold-bot/actions/runs/51734612585)); read-only export on commit `2f9b3c79` passed. Worker deployment and Pages publish were skipped by their existing gates.
- **No remote D1 migration was applied. No Worker/Cron deployment, Pages publication, Paper Engine activation, real orders, secret changes, FadeHost/main changes or PR merge.** Existing history was not backfilled. The new tables only become populated after a separately approved migration and Worker deployment.

## Next review gates

1. Inspect latest Collector Validation / manual deploy preflight result [51734687636](https://github.com/danil0555/gold-bot/actions/runs/51734687636).
2. Review migration 0005 against Cloudflare D1 constraints and query/write limits; the migration remains a draft on the research branch.
3. Review Worker diff for timing/atomicity and test coverage; require explicit separate approval before remote migration and deployment.
4. After approved rollout, verify multiple successful captures by read-only export; only then consider a bounded technical replay. Historical rows before rollout remain unprovenanced.


## 2026-12-25 provenance write-volume hardening
- Official Cloudflare D1 pricing documentation confirms Workers Free allows 100,000 rows written/day and index maintenance adds write rows; exceeding daily limits blocks D1 queries until reset. See https://developers.cloudflare.com/d1/platform/pricing/.
- Review found the initial provenance implementation wrote mapping rows for every overlapping M1/M5 candle returned on each minute, duplicating most recent history repeatedly. This was unnecessary for closed-candle replay and risked avoidable daily quota consumption.
- Research-branch fix: preserve the complete validated candle windows in `gold_candles` for forecast calculations, but write provenance mappings only for the newest closed candle in each interval response. Manifest event range/row_count now describe those mapped lineage rows. Commits: `0f6be3b6e331fadd5a7941b7884a282a6f81afea`, `64c2322dad5ac837b376bcacd6a09aa535ac773f`, `093b1153c857accde50aad185cf4e8df0c20bab7`.
- Collector validation run [51753614949](https://github.com/danil0555/gold-bot/actions/runs/51753614949) was queued at checkpoint for commit `093b1153c857accde50aad185cf4e8df0c20bab7`; inspect final result before considering the code validated.
- No D1 remote migration, Worker/Cron deploy, Pages publish, or production setting change. Paper Engine and real orders remain disabled.


## Scheduled failure-path validation
- Added a deterministic `runScheduledCycle` test proving that a failed collector invocation is logged with the exact same `run_id` passed into `collect`, preserving start time, error status, and bounded error text. Synthetic failure is test-only; no production invocation.
- Collector Validation [#51759349615](https://github.com/danil0555/gold-bot/actions/runs/51759349615) completed successfully for commit `e31959a09eb387293cb5b06ecf378114ac0512e6`. Job log confirms the provenance integration test, the synthetic failure-path assertion, provenance schema tests, existing collector tests, Telegram alert tests, and deployment safety guards passed.
- Deploy workflow [#51759349583](https://github.com/danil0555/gold-bot/actions/runs/51759349583) and Pages publish workflow [#51759349748](https://github.com/danil0555/gold-bot/actions/runs/51759349748) were skipped by their manual approval gates. Static preview [#51759349684](https://github.com/danil0555/gold-bot/actions/runs/51759349684) is a read-only artifact workflow; it does not publish Pages or deploy the Worker.
- Remote D1 remains on migrations 0001–0004; migration 0005 is still research-branch-only. No Worker/Cron deployment, Pages publication, Paper Engine activation, or real trading.


## Cloudflare D1 API constraints review
- Checked current official Cloudflare D1 documentation: `D1Database.batch()` executes statements sequentially in one SQLite transaction; any statement/commit failure rolls back the complete batch. This supports inserting the parent `collection_runs` row before provenance children in the same batch. Source: https://developers.cloudflare.com/d1/worker-api/d1-database/.
- D1 batch limits apply per contained statement; Free-plan Worker invocation query limit treats one `batch()` as one query. Current limits also list 100 bound parameters per individual query and approximately 5,000 bindings per Worker script. Source: https://developers.cloudflare.com/d1/platform/limits/.
- The current successful collection batch is approximately 30 prepared statements (1 run row + 14 candle inserts + latest contract row + quote row + 4 capture manifests + 2 candle mappings + quote mapping + contract-history row), far below documented per-invocation binding capacity. This is a source-code estimate, not remote execution evidence; actual row/index write consumption must be measured after an approved rollout.
- D1 documentation confirms index writes contribute to rows-written accounting; the reduced mapping strategy lowers redundant row/index writes but does not eliminate per-cycle writes for quotes, contract history, manifests, and latest contract upsert. Source: https://developers.cloudflare.com/d1/observability/find-expensive-queries/.
- Review outcome: no documented batch statement-count or parameter limit is approached by this workload; atomicity is documented. Remaining rollout risks are operational/quota sizing and schema compatibility in the live D1 database, which can only be finally established by a remote read-only schema audit and then a separately approved migration. No remote writes were made.


## Remote D1 read-only baseline audit (2026-12-25, run #51759706168)

- GitHub Actions audit: https://github.com/danil0555/gold-bot/actions/runs/51759706168 — completed successfully. The job used existing credentials; no secret values were printed.
- Remote migration listing reports exactly one pending migration: `0005_capture_provenance.sql`. Therefore the deployed database remains at the pre-0005 schema (the previously applied 0001–0004 baseline); 0005 is NOT applied.
- Remote `sqlite_master` inventory contains the expected existing tables (`collection_runs`, `contract_specs`, `d1_migrations`, `gold_candles`, `gold_forecasts`, `gold_quotes`, Telegram subscription/outbox tables), and does not contain any of the four provenance tables. This is expected before 0005.
- Read-only Worker credential preflight passed: token active and target Worker visible. Telegram `getMe` identity passed for `@ZolotoAnalitiiikBot`. Worker health and forecast API passed; mode `scheduled-read-only-forecast`, `paper_engine_enabled=false`, Telegram delivery configured.
- Remote inventory at audit time: 2,616 collection-run rows (1,487 successes overall); 1,904 M1 candles; 411 M5 candles; 1,487 quote snapshots; 131 forecasts, 119 SIGNAL. Latest collection run completed at approximately 09:02:48 UTC; latest quote approximately 09:02:47 UTC.
- Since the latest Worker deployment boundary used by the audit: 665 collection runs, 650 successful and 15 failed (97.7% successful). Historical error aggregation remains dominated by BingX rate limiting (100410); 665 old schema failures for missing `contract_specs_seen` ended before the current deployment boundary. The audit did not establish the exact breakdown of the 15 post-deploy failures, so no cause is assigned to those 15.
- Telegram tables: one enabled subscription and 113 outbox rows; the UNION query's second aggregate indicates 113 SENT rows. This is a point-in-time count, not a delivery guarantee.
- Every D1 data/schema inspection query reported `rows_written=0` and `changed_db=false`. Migration listing was read-only. No remote D1 writes, migration, Worker/Cron deployment, or Pages publication occurred.
- Assessment: 0005's prerequisite tables are present and the migration is still pending as intended. However, the current audit only inventories table/index names; it does not inspect all live column definitions or foreign-key targets. Local SQLite migration and integration tests passed earlier, but this remote audit is not a full remote DDL compatibility proof. Next safe step: extend the read-only audit with `PRAGMA table_info`, `PRAGMA foreign_key_list`, and targeted `foreign_key_check`/key-shape checks for the exact parent tables before considering a separately approved migration.


## Remote D1 parent-key compatibility audit (2026-12-25, run #51765025900)

- Expanded read-only audit succeeded: https://github.com/danil0555/gold-bot/actions/runs/51765025900.
- Exact remote DDL confirms the parent keys required by migration 0005:
  - `collection_runs.run_id TEXT PRIMARY KEY`;
  - `gold_candles PRIMARY KEY (symbol, interval, open_time)`;
  - `gold_quotes PRIMARY KEY (symbol, observed_at)`.
- Remote `contract_specs` includes the expected symbol primary key and all historical fields copied by migration 0005 (contract size, quantity/price precision, maker/taker fees, minimum quantity/notional, collected_at).
- `PRAGMA foreign_key_check` returned an empty result set; existing remote FK integrity check passes.
- Remote migration listing still reports only `0005_capture_provenance.sql` as pending. The four provenance tables are absent, as expected. No migration was applied.
- All schema and integrity inspections report `changed_db=false` and `rows_written=0`.
- Current snapshot later in the same audit: 2,657 collection runs (1,528 successes), 1,945 M1 candles, 419 M5 candles, 1,528 quotes, 139 forecasts (126 SIGNAL). Since the deployment boundary: 706 runs, 691 successes, 15 errors. The new isolated post-deployment error query is being added to distinguish these 15 from historical rate-limit failures; do not yet assign their cause.
- Latest observed quote time was 1798191827089 and latest collection completion 1798191827272 (milliseconds Unix; around 09:43:47 UTC).
- Assessment: remote parent-column/key compatibility is now supported by live DDL evidence; no obvious FK mismatch exists in the planned migration. This does not constitute a migration execution or prove all D1 migration-runner behavior. Migration 0005 remains gated for separate explicit approval.


## Post-deployment failure attribution completed (2026-12-25, run #51765210017)

- Follow-up read-only audit succeeded: https://github.com/danil0555/gold-bot/actions/runs/51765210017.
- Filtered exactly to the current Worker deployment boundary (`started_at >= 1798149474000`): 708 collection cycles, 693 successes, 15 errors (97.88% success).
- All 15 post-deployment failures have the same cause: `bingx_code_100410` (BingX rate limiting). Latest such error timestamp: 1798163148002. There are no post-deployment `contract_specs_seen` schema failures.
- This confirms the previous 665 `contract_specs_seen` errors are historical and predate the current deployment; they are not recurring after the deployed schema fix. Current residual failures are upstream API rate limits.
- Current data inventory in this run: 1,945 M1 candles, 419 M5 candles, 1,528 quote snapshots, 139 forecasts (126 SIGNAL). One enabled Telegram subscription and 120 outbox rows reported SENT by the query's second aggregate.
- Every D1 SQL inspection in this run reports `changed_db=false` and `rows_written=0`; no remote mutation or deployment occurred.
- Operational recommendation: retain the existing cooldown/backoff behavior; do not increase request frequency. This is a data-availability limitation, not evidence to loosen signal quality gates.


## BingX 100410 official semantics review (2026-12-25)

- Checked current official BingX API documentation: https://developers.bingx.com/ and BingX API error reference https://github.com/BingX-API/api-ai-skills/blob/main/skills/references/error-codes.md.
- Current API docs describe `100410` as a request-rate-limit error that applies to a specific endpoint, with a fixed 300-second temporary block; they document `Retry-After` and an unblock timestamp/countdown in the response message. Retries during cooldown do not extend the timer (per current docs).
- BingX's Russian FAQ has broader wording about too many invalid requests and recommends reducing/pausing requests and fixing invalid requests. Since the collector currently records only `bingx_code_100410`, without endpoint, response message or Retry-After, the precise triggering endpoint and server-provided cooldown cannot be reconstructed from current stored failures.
- Source review confirms `bingx()` currently throws only `bingx_code_<code>` and discards the response `msg` and response headers. Therefore do not infer which endpoint is throttled or invent a fixed local backoff based solely on aggregate counts.
- Safe next improvement, on research branch only: preserve endpoint path, BingX response message and Retry-After in bounded error diagnostics (no automatic retry, no increase in request rate), with tests for 100410 handling. Only after observing endpoint-specific evidence should any per-endpoint scheduling/caching changes be considered.
- No source change, D1 write, migration, Worker/Cron deploy or Pages publish was made as part of this documentation review.


## BingX 100410 diagnostic improvement implemented (2026-12-25)

- On the isolated research branch, `bingx()` now preserves the public endpoint path, bounded BingX response message and `Retry-After` header in the collection error string. The existing error persistence still caps `collection_runs.error` at 200 characters; no new DB schema or writes are introduced by this change.
- Added deterministic integration coverage: mocked HTTP 200 / BingX code 100410 with `Retry-After: 300`; asserts error code, endpoint path, retry header and server message are retained and persisted diagnostic remains <=200 chars.
- First validation run on the intermediate commit failed due to a test-regex syntax issue. Corrected the assertion to a simple string inclusion and normalized CR/LF handling in the diagnostic message.
- Final corrected validation run #51765603624 on commit `cd77874a5e859be56ec0482bd9576db417a99ce1`: source tests, notification/provenance migration tests, and deployment workflow safety checks all completed successfully (run observed in finalization; verify completed conclusion before citing as fully completed).
- This is diagnostic-only: no automatic retry, no change to Cron frequency, no endpoint-specific cooldown scheduler, no production deployment. Migration 0005 remains pending.

## BingX HTTP-level 429 diagnostic coverage (2026-12-25)

- Source review found one remaining observability gap: `bingx()` rejected non-2xx HTTP responses before parsing their body or retaining `Retry-After`, so an HTTP 429 could still be reduced to `bingx_http_<status>`.
- Updated the research-branch client to retain endpoint path, `Retry-After`, and a bounded response message for both non-2xx HTTP errors and BingX non-zero JSON codes. Non-JSON error bodies remain safely handled; no retry was introduced.
- Added a mocked HTTP 429 regression test verifying the endpoint, `Retry-After: 300`, server message, and <=200-character persisted diagnostic.
- Collector validation run #51768394189 completed SUCCESS: source/test suite, migration/schema checks, and deployment safety-gate checks all passed. Link: https://github.com/danil0555/gold-bot/actions/runs/51768394189.
- Worker deployment #51768394180 and Pages publication #51768394283 were both skipped by manual approval gates. Static preview #51768394103 is artifact-only; no publication was authorized. No D1 writes/migrations, Worker/Cron deployment, Pages publication, Paper Engine activation, or real orders.
- Current branch changes: source commit `413ea2d114bf8655fe539e1f262731a18f3a0427`; regression test commit `4c8cfbecdf8801056af10f0fb7e5f0fbbed58753`. Next: wait for endpoint-specific diagnostics from normal scheduled collection, then decide whether a targeted cache/cooldown is justified. Do not change request cadence or retry policy based on unobserved assumptions.

## BingX endpoint cadence versus published limits (2026-12-25)

- Reviewed the current Collector call graph. A successful scheduled collection makes five sequential public REST calls: `contracts` (1/min), `tradingSchedule` (1/min), `bookTicker` (1/min), and `klines` twice (M1 and M5, each 1/min). Calls have an 8-second timeout and are sequential, not parallel. No retry loop exists.
- Current official BingX API docs identify `100410` as a per-endpoint 300-second block, with UID/IP rate-limit windows and `Retry-After`; the `contracts` endpoint reference currently shows an IP limit of 1 request per 10 seconds. The collector's single call/minute to that endpoint is below that published rate in isolation. Sources: https://developers.bingx.com/ and https://bingx.com/en/support/articles/18616973128975.
- Important nuance: the current BingX FAQ describes 100410 as too many invalid requests in a short period and says to fix invalid requests first; the API error-code reference describes it as a rate-limit block. This makes the raw code alone insufficient to diagnose the trigger. Endpoint path, HTTP status, Retry-After and exact `msg` are needed.
- Therefore the observed 15 historical `100410` failures cannot responsibly be blamed on the Collector's K-lines cadence. They may involve shared IP/UID traffic, endpoint-specific rules not fully exposed in the public docs, or an invalid-request condition; existing historical rows do not contain the endpoint/message needed to distinguish these.
- Decision: do not reduce collection coverage, add retries, add a persistent cooldown table, or change Cron cadence yet. First deploy diagnostics only after separate authorization and observe the actual endpoint/message; then check whether the request itself is valid before designing any backoff. No live requests were made during this review; no D1 writes/migrations or deployments.


## Provenance and BingX cooldown Worker rollout — post-deployment checkpoint (2026-12-25)

- Migration 0005 was applied only after the user's separate approval: D1 migration workflow #51783480274 SUCCESS. It created append-only capture provenance mappings, historical contract snapshots, and endpoint cooldown state; remote FK check was empty.
- The isolated Collector Worker was then deployed only after a separate approval: workflow #51783773514 SUCCESS; version `ae7b64b3-9486-40f3-8d3a-694ea3910149`; one-minute Cron retained. Health reports `scheduled-read-only-forecast`, `paper_engine_enabled=false`, and Telegram delivery configured.
- Latest read-only checkpoint #51784299575 SUCCESS (https://github.com/danil0555/gold-bot/actions/runs/51784299575). Health and forecast API passed; Telegram bot identity matched; migration/schema checks passed; `PRAGMA foreign_key_check` returned no violations. Every D1 audit query reported `rows_written=0` and `changed_db=false`.
- Since this Worker deployment: 864 scheduled cycles, 849 successes and 15 errors. All 15 post-deployment errors are BingX `100410`; no recurrence of the old `contract_specs_seen` schema error. The latest four cycles in the audit window were 4/4 successful. This supports recovery, not a claim of uninterrupted collection.
- Provenance table reports four capture records per dataset (M1, M5, quotes, contract specs) at the checkpoint. Historical contract snapshots are being appended. This is the intended live lineage path; candle mapping intentionally records the latest closed candle per interval response to control D1 write volume.
- No active endpoint cooldown was present at the checkpoint. The cooldown implementation is deployed and covered by deterministic tests, but a post-deployment natural 100410 has not yet demonstrated its activation/expiry behavior in production. Do not claim production cooldown efficacy until that occurs.
- Forecast API returned five rows. Recent examples include both SIGNAL and LOW_CONVICTION OBSERVATION; these are model classifications, not execution results or profitability evidence. Telegram table showed one enabled subscription and 146 SENT outbox records; SENT is not proof of user receipt.
- A separate Mini App static-preview build had one transient market-proxy HTTP 503; the immediate subsequent preview succeeded. Pages publication remained skipped. No FadeHost/main changes, no real orders, no Paper Engine activation, no secrets changes, and no new Pages publish.
- Next: passively accumulate provenance and contract snapshots; inspect the next read-only checkpoint for exact endpoint diagnostics and natural cooldown behavior. Preserve one-minute cadence; no retries, threshold changes, migration reruns, or deployments without separate approval.


## Provenance checkpoint — read-only audit #51786083952 (2026-12-25 12:37 UTC)

- GitHub Actions audit [#51786083952](https://github.com/danil0555/gold-bot/actions/runs/51786083952) completed SUCCESS. Worker health and forecast API passed; mode remains `scheduled-read-only-forecast`, `paper_engine_enabled=false`, Telegram delivery configured. Configured Telegram token identity matched `@ZolotoAnalitiiikBot`.
- D1 inventory: 2,830 collection runs (1,701 successful overall), 2,118 M1 candles, 454 M5 candles, 1,701 quote snapshots. Since current Worker deployment boundary: 879 runs, 864 success and 15 errors; the filtered post-deploy error aggregate identifies BingX `100410` only. The latest 19 cycles were 19/19 successful.
- Provenance: 19 captures and 19 mapped rows for each dataset (`candlesM1`, `candlesM5`, `quotes`, `contractSpecs`); 19 append-only historical contract-spec snapshots. Remote foreign-key check returned no violations.
- No active endpoint cooldown was present at audit time. This is only a point-in-time active-cooldown check; it does not prove that the cooldown path was or was not activated during earlier expired intervals.
- Telegram state: one enabled subscription and 149 outbox rows counted as SENT. SENT is delivery-provider acknowledgement/state, not proof the user read or received a notification on-device.
- Every D1 inspection query reported `rows_written=0` and `changed_db=false`. A preliminary npx package-install attempt emitted a cancellation message, but the runner's existing Wrangler 4.177.0 was available and all audit steps completed successfully; no impact on the audit result.
- Decision: recent collection is stable over the latest 19-minute interval, but this is not yet a multi-day continuity guarantee or strategy-performance evidence. Continue passive data accumulation and use the next read-only checkpoint to quantify contiguous M1/M5 coverage and quote freshness. Do not increase request cadence, tune thresholds, run a profitability replay, or enable Paper Engine/real orders.
- No migration, D1 mutation, Worker/Cron deployment, Pages publication, FadeHost/main change, secret change, or PR merge occurred in this checkpoint.




### 2026-12-25 — provenance audit #51786083952 (read-only)

- GitHub Actions run [#51786083952](https://github.com/danil0555/gold-bot/actions/runs/51786083952) completed SUCCESS. Worker health reports `scheduled-read-only-forecast`, `paper_engine_enabled=false`, Telegram delivery configured; Forecast API returned the expected symbol/schema. Telegram `getMe` identity matched `@ZolotoAnalitiiikBot`.
- Since Worker version `ae7b64b3-9486-40f3-8d3a-694ea3910149`: 879 collection runs, 864 success and 15 errors. All 15 errors in that deployment window are BingX `100410`. The latest 19-cycle checkpoint was 19/19 successful.
- Inventory: 2,830 collection runs; 2,118 M1 candles; 454 M5 candles; 1,701 quote snapshots; 174 forecasts (155 SIGNAL). These are collection/forecast counts, not strategy returns.
- Provenance: 19 capture manifests and 19 mapped rows for each dataset (`candlesM1`, `candlesM5`, `quotes`, `contractSpecs`); 19 append-only historical contract-spec snapshots. Remote foreign-key check is clean.
- Cooldown evidence: error history now contains `bingx_endpoint_cooldown` (34 records) and persisted-cooldown skips (multiple groups of five), showing the deployed cooldown path has been exercised during the deployment window. No cooldown is currently active. This confirms activation/skip behavior was recorded, not that every rate-limit scenario is solved.
- Telegram state: one enabled subscription and 149 outbox rows; the aggregate field is not proof of end-user receipt. Do not infer receipt from queue state.
- Every inspected D1 audit query reported `rows_written=0` and `changed_db=false`; FK check returned no violations. No D1 mutation was performed by this audit.
- A non-fatal Wrangler setup probe emitted an `npx canceled due to missing packages` message; subsequent steps found existing Wrangler 4.177.0, all audit steps completed, and the overall run passed. No credential values were printed.
- Decision: continue passive accumulation. Next read-only checkpoint should measure contiguous post-deploy M1/M5 spans, quote freshness/gaps and capture-to-decision timing; then export a bounded fixture and assess whether it supports a *technical signal diagnostic*. Do not claim profitability or execution replay until historical as-of contract metadata, quote timing, fees/slippage and fill assumptions are defensible. Keep cadence/thresholds unchanged; Paper Engine and real orders remain disabled. No Worker/Pages deploy, migration, FadeHost/main edit, secret change or PR merge in this checkpoint.




## Read-only export and coverage analysis — run #51786572500 (2026-12-25 12:40 UTC)

- Export workflow [#51786572500](https://github.com/danil0555/gold-bot/actions/runs/51786572500) completed SUCCESS. Artifact `gold-d1-readonly-export`, ID `17848059370`, 229,475 bytes; SHA-256 `35e74a33f6f8cd6aace423a7ad31200a485dfa21c4d711b9e1f3cfdebea3b701`. Downloaded ZIP contained one JSON payload; archive SHA-256 matched the GitHub artifact digest and JSON parsed successfully.
- Export inventory: 2,121 M1 candles; 454 M5 candles; 1,704 quote snapshots; 174 forecasts; 2,833 collection runs; 88 capture manifests; 44 candle-capture mappings; 22 quote-capture mappings; 22 historical contract-spec snapshots; one latest compatibility contract-spec row. Telegram subscription/outbox tables are excluded.
- Candle coverage: the full retained history still has one large M1 gap (710 minutes; 709 missing slots) and one M5 gap (620 minutes; 123 missing slots). The latest 24h window is continuous: M1 1,441/1,441 and M5 289/289. Latest 6h quote history has no intervals >90s; latest 12h has three >90s intervals (max 120.4s); latest 24h has 50 >90s intervals (max 780.6s). Full retained quote history includes a 44,281.2s maximum gap. Quotes remain sampled top-of-book, not ticks or fills.
- Forecast lineage: all 174 forecast rows resolve their exact `source_quote_observed_at` to an exported quote row. However, each referenced quote timestamp is **after** `created_at`: lag 46.505–47.705s (mean 47.177s). It must not be used as if it were known at the forecast decision boundary. Source M1 open time is exactly 60s before `created_at`; source M5 open time is exactly 300s before it.
- Capture-level mapping is deliberately sparse (latest closed candle per interval per collection cycle). Only 4/174 forecast source M1 candles, 5/174 source M5 candles, and 4/174 source quote snapshots have explicit capture-mapping rows in this export. Do not equate base-table presence with per-forecast capture lineage.
- Historical contract metadata: 22 snapshots span 2026-12-25 12:18:47–12:39:47 UTC. Only 4/174 forecasts occur at or after the first historical contract snapshot. Thus 170 forecasts have no historical as-of contract-spec snapshot in this export. The single latest compatibility row must not be backfilled into the past.
- The 21 collection runs at/after the first provenance/contract-spec capture timestamp all succeeded. Full retained collection-run error history includes legacy schema failures and BingX 100410s; it must not be attributed to the current Worker version. Error aggregation includes 34 `bingx_endpoint_cooldown` records and multiple persisted-cooldown skip groups; the 22 latest provenance cycles contain no failures. The cooldown path has therefore left observable activation/skip records in history; no current active cooldown was reported in the preceding read-only audit.
- Decision: recent 24h candles and recent quote freshness are sufficient for continued technical observation, but the current provenance mappings and historical contract-spec horizon are far too short for a robust 174-forecast replay. No financial replay, strategy ranking, or profitability claim is justified. Continue collecting without raising cadence. A future replay gate should require a materially longer continuous as-of contract-spec history and explicit source-time alignment; quote observations after the decision time must be excluded from decision inputs or modeled only as delayed execution observations with an explicit delay assumption.
- This was a read-only export and local analysis. No D1 writes, migration, Worker/Cron deployment, Pages publication, FadeHost/main edit, secret change, Paper Engine activation, real order or PR merge occurred.

### Recommended next gate

Accumulate another meaningful window of contract-spec history and per-capture lineage, then repeat a read-only export. Before a replay, improve the capture map so it can resolve each forecast's source M1/M5/quote observation (or document a safe deterministic join to run/capture manifests). Do not use the 22-snapshot sample as an adequate historical fee/precision timeline.




### Timestamp interpretation correction — forecast slot vs evaluation time

- Source review of `paper-cycle.js` and `index.js` clarifies that `gold_forecasts.created_at` is the logical five-minute candle boundary (`slot`), not the wall-clock time at which the forecast calculation actually executes. `runForecastOnlyCycle` selects the latest quote and then calls `buildPaperForecast(..., now)`; `runScheduledCycle` invokes that forecast cycle after the collector finishes. Therefore a quote observed/received about 47.5s after `created_at` is not automatically look-ahead: it may be the quote available to the actual evaluation that occurs after collection.
- In this export, all 174 forecast quote references resolve exactly. Their quote receipt times are 47.072–48.198s after the logical slot boundary (mean 47.506s), and the nearest successful collection-run completion is in the same cycle. This supports a delayed evaluation interpretation, but does not provide an explicit per-forecast `evaluated_at` timestamp or a direct run_id FK.
- Replay rule: do not backdate the quote to the five-minute slot boundary. Reconstruct the evaluation time from the associated collection run/quote receipt only when the association is unambiguous; otherwise mark it unresolved. The current schema should ideally persist an explicit forecast evaluation timestamp and collection run/capture reference in a future additive change.
- This corrects the earlier shorthand that described all quote references as simply “after decision time”: the exact distinction is logical slot boundary versus actual evaluation time. It does not remove the separate limitation that only 4/174 historical forecasts currently fall within the available contract-spec snapshot horizon and only a small recent subset has explicit capture mappings.




## Forecast evaluation lineage — research-branch implementation (2026-12-25)

- Added draft additive migration `miniapp/gold-collector/migrations/0006_forecast_evaluation_lineage.sql`. It adds `evaluated_at`, `evaluation_run_id`, and nullable source capture FKs for M1, M5, quote and contract-spec captures. Migration 0006 is **not applied** to remote D1.
- Updated `runScheduledCycle` to pass its scheduler `runId` into `runForecastOnlyCycle`. The forecast cycle resolves capture IDs against the exact source candle PKs, quote observation and contract-spec snapshot; legacy/unmapped source rows remain NULL. `evaluated_at` is sampled immediately before the forecast INSERT, distinct from `created_at` (logical five-minute slot boundary).
- Updated read-only exporter to select the new forecast columns only when `pragma_table_info('gold_forecasts')` confirms migration 0006 exists. Thus export remains compatible with currently deployed 0001–0005 schema without changing D1.
- Added forecast-cycle assertions for evaluation timestamp, scheduler run ID and all four exact capture references; extended SQLite schema tests for migration 0006, FK integrity and invalid run rejection.
- Added dedicated `wrangler.forecast-lineage-migration.toml` and workflow `.github/workflows/gold-collector-d1-migrate-forecast-lineage.yml`, with default-false manual confirmation or explicit commit marker `[apply-approved-gold-forecast-lineage]`. No migration was run. Updated Worker deployment preflight to require all six new columns and clean FK integrity, so the new code cannot deploy against the current remote schema.
- Updated README and replay design doc to distinguish deployed 0005 from un-applied 0006 draft. Current remote D1 and Worker remain at schema/code 0005 / version `ae7b64b3-9486-40f3-8d3a-694ea3910149` until separate approvals.
- CI: exact-head Collector Validation run #51787466174 failed only in the manual-workflow safety grep because the preflight status label changed; source and SQLite tests passed, including the new lineage tests. Fixed the validation assertion and added YAML parsing for the new gated workflow. Exact-head rerun #51787559972 was queued at the time of this log; do not mark validation passed until its conclusion is confirmed.
- No D1 writes/migrations, Worker/Cron deploy, Pages publication, FadeHost/main edits, secret changes, Paper Engine activation, real orders or PR merge occurred.




### Forecast-lineage validation result — 2026-12-25

- Exact implementation head `3702521d5773b861b2bbf502eec7cc129c91a27b` passed GOLD shadow collector validation: [run #51787664355](https://github.com/danil0555/gold-bot/actions/runs/51787664355), SUCCESS.
- The full collector test suite passed, including forecast-only cycle assertions for `evaluated_at`, scheduler `evaluation_run_id`, all four source capture references, and selecting the latest matching capture by actual `captured_at` rather than random capture-ID order. SQLite migration/FK tests and the gated migration/deploy workflow YAML safety checks also passed.
- A prior exact-head validation run #51787466174 failed only because a grep still expected the old deployment preflight status label; the assertion was corrected and subsequent exact-head validations #51787559972 and #51787664355 passed. No source/test failure remained.
- Worker deployment workflow #51787664451 and Pages publication workflow #51787664356 were SKIPPED. Migration 0006 was not applied; current remote D1 remains on 0005 and current Worker version remains unchanged. Static Preview #51787664374 was pending at log time; it is an artifact build, not a publication.
- Safety: no remote D1 write/migration, Worker/Cron deployment, Pages publication, FadeHost/main edit, secret change, Paper Engine activation, real order or PR merge.
