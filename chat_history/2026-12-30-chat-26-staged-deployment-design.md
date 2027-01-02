# 2026-12-30 — Chat №26: staged GOLD Collector deployment design

## Repository and PR
- Repository: danil0555/gold-bot (public).
- Branch: integration/miniapp-clean-main-20261230.
- Previous verified branch HEAD: 8b44b0fff51fc1735eac8eb0a55939d3e4919a32.
- Current change in this chat is documentation only; plan update commit: 4a72302ec8246a20b1fac2b811994625c5350e71.
- PR #355 remains Draft/open/unmerged. Base main SHA: 5b93c55f103a32f4c67309015a3cfea57dbc84c0. No PR merge, Pages publication or Worker deployment.

## Files inspected
- .github/workflows/gold-collector-deploy.yml
- .github/workflows/gold-collector-readonly-audit.yml
- .github/workflows/miniapp-gold-collector-validation.yml
- miniapp/gold-collector/wrangler.toml
- miniapp/gold-collector/README.md
- scripts/test_gold_collector_readonly_audit_workflow.mjs
- docs/AI_WORKBENCH.md
- planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md

## Findings
- The repository is public, so the existing read-only audit workflow's anonymous git fetch of integration/miniapp-clean-main-20261230 can retrieve ancestry with persist-credentials=false. This resolves the prior uncertainty about private-repository authentication.
- Legacy gold-collector-deploy.yml remains unsafe: workflow_dispatch from main can run, and a special push commit marker can also authorize it. It checks out feature/gold-scalper-module, applies that branch's incompatible migration chain, deploys its Worker, and only checks /health. Do not dispatch it.
- Current config: Worker gold-scalper-shadow-collector; D1 gold-scalper-research UUID 8f2c116c-6342-4e90-b34f-70d162207d00; migrations_dir=migrations; Cron every minute; user limiter 1/10s; location limiter 3/10s; GOLD_PAPER_ENGINE_ENABLED=false.
- Current canonical migration chain is 0001_init.sql through 0007_order_book_depth_history.sql.
- optional-paper-ledger/0001_paper_ledger.sql is outside Wrangler's configured default migration directory and must remain excluded unless separately reviewed and approved.
- Wrangler d1 migrations apply applies all pending migrations in the configured directory. A future migration workflow must compare the remote journal against an exact reviewed migration manifest and abort on any unexpected pending migration.

## Design recorded (no executable workflow created)
Updated planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md with a three-stage architecture:
1. Existing read-only provider audit (requires separate explicit user authorization and dedicated least-privilege read-only environment/token).
2. Future migration-only workflow, manual/main-only, immutable source SHA, explicit false-by-default confirmation, separate protected environment/token, reviewed filenames+SHA-256 manifest, no deploy step.
3. Future Worker-deploy-only workflow, manual/main-only, immutable SHA, exact-head CI evidence, confirmed post-migration journal, separate protected environment/token, no D1 write permission unless proven unavoidable, GET-only post-deploy checks.

Migration and deploy workflows are not to be authored until remote D1/Worker state is known and the user explicitly authorizes authoring them. Authoring does not authorize dispatch. The existing legacy workflow was not edited.

## Safety boundary
- No Cloudflare credentials or account access.
- Read-only audit workflow not dispatched.
- No D1 migrations or writes.
- No Worker deployment, Pages publication, GitHub Environment/token changes, Telegram subscription change, FadeHost activation, bot DB/runtime, strategy/risk or exchange-order change.
- PR #355 remains Draft and unmerged.

## Next step
Ask for separate explicit authorization to configure/use the dedicated Cloudflare read-only audit credentials and run the already prepared read-only audit. It must not reuse the existing deployment token. After the audit, compare active Worker provenance, Cron and D1 migration journal with the reviewed 0001–0007 source before designing any executable migration/deploy workflows.
