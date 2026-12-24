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

## Follow-up: Preview command confirmed and exact-head CI completed

User then supplied the remaining Preview command field: `npx wrangler preview`. This exactly matches the command in the prior Cloudflare build log. The build log error is therefore reproducible against the active PR-branch Wrangler config, which lacks `[previews]`. Root directory remains confirmed as `miniapp/gold-collector`; Build command is `None`. The screenshot excerpt still does not establish whether Preview Builds are enabled; labels `Build configuration` and `Build watch paths` are section headings, not evidence of toggle state.

No configuration or dashboard change was made. Do not add `[previews]` or trigger Preview until Preview Builds state is confirmed and the user explicitly authorizes a Preview deployment. The exact Preview command alone does not grant that authorization.

Latest PR #337 head `b1ff7940719bdbf5af70f770b671e53a3ab79a08` has all three Actions workflows SUCCESS:
- Read-only API run `51609454567` SUCCESS.
- GOLD shadow collector run `51609454625` SUCCESS.
- Mini App prototype run `51609454643` SUCCESS; Chromium and mobile WebKit passed, static/API/security checks passed; deployed-proxy live smoke was SKIPPED.

Run `51609454643` confirms exact PR head SHA `b1ff7940719bdbf5af70f770b671e53a3ab79a08`. PR #337 remains Draft, open, unmerged; mergeable=true, mergeable_state=unstable. Green CI does not mean Worker deployment or Telegram Mini App live update. No Worker/Cron/D1/Pages deployment or mutation occurred.
