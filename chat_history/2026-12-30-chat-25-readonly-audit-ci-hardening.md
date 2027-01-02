# 2026-12-30 — Chat №25: read-only audit workflow hardening and CI

## Repository state
- Repository: `danil0555/gold-bot`.
- Branch: `integration/miniapp-clean-main-20261230`.
- PR #355 remains Draft/open and not merged.
- Source-code validation commit: `3148ef63a0e0eff66a573899660b160b5e8546df`.
- Main was synced into the integration branch by merge commit `5d8a10dbf42cdf3ffd97263f12d45175e95ebb40`, with prior integration head `8d12dbd...` and main `5b93c55f...` as parents. This was not a PR merge.
- Current branch head at final review is documentation/history-only after the main-sync merge commit; main is `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; compare is 0 behind; integration branch ahead of main.
- PR #355 remains Draft/open/unmerged and is mergeable=true.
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
- Current `main` advanced to `5b93c55f103a32f4c67309015a3cfea57dbc84c0` with two documentation-only commits adding Chat №22's report and the original entry-check remediation plan.
- Reconciled both paths on the integration branch: copied the historical Chat №22 report so the index link resolves, and restored the plan file to the same historical content as `main`. Chat №23's correction and the separate active `gold-entry-check-hardening-2026-12-30.md` plan preserve the superseded status and current implementation evidence.
- Rechecked PR #355 after reconciliation: `mergeable=true`, still Draft/open/unmerged. No rebase or PR merge was performed.

## Production boundary
- No Cloudflare credentials or account were accessed.
- The manual audit workflow was not dispatched.
- No D1 migrations/writes, Worker deploy, Pages publication, Telegram subscription change, FadeHost activation, bot DB/runtime, strategy/risk or exchange-order change occurred.
- Existing `gold-collector-deploy.yml` remains unsafe and must not be dispatched.

## Next
Reconcile the two documentation conflicts against the new main base while preserving Chat №23 corrections, then recheck PR mergeability and exact-head CI. Keep PR #355 Draft; do not merge or publish. A separate explicit user authorization is still required before read-only Cloudflare access.

## Follow-up verification and correction

- The source checkpoint `3148ef63a0e0eff66a573899660b160b5e8546df` remains the runtime/config source validated by Collector CI #52726022780 SUCCESS. The current branch HEAD is later documentation/history only.
- Full Mini App browser suite #52725077188 completed SUCCESS on source checkpoint `443a7a6bdeb2a370060a56e4d864d71b3801517d`; Chromium and mobile WebKit checks passed. The current source code did not change after that browser-tested checkpoint.
- External GET-only Collector smoke is intermittent: #52724812988 SUCCESS with 311 forecasts, Paper Engine false and Telegram delivery secret configured; #52725077238 later FAILED because /api/forecasts returned HTTP 503 forecast_history_unavailable. No deployment occurred between the checks. Do not retry repeatedly; active Worker/D1 provenance and intermittent read availability remain unverified.
- Correction to the initial chat-25 inspection: the original commit that introduced the audit workflow included a self-referential grep guard, but the current branch version no longer contains that guard. The active workflow is protected by the standalone contract test instead.
- The separate read-only token and GitHub Environment protection are not configured or verified. The YAML comment does not create reviewer protection. Before any future audit, the repository owner must configure required reviewers on miniapp-worker-readonly-audit and add a dedicated account-owned token with only Workers Scripts Read and D1 Read permissions (no Write permissions).
- The audit workflow was not dispatched; no Cloudflare token was accessed and no provider API call was made.


## Final repository state after base sync

- Main-only documentation additions were reconciled without losing Chat №23's correction: Chat №22 report is present, and the original plan file now matches main while its superseded status is documented by Chat №23 and the active `gold-entry-check-hardening` plan.
- PR #355 head is `6028f374f7b8a725cafe1af63c1cb618df6ebdef`; base main is `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; GitHub reports mergeable=true. PR remains Draft/open/unmerged.
- No production operations were performed. The read-only audit workflow remains undispatched and requires explicit user authorization plus GitHub Environment reviewer/token configuration.

- Added persistent AI Workbench rules for least-privilege Cloudflare audit tokens, environment reviewers, manual confirmation and static workflow checks; corrected duplicate section numbering.

## Final follow-up — main sync, exact PR validation and live GET smoke

- Main was synced into the integration branch by two-parent merge commit `5d8a10dbf42cdf3ffd97263f12d45175e95ebb40` (parents: integration head `8d12dbdcd121a9683b722be4090ba41c3ffa1b54` and main `5b93c55f103a32f4c67309015a3cfea57dbc84c0`). This updates only Git ancestry and documentation tree; it is not a PR merge.
- The superseded entry-check plan was restored to its corrected status and points to the authoritative implementation record `planned_tasks/gold-entry-check-hardening-2026-12-30.md`. Chat №22 archive is present; Chat №23 correction is preserved.
- PR #355 now targets main SHA `5b93c55f103a32f4c67309015a3cfea57dbc84c0`, is Draft/open/unmerged, and GitHub reports mergeable=true. Later branch commits after merge are documentation/history only. Latest observed head at this report update: `ed7818a1e9d7e8c88cc531d0dc4c32c9cab61e10`.
- Exact PR merge-commit validation runs on `5d8a10dbf42cdf3ffd97263f12d45175e95ebb40`:
  - [Worker safety #52726643647](https://github.com/danil0555/gold-bot/actions/runs/52726643647) — SUCCESS.
  - [GOLD Collector integration validation #52726643690](https://github.com/danil0555/gold-bot/actions/runs/52726643690) — SUCCESS, including the read-only audit workflow contract test, API/auth, forecast/freshness, Telegram auth/outbox, D1 schema/store, Wrangler dry-run and default-off checks.
  - [External Collector smoke #52726643698](https://github.com/danil0555/gold-bot/actions/runs/52726643698) — SUCCESS, GET-only: `ok=true`, 311 forecasts, Paper Engine false, Telegram delivery secret configured. No D1 writes or subscription changes. Secret configuration does not prove a user subscription or message delivery.
  - [Mini App clean integration validation #52726643735](https://github.com/danil0555/gold-bot/actions/runs/52726643735) — CANCELLED before browser dependency installation completed; do not report as pass. Earlier full browser suite #52725077188 succeeded on client checkpoint `443a7a6...`.
  - [Python validation #52726643749](https://github.com/danil0555/gold-bot/actions/runs/52726643749) — CANCELLED during deterministic addon/reliability/API test stage after earlier compile/import and several market/feed tests passed; do not report as pass.
- A separate earlier Collector CI #52726022780 remains SUCCESS on exact source SHA `3148ef63...`. These two source checkpoints differ only by documentation/base ancestry, not runtime code.
- The read-only audit workflow remains undispatched. Its dedicated Cloudflare token and GitHub Environment required reviewers are not configured/verified; no Cloudflare access occurred.
- No Worker deployment, D1 migration/write, Pages publication, FadeHost activation, Telegram subscription change, bot DB/runtime, strategy/risk or exchange order mutation occurred.

## Final HEAD check

- Latest verified PR #355 head: `b46d10829a40055f4f65fdd78dd543ba2262632f`; base: `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- Compare from the main-sync merge commit `5d8a10db...` to this head shows only documentation/history changes (`chat_history/...`, `docs/AI_WORKBENCH.md`, `docs/PROJECT_STATE.md`); no runtime/config source changed after the merge commit or the successful Collector/Worker safety checks.
- Branch is 256 commits ahead and 0 behind main. GitHub now reports `mergeable=true`, `mergeable_state=unstable`; PR remains Draft/open/unmerged. Do not interpret this as approval to merge.
