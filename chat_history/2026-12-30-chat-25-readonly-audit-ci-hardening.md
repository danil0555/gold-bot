# 2026-12-30 — Chat №25: read-only audit workflow hardening and CI

## Repository state
- Repository: `danil0555/gold-bot`.
- Branch: `integration/miniapp-clean-main-20261230`.
- PR #355 remains Draft/open and not merged.
- Source-code validation commit: `3148ef63a0e0eff66a573899660b160b5e8546df`.
- Documentation follow-up commit recorded in the plan: `0a33b53a6251b6dd3b2d1b118bbab80a447d36e6`.
- No production release or Cloudflare audit was performed.

## Audit workflow hardening
The manual workflow `.github/workflows/gold-collector-readonly-audit.yml` now:
- exposes only `workflow_dispatch`;
- is restricted to dispatch from `main`;
- requires a boolean `confirm_read_only_audit` input defaulting to false and skips the job unless explicitly true;
- accepts a full lowercase 40-character source SHA, checks it out exactly and verifies it is an ancestor of the clean integration branch;
- disables persisted checkout credentials;
- uses a separate GitHub Environment `miniapp-worker-readonly-audit` and dedicated `CLOUDFLARE_READONLY_API_TOKEN`, never the existing deployment token;
- performs four bounded (30-second) Cloudflare GET requests: account-token verification, Worker deployments, Worker schedules and D1 database identity;
- uses Wrangler 4.36.0 for D1 info, unapplied migration listing and two fixed SELECT-only metadata queries (applied migration journal and SQLite table names);
- contains no migration apply, Worker deploy, SQL DDL/DML, or Cloudflare POST/PUT/PATCH/DELETE call.

Important: the YAML comment describing required reviewers does not configure GitHub Environment protection. The owner must configure required reviewers and add the dedicated read-only token as an environment secret before any future run. This was not done in this chat.

Official Cloudflare docs verified:
- Account-owned token verification uses `GET /accounts/{account_id}/tokens/verify`, not the user-token endpoint: https://developers.cloudflare.com/api/accounts/tokens/methods/verify/ and https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/.
- Wrangler D1 `info --json`, `migrations list --remote`, and `execute --remote --command ... --json --yes` are documented at https://developers.cloudflare.com/workers/wrangler/commands/d1/.
- `migrations list` shows unapplied migration files; the applied journal must be inspected separately in `d1_migrations`.

## CI wiring and exact evidence
- Added the audit workflow and its contract test to the Collector CI path filters for both push and pull-request events.
- Added YAML parsing and the canonical `scripts/test_gold_collector_readonly_audit_workflow.mjs` contract test to the Collector validation job.
- The same contract test runs inside the manual audit job before credentials are accessed.
- The test checks the confirmation gate, dedicated token, exact SHA/ancestry, two fixed SELECT statements, absence of mutating/deploy commands and bounded GET requests.
- Collector CI run [#52726022780](https://github.com/danil0555/gold-bot/actions/runs/52726022780) completed **SUCCESS** on exact source SHA `3148ef63a0e0eff66a573899660b160b5e8546df`.
- Inspected job steps: YAML/safety contract, JavaScript syntax, Worker routes/API contract, forecast/freshness, Telegram auth/outbox, D1 store/schema, Wrangler dry-run and migration/default-off checks all passed.
- Wrangler dry-run reported the expected D1 binding, both rate limit bindings and `GOLD_PAPER_ENGINE_ENABLED=false`. This is a local build/config validation, not a deployment or proof of production bindings.
- Earlier runs #52725675589 and #52725890153 were cancelled during rapid successive commits under the workflow's `cancel-in-progress` concurrency policy; they were not test failures. Final run #52726022780 completed successfully. Avoid further commits to matching paths while a validation run is active.

## Branch/base reconciliation
- At the latest compare, PR branch was 233 commits ahead and 2 commits behind current `main`.
- Current `main` advanced to `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; the two intervening main commits add only:
  - `chat_history/2026-12-30-chat-22-pr355-source-audit.md`
  - `planned_tasks/gold-collector-entry-check-abuse-controls-and-static-cache-busting-2026-12-30.md`
- Both paths are also changed in PR #355, so the PR currently reports `mergeable=false`; likely documentation conflicts must be reconciled before the PR can be considered mergeable. No rebase/merge was attempted. Preserve Chat №23's correction and superseded-plan status when reconciling those files.

## Production boundary
- No Cloudflare credentials or account were accessed.
- The manual audit workflow was not dispatched.
- No D1 migrations/writes, Worker deploy, Pages publication, Telegram subscription change, FadeHost activation, bot DB/runtime, strategy/risk or exchange-order change occurred.
- Existing `gold-collector-deploy.yml` remains unsafe and must not be dispatched.

## Next
Reconcile the two documentation conflicts against the new main base while preserving Chat №23 corrections, then recheck PR mergeability and exact-head CI. Keep PR #355 Draft; do not merge or publish. A separate explicit user authorization is still required before read-only Cloudflare access.
