# GOLD Collector deployment workflow reconciliation

**Status:** BLOCKED — workflow points to stale source branch and incompatible D1 migration chain.  
**Last reviewed:** 2026-12-30  
**Scope:** source/workflow audit and future deployment plan only. No Cloudflare, D1 or Worker mutation is authorized.

## Verified source refs

- Current clean integration branch: `integration/miniapp-clean-main-20261230`; matching collector source imported from `research/telegram-mini-app` checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`.
- Old feature branch at audit: `feature/gold-scalper-module`, SHA `57b663c1fbf9af2536e1eb32cfcb5b52675dc479`.
- Main deployment workflow: `.github/workflows/gold-collector-deploy.yml`, blob SHA `68f5549ab422baed4afaab0108a3d5015e6bbdad`.

## Critical mismatch

The existing main deployment workflow explicitly checks out:

```yaml
ref: feature/gold-scalper-module
```

It then:
1. validates the feature-branch Worker and Wrangler config;
2. verifies Cloudflare token and D1 database access (read-only);
3. runs `wrangler d1 migrations apply gold-scalper-research --remote`;
4. runs `wrangler deploy`;
5. checks the Worker `/health` endpoint.

It is gated to main + manual `workflow_dispatch` or a specially marked push, and uses the `miniapp-worker-production` GitHub environment. Despite the gate, its checkout ref is stale relative to the source now imported into the clean branch.

### The two migration histories are not interchangeable

The old feature branch contains:
- `0001_init.sql`
- `0002_quotes.sql`
- `0003_paper_ledger.sql`
- `0004_history_export_indexes.sql`
- `0005_collection_decision_time.sql`

The reviewed research/clean integration source contains:
- `0001_init.sql`
- `0002_quotes.sql`
- `0003_contract_specs.sql`
- `0004_telegram_alerts.sql`
- `0005_capture_provenance.sql`
- `0006_forecast_evaluation_lineage.sql`
- `0007_order_book_depth_history.sql`

The migration numbers are not a shared semantic sequence. In particular, old `0003` creates an optional paper ledger while current `0003` creates contract metadata; old `0004` adds history-export indexes while current `0004` adds forecast and Telegram subscription/outbox tables; old `0005` adds a collection decision time while current `0005` adds capture provenance. Do not apply one branch's migrations to a database that has been migrated using the other chain without a read-only journal/schema reconciliation and an explicit migration plan.

### API compatibility is also broken

The old feature Worker source exposes `/health`, `/api/v1/paper/snapshot` and `/api/v1/history/export`. It does not implement the current Mini App's `/api/forecasts`, `/api/entry-check`, `/api/telegram/subscribe` or `/api/telegram/unsubscribe` routes.

The live read-only smoke on 2026-12-30 successfully called `/api/forecasts` and returned 311 rows. That indicates the currently reachable service is not behaviorally identical to the old feature-branch Worker source. Active deployed version/source provenance is still unknown.

**Conclusion:** dispatching the existing workflow could apply an incompatible migration chain and deploy a Worker that lacks routes the current Mini App uses. Do not dispatch it.

## Safe reconciliation sequence

1. **Freeze the old deploy path.** Do not run `.github/workflows/gold-collector-deploy.yml`, including manual dispatch or commit-marker push.
2. **Read-only provider audit (requires separate approval/account connection):** confirm active Worker script/version, Cron trigger, D1 binding/database UUID, D1 migration journal and schema. Do not run SQL writes or migrations during this audit.
3. **Reconcile migration provenance:** compare remote migration journal with the reviewed 0001–0007 chain. If the remote database differs, produce a reviewed forward-only migration plan. Do not rename/rewrite applied migration files.
4. **Align source:** make the deployment workflow check out the exact approved release ref/SHA, not `feature/gold-scalper-module`. Pin the source SHA in the release evidence.
5. **Separate validation from release:** keep `miniapp-gold-collector-validation.yml` read-only. Add/retain explicit independent gates for schema migration and Worker deployment; do not combine migration and deploy in an unreviewed job.
6. **Keep safe defaults:** `GOLD_PAPER_ENGINE_ENABLED=false`; do not configure or rotate `GOLD_TELEGRAM_BOT_TOKEN` without separate approval; do not change subscription rows or send test alerts.
7. **Pre-deploy verification:** exact-head Collector CI, API route contract, source SHA, Wrangler D1 identity, migration journal, secret presence (without printing), Worker name and Cron schedule.
8. **Approved deployment only:** obtain separate explicit user approval for the exact source SHA and exact migration/deploy operations. Approval to continue development or open a draft PR is not deployment approval.
9. **Post-deploy read-only checks:** GET `/health`, GET `/api/forecasts`, verify Paper Engine false, verify API contract, then independently inspect Cron continuity and D1 integrity. Do not test POST subscriptions or message delivery without separate approval.
10. **Rollback:** preserve the previous Worker version for code rollback. D1 migrations are not automatically reversible; do not drop tables or attempt schema rollback. Use additive forward-fix migrations after review.

## Current release boundary

- Draft PR #355 is code review/CI only.
- Collector CI #52649166409 and #52649163487 passed on the imported source SHA.
- Live GET-only smoke #52649166545 passed with 311 forecast rows and Paper Engine disabled.
- Active Worker version and D1 migration journal remain unverified.
- No deployment workflow was dispatched; no D1 migration/write, Worker deploy, secret change, Telegram subscription change or real exchange order occurred.

## Exit criteria

This blocker is resolved only when the exact active Worker and remote D1 migration journal are independently verified, the deploy workflow targets the reviewed source SHA and correct migration chain, and the user explicitly approves the exact production operation.

## Exact read-only provider audit protocol (not executed)

Cloudflare's official API exposes GET endpoints for Worker deployments and schedules:
- `GET /accounts/{account_id}/workers/scripts/{script_name}/deployments` — first deployment is the latest active traffic deployment.
- `GET /accounts/{account_id}/workers/scripts/{script_name}/schedules` — Cron schedule.
- `GET /accounts/{account_id}/d1/database/{database_id}` — database identity/metadata.
- `GET /accounts/{account_id}/tokens/verify` — token validity (never print token).

Official references:
- https://developers.cloudflare.com/api/workers/deployments/methods/list/
- https://developers.cloudflare.com/api/workers/
- https://developers.cloudflare.com/workers/wrangler/commands/d1/
- https://developers.cloudflare.com/d1/reference/migrations/

Using the existing Wrangler toolchain, the approved read-only checks should be:
```sh
npx wrangler d1 info gold-scalper-research --json
npx wrangler d1 migrations list gold-scalper-research --remote
npx wrangler d1 execute gold-scalper-research --remote --command "SELECT * FROM d1_migrations ORDER BY id" --json
npx wrangler d1 execute gold-scalper-research --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name" --json
```

Important semantics:
- `d1 migrations list` shows local migration files that are unapplied remotely; it does not, by itself, enumerate the full applied history.
- The `d1_migrations` SELECT is the source for applied migration names. It must remain SELECT-only.
- The `sqlite_master` query reports table names only; do not dump forecast, subscription, outbox, or other user-related rows for this audit.
- Wrangler `d1 execute` is a query command that can execute arbitrary SQL. Only the exact hard-coded SELECT statements above are allowed in the audit; never accept free-form user input or add DDL/DML.
- Do not use `d1 migrations apply`, `wrangler deploy`, Worker settings PUT/PATCH/POST, D1 write queries, Telegram POST endpoints or subscription mutation.
- Do not run these commands until the user separately authorizes read-only Cloudflare account access and the required token scope is confirmed.

## Chat №25 — read-only audit hardening and CI

The manual audit workflow is now hardened on the integration branch:
- `workflow_dispatch` only; job runs only from `main`.
- A required boolean confirmation input defaults to `false`; the job is skipped unless the user explicitly sets it to `true`.
- Uses the dedicated environment secret `CLOUDFLARE_READONLY_API_TOKEN`, not the existing deployment token.
- The environment must be configured by the repository owner with required reviewers and the dedicated read-only secret; a comment in YAML does not create GitHub Environment protection.
- Exact 40-character source SHA is checked out, then ancestry is verified against the clean integration branch.
- Four Cloudflare API GET requests have 30-second timeouts; D1 inspection uses pinned Wrangler 4.36.0 and two fixed `SELECT` statements only.
- A single contract test at `scripts/test_gold_collector_readonly_audit_workflow.mjs` asserts the confirmation gate, dedicated token, exact SHA, SQL allowlist, no mutation/deploy commands and bounded GET calls. It runs both in the audit job before credentials are used and in the regular Collector validation workflow.
- Collector CI path filters now include the audit workflow and its contract test for both push and pull-request events.

Cloudflare official docs confirm the Account API token verification endpoint is `GET /accounts/{account_id}/tokens/verify`; do not substitute the user-token endpoint. See https://developers.cloudflare.com/api/accounts/tokens/methods/verify/ and https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/.

Collector validation run `52726022780` completed SUCCESS on exact SHA `3148ef63a0e0eff66a573899660b160b5e8546df`. Inspected all job steps: YAML/safety invariant test, source syntax, Worker routes/API contract, forecast/freshness, Telegram auth/outbox, D1 store/schema, Wrangler dry-run and migration/default-off checks all passed. This is source/CI evidence only, not a Cloudflare deployment or remote-binding verification.

The PR remains Draft and not merged. The audit workflow has not been dispatched. No Cloudflare credentials were accessed and no production mutation occurred.


## Chat №25 base reconciliation note

Current `main` advanced to `5b93c55f103a32f4c67309015a3cfea57dbc84c0`, two documentation-only commits beyond the PR base. They add `chat_history/2026-12-30-chat-22-pr355-source-audit.md` and `planned_tasks/gold-collector-entry-check-abuse-controls-and-static-cache-busting-2026-12-30.md`, both paths also changed by PR #355. GitHub currently reports the PR as non-mergeable. Reconcile these two documentation paths against main, preserving Chat №23's correction and superseded-plan status; do not merge the PR or publish. No rebase/merge was attempted in Chat №25.

## Chat №26 — staged deployment workflow design (design only; not implemented)

**Status remains BLOCKED.** The current task is to design a safe future release path. No executable migration/deployment workflow was added and the legacy workflow was not edited.

### Reconfirmed source facts
- Repository is public, so the existing read-only audit workflow's anonymous git fetch from integration/miniapp-clean-main-20261230 works without persisted checkout credentials. It still validates the requested full SHA as an ancestor of the integration branch.
- Current Worker config: gold-scalper-shadow-collector; D1 gold-scalper-research, UUID 8f2c116c-6342-4e90-b34f-70d162207d00; migrations directory migrations; Cron every minute; rate limits 1/user/10s and 3/location/10s; Paper Engine default false.
- Canonical migration chain is 0001_init.sql through 0007_order_book_depth_history.sql. The separate optional-paper-ledger/0001_paper_ledger.sql is not part of Wrangler's configured default migration directory and must remain excluded unless separately reviewed and approved.
- Legacy .github/workflows/gold-collector-deploy.yml is still unsafe: its manual dispatch from main can run, and its push marker can also authorize a run. It checks out feature/gold-scalper-module, applies that branch's incompatible migration chain, deploys it, then only checks /health. Do not dispatch it.

### Proposed release architecture — three independent stages

1. **Read-only audit (existing workflow):** run only after separate user authorization and after the dedicated read-only GitHub Environment/token/reviewers are configured. Audit exact source SHA, active Worker deployment, Cron, D1 UUID, applied d1_migrations journal and table-name inventory. Keep fixed SELECT allowlist; no secrets or personal rows in logs.
2. **Migration stage (future workflow, separate environment):** manual-only, main-only, full source SHA + explicit apply_migrations=true confirmation default false, exact ancestry and source validation. Before any mutation, require a reviewed migration manifest containing the complete expected ordered migration filenames and SHA-256 digests. Compare remote applied journal and local migration files. Abort unless the only pending migrations are exactly the reviewed pending set and every digest matches. Since Wrangler d1 migrations apply applies all pending files in the configured directory, never run it when any unexpected pending file exists. Use a dedicated migration token/environment with D1 Write only (plus minimum required read scopes); require GitHub Environment reviewers. No Worker deploy in this stage. Record exact source SHA, before/after journal, migration names and run URL.
3. **Worker deployment stage (future workflow, separate environment):** manual-only, main-only, full source SHA + explicit deploy_worker=true confirmation default false, exact ancestry, exact-head Collector CI and Worker safety checks. Require evidence that remote D1 journal equals the expected migration set for that source. Build/deploy only the reviewed miniapp/gold-collector source at that exact SHA. Use a distinct deployment token/environment with Workers Scripts Write and only necessary read scopes; do not grant D1 Write to the deploy token unless provider/tooling proves it is unavoidable. Keep GOLD_PAPER_ENGINE_ENABLED=false, do not set Telegram bot token unless separately approved, and do not touch Pages. Post-deploy checks must validate /health and /api/forecasts plus expected Worker version/config; no POST subscription tests.

### Required invariants
- Migration and Worker deploy are separate manually dispatched workflows with separate environments/reviewers and distinct least-privilege tokens. Neither stage can be triggered by a push/commit marker.
- All actions bind to one immutable 40-character source SHA. Never deploy a branch name or main tip that can move during approval.
- The migration manifest is derived only after remote audit. Do not assume migrations 0001–0007 are applied merely because a research-branch README once said so.
- Migration workflow must fail closed if the remote journal is unreadable, contains unknown migration names, has a partial/ambiguous chain, or local file digests differ from the approved manifest.
- Worker deploy is blocked until migration stage has a successful run for the same source SHA and remote journal matches the approved post-migration manifest. A successful old deployment run is not sufficient.
- Keep a previous Worker deployment/version reference for rollback. D1 schema rollback is not automatic; use reviewed forward-only corrective migrations.
- Do not create the workflows until the read-only audit confirms remote state and the user explicitly authorizes authoring release workflows. Even authoring workflows does not authorize dispatch or production changes.

### Current decision
No implementation yet. First obtain authorization for the separate read-only Cloudflare audit. After the audit, prepare a concrete migration manifest and only then author separate migration/deploy workflows for review. The old workflow remains blocked and unchanged.
