# Cloudflare Worker deploy secrets — 2026-12-22

## Purpose

The Mini App Worker deploy must use a dedicated GitHub Actions Environment rather than repository-wide Cloudflare credentials.

The workflow `.github/workflows/miniapp-worker-deploy.yml` now targets the environment:

- `miniapp-worker-production`

It expects these environment secrets:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

## Required one-time GitHub UI migration

Do this before manually deploying the Worker:

1. Open https://github.com/danil0555/gold-bot/settings/environments
2. Create an environment named exactly `miniapp-worker-production`.
3. Open the repository Actions secrets page: https://github.com/danil0555/gold-bot/settings/secrets/actions
4. For each existing repository secret, copy its value into a secret with the same name under the environment `miniapp-worker-production`:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
5. Verify both secrets appear under the environment's Environment secrets section.
6. Only after verifying the environment copies, delete the two repository-level copies. Do not delete the environment copies.
7. Never paste either secret into chat, an issue, a commit, or a workflow log.

GitHub merges repository and environment secrets into the same `secrets` context. Therefore, merely adding an `environment:` declaration does not prove that a value came from the environment. The repository-level copies must be removed after the environment copies are verified.

## Deployment gate

- Workflow validation can run without deployment.
- The Worker deployment job is limited to `research/telegram-mini-app`.
- Deployment still requires explicit `workflow_dispatch` confirmation or the existing `[publish-approved-miniapp]` commit marker.
- Do not trigger deployment until the secret migration is complete and the FadeHost `/health` endpoint has been verified.
- No production bot code, database, strategy, risk settings, or real-trading settings are changed by this migration.
