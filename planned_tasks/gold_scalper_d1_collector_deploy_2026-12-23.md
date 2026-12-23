# GOLD SCALPER — D1 collector deployment checkpoint
Date: 2026-12-23

## Confirmed
- User created a separate Cloudflare D1 database named `gold-scalper-research`.
- Database ID: `8f2c116c-6342-4e90-b34f-70d162207d00`.
- The ID is committed in `miniapp/gold-collector/wrangler.toml` on `feature/gold-scalper-module` (commit `277888a272d509d0632a97119bcc3424a6b93745`).
- Binding: `GOLD_RESEARCH_DB`; Worker: `gold-scalper-shadow-collector`; cron: every 5 minutes UTC.
- Collector validation passed (run `51202423989`).
- Mini App prototype validation passed (run `51202423987`); browser tests passed. Live proxy smoke was skipped because this feature branch is not deployed.

## Deployment gate added
- Workflow: `.github/workflows/gold-collector-deploy.yml`.
- Manual dispatch only; requires explicit boolean confirmation and only runs on `feature/gold-scalper-module`.
- Workflow runs collector tests, applies `migrations/0001_init.sql` remotely, deploys the separate Worker, then checks the health endpoint.
- It uses the existing GitHub Actions environment `miniapp-worker-production` and secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`.
- The Cloudflare API token must have both Workers Scripts edit and D1 edit permissions. If the current token has only Workers permission, the deployment will stop at the migration step; update the GitHub environment secret with a token scoped to both resources.

## Still not active
- The workflow has not yet been run; the Worker is not confirmed deployed.
- D1 migration and first scheduled writes have not yet been verified.
- Do not claim background collection until successful deployment and non-empty `collection_runs` / `gold_candles` are observed.
- Exact BingX contract symbol `NCCOGOLD2USD-USDT` remains unverified against the live account-facing GOLD(XAU)-USDT instrument. Collector fails closed and does not fall back to XAUT.
- No forecasts, paper fills, PnL, or model training are produced by this collector.
- No changes to `main`, production Strategy B, FadeHost, production DB, leverage settings, or real orders.

## Follow-up and explicit deployment authorization
- The user subsequently authorized all necessary project actions in this isolated GOLD SCALPER scope.
- Deployment workflow also supports a feature-branch push trigger guarded by the exact commit-message marker `[deploy-approved-gold-collector]`. Ordinary pushes do not deploy.
- The next checkpoint commit uses that marker to start the guarded deployment. The job still runs source/config tests before any remote D1 migration; then it deploys only `gold-scalper-shadow-collector` and verifies `/health`.
- Current adaptive horizon requirement supersedes older 5–10-minute wording elsewhere in earlier planning notes: choose among candidate horizons 5/7/10/15 minutes based on the setup and measured conditions; do not force every scenario to five minutes.
- The collector only stores real 1m/5m market candles. It does not create forecasts, virtual trades, PnL or model-learning outcomes.
- The API symbol candidate remains unverified because a direct public metadata lookup could not be completed in this environment. Deployment is read-only and fail-closed; verify the first `collection_runs` rows for the actual BingX response.

## GitHub Actions dispatch availability
- GitHub requires a `workflow_dispatch` workflow file to exist on the repository default branch. The repository default branch is `main`.
- To keep the feature code isolated while allowing a one-tap manual dispatch, an inert deployment-control workflow was added to `main` at `.github/workflows/gold-collector-deploy.yml`. It only checks out `feature/gold-scalper-module`, applies the dedicated D1 migration, deploys the separate read-only collector and checks its health endpoint.
- This is a workflow-only control-plane change: it does not change bot runtime code, Strategy B, production DB, FadeHost or real-trading settings. The workflow does nothing unless manually run from `main` with its confirmation checkbox enabled.
- The deployment has not yet been executed. User must trigger the workflow once from GitHub Actions; after that, verify the Worker and D1 rows before claiming collection is active.


## UI forecast-stream checkpoint — 2026-12-23 12:20 Europe/Moscow
- Feature branch head at checkpoint: `3d8aa09459140e7f7d9d4a80dbbdb6b6d53acdf7`.
- Added `miniapp/gold/forecast-stream.js`: local-only five-minute UTC directional forecasts; closed 1m candles only; skips a missed boundary rather than backdating; resolves on later closed candles with SL-first ambiguous-bar handling; retains at most 200 records in browser localStorage.
- Added visible forecast summary/history panel to `miniapp/gold/index.html`, styles in `gold.css`, and connected it to `gold.js`. UI explicitly labels the output as shadow forecasts, not executed trades; no paper PnL is shown.
- Added deterministic `forecast-stream.test.mjs`; included it in Mini App and Worker validation workflows.
- CI: collector validation #51296393904 passed; read-only API validation #51296393957 passed on exact head. Mini App prototype validation #51296393925 was still running at checkpoint; run #51296384654 is a duplicate in progress from the same head. Check exact-head browser results before considering this UI increment complete.
- Previous forecast-stream unit test failures were diagnosed from job logs and fixed: TP fixture distance and stale-window fixture inputs. Do not treat the earlier red runs as final; final exact-head run is pending.
- No live GOLD Worker routes deployed, no GitHub Pages publication, no D1 migration/collection, no virtual fills/PnL, no production runtime or DB changes. Candidate BingX symbol remains unverified live.
- Next: verify exact-head Chromium + mobile WebKit and unit test completion; then add final UI/static assertions and update PR summary. Only after contract and execution metadata are live-verified should paper execution be enabled.


## GOLD UI integration and release checkpoint — 2026-12-23 12:31 Europe/Moscow
- PR #279 was merged into `research/telegram-mini-app` by squash merge. Merge commit: `ac08b0ed44521bf1cbb165587868579df9a50b37`; reviewed feature head: `46c8a9486b16c52f44e32aed0fff360677eb794b`.
- Exact-head checks passed: Mini App browser validation #51298024592 (Chromium + mobile WebKit + static/security assertions), read-only API validation #51298024390, collector source validation #51298024777. The Chromium/WebKit test now includes the GOLD quote panel fixture and the forecast panel.
- Added local five-minute UTC directional shadow forecasts. They use only closed 1m candles, skip missed boundaries rather than backdate, require all five future 1m bars to score a forecast, mark missing windows as DATA_GAP and exclude them from hit-rate stats. Up to 200 forecasts persist in this browser only.
- GOLD page remains forecast-only: no virtual fills, fees, PnL, model-training claims or real orders. Existing paper-ledger/execution primitives are not yet wired into the page.
- Release workflow `.github/workflows/miniapp-pages.yml` now combines one explicit manual approval: deploy the read-only market proxy Worker first, then publish only the required static frontend/GOLD assets. It explicitly excludes Worker source, collector source and test files from Pages artifact. The merge push did NOT deploy anything: combined release jobs #51298363936 were skipped because no publication approval marker was present.
- Post-merge Mini App validation #51298364890 was still running at checkpoint. Separate Worker deploy job #51298363679 was skipped; no Cloudflare deployment or Pages publication occurred.
- D1 collector is still blocked by Cloudflare D1 API authorization (code 10000); this is independent of the GOLD page release and not required for visual/market-proxy testing.
- Candidate symbol `NCCOGOLD2USD-USDT` remains unverified against the live BingX GOLD(XAU)-USDT instrument until the updated Worker is deployed and its contract/1m candles are checked. Fail closed; do not assume XAUT fallback.
- Next action after post-merge validation: manually dispatch the combined Mini App release workflow on `research/telegram-mini-app` with `confirm_publication=true`. It deploys the read-only Worker and only then publishes the page. Afterward verify actual contract metadata, fresh 1m candles and Bid/Ask before implementing paper fills.

- Release-gate hardening follow-up, commit `6da3f2517eb21cf964168c8755c13693a17af1e8`: after Worker deploy, the combined release workflow now calls the live `/api/v1/gold/contract` and `/api/v1/gold/klines?interval=1m&limit=60` routes with the allowed GitHub Pages Origin. It requires the fixed GOLD symbol to be active and at least 55 1m candles before Pages can publish. A failed live contract check blocks publication. No deployment was triggered.
- Post-merge Mini App validation on the latest release-gate commit: run #51298616460 in progress at checkpoint; the feature-head exact browser/API/collector checks had already passed before merge. Current public page and Worker are unchanged until manual dispatch.

- Post-merge validation completed successfully on release-gate source commit `6da3f2517eb21cf964168c8755c13693a17af1e8`: run #51298616460, including Chromium, mobile WebKit, JS syntax, static/security assertions and workflow YAML parsing. No release/deployment was run; the manual approval gate remains pending.



## Market-data integrity update — 2026-12-23
- PR #289 merged into `research/telegram-mini-app` at `daee01286a9b3e0996016a552b81293021dd147c`; reviewed head `a138798cc9c6e9ae808470e225e68c653ff462b3`.
- Added once-per-minute public top-of-book Bid/Ask snapshots, D1 `gold_quotes` migration, quote count, strict closed/aligned candle and continuity validation.
- Exact-head collector CI #51327153456, read-only API CI #51327153464 and Mini App prototype CI #51327139058 all passed. Prototype run includes Chromium, mobile WebKit and live read-only proxy smoke. No Pages publication or collector deployment.
- Deployment is not yet safe to trigger: last known Cloudflare D1 authorization error remains code 10000, and `gold-collector-deploy.yml` still targets `feature/gold-scalper-module`, which has not been synchronized with the reviewed PR #289 source. Do not deploy stale branch contents.
- Next: synchronize only the collector/deploy files into a dedicated deployment branch, verify D1 authorization, then run the guarded deploy and verify real D1 rows. Do not ask the user to repeat Cloudflare dashboard navigation; investigate an alternate safe credential/deployment path first.
- One quote per minute is only a sparse top-of-book sample, not tick-level execution data. The symbol must still be confirmed by live BingX metadata. No model performance claims are justified yet.



## First guarded deployment attempt — 2026-12-23
- Deployment-control workflow on `main` was updated in commit `b6569fc8b80ff28cb86e89a80349f0f81f500fd2` to allow a push only when the commit message contains `[deploy-approved-gold-collector]`, while retaining manual `workflow_dispatch`. It checks out the synchronized `feature/gold-scalper-module` branch, verifies source/migrations, then performs a read-only Cloudflare token/D1 preflight before any remote migration. Cron assertion is now once per minute.
- The first guarded push attempt was run #51328152430. Collector source/config validation passed; Cloudflare token presence passed; Cloudflare token verification returned active. The D1 database-list endpoint failed with error 10000. Migration, Worker deploy and health check were all skipped. Therefore **the collector is not deployed and no collection has started**.
- GitHub Actions security audit #51328152482 initially found two ShellCheck issues in the new workflow (SC2251 and SC2034). Fixed in main commit `3910fbf92b8088a05c53ae9e4f20feda259ab67e`; new audit run #51328342114 is pending at this checkpoint. The Mini App publish job was skipped; no Pages release occurred.
- Cloudflare's official D1 List Databases API documents accepted token permissions as D1 Metadata Read, D1 Read or D1 Write (and additional listed scopes). Error 10000 is documented as an authentication/scope problem. The active-token check only proves the token is active; it does not prove D1 endpoint access. The GitHub environment secret must reference a token with D1 Read or D1 Write permission scoped to the same account as database `8f2c116c-6342-4e90-b34f-70d162207d00`. See https://developers.cloudflare.com/api/d1/methods/list/ and https://developers.cloudflare.com/d1/observability/debug-d1/.
- Once the correct secret is in place, the guarded deployment should take approximately 2–5 minutes after GitHub starts the job, assuming Cloudflare API access and environment approval succeed. Until then there is no honest ETA for live collection; code and CI are ready, credentials are the blocker.


- Deployment branch final collector head `7dcceff86ac02bf5764581b0d4bf9a32fb7120e9`: GOLD collector validation #51327814930 passed; Mini App prototype validation #51327814907 passed. The push-triggered deploy attempt on that branch did not run steps; main control workflow was used instead.
- Main workflow ShellCheck lint fixes: commit `3910fbf92b8088a05c53ae9e4f20feda259ab67e`; action pin version annotations: commit `587af1832be8a4c615da9f8ec2a37315612e8ffd`. Follow-up security audit #51328537712 was running Zizmor after ShellCheck passed at the latest poll.
- Main workflow deploy attempt #51328152430 remains conclusively blocked at read-only D1 database listing: token active, D1 list code 10000, all migration/deploy/health steps skipped. The latest control workflow has a guarded marker-based push trigger and still skips Pages publication.


- A second guarded deployment attempt (#51328836011) replaced the D1 list preflight with a read-only GET of the exact configured database UUID, to rule out a list-endpoint-only issue. It also returned Cloudflare error 10000. Migration, Worker deploy and health checks were skipped again. This confirms the configured GitHub secret is active but still not authorized to read this D1 database (or is scoped to the wrong account); it is not merely a D1-list endpoint quirk.
- Main workflow control commits: direct-database probe/marker `4c580b6aed1fd318dfea48c08c49346bddb591e9`; checkout action version annotation `71e23f45c685bb90b4796c0db71d9d1ea0c1a44e`. Latest security audit #51328836020 passed actionlint but Zizmor still exits 13 on existing warnings in `gemini-readonly-audit.yml` and `miniapp-worker-deploy.yml`; no warnings remain in `gold-collector-deploy.yml`. Pages publish run #51328835900 was skipped.
