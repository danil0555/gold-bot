# GOLD SCALPER — read-only D1 schema inventory

Date: 2026-12-26
Repository: `danil0555/gold-bot`
Branch: `feature/gold-scalper-module`

## Purpose
The historical replay path depends on the actual remote D1 schema. A schema-only read is the safest next step because the old database schema and the checked-in collector/export code have previously diverged. This task deliberately does not export market rows or mutate D1.

## Implementation
- `miniapp/gold-collector/d1_readonly_schema_audit.py`: fixed `SELECT` from `sqlite_master`, fixed database UUID matching the isolated Worker binding, D1 REST `/query` endpoint only, HTTPS, no dynamic SQL, no export/import or migration endpoint. It fails closed unless D1 returns a numeric `rows_written` metric equal to zero and a valid `rows_read` metric.
- `miniapp/gold-collector/test_d1_readonly_schema_audit.py`: verifies fixed SQL and endpoint, explicit zero-write evidence, missing/non-numeric/nonzero write metrics, API failure, duplicate schema identifiers, invalid account/token inputs and database UUID consistency with `wrangler.toml`.
- `.github/workflows/gold-d1-read-only-schema-audit.yml`: manual `workflow_dispatch` only; no automatic push, PR or scheduled execution. It uses a dedicated D1-read-only token secret and stores a short-lived schema report artifact.
- `miniapp/gold-collector/D1_READ_ONLY_SCHEMA_AUDIT.md`: exact least-privilege setup and manual invocation instructions.
- `.github/workflows/gold-collector-validation.yml`: executes offline tests and checks the audit workflow remains manual-only and non-mutating.

## Commit sequence
- Script: `933628b9feca0969edc2cbf3804cb92c8482a058`
- Initial tests: `312c234832a87eb5aae0911531a960df822144f7`
- Manual-only workflow: `4241aaf971de002c5b68549ea94cc709ba94e3dd`
- CI wiring/safety assertions: `d497cdec4941f35f107a91d228dca514fe2597bd`
- D1 UUID binding regression: `6858081b22df3d2c133395a0c770371dff498def`
- Setup instructions: `ecc5b343a869147beb39cf616904dc8bf3f8de3b`
- Final test hardening: `e5ba2fc48027dcada0fa8e726659fa76a5690e7e`

## CI checkpoint
- Exact-head Collector Validation [51989671613](https://github.com/danil0555/gold-bot/actions/runs/51989671613): in progress at journal creation.
- Exact-head Mini App Validation [51989671596](https://github.com/danil0555/gold-bot/actions/runs/51989671596): in progress.
- Exact-head preview artifact [51989671590](https://github.com/danil0555/gold-bot/actions/runs/51989671590): pending; artifact only, no publication.
- Worker deployment [51989671595](https://github.com/danil0555/gold-bot/actions/runs/51989671595): skipped.

## Manual prerequisite
Create a separate Cloudflare API token with D1 Read permission only, scoped to the account containing `gold-scalper-research`. Save it in GitHub Actions as `CLOUDFLARE_D1_READ_TOKEN`. Reuse the existing `CLOUDFLARE_ACCOUNT_ID`; do not broaden or replace the Worker deployment token. Then run [GOLD D1 read-only schema audit](https://github.com/danil0555/gold-bot/actions/workflows/gold-d1-read-only-schema-audit.yml) on branch `feature/gold-scalper-module` and download the artifact.

Cloudflare's current D1 query API documentation (checked 2026-12-26) specifies that the REST query endpoint accepts D1 Read or D1 Write permission and returns `meta.rows_written`; the workflow requires a D1 Read-only token and verifies zero rows written: https://developers.cloudflare.com/api/d1/methods/query/ .

## Branch/PR state
- PR #279 is closed and merged; this is the continuation branch.
- PR #337 is still a draft from `feature/gold-scalper-m1-backfill`; it is a broad divergent research bundle (424 ahead / 27 behind in the inspected comparison), not safe to merge wholesale. No merge or cherry-pick was performed.
- Branch head at implementation checkpoint: `e5ba2fc48027dcada0fa8e726659fa76a5690e7e`.

## Safety
No remote D1 query was run from this automation, no migration applied, no Worker deployed, no Pages published, no secret modified, no paper engine activated, no private exchange API or order used. The workflow is prepared but cannot run until the user supplies the dedicated D1 Read token.

## Next
After exact-head CI completes, the only manual prerequisite is adding `CLOUDFLARE_D1_READ_TOKEN`. Run the schema audit, inspect the artifact, and only then decide whether the live D1 is still on 0001+0002 or has changed. A separate immutable market-data export still requires explicit approval.


## Final CI checkpoint
- Collector Validation exact source/test SHA `e5ba2fc48027dcada0fa8e726659fa76a5690e7e`: [51989671613 SUCCESS](https://github.com/danil0555/gold-bot/actions/runs/51989671613). The new Python read-only schema audit regression tests ran inside the collector validation job.
- Preview artifact exact source/test SHA: [51989671590 SUCCESS](https://github.com/danil0555/gold-bot/actions/runs/51989671590); artifact build only, not published.
- Mini App Validation [51989671596](https://github.com/danil0555/gold-bot/actions/runs/51989671596): still in progress at final check, Chromium/WebKit installation underway.
- Worker deployment [51989671595](https://github.com/danil0555/gold-bot/actions/runs/51989671595): SKIPPED.
- Documentation-only follow-ups: plan commit `9a87b139c91e1c73ace37ad7546ffb2642d9d1e2`, journal commit `55910ac1e85fc6307394850fb10cb1be6cca09b8`, index commit/current docs head `6a56f1608278855fb6bf1ea438eb0d5d668e5702`. No source changed after tested source/test SHA.


### Follow-up Mini App live-smoke correction — 2026-12-26
- Mini App Validation [51989671596](https://github.com/danil0555/gold-bot/actions/runs/51989671596) on `e5ba2fc...` failed only at the live read-only market-proxy smoke step. Logs show the GOLD 1m endpoint returned the expected upstream-limited 503 for BingX `100410` (`retry_after=30s`, `source=bingx_100410`); the smoke script incorrectly treated `goldKlines.__upstream_limited` as a hard failure, although the BTC klines branch already treated the same documented degraded state as non-fatal. Earlier checks (ticker, depth, GOLD contract identity) completed before the failure.
- Corrected only the GOLD-specific smoke-test branch in `.github/workflows/miniapp-validation.yml`: validate CORS on both success and error responses; accept a well-formed 503 `upstream_rate_limited` response with positive retry-after as degraded upstream availability; continue to fail on malformed/other errors. When limited, local GOLD OHLCV contract tests remain the validation evidence.
- Fix commit: `6616de5c9693afd5f8abdea8b64b1113a552c2b7`. Follow-up Mini App Validation [51989892744](https://github.com/danil0555/gold-bot/actions/runs/51989892744) was queued/in progress at checkpoint; do not mark it green until completed. Preview artifact [51989892719](https://github.com/danil0555/gold-bot/actions/runs/51989892719) pending; Worker deployment [51989892679](https://github.com/danil0555/gold-bot/actions/runs/51989892679) not a production action and must be confirmed skipped.
