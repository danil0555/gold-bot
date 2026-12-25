# 2026-12-25 — Separate D1 provenance migration and Worker deployment gates

## Context restored from the previous GOLD Mini App work

The current working target remains `research/telegram-mini-app`. The current branch's `miniapp/gold-collector/src/index.js` contains endpoint-aware BingX error diagnostics (code, endpoint path, Retry-After, bounded response message), but it does not contain a persistent 100410 cooldown. A cooldown discussed in the older 2026-12-24 conversation belonged to a different historical branch/checkpoint; it is not assumed to be present in this branch. No retry loop, schedule change, or new cooldown logic was introduced.

Current remote D1 state from read-only audit #51759706168 and follow-up #51765025900: migration `0005_capture_provenance.sql` is pending; its four provenance tables are absent; existing parent DDL/composite keys match the proposed foreign keys; `pragma_foreign_key_check` returned no violations. The latest post-deployment failure attribution audit #51765210017 found 15/708 post-boundary errors, all BingX 100410. Older rows did not retain endpoint/message, so exact endpoint cause remains unknown.

## Deployment coupling found

Before this change, `.github/workflows/gold-collector-deploy.yml` applied every pending D1 migration and then deployed the Worker in one job. This coupled two independently risky operations. The current Worker source writes to four new provenance tables unconditionally, so deploying it before migration 0005 would cause collection failures. Conversely, applying the migration should not require deploying new Worker code in the same operation.

## Research-branch-only changes

- `1e5d5adf74a6e8de52b7abace04f47078df453bf`: changed the Worker deployment workflow to remove D1 migration application and require the provenance schema to exist before deployment.
- `696b95ff5ca8329bb2c1d1eea31e9c4b4e2bdbfa`: added a separate manually gated D1 migration workflow. It does not deploy the Worker.
- `2f5c89d533c89f72fe6cbff0495c1663453636f4`: made the Worker deploy schema preflight fail closed if any provenance table is missing or any foreign-key violation exists.
- `0c726ffb5ef4217b8220c208fbe2b41efee7c3b4`: scoped the migration workflow to a dedicated Wrangler config.
- `5eb0c5d3f0f1294e1a818f091d3b55ca59301ec0`: added `wrangler.provenance-migration.toml`, whose `migrations_pattern` selects only `migrations/0005_capture_provenance.sql`. This prevents a future unrelated migration from being swept into this one-time rollout.
- `e8faae6dfdee0ec360d260925f6aa203f4fcadec`: expanded Collector Validation to syntax-check both workflows, assert that the deploy workflow contains no migration command, assert that the migration workflow contains no Worker deploy command, and verify the exact 0005-only migration pattern.

Both workflows retain explicit approval gates and are restricted to `research/telegram-mini-app`. Ordinary commits do not satisfy the required approval markers. The migration workflow uses the dedicated D1 credential only; the deployment workflow requires both the D1 read credential and Worker deployment credential. The deploy preflight checks all four provenance tables and remote FK integrity before Worker deployment.

## Safety status

- No remote D1 migration was applied.
- No Worker or Cron deployment was performed.
- No Pages publication was performed.
- No D1 data was written or modified.
- No Telegram test message was sent.
- Paper Engine remains disabled; real exchange orders remain disabled.
- FadeHost/main, secrets, and production trading settings were not changed.

## Validation status and next action

The workflow changes were committed to the research branch. Exact-head Collector Validation status was not yet confirmed at the time this note was prepared; do not describe the new workflow changes as CI-passed until the run is checked. The push-triggered deploy/migration jobs must remain skipped unless their separate approval markers or explicit true dispatch inputs are supplied.

Next safe step: confirm exact-head Collector Validation and inspect the resulting workflow logs. After that, keep the rollout paused. Migration 0005 and Worker deployment each require separate, fresh explicit user approval; no approval is inferred from this implementation work.

## Official reference

- Cloudflare Wrangler D1 command reference: https://developers.cloudflare.com/workers/wrangler/commands/d1/
- Cloudflare Wrangler configuration reference (`migrations_dir` and `migrations_pattern`): https://developers.cloudflare.com/workers/wrangler/configuration/
- Cloudflare D1 migration reference: https://developers.cloudflare.com/d1/reference/migrations/


## Exact-head validation result

Collector Validation run #51777328156 completed SUCCESS on commit `e8faae6dfdee0ec360d260925f6aa203f4fcadec`. Job `validate` (#160068397698) passed all steps, including source/schema tests and YAML/safety assertions for both split workflows.

Safety-gate workflow observations:
- D1 migration workflow #51777240526: SKIPPED (no approval marker/input).
- Worker deployment workflow #51777328225 on validation commit: SKIPPED.
- Pages publication workflow #51777328180: SKIPPED.
- Read-only static preview build #51777328155: SUCCESS (artifact/build only; no Pages publication).
- D1 migration workflow #51777301617 on the workflow/config follow-up commit: SKIPPED.
- Worker deployment workflow #51777301606: SKIPPED.

Thus the new workflow structure passed Collector CI while both production-changing gates remained closed. No migration or deployment was executed.


## Persistent BingX 100410 cooldown — implementation checkpoint

Implemented on the research branch after reviewing the current collector source. This is not a production deployment.

### Behavior

- Added `gold_endpoint_cooldowns` to the still-pending additive migration `0005_capture_provenance.sql`. It stores endpoint path, blocked-until timestamp, BingX error code, retry-after seconds, bounded message and update time.
- Collector loads active cooldown state from D1 before making any market-data request. If any endpoint cooldown is active, it skips the entire collection cycle before making outbound BingX requests. This is intentionally conservative: the GOLD forecast requires a complete, coherent set of contract, schedule, quote, M1 and M5 data.
- On 100410, the scheduled-cycle failure handler atomically batches the `collection_runs` error row and endpoint cooldown upsert. The expiry honors numeric/HTTP-date Retry-After, an absolute millisecond unblock timestamp or an `in Ns` message; when no server timing is usable, it falls back to BingX's documented 300-second endpoint cooldown. The bounded expiry is capped at 24 hours.
- Cooldown skips do not extend the existing blocked-until time. Forecast generation and Telegram outbox delivery remain in their existing downstream path; their existing data freshness/quality gates remain responsible for rejecting stale inputs.
- No retry loop, Cron cadence change, request fan-out, or signal threshold change was added.

### Code and tests

- `bba6cf101230c36c6b8715fdec71e4a54e898edb`: persisted endpoint-specific cooldown read/write path and bounded parser.
- `fe150e080563d1e2063204a44b1296f175505ffb`: added the cooldown table/index to pending migration 0005.
- `6c740e6ca0b736366cc52e758aca4dc36d611db8`: preflight active cooldown before any outbound request.
- `7074100ae5186cee402269fe604d1567f3a90bfc`: preserve BingX response code on HTTP non-2xx responses so HTTP 429 + body code 100410 is recognized.
- `743fc60a8dbf8b1dbc63a396e4fbd62602d6fd7f`, `fd935eaf850e6e4dfbc690eddae0ea8f8e07d5e7`, `f4029cef5df8dfc46f8318132f5e887a004c6e58`: deterministic tests for cooldown parsing, no outbound request while blocked, atomic failure+cooldown persistence, HTTP and JSON error handling.
- `0e6f102526e7268742f403064a941ac890b4f01c`: SQLite schema/expiry/constraint tests.
- `1d17d86eccb22e3ae27a53dd0a8d6ce1d55ffcb0`, `76ac095770c44e8aeafe58bed6f98177b3c40b25`, `37dee2773897bc8497dea80a42a2db94f95f0cdc`: require the cooldown table in both migration and Worker deployment schema preflights and validation assertions.

### Validation and safety

At the checkpoint, the GitHub workflow-run lookup did not return a run for the latest code commits. Therefore the new cooldown implementation and tests are **not yet marked CI-passed**. This must be resolved by checking the branch's Actions runs before any rollout.

- Migration 0005 remains pending on remote D1.
- The separate migration and Worker deployment gates remain approval-gated.
- No D1 writes, migration apply, Worker/Cron deploy, Pages publication or Telegram test message occurred.
- Paper Engine and real exchange orders remain disabled.


### Additional review after the first implementation

- Confirmed `runForecastOnlyCycle` only produces a forecast at a recent closed-candle boundary; `findLatestForecastBoundary` rejects old candle boundaries (90-second maximum), and `buildPaperForecast` independently requires a fresh quote (90-second receipt age) and recent contract metadata. Therefore during a multi-minute cooldown, retained stale market data should fail closed rather than produce a new signal. Existing Telegram outbox delivery still runs independently for already queued messages.
- Added a deterministic integration test asserting the forecast cycle remains independent when collection is skipped by an active cooldown; no new cooldown is written/extended by the skip.
- Normalized RFC HTTP-date `Retry-After` headers to relative seconds before persisting, in addition to numeric headers and server message timestamps. Added a test for HTTP-date handling.
- Latest source/test commits: `d955f37677ce0faaa36af522c779223daaf116ab` and `b599152229d2f07b17a9b5bee7fce5bfb99a423d`.
- A workflow-run lookup for the latest branch commits still returned no associated run. CI status remains unverified; do not treat these tests as passed until a visible exact-head Actions run confirms them.


## CI failure diagnosis and correction — 2026-12-25

The first end-to-end cooldown CI runs exposed two test-contract issues, not a syntax or schema failure:

1. `runScheduledCycle` initially used D1 `batch()` even for ordinary non-100410 collection errors. The pre-existing scheduler test correctly expected the legacy single-statement `run()` behavior. The implementation now uses `run()` for ordinary failures and uses one atomic D1 `batch()` only when it must persist both the collection failure and a 100410 cooldown.
2. The cooldown-skip test double did not implement D1's `run()` method. Added it. Cooldown-specific tests now inject no-op downstream callbacks so logs are isolated and test output is deterministic.

Evidence:
- Failed run #51778218355 exposed the first regression; logs showed the old scheduler assertion mismatch.
- Follow-up run #51778314906 completed SUCCESS on commit `9304ccf4537d6c8ccb923e74a7f76da97a5d8da9`. All three stages passed: Collector source and JS tests; migration/schema and optional paper-ledger tests; deployment workflow YAML/safety assertions.
- Source correction: `ef7760ab4d27a4b733e08fe15cdc21bec0c965b1`.
- Test-double correction: `9304ccf4537d6c8ccb923e74a7f76da97a5d8da9`.
- The workflow file then received a comment-only retrigger commit `d1a68bd10fa7aa6975b36b8af7f5193093007255`; its new validation run #51778329102 was queued at the time of this note. The successful code/test run above covers the exact implementation tree; no source changes followed it.

Other checks:
- Static Preview #51778314956 SUCCESS (artifact/build only).
- Worker deploy #51778315051 SKIPPED.
- Pages publish #51778314916 SKIPPED.
- On the comment-only head, Worker deploy #51778329037 and Pages publish #51778329038 also SKIPPED; static preview #51778329080 pending.
- No D1 migration/write, Worker/Cron deploy, Pages publication, or Telegram test message occurred.


## Final retry-delay parser check and latest CI — 2026-12-25

- Extended the message parser to recognize explicit server text such as `retry after 420 seconds`, rather than silently falling back to 300 seconds when the header is absent.
- Added deterministic assertion that a server-provided 420-second delay overrides the default.
- Source commit: `23e53365d921813a370ccd7fe76a5387dffe684d`.
- Test commit / exact latest implementation head: `feea48e5f4ce1bb795b714fd5feaee98b8122b13`.
- Collector Validation #51778448917 SUCCESS on the exact latest implementation head; all three validation stages passed.
- Static Preview #51778448902 SUCCESS (build artifact only).
- Worker deployment #51778448907 SKIPPED.
- Pages publication #51778448924 SKIPPED.
- No remote D1 migration or data write; no Worker/Cron deploy; no Pages publish.


## Final remote pre-migration audit — 2026-12-25

Read-only audit workflow #51779817304 completed successfully on `82809ddc0aa8235e393708af72b43a6a340cefaa`:
https://github.com/danil0555/gold-bot/actions/runs/51779817304

- Remote migration listing still shows exactly one pending migration: `0005_capture_provenance.sql`. No migration was applied.
- Worker API token active and target `gold-scalper-shadow-collector` visible; Telegram token identity verified as `@ZolotoAnalitiiikBot`; deployed `/health` and forecast API passed.
- Remote DDL/parent keys and `PRAGMA foreign_key_check` passed. The four provenance tables and cooldown table are absent remotely as expected before 0005.
- Inventory at audit time: 2,778 collection runs; 2,066 M1 candles; 443 M5 candles; 1,649 quote snapshots; 163 forecasts, of which 146 are SIGNAL. Latest M1/quote/run observations were current at the audit snapshot; M5 latest bar aligned to its 5-minute boundary.
- Since current Worker deployment boundary: 827 runs, 812 successful and 15 failed (98.19% success). All 15 recent failures are BingX `100410`; no recurrence of the old `contract_specs_seen` schema error. Older history includes 665 occurrences of that now-fixed schema mismatch and earlier 100410/rate-limit events.
- Latest 12 forecasts show both LONG and SHORT SIGNAL/OBSERVATION outcomes; low-conviction cases remain OBSERVATION. No profitability conclusion is possible from this snapshot.
- Telegram: one enabled subscription, 140 outbox rows, aggregate reports 140 SENT. This is a queue-state count, not proof of user receipt.
- Every inspected D1 query returned `changed_db=false`, `rows_written=0`; audit was read-only.
- Collector Validation #51779792601 SUCCESS and Static Preview #51779792608 SUCCESS (artifact only). D1 migration #51779792598 SKIPPED; Worker deploy #51779792574 SKIPPED; Pages publish #51779792615 SKIPPED.

Readiness assessment: prerequisites for migration are confirmed at this snapshot. However, applying 0005 is still a production D1 schema mutation and is not authorized by this audit. Worker deploy remains a separate later action, after successful migration and separate approval.

## D1 migration 0005 applied — 2026-12-25

User explicitly approved applying `0005_capture_provenance.sql`. Approval was executed through the separate migration workflow only; no Worker deployment was included.

- Trigger commit: `b5a4d080a2fe43e149205406bca6f9b9686eea2a` (comment-only approval marker in migration file; SQL definitions unchanged by marker).
- Migration workflow #51783480274 SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51783480274
- `0005_capture_provenance.sql` reported applied (`✅`); Wrangler executed 12 commands.
- Post-migration read-only verification returned `provenance_schema_ready`: all five required tables exist (`gold_capture_provenance`, `gold_candle_capture_rows`, `gold_quote_capture_rows`, `gold_contract_specs_history`, `gold_endpoint_cooldowns`) and `PRAGMA foreign_key_check` returned no violations.
- Collector Validation #51783480356 SUCCESS.
- Static Preview build #51783480355 SUCCESS; publish job SKIPPED (artifact only).
- Worker deployment #51783480289 SKIPPED; Pages publish #51783480292 SKIPPED.
- Mini App prototype validation #51783480365 was still in progress at time of this log update.

Important: D1 schema is now migrated, but the deployed Worker still runs the previous code and does not yet write provenance/cooldown data. A Worker deployment is a separate production action and has NOT been authorized by this approval. Do not deploy until the user explicitly approves that separate step. Real orders and Paper Engine remain disabled.


## Approved Worker deployment — 2026-12-25

User explicitly approved deploying the GOLD Collector Worker after migration 0005 was applied and verified.

- Initial deploy attempt #51783705282 failed before deployment because the Cron preflight used a regex instead of a literal string comparison. All collector tests had passed; no Worker deploy occurred in that attempt.
- Corrected .github/workflows/gold-collector-deploy.yml to use fixed-string grep for the Cron expression.
- Exact corrected validation run #51783773531 SUCCESS.
- Approved deployment run #51783773514 SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51783773514
- Preflight passed: code/schema config tests, dedicated Cloudflare credentials, remote provenance schema readiness, remote FK integrity.
- Worker deployed as version ae7b64b3-9486-40f3-8d3a-694ea3910149.
- Wrangler confirmed Cron schedule * * * * * (once per minute).
- Health endpoint returned JSON identifying gold-scalper-shadow-collector, mode scheduled-read-only-forecast, paper_engine_enabled=false, telegram_delivery_configured=true.
- Mini App prototype validation #51783480365 SUCCESS (Chromium, mobile WebKit, JS syntax, market-proxy smoke test, static assets/API/security checks). Static preview builds succeeded, but Pages publication remained skipped.
- A new read-only post-deployment audit #51783907832 was queued to inspect provenance capture counts, historical contract snapshots, active cooldowns, and scheduled cycles after deployment. No result claimed yet.

No Pages publication, FadeHost/main changes, real orders, or Paper Engine activation. Deployment changed only the isolated GOLD Collector Worker and its one-minute Cron.


## Post-deployment verification — 2026-12-25

Read-only audit #51783907832 SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51783907832

- Worker health endpoint passed and reported mode scheduled-read-only-forecast, paper_engine_enabled=false, telegram_delivery_configured=true.
- Forecast API passed and returned the expected symbol/schema (5 rows).
- Telegram getMe identity still matched @ZolotoAnalitiiikBot.
- Remote D1 migration list, schema inventory, parent DDL and FK checks passed.
- First scheduled collection after deployment: 1 run, 1 success, 0 failures.
- Provenance table shows exactly one capture and one mapped row for each of candlesM1, candlesM5, quotes, and contractSpecs. Each is a separate observed capture; the M1/M5 provenance mapping deliberately stores only the latest closed candle per cycle.
- Historical contract snapshot table has 1 row.
- No active endpoint cooldown rows at audit time. This is normal absent a new 100410 response; it does not mean cooldown handling was bypassed.
- Collector freshness snapshot at audit time: 2,812 collection runs total (1,683 success), 2,100 M1 candles, 450 M5 candles, 1,683 quote snapshots, 170 forecasts (151 SIGNAL).
- All D1 inspection queries in this audit were SELECT-only and reported changed_db=false / rows_written=0.
- The previous 15 BingX 100410 failures remain the latest attributed historical failures before this deployment; no new post-deploy failures were observed in the first successful cycle.

Operational conclusion: the new provenance capture path is live and has written the first four dataset manifests/mappings, including historical contract snapshot. Persistent cooldown code is deployed; it has not yet been exercised by a fresh 100410 after this deployment. Keep observing naturally; do not generate synthetic production errors or loosen request cadence. No profitability claim.

The audit itself did not deploy or mutate anything. Worker deployment is complete; Pages publication remains skipped, and FadeHost/main, real orders, and Paper Engine were untouched.
