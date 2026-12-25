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
