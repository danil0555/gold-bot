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


## Follow-up: isolated Preview block added and exact-head CI green

User explicitly authorized adding the Preview config and running Cloudflare Preview. On 2026-12-24, feature branch `feature/gold-scalper-m1-backfill` was updated only at `miniapp/gold-collector/wrangler.toml` with an empty `[previews]` block and a comment documenting isolation. Commit: `a0ac2309bb8ab3d8290b17577e877a4127cdafa3`; file blob SHA: `3474988e12cc2a5b81149572705e0059db48511a`.

The Preview block is intentionally empty: no production D1 binding, Cron configuration, or paper-engine activation was added to Preview. The existing top-level Worker configuration remains unchanged. This config change is on the feature branch only; no Cloudflare dashboard Save/Retry was clicked.

Exact PR head is `a0ac2309bb8ab3d8290b17577e877a4127cdafa3`. All GitHub validation workflows completed SUCCESS:
- GOLD shadow collector validation: run `51610304424` SUCCESS (also duplicate run `51610294222` SUCCESS).
- Mini App read-only API validation: run `51610304254` SUCCESS.
- Mini App prototype validation: run `51610304275` SUCCESS (also duplicate run `51610294273` SUCCESS).

PR #337 remains open, Draft, unmerged; mergeable=true, mergeable_state=unstable. Green GitHub Actions prove repository validation only. They do NOT prove Cloudflare Preview deployment succeeded. No Cloudflare deployment result is accessible in the connected tools at this checkpoint; the user must inspect the Cloudflare deployment/build result or provide its log/screenshot. No Production Worker, Cron, D1, Pages, or Telegram Mini App publication was performed. No D1 migrations/data writes, paper activation, or exchange orders occurred.

Next: verify Cloudflare Preview result specifically for this feature branch/commit. If Cloudflare still fails, inspect the full Preview build log and correct only the demonstrated issue; do not touch production settings or expose production D1 to Preview.


## Dashboard follow-up — 2026-12-24 18:46 +03

User supplied the Cloudflare Worker Deployments overview for `gold-scalper-shadow-collector`:
- Active deployment Version ID: `2a5609d9`, deployed about 7 hours earlier.
- Traffic 100%, Requests/sec 0, Error rate 0%.
- Visible rollout history entries correspond to commits on Production branch `feature/gold-scalper-module` (including docs commits `2a5609d9`, `b50f48be`, `1092e4fa`, `0882ee46`, `dfce8824`, `bd68217d`, `e717b66d`, `00568038`, `36ecfd0c`).

Interpretation: this screen confirms the current Production deployment and its traffic allocation only. It does NOT show a Preview deployment for PR branch `feature/gold-scalper-m1-backfill`; Preview success remains unverified. A 0% error rate with 0 requests/sec is not a runtime health test. Do not infer the Preview failed solely because it is absent from this Active deployment/rollout-history view; the supplied view may be scoped to active Production rollout history.

Fresh GitHub read at this checkpoint:
- PR #337 remains open, Draft, unmerged; head branch `feature/gold-scalper-m1-backfill` is at `cc1cb21f6e65d7e6c13021558895524fdc620526`.
- Exact-head pull_request Actions all SUCCESS: Mini App prototype run `51610568696`; GOLD shadow collector validation run `51610568691`; Mini App read-only API validation run `51610569206`.
- No Cloudflare Preview deployment evidence was returned by GitHub Actions. CI success is not a deployment signal.

Safety: no Cloudflare dashboard controls were clicked; no Retry/Redeploy/Save; no Production config or deployment changed; no D1, Cron, Pages, paper-engine, secrets, or exchange orders touched.

Next diagnostic: inspect the Worker Build/Deployments view for a distinct Preview entry tied to `feature/gold-scalper-m1-backfill` / PR #337, or open the Preview build log if Cloudflare exposes it. Keep Production untouched. If no separate Preview item is available, capture the full Deployments list / Preview build status rather than retrying. PR remains Draft until Preview status and the independent historical-trades evidence gate are resolved.


### User-provided build-history detail — 2026-12-24

User opened Cloudflare View build history and supplied ten entries. Every entry is explicitly `Wrangler` / `Manually deployed` / `100%`, all about 7 hours old, on the Production branch history: `2a5609d9` (08:42:01 UTC), `b50f48be` (08:41:17), `1092e4fa` (08:38:57), `0882ee46` (08:38:12), `dfce8824` (08:36:55), `bd68217d` (08:36:12), `e717b66d` (08:35:36), `00568038` (08:35:01), `36ecfd0c` (08:34:30), `1537ac71` (08:33:55). No entry identifies a Preview or branch `feature/gold-scalper-m1-backfill`. This is not evidence that a Preview does not exist; Cloudflare documents Previews as distinct from versions/deployments and says they appear under the Worker's Previews selector/section.

Official docs rechecked: https://developers.cloudflare.com/workers/ci-cd/builds/ (build history and Preview URLs); https://developers.cloudflare.com/workers/previews/ (Previews are separate from active deployments); https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/ (non-production branch Preview behavior). Cloudflare Blog dashboard description: switch using the breadcrumb next to the Worker name, which defaults to Production, to view Previews.

Next UI check: in the Worker dashboard, tap the environment breadcrumb/dropdown next to the Worker name currently showing Production; inspect whether `feature/gold-scalper-m1-backfill` appears in the Preview list. Do not select or promote any Production version, and do not click Retry/Redeploy/Save. If Preview branch is absent, capture the selector/list and then inspect Build history specifically for branch build events.
