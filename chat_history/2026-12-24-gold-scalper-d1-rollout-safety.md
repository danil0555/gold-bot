# GOLD SCALPER — D1 schema mismatch and safe rollout checkpoint

Date: 2026-12-24
Branch: feature/gold-scalper-module
Code checkpoint before this documentation pass: d74c38dfa385f6e9232b3a906655984304d1913d

## Verified GitHub Actions
- Current HEAD d74c38d: read-only preview artifact run 51539467612 — SUCCESS.
- Current HEAD d74c38d: protected Worker deploy run 51539467602 — SKIPPED.
- Prior docs SHA 31a4ab4: preview artifact run 51539461243 — CANCELLED; deploy 51539461182 — SKIPPED.
- Prior code SHA e4c3806: Collector validation 51539438455 — SUCCESS; preview artifact 51539438505 — SUCCESS; Mini App validation 51539438673 — SUCCESS; deploy 51539438548 — SKIPPED.
- No remote D1 migration, Worker deployment, Pages publication, export-token change, paper-engine activation or exchange order was performed.

## Exact D1 schema diagnosis
User-provided D1 schema inspection showed collection_runs has the original columns only: run_id, started_at, completed_at, status, candles_seen, error, quotes_seen.
The current collector success insert explicitly writes contract_specs_seen and contract_specs_history_seen.
The user-provided latest error sample showed 19 of 20 displayed failures reporting D1_ERROR: table collection_runs has no column named contract_specs_seen. One of the 20 was BingX 100410 Too many requests. Do not extrapolate this sample to all 317 recorded errors.
The user's d1_migrations query showed only 0001_init.sql and 0002_quotes.sql applied remotely.

## Migration findings
- 0003_paper_ledger.sql adds both missing collection-run counters, but also creates/seeds the 100 USDT paper account and creates paper forecast/trade/event tables, contract metadata tables and paper-engine journal. It is not a narrow two-column hotfix.
- 0004_history_export_indexes.sql adds read-only export indexes.
- 0005_collection_decision_time.sql adds decision_at and its index; the historical export requires this decision-time basis.
- Local schema test applies 0001–0005 in order and asserts the two missing counters, decision_at, indexes and paper-ledger constraints. This is a local SQLite test, not evidence that remote D1 has been changed.

## Deployment and activation gates
- scheduled() now calls the virtual engine only if GOLD_PAPER_ENGINE_ENABLED is exactly the string true.
- wrangler.toml pins the checked-in default to false.
- Collector CI asserts the runtime gate and Wrangler false default.
- Deployment workflow is gated by explicit workflow_dispatch boolean confirm_gold_collector_deploy or a specially tagged push commit. It applies all pending D1 migrations, then deploys the Worker. It must not be used until the user separately approves remote schema/deployment changes.
- The history export endpoint remains disabled unless GOLD_HISTORY_EXPORT_TOKEN is configured as a Worker secret. No secret was configured or changed.
- No claim is made that the Worker is currently deployed, running, or collecting.

## Documentation correction
Updated miniapp/gold-collector/README.md at commit 706150c14901ef02bb0aaf88e0489560fe8983dc: corrected engine lifecycle, documented migrations 0004/0005, and documented remote migration state and full scope of 0003.

## Migration preflight added
- Added miniapp/gold-collector/test-d1-upgrade-preflight.py to reproduce the observed 0001+0002 schema, apply 0003–0005 locally, and verify success/error collection-run inserts, metadata-counter defaults, paper-account seed, indexes and SQLite integrity.
- Added the preflight to Collector CI in commit 29865fcfdac1bb0b020c9c1f85ad053a04f230b7.
- Exact-head Collector validation run 51539952269 was in progress at the last inspection; do not mark it passed until its conclusion is SUCCESS.
- Preview artifact run 51539952251 was pending; Worker deploy run 51539952258 completed SKIPPED.

## Next safe work
1. Add a migration preflight/compatibility test starting from the observed remote 0001+0002 schema and demonstrate that 0003–0005 upgrade it in order without executing scheduled collection or engine code.
2. Review migration 0003 seed/account semantics and ensure the default-off gate is asserted in every deployment path.
3. Review the export endpoint/downloader against the actual remote schema only after separately approved migration and deployment.
4. Obtain an immutable read-only export and run diagnostics/replay/OOS; do not substitute synthetic fixtures for actual history.
5. Keep real orders disabled and paper engine disabled. Do not apply migrations, deploy Worker, configure secrets or publish Pages without separate explicit approval.

## Durable BingX rate-limit handling — 2026-12-24
- Identified that the original 5-minute BingX 100410 cooldown was only held in a Worker isolate-level Map, which is not durable across isolate restarts.
- Added persisted cooldown lookup before collection in miniapp/gold-collector/src/index.js. It reads only existing collection_runs columns status/completed_at/error, finds a recent `bingx_code_100410:` error, and suppresses all BingX requests for five minutes after that failed run's completion.
- Cooldown skips use `bingx_persisted_cooldown_until:` rather than the original 100410 marker, preventing self-extension on every minute Cron.
- No D1 migration or remote write was performed for this fix.
- Added unit tests; Collector validation run 51540388885 completed SUCCESS, including `Validate collector source`, `Validate D1 migrations and persistent paper ledger`, and `Validate manual deployment workflow syntax and safety gates`.
- Added `test-d1-upgrade-preflight.py` to `.github/workflows/gold-collector-deploy.yml` before the remote migration step. This makes the observed-schema migration test a mandatory precondition for an explicitly authorized deployment.
- Workflow update commit: 37092a4ab9c5102a909d20edccd3e184e1b2ac3c. Its Actions are pending/queued at the time of this note.
- Worker deployment remains SKIPPED; D1 migration, Worker deployment, export secret configuration, paper engine and exchange orders remain untouched.


## Immutable holdout report artifacts — 2026-12-24
- Found that run-historical-holdout.mjs used ordinary writeFile semantics and could overwrite an existing reviewed report.
- Changed output creation to exclusive wx; reruns to an existing path now fail closed.
- Added CLI regression test: rerun against the same output must exit with EEXIST and preserve the original report bytes.
- Commits: runner c0f9a707d7dce26e69b533f020a68d6ed56c95c3; test 6042a2323123a7f93b1dd8e025ffa0c7fecd6b20; README 8497dd5a4664482cf77774d39a80208b8fa77414.
- Exact-head Actions lookup returned no runs at checkpoint; validation is unverified until a run result is observed.


## Correct full holdout warm-up export — 2026-12-24
- Identified that the exporter's pre-window candle lookback was too short for the holdout validator: it fetched only about 3 minutes of M1 and 7 minutes of M5 context, while the replay engine requires 22 continuous closed candles for both intervals.
- Changed src/history-export.js to include 22 M1 bars and 22 M5 bars before the requested decision window, retaining closed-candle and collected-before-end constraints.
- Expanded test.mjs to assert exact M1/M5 count and page query bounds and full 22-bar warm-up offsets.
- Commits: exporter bc9ede65ec48ccadc5d6ff09911d0ec4fe84ece3; test 06fafe21af50ceb6f4f9731e667fd8f4b758e303; README 09b4b404fd3d03fdbe5869acd39c1ee3b367c5ba.
- Preview on exporter commit 51541001298: SUCCESS. Exact test commit validation 51541035331 was queued at checkpoint; Mini App 51541035322 queued; preview 51541035383 pending; Worker deployment 51541035308 skipped. Do not mark the new test passed until Actions concludes.

- Follow-up CI on test commit 06fafe21 exposed a test expectation error only: expected `runQueryFrom` was 120 seconds too early. The implementation uses `runFrom - MAX_COLLECTION_RUN_MS` (50 seconds), which is the intended bound. Corrected the expected value and SQL bindings in test commit d1adeed094a8089c80cca296ecd0499e7c5babf1. Exact-head Collector Validation run 51541177780 was queued at the last check; no pass claimed yet.

- Corrected test commit 4c3f42b168a57aa0cd5160d98bd96c26c79c9729 passed Collector Validation run 51541288377: all steps successful, including collector source tests, D1 migration checks and deploy workflow safety validation. Worker Deployment run 51541288375 was SKIPPED. Mini App Validation 51541288480 and preview artifact 51541288393 were still in progress at the last check.


## Final CI confirmation and current checkpoint — 2026-12-24
- Rechecked the feature branch ref: current HEAD is `f42f7f8181cc84aa4443171221e5c77177f37fc5` (documentation commits after the validated code SHA).
- Exact code SHA `4c3f42b168a57aa0cd5160d98bd96c26c79c9729`: Collector Validation run 51541288377 — SUCCESS; Mini App Validation run 51541288480 — SUCCESS; read-only Preview artifact run 51541288393 — SUCCESS; protected Worker Deployment run 51541288375 — SKIPPED.
- The 22-bar M1/M5 warm-up exporter correction and its test assertions are therefore validated by both Collector and Mini App workflows. Preview artifact build succeeded but was not published.
- Current source review confirms the export endpoint requires the post-0003 contract metadata tables/counters and post-0005 `decision_at`; remote D1 remains on 0001+0002 according to the user's last schema inspection. The endpoint also remains token-gated. No current immutable export has been obtained.
- Therefore actual chronological holdout/replay is still blocked by remote schema/deployment/token prerequisites and missing exported rows. No trading performance or OOS result is claimed.
- Next safe path: obtain a read-only raw export of the currently available candle/quote tables for preliminary integrity diagnostics, while treating missing run-level decision timestamps and contract metadata as hard limits; full holdout evaluation must wait for separately approved migration/deployment and export access.
- No remote D1 migration, Worker deployment, export secret change, paper engine activation, Pages publication or exchange order was performed.
