# GOLD SCALPER — Cloudflare build settings and exact-head CI checkpoint

Date: 2026-12-24
Repository: danil0555/gold-bot
Branch: feature/gold-scalper-m1-backfill
PR: #337 (Draft, open, unmerged)
PR URL: https://github.com/danil0555/gold-bot/pull/337

## User-confirmed Cloudflare Workers Builds settings

User supplied the following visible dashboard values:
- Production branch: `feature/gold-scalper-module`.
- Build command: `None`.
- Deploy command: `npx wrangler deploy`.
- Root directory: `miniapp/gold-collector`.

This confirms the Root directory is set to the expected collector folder. Do not claim it was unset or misconfigured based on the earlier build log. The screenshot/text excerpt did not show a Preview command value or whether Preview builds are enabled.

Previously user-supplied build log showed the build environment installed dependencies from repository-root `requirements.txt`, then ran `npx wrangler preview` and failed because the active Wrangler configuration lacked a `previews` block. The current visible settings do not explain why Preview command runs; Build command=None and Deploy command=`npx wrangler deploy` do not establish the Preview command. Do not infer the Root directory was ignored; obtain the actual Preview command / build-mode settings before diagnosing that discrepancy.

Production branch is `feature/gold-scalper-module`, while PR #337 head branch is `feature/gold-scalper-m1-backfill`. The two branches have different `miniapp/gold-collector/wrangler.toml` contents: the PR branch lacks `[previews]`; the research branch previously inspected has an empty `[previews]` block. The Production branch setting does not by itself establish the preview configuration used for the PR build.

## Exact-head GitHub Actions

PR #337 HEAD: `4b8cc2d28bfcbc11d494f9f0af162cb9cc9d476d`.
All three exact-head workflows completed SUCCESS:
- Read-only API validation: run `51609036635`.
- GOLD shadow collector validation: run `51609036552`.
- Mini App prototype validation: run `51609036614`.

PR metadata at verification:
- state=open, draft=true, mergeable=true, mergeable_state=unstable.
- No merge occurred.

These checks validate repository tests only. They do not prove Cloudflare Worker deployment, active Cron, D1 writes/migrations, Pages publication, or Telegram Mini App live update.

## Safety / authorization boundary

No change to Wrangler config, Cloudflare settings, Preview command, deployment command, Worker, Cron, D1, Pages, or production was made. An empty `[previews]` block may resolve the specific Wrangler error, but it can trigger a Cloudflare Preview deployment on a connected branch. Preview deployment has not been separately authorized; do not add the block or trigger Preview until explicit approval. Do not expose production D1 to Preview; any future Preview D1 must be a separate test database and explicitly configured.

## Next evidence needed

Read-only confirmation of the Cloudflare Preview command and whether Preview builds are enabled, ideally the full Settings > Build panel. No need to re-check Root directory unless a later screenshot contradicts the supplied value. Until that is available, continue safe feature-branch static review and keep production/deployment boundaries intact.
