# Cloudflare Preview: read-only API diagnostic path — 2026-12-24

## User friction and decision
The Cloudflare dashboard navigation instructions were not usable for the user on iPhone and in English. The user explicitly requested a way to avoid repeated screenshots, copying English labels, and manual navigation.

No remote-control access to the user's iPhone or direct Cloudflare account connector is available in this ChatGPT session. Plugin discovery found no Cloudflare connector. GitHub is connected, and the repository already has GitHub Actions secrets named `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.

## Change made
Added a read-only diagnostic workflow on feature branch `feature/gold-scalper-m1-backfill`:

- File: `.github/workflows/cloudflare-preview-diagnostic.yml`
- Commit: `4f5a3f558b0e57f83de06ddc103751c334eb8907`
- Workflow link: https://github.com/danil0555/gold-bot/blob/feature/gold-scalper-m1-backfill/.github/workflows/cloudflare-preview-diagnostic.yml
- Intended Actions link: https://github.com/danil0555/gold-bot/actions/workflows/cloudflare-preview-diagnostic.yml

The workflow uses existing GitHub secrets without printing them. It performs GET-only requests:
1. Lists Workers scripts and resolves `gold-scalper-shadow-collector` tag.
2. Reads that Worker's Workers Builds configuration.
3. Lists registered Worker Previews and prints branch names / auto-build state.
It does not change settings, create Previews, deploy, promote Production, or touch D1/Cron.

## Verification status
Immediately after commit, GitHub's exact-commit workflow-run lookup returned no push runs. Therefore the workflow has NOT been observed running yet and no Cloudflare API result is available. Do not claim that the diagnostic succeeded. If the run starts, a 403 at the Builds API likely indicates the token lacks `Workers Builds Configuration: Read`; the workflow reports the HTTP status and API error without exposing token values. Workers Scripts read access is also required for the initial script lookup.

## Cloudflare documentation basis
Cloudflare documents:
- Existing Workers Builds connections may need a one-time migration to Worker Previews; this is irreversible and must not be initiated without explicit user approval.
- Read-only API endpoints exist to get build settings and list Previews.
- Previews are distinct from Production Worker versions/deployments.
Official docs:
https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/
https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/
https://developers.cloudflare.com/api/builds/workers/methods/migrate-to-previews/

## Safety boundary
No migration, settings change, Preview creation, deployment, Production promotion, D1 mutation, Cron change, or secret retrieval occurred. PR #337 remains Draft. Do not invoke the irreversible `migrate_to_previews` API as part of diagnosis. The next step is to inspect whether GitHub Actions actually ran; if not, diagnose the workflow trigger/Actions availability using GitHub rather than asking the user to navigate Cloudflare.


## Follow-up — why the diagnostic did not run (2026-12-24)

GitHub API inspection confirmed the workflow file is present on feature branch commit `4f5a3f558b0e57f83de06ddc103751c334eb8907`, but no run was created for that commit. The workflow definition itself is valid and active in GitHub's workflow registry, but GitHub's registered workflow URL currently resolves to the default-branch workflow record. Commits made through the connected GitHub integration do not reliably trigger new Actions workflows (GitHub suppresses workflow-triggering events for GITHUB_TOKEN-authenticated writes); this explains why the attempted push-triggered diagnostic did not execute. The earlier expectation that this would run automatically was incorrect.

The repository already has two main-branch manual workflows that were separately authorized in the past: `gold-funding-schedule-evidence.yml` and `gold-historical-trades-probe.yml`. Neither performs Cloudflare account inspection. The diagnostic workflow must be present on the default branch to be manually dispatched reliably. Editing main is outside the current permission boundary; no main-branch files were changed.

Current exact facts:
- Diagnostic source file is on feature branch: `.github/workflows/cloudflare-preview-diagnostic.yml`.
- Source commit: `4f5a3f558b0e57f83de06ddc103751c334eb8907`.
- Docs report commit: `e17e6c8a3ffec6af3f4cd4df8ee1ec2adef35763`.
- Index commit: `3886eb9ce2f6928964092d90d7a3ea98c6b70752`.
- No diagnostic run ID, Cloudflare API response, Preview list, or migration state is established.
- No Cloudflare settings, deployments, D1, or Cron changes occurred.

Next gate: request explicit permission to add this single read-only diagnostic workflow file to `main`, then dispatch it against the isolated feature branch. It must remain GET-only and must not call any migration, create-preview, deployment, or mutation endpoint.


## Authorized default-branch installation (2026-12-24)

User explicitly approved adding the single read-only diagnostic workflow to the default branch and gave broad authorization to continue. The file did not exist on `main` (GitHub contents API returned 404), so it was created by copying the exact verified feature-branch source.

- Main commit: `b97e922c0d79a2f1b2a8a6ce7bf497b9b3d3097a`.
- Path: `.github/workflows/cloudflare-preview-diagnostic.yml`.
- Source feature-branch blob SHA: `ee3eeded8aa74a941a198c1762d07c96f26553ac`.
- Main branch read-back confirmed the file exists and includes `workflow_dispatch`.
- Checked push-triggered runs for commit `b97e922c0d79a2f1b2a8a6ce7bf497b9b3d3097a`: zero runs. The workflow's push filter only targets `feature/gold-scalper-m1-backfill`; it is designed for manual dispatch.
- Available GitHub connector tools expose read/fetch and file writes but no workflow-dispatch operation. The workflow is now registered from the default branch, but no run has been started yet.
- Direct manual-run URL: `https://github.com/danil0555/gold-bot/actions/workflows/cloudflare-preview-diagnostic.yml`.
- No Cloudflare API call has been made by the workflow; no Preview/migration state is known. No Cloudflare settings, deployments, D1, or Cron changes occurred.

Next step: use GitHub Actions page's Run workflow control to dispatch the workflow. It will perform only the three GET requests described above. Once run, retrieve the run and job logs through the GitHub connector.


## User-guided Cloudflare token creation — correction and current checkpoint (2026-12-24)

The user was guided through Cloudflare's custom API token UI on iPhone. The assistant repeatedly gave premature/inaccurate UI instructions and caused avoidable navigation and frustration. Record the exact observed sequence and do not ask the user to repeat it.

### Observed UI / selected policy
- Token name: `gold-bot-preview-diagnostic`.
- The first policy screen was User policy, showing Memberships, User Details, and API Tokens. This was the wrong policy scope for the required Worker permissions.
- User used `+ Add new policy` and opened Account policy. Account policy showed permission groups, including Developer Platform.
- In the Account policy, user selected:
  - `Workers Builds Configuration: Edit`.
  - `Workers Scripts: Read`.
  - Also selected `Workers: Metadata Read` after assistant incorrectly advised it; this is extra read-only scope and not needed for the diagnostic.
- Token Summary displayed:
  - Name `gold-bot-preview-diagnostic`.
  - Expiration `No expiration`.
  - Permission policies: `All accounts`.
  - `Workers Builds Configuration: Edit`.
  - `Workers: Metadata Read`.
  - `Workers Scripts: Read`.
  - IP filtering: all IP addresses allowed.
- User then stated they were pressing Create Token. The resulting token creation success screen has NOT yet been observed in this checkpoint.

### Security / scope assessment
- Required permissions for the read-only diagnostic are Builds Configuration Edit (needed by the endpoint) and Workers Scripts Read (needed to resolve the target Worker script/tag). The additional Workers Metadata Read is unnecessary for the three GET calls.
- The policy scope shown is All accounts, broader than the intended single account. This should have been caught before the user reached summary; assistant only noticed it at the final screen, after substantial user effort.
- Do not ask the user to recreate the token or change scope immediately. First determine whether Create Token succeeded and whether the secret can be safely stored in GitHub Actions. Never ask the user to paste the token into chat. If scope reduction becomes necessary, give one fully verified route and explain why before requesting another manual action.

### Next operational steps (assistant-owned where possible)
1. Wait for user to confirm token creation; do not assume success from the button press.
2. If created, give one exact GitHub URL and concise iPhone steps to replace repository secret `CLOUDFLARE_API_TOKEN` (Settings → Secrets and variables → Actions → secret → Update); user pastes the token only into GitHub's secret value field, never into chat. Preserve `CLOUDFLARE_ACCOUNT_ID`.
3. Then assistant should dispatch the existing read-only workflow if a supported dispatch operation is available; otherwise retrieve available Actions state and give one exact manual-run URL/instruction. Workflow URL: https://github.com/danil0555/gold-bot/actions/workflows/cloudflare-preview-diagnostic.yml
4. Read run/job logs via GitHub integration. Previous run ID `51619724216`, job `159552287174`, failed at Builds configuration GET with HTTP 403. Step 1 succeeded and found `gold-scalper-shadow-collector`; no Builds config or Preview list was obtained.
5. Keep all Cloudflare calls GET-only. Do not migrate to Previews, create Preview, deploy, promote Production, or mutate D1/Cron. Migration is a separate irreversible action requiring separate explicit approval.

### Process failure / standing operating rule reinforced
For every user-facing UI instruction: verify the current official documentation and exact screen flow first; use actual labels from the user's observed screen; do not invent intermediate sections or permissions; provide one actionable step at a time with a direct URL, exact button labels, expected next screen, and clear stop condition. Maintain `chat_history/` and update `chat_history/INDEX.md` after every substantial project session. Distinguish confirmed facts from pending/unverified outcomes. The user should not have to repeat this requirement.


## Successful Cloudflare API diagnostic after token replacement — 2026-12-24

User confirmed the newly created user-owned Cloudflare API token was saved into GitHub Actions secret `CLOUDFLARE_API_TOKEN` (the token value was never exposed in chat or logs). Assistant reran the failed job through the GitHub Actions rerun-failed-jobs endpoint; no user-side dispatch was needed.

- Workflow: Cloudflare Preview diagnostic, workflow ID `467039247`.
- Run: `51619724216`; retried job ID: `159566847552`; job `inspect` completed SUCCESS.
- Run URL: https://github.com/danil0555/gold-bot/actions/runs/51619724216
- The first API call successfully found Worker `gold-scalper-shadow-collector`.
- Builds configuration GET succeeded (previous attempt with old token had HTTP 403).
- Production branch: `feature/gold-scalper-module`.
- `Preview builds enabled: true`.
- `Legacy Preview migration still offered: false` (no migration action needed; no migration endpoint was called).
- Preview listing GET succeeded. Target branch `feature/gold-scalper-m1-backfill` is registered with `auto-build: true`.
- The API also returned many other registered preview branches; no changes were made to them.
- Workflow is strictly GET-only. No settings, Preview builds, deployments, Production, D1, or Cron were changed.

Interpretation: Cloudflare's Preview feature and the requested branch's auto-build registration are configured. This diagnostic does NOT prove that a Preview build for the latest branch commit has completed successfully or establish its deployed Preview URL. Next safe step is to inspect the Cloudflare Preview build/deployment result for `feature/gold-scalper-m1-backfill` (read-only); do not invoke migration, deploy, promote Production, or mutate D1/Cron.

Token policy as confirmed by user on the final summary screen: scoped to the single account shown as `Entire Bespalovdanil21@gmail.com's Account account`; permissions include `Workers Builds Configuration: Edit`, `Workers Scripts: Read`, and extra `Workers: Metadata Read`; no expiration; all IPs allowed. Extra Metadata Read was not required by the diagnostic but is read-only.

Important correction: the earlier checkpoint saying token creation was unconfirmed / scope was All accounts is superseded by this successful creation and the user's subsequent final summary. The earlier failed run's 403 is superseded by the successful rerun.


## Follow-up diagnostic enhancement: actual Preview build state (2026-12-24)

Official Cloudflare Builds API documentation was checked. The successful diagnostic above proves registration/configuration only; it did not inspect actual build history or return a Preview URL. Cloudflare documents GET endpoints to list builds for a Preview and retrieve a build by UUID (the latter returns `preview_url` once a Preview artifact exists):
- https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/
- https://developers.cloudflare.com/api/builds/previews/methods/list-builds/
- https://developers.cloudflare.com/api/builds/methods/get/

Extended the default-branch diagnostic workflow (read-only only) to:
1. Resolve the exact Preview ID for `feature/gold-scalper-m1-backfill` from the already-read Preview list.
2. GET that Preview's build history.
3. Print each listed build's status, outcome, branch, commit hash and creation timestamp.
4. GET each build by UUID and print its Preview URL if Cloudflare has produced one.

- Workflow file update commit on `main`: `af5cfdb8bd47ebd9c787af9f3130aad12e57ea38`.
- No POST/PATCH/PUT/DELETE calls were added; no build is started and no Cloudflare configuration/deployment/data is changed.
- GitHub connector does not expose a workflow-dispatch operation. The updated workflow therefore needs one manual `Run workflow` dispatch from the same Actions page before the new build-status details can be read.
- The workflow extension is on `main`; it does not change the GOLD SCALPER feature code or PR #337.

Next step: user manually dispatches the updated diagnostic once; assistant then reads the job logs and determines whether a successful Preview artifact and URL exist for the current branch commit.


### Workflow shell-escaping correction

A read-back review caught malformed escaping in the newly added TSV loop before asking the user to dispatch it. Corrected the shell line in two small main-branch commits:
- Initial extension: `af5cfdb8bd47ebd9c787af9f3130aad12e57ea38`.
- Curl line-continuation correction: `c022814d18011ab04e0fb78a9dedae1e22d8b593`.
- TSV delimiter correction: `05bec6b4bd956b93277bed2dec4183e9984307d0`.
- Read-back confirms the loop now uses the literal Bash tab delimiter `IFS=$'\\t'` and both curl calls are single-line commands. The updated workflow still requires a manual dispatch to validate at runtime; do not claim the enhanced diagnostic has run yet.


## Preview build-history diagnostic result — 2026-12-24

The enhanced GET-only workflow was manually dispatched and completed successfully:
- Workflow run: [51624542550](https://github.com/danil0555/gold-bot/actions/runs/51624542550)
- Job: `inspect`, ID `159568444263`, conclusion SUCCESS.
- Diagnostic snapshot: Worker found; Preview builds enabled; legacy migration not offered; target branch `feature/gold-scalper-m1-backfill` registered with `auto-build=true`.
- At snapshot time, newest build record was `queued`, commit `b2d6015b037b2948ace5c022b280be5e18e69989` (current PR head at that time). No Preview URL was returned.
- Numerous prior builds for the target branch were `stopped` with `outcome=fail` or `skipped`. The current queued build may have changed state after the snapshot; recheck is required.
- The diagnostic at this point did not print build UUIDs or fetch build logs, so the exact cause of the failures is not yet known.

### Read-only build-log follow-up

Cloudflare official API documentation confirms a GET endpoint for build logs:
`GET /accounts/{account_id}/builds/builds/{build_uuid}/logs`.
Docs: https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/ and https://developers.cloudflare.com/api/builds/methods/logs/

Extended the main-branch diagnostic to print build UUIDs and fetch up to 100 log lines for the newest failed Preview build (GET only). No build retry/start, settings update, deployment, migration, or other Cloudflare mutation is included.
- Initial extension commit: `2a1ed628165f3cf6d085a8662c8a64449071055d` (read-back caught malformed shell string; do not use as current source).
- Shell loop repair: `459c5df6e10d8a89dd2df5914cf59cea17afcf2e`.
- Token interpolation correction: `290dc935acbc7c1a23e7c5d9fd24b242c80668c0`.
- Latest main workflow blob SHA verified by read-back: `573e0d2c8d07678721f624f3d8a979aecdbaf0eb`.
- Read-back confirms literal Bash `IFS=$'\\t'`, proper `${CF_API_TOKEN}` expansion, and GET-only log lookup. Runtime validation of this latest version is pending.

PR #337 remains open and Draft; current head observed during this check: `b2d6015b037b2948ace5c022b280be5e18e69989`. No feature code changed in this diagnostic follow-up.


## Root cause from Cloudflare Preview build logs — 2026-12-24

Latest diagnostic run [51625638372](https://github.com/danil0555/gold-bot/actions/runs/51625638372), job `159572092866`, completed SUCCESS. The GET-only build-log retrieval now exposed the actual Cloudflare failure for build `f7438d76-2a01-4f90-a5a8-9864c81e28e5` (branch `feature/gold-scalper-m1-backfill`, commit `dfb8db4e25de0bf41bb00855926d43b3de5055b4`):

`npx wrangler preview` fails with:
`Your Wrangler configuration is missing a previews block to run this command.`

Python dependencies install successfully; the failure is at the Wrangler Preview command. Cloudflare's own log states the block can be empty.

Important discrepancy: GitHub file read-back at the exact failed commit confirms `miniapp/gold-collector/wrangler.toml` contains:
```toml
# Isolated Cloudflare Preview configuration; no production bindings are inherited.
[previews]
```
The file is at blob `3474988e12cc2a5b81149572705e0059db48511a`. Therefore the block exists in the repository at the failing commit, but Wrangler did not load that file in the Cloudflare build environment. Do not blindly add another `[previews]` block.

Official Cloudflare docs identify Workers Builds `root_directory` as the directory where build/deploy commands execute, and note this is stored in Workers Builds settings rather than Wrangler config:
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/

Diagnostic workflow further extended on `main` to print the configured Preview root directory/deploy command and actual failing build metadata (root directory, build/deploy command). Latest workflow commit `ae55df54382731d08ce7e380ec85d27caefcb159`, blob verified as `068f79fd479abcaac12a77567e190087f9a9f932`. Runtime validation is pending; this remains GET-only and makes no Cloudflare changes.

Next: manually dispatch the workflow once more, then compare the configured Preview root directory and failed build's recorded root directory with `miniapp/gold-collector`. Only after that evidence should we make a targeted correction. No Worker deployment, Preview creation/retry, Production, D1, Cron, or paper-engine mutation was performed.


## Preview root-directory diagnosis confirmed by Cloudflare API — 2026-12-24

The updated GET-only diagnostic was manually dispatched and completed successfully:
- Workflow run: [51626102004](https://github.com/danil0555/gold-bot/actions/runs/51626102004)
- Job: `inspect`, ID `159573627449`, conclusion SUCCESS.
- Diagnostic workflow main commit: `ae55df54382731d08ce7e380ec85d27caefcb159`; workflow blob: `068f79fd479abcaac12a77567e190087f9a9f932`.

Cloudflare API returned:
- Production branch: `feature/gold-scalper-module`.
- Preview builds enabled: `true`.
- Legacy Preview migration offered: `false`.
- Configured Preview root directory: `/`.
- Configured Preview deploy command: `npx wrangler preview`.
- Target Preview `feature/gold-scalper-m1-backfill` remains registered with `auto-build=true`.

Latest build snapshot:
- Build UUID `3d8a0378-0f35-45ef-b543-73e8b9f9e5c6`, commit `24c19b8b6e8819198072d983a8131d103be1f7d3`, status `running` at snapshot time. Do not infer its eventual outcome.
- The newest failed build in the returned history was `f7438d76-2a01-4f90-a5a8-9864c81e28e5`, commit `dfb8db4e25de0bf41bb00855926d43b3de5055b4`. Its logs again show Python dependency installation succeeds and `npx wrangler preview` fails because Wrangler cannot find a `previews` block.
- The exact failed commit's `[previews]` is in `miniapp/gold-collector/wrangler.toml`; root directory `/` means the deploy command is being executed from repository root rather than beside that config. This directly supports the working-directory/config-discovery diagnosis.

Likely correction: set the Cloudflare Preview root directory to `miniapp/gold-collector`. This is a Cloudflare Builds configuration mutation, so it has NOT been made. No POST/PATCH/PUT/DELETE call, build start/retry, deployment, Production promotion, D1 change, Cron change, or Preview migration occurred.

Next gate: obtain explicit user approval to change only the Preview root directory to `miniapp/gold-collector`; then apply the narrow setting update and verify via GET. Do not alter Production settings or deploy/start a build without separate authorization.


## Preview-only root-directory correction — 2026-12-24 (supersedes preparation note)

User explicitly authorized the Cloudflare Preview-only correction and continuation. The preceding GET-only diagnostic run [51626102004](https://github.com/danil0555/gold-bot/actions/runs/51626102004) established that the Preview root directory was `/` while the Wrangler config is located at `miniapp/gold-collector/wrangler.toml`; the failed build logs reported that Wrangler could not find a `[previews]` block.

Added guarded workflow `.github/workflows/cloudflare-preview-root-fix.yml` on `main`: commit `13ce6352958d7f377c5e25b403b70c69a83e3343`, blob `5ecb4dbcd84e948639e56f76b45fa98490ffccdf`. GitHub Actions run [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210), job `159576510133`, completed SUCCESS. Cloudflare API PATCH changed only the Preview for branch `feature/gold-scalper-m1-backfill`; subsequent GET verified `settings.root_directory=miniapp/gold-collector` and unchanged `deploy_command=npx wrangler preview`. Logs explicitly confirm Production settings, Preview base config, other Previews, and deployments were not modified.

Cloudflare documentation confirms that build settings take effect on the next build and documents the single-Preview build endpoint: POST `/accounts/{account_id}/builds/workers/{script_tag}/previews/{preview_id}/builds`. A successful Preview build produces/updates a Preview URL and does not promote Production. Sources: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ and https://developers.cloudflare.com/api/builds/previews/methods/create-build/ .

Next step: trigger exactly one Preview build for branch `feature/gold-scalper-m1-backfill` after the root-directory fix, then poll its build UUID/status/logs and capture Preview URL. Use only the Preview-specific build endpoint; do not call production build/retry endpoints. No Preview build has yet been triggered after the fix as of this note. PR #337 remains Draft/open/unmerged. No Production, D1, Cron, paper-engine, or exchange-order changes.


## Preview root-directory fix applied and verified — 2026-12-24

User's explicit broad authorization was received. Guarded workflow run [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210), job `159576510133`, completed SUCCESS. Cloudflare API PATCH applied only to the existing Preview for Worker `gold-scalper-shadow-collector` and branch `feature/gold-scalper-m1-backfill`. Immediate GET read-back verified `settings.root_directory = miniapp/gold-collector`; `settings.deploy_command = npx wrangler preview` unchanged. The workflow safety-checked the exact Worker/branch, prior root (`/`), and deploy command before mutation. It explicitly did not change Production settings, Preview Base config, other Previews, or trigger/deploy anything.

Run: [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210). Fix workflow commit `13ce6352958d7f377c5e25b403b70c69a83e3343`, workflow blob `5ecb4dbcd84e948639e56f76b45fa98490ffccdf`.

## Isolated Preview build trigger workflow prepared — 2026-12-24

Added `.github/workflows/cloudflare-preview-build.yml` on main, commit `52fb92c118d85487579947a930c28e41cb0a3bd6`, blob SHA `1ee72d01e2c934d83f48d01802f2e4be7a6c401b` (read-back verified). The workflow first GET-verifies the exact Preview branch, corrected root directory and `npx wrangler preview` command, then POSTs a build only for `feature/gold-scalper-m1-backfill`; it polls Preview build records, requests build details and logs. It does not touch the production branch or call any Worker deploy endpoint. Cloudflare API documentation confirms this Preview-specific POST endpoint and separate GET build listing: https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/ .

No run was observed for the workflow file-creation push (the GitHub integration's push does not reliably trigger a workflow in this setup); GitHub connector exposes GET-only workflow-run inspection and no workflow-dispatch action. One manual workflow dispatch is therefore required at https://github.com/danil0555/gold-bot/actions/workflows/cloudflare-preview-build.yml . After user starts it, fetch run/job logs and verify Preview build outcome and URL. No Preview build has yet been triggered after the root-directory fix. No Production/D1/Cron/paper-engine/exchange-order changes.


## Preview root fix applied; rebuild in progress — 2026-12-24

User said “Продолжай” after granting permission for all required work. Guarded root-fix workflow [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210), job `159576510133`, completed SUCCESS. Cloudflare API PATCH was accepted and GET read-back confirmed the exact Preview branch `feature/gold-scalper-m1-backfill` now has `settings.root_directory=miniapp/gold-collector` and unchanged `deploy_command=npx wrangler preview`. Log explicitly confirms Production settings, Preview base config, other Previews, and deployments were not modified.

An isolated Preview-build workflow is present on main at `.github/workflows/cloudflare-preview-build.yml` (workflow ID `467091433`, commit `52fb92c118d85487579947a930c28e41cb0a3bd6`, blob `1ee72d01e2c934d83f48d01802f2e4be7a6c401b`). It verifies the exact Preview branch/root/command, requests a build only for `feature/gold-scalper-m1-backfill`, then polls build state and retrieves detail/log tail. It does not target Production.

Push-triggered run [51627327827](https://github.com/danil0555/gold-bot/actions/runs/51627327827), job `159577763817`, was observed `in_progress` at the last poll (2026-12-24 16:43:53Z). Its build request/outcome/Preview URL are not yet confirmed; job logs are not downloadable until the job finishes. Next: poll run, fetch logs, record build UUID/outcome/Preview URL, and diagnose any new error. Do not start a second build while this one is running.

No Production deployment/promotion, D1/Cron/paper-engine change, or exchange order.


## Preview build, runtime probe, and isolated config follow-up — 2026-12-24 (supersedes older pending notes)

### Confirmed Cloudflare Preview result
- Preview-only root directory update: GitHub Actions [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210) SUCCESS. Cloudflare GET read-back confirmed only target Preview branch `feature/gold-scalper-m1-backfill` now uses `miniapp/gold-collector`; deploy command remains `npx wrangler preview`.
- Cloudflare Preview build `46a06409-b81c-43bf-8ca2-0bf6eeaab140`, outcome `success`, commit `471c26545fbfaf457244dbca6e65e7a043344cb2`, root `miniapp/gold-collector`. Logs returned stable URL: https://feature-gold-scalper-m1-backfill-gold-scalper-shadow-collector.bespalovdanil21.workers.dev and unique deployment URL https://0bbb837d-gold-scalper-shadow-collector.bespalovdanil21.workers.dev.
- A later Preview build `a02b9747-c02e-4a17-818f-9fa8a8b05b97` also completed `stopped/success` after the corrected build polling flow; unique deployment URL https://0f859683-gold-scalper-shadow-collector.bespalovdanil21.workers.dev; stable Preview URL unchanged.
- GET-only live probe run [51628658097](https://github.com/danil0555/gold-bot/actions/runs/51628658097), job `159582204865`, SUCCESS: stable Preview `/health` returned HTTP 200 with service `gold-scalper-shadow-collector`, mode `scheduled-shadow-paper-only`, symbol `NCCOGOLD2USD-USDT`, writes limited to separate D1 research DB, no exchange orders. Read-only `/api/v1/paper/snapshot` returned HTTP 503 `paper_ledger_not_initialized`, expected because the Preview has no D1 binding; this is a known runtime limitation, not a Preview deployment failure.

### Corrected automation
- Original build workflow run [51627327827](https://github.com/danil0555/gold-bot/actions/runs/51627327827) failed because Cloudflare uses status `stopped` plus outcome `success/fail`, while old script expected status `success`. It also repeatedly re-selected a prior build. This is now superseded by a corrected workflow on `main`; commit [`aaaff5e3b4e183a25f2face6f8ce0cd60b30a2b1`](https://github.com/danil0555/gold-bot/commit/aaaff5e3b4e183a25f2face6f8ce0cd60b30a2b1) rewrites it to capture exact UUID from POST, poll that UUID, bound API calls, use job timeout, and manual-only dispatch to prevent accidental repeated builds.
- Added GET-only live status workflow `.github/workflows/cloudflare-preview-live-status.yml`; it lists recent Preview builds, inspects latest and last-success build, extracts stable URL from logs, probes `/health` and paper snapshot. Current verified revision commit `f4cddee8b319223a6d259f7d790129016b5c1ba0`; live status run [51628658097](https://github.com/danil0555/gold-bot/actions/runs/51628658097) confirmed health 200 and snapshot 503.
- Official Cloudflare docs: Preview settings do not inherit Production settings; the Wrangler `previews` block must explicitly define Preview vars and bindings, and D1 requires a separate staging/test DB for isolation. Sources: https://developers.cloudflare.com/workers/previews/configuration/ and https://developers.cloudflare.com/workers/previews/resources/ .

### Preview safety config follow-up
- Updated `miniapp/gold-collector/wrangler.toml` on feature branch: added `[previews.vars]` with `GOLD_PAPER_ENGINE_ENABLED = "false"`, keeping the experimental virtual paper engine explicitly disabled in Preview. Blob SHA `d6c1915c3d5a966e34e49e6430758e86e83883f3`; commit `d99ef0b4dafbad7321acff13ecd053ddcde8f75d`.
- This commit triggered Cloudflare Preview build UUID `a9a65840-ba22-4935-8d13-9feb42c3a9b8`, observed `queued` at 2026-12-24 16:52:11Z. The most recent completed successful build at that snapshot was still `a02b9747-c02e-4a17-818f-9fa8a8b05b97`; therefore the new vars config has not yet been confirmed in a completed build. Poll the live-status workflow after queue settles; do not trigger another Preview build unnecessarily.
- Deliberately did NOT bind production D1 database `gold-scalper-research` into Preview. A separate Preview D1 database would be required to make paper snapshot functional; current API token lacks D1 edit permission. Keep the 503 limitation until a dedicated staging DB is provisioned. No D1 migrations or production DB writes performed.

### Validation and project safety
- GOLD shadow collector validation run [51628695889](https://github.com/danil0555/gold-bot/actions/runs/51628695889) SUCCESS on config commit `d99ef0b4...`; collector source, D1 migrations/paper ledger, manual deployment workflow gates, and no-real-order checks passed.
- Mini App prototype validation run `51628695890` was still in progress at last check; inspect final result.
- PR #337 remains open and Draft; HEAD `d99ef0b4dafbad7321acff13ecd053ddcde8f75d`, base `feature/gold-scalper-module`. Do not merge or deploy Production as part of this Preview work.
- GitHub Actions security-audit runs have been failing due zizmor warnings across existing workflows (including missing concurrency/environment isolation and missing action-version comments); separate from Preview build/health. Needs a dedicated remediation pass; do not misreport as a Preview runtime failure.
- No Production deployment/promotion, D1 database creation/migration/write, Cron change, paper-engine activation, or exchange order.


## Final verification after Preview-safe vars and WebKit regression fix — 2026-12-24

### Preview build and live health
- Cloudflare Preview build `a9a65840-ba22-4935-8d13-9feb42c3a9b8` completed `stopped/success` for feature commit `d99ef0b4dafbad7321acff13ecd053ddcde8f75d`; `root_directory=miniapp/gold-collector`. Logs no longer warn that `GOLD_PAPER_ENGINE_ENABLED` is missing; the only remaining binding warning is `GOLD_RESEARCH_DB` D1, deliberately not bound to avoid sharing Production data.
- Subsequent Cloudflare Preview build `7f85478d-9f6c-4dec-9ba4-a2ca72b3ec50` completed `stopped/success` for branch commit `419ccc7fb51190b35dcd04fe764fa54a69f4a8b3`, root still `miniapp/gold-collector`. Unique deployment URL: https://06e3ea3d-gold-scalper-shadow-collector.bespalovdanil21.workers.dev.
- Stable Preview URL remains https://feature-gold-scalper-m1-backfill-gold-scalper-shadow-collector.bespalovdanil21.workers.dev.
- GET-only probe [51629270932](https://github.com/danil0555/gold-bot/actions/runs/51629270932), job `159584242963`, SUCCESS after the latest build: `/health` HTTP 200; response identifies `gold-scalper-shadow-collector`, `scheduled-shadow-paper-only`, `NCCOGOLD2USD-USDT`, writes only to a separate D1 research DB, no exchange orders. `/api/v1/paper/snapshot` remains HTTP 503 `paper_ledger_not_initialized` because no D1 database is attached to Preview. This is intentionally safe; a dedicated staging D1 DB is required before that endpoint can return ledger data. Do not bind Production D1.
- Cloudflare's warning after the vars fix lists only `GOLD_RESEARCH_DB` as absent; `GOLD_PAPER_ENGINE_ENABLED=false` is now explicitly configured under `[previews.vars]`.

### Mini App browser test correction
- Previous prototype validation [51628695890](https://github.com/danil0555/gold-bot/actions/runs/51628695890) failed only in mobile WebKit due to fixture CORS preflight access-control checks; Chromium had passed. No app runtime JS errors were reported by Chromium.
- Updated `miniapp/browser-smoke.mjs` preflight fixture to echo the requesting origin/method/headers and Vary appropriately, including private-network preflight when requested. Commit `419ccc7fb51190b35dcd04fe764fa54a69f4a8b3`, blob `1630a750b8e7265005da7255f78759dae5d6fd3d`.
- Revalidation [51629042981](https://github.com/danil0555/gold-bot/actions/runs/51629042981) SUCCESS: Chromium fixture browser test PASS, mobile WebKit fixture browser test PASS, frontend/Worker syntax PASS, static/API/security-boundary assertions PASS. Duplicate run [51629036162](https://github.com/danil0555/gold-bot/actions/runs/51629036162) also SUCCESS. GOLD shadow collector validation [51629042992](https://github.com/danil0555/gold-bot/actions/runs/51629042992) SUCCESS; Mini App read-only API validation [51629043310](https://github.com/danil0555/gold-bot/actions/runs/51629043310) SUCCESS.

### Current repository state
- PR #337 remains open and Draft; latest HEAD `419ccc7fb51190b35dcd04fe764fa54a69f4a8b3`, base `feature/gold-scalper-module`. No merge.
- Main live-status workflow revision latest known commit `c1277ebe60c5b6b51e83528521b498d74d34e986`; live status run [51629270932](https://github.com/danil0555/gold-bot/actions/runs/51629270932) SUCCESS.
- Security audit remains a separate failure due zizmor findings across repository workflows (secret environment isolation, concurrency, pinned action version comments). Preview build, health probe, collector validation, and Mini App validation are green; do not conflate audit findings with these results.
- No Production deployment/promotion, D1 database creation/migration/write, Cron change, paper-engine activation, or exchange order.

### Next recommended work
1. Decide whether Preview needs a working paper snapshot. If yes, provision a separate staging D1 database and grant a dedicated token D1 edit scope; then add only that test DB under `[previews.d1_databases]` and apply its migrations. Never use `gold-scalper-research` Production DB for Preview.
2. Separately remediate zizmor warnings in a dedicated security-only pass.
3. Keep PR #337 Draft until data/runtime validation is complete; no Production deploy.
