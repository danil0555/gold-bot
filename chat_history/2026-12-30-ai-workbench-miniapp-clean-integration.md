# 2026-12-30 — AI workbench, project evolution audit and clean Mini App integration

## Objective
Continue Mini App development and analyze the documented development process so future assistant sessions can restore context faster, avoid repeated mistakes and work from a reliable project map.

## Repository state established
- Audited main at `2016119cde006a1c92afed1d93270e7edcd1cc63` (2026-12-26 07:50:59 UTC).
- Compared `main...research/telegram-mini-app`: branch was diverged, 1,658 commits ahead / 289 behind. Whole-branch merge is unsafe.
- Corrected an earlier inaccurate statement: main does contain a partial `miniapp/` tree (`gold/` and `gold-collector/`), but not the top-level Telegram shell, `trade-ws.js` or `worker/`.
- Created clean branch `integration/miniapp-clean-main-20261230` from main. Compare confirms 38 ahead / 0 behind, merge base exactly main SHA.

## Selective Mini App import
Imported only the required top-level shell, selected-symbol public trade WebSocket, GOLD module files/tests, Worker source/tests/config and required static assets from research checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`.
Preserved main's differing:
- `miniapp/gold/paper-ledger.js` and test;
- `miniapp/gold/scenario-engine.js` and test;
- entire existing `miniapp/gold-collector/` subtree.
No research branch history, Collector replacement or production deployment workflows were imported.

## Important defect discovered
The source research Pages workflow copied `miniapp/index.html`, `styles.css`, `app.js` but the HTML references `trade-ws.js`. The new non-production artifact assembly includes `trade-ws.js` and explicitly asserts it exists. This prevents a broken artifact missing a referenced runtime script.

## Permanent workbench documentation
Created:
- `docs/README.md`
- `docs/AI_WORKBENCH.md`
- `docs/PROJECT_MAP.md`
- `docs/PROJECT_STATE.md`
- `docs/PROJECT_EVOLUTION.md`
- `docs/MINIAPP_IMPORT_MANIFEST.md`
Rewrote clean-branch `miniapp/README.md`, `miniapp/DEPLOYMENT.md`, and `miniapp/API_CONTRACT.md` to distinguish current code contracts from deployment state and future work.

The workbench defines a short read order, source-of-truth hierarchy, safety gates, branch integration method, test/release evidence vocabulary, common failure prevention and session-close checklist. The evolution document reconstructs the documented path from product blueprint and visual redesign through public market data, GOLD isolation, multi-market event detection, WebSocket lifecycle and protected personal signals. It explicitly states that this is a repository-summary audit, not a verbatim transcript audit.

## CI
Created `.github/workflows/miniapp-integration-validation.yml`:
- read-only permissions;
- exact clean integration branch and main PR path filters;
- pinned checkout/setup-node/upload-artifact actions;
- deterministic Worker and GOLD tests;
- Mini App and GOLD browser smoke in Chromium + mobile WebKit;
- static artifact assembly with an explicit allowlist;
- no Pages publication and no Worker deployment.

Runs #52645255928 and #52645557341 were cancelled during Playwright browser installation because later documentation commits under the original broad `miniapp/**` path filter superseded them. The workflow path filters were narrowed so documentation-only changes no longer launch/cancel browser CI.

Final exact code/workflow SHA `57749f12f971fe88ab5ed326687bdf92c1b8b10f` passed [Actions #52645681438](https://github.com/danil0555/gold-bot/actions/runs/52645681438) **SUCCESS**:
- JS syntax checks;
- Worker tests;
- GOLD engine/forecast/multi-market/paper-performance/position-monitor tests;
- Mini App Chromium and mobile WebKit;
- GOLD SCALPER Chromium and mobile WebKit;
- static artifact assembly and referenced-asset assertions;
- artifact upload.
Artifact `miniapp-clean-integration-preview` is 146,344 bytes. It is an Actions artifact, not a production deployment.

## Production boundary
No Pages publication, Worker deployment, FadeHost setting change, API listener activation, process restart, DB/schema mutation, main bot/trading strategy/risk change or real exchange order was performed. Personal Signals client remains default-off; `ENABLE_SIGNAL_API=false`.

## Process lessons added
1. Read a short canonical workbench and verified state first; do not reparse the entire history every session.
2. Live GitHub state outranks stale docs.
3. Before importing a feature, compare branch ancestry, full path tree, content collisions and runtime references.
4. Existing directory presence does not imply the same product/module exists.
5. Static artifact assembly must include every referenced local script/module and exclude tests, Worker, Collector and secrets.
6. CI path filters should avoid documentation-only browser test runs.
7. Keep deployment workflows separate from validation workflows.
8. Preserve source/test evidence for asynchronous races and lifecycle defects.
9. Never infer deployment, reachability, real-device behavior or profitability from CI success.

## Next
Review the clean integration diff for missed assets and GOLD dependencies on main's preserved paper/scenario modules. Then prepare a focused PR only after review. Pages/Worker/FadeHost actions remain separately gated.

## Follow-up — Worker personal-origin safeguard
- Final security review found that the research branch `miniapp/worker/wrangler.toml` contained `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app` under `[vars]`. A future public market Worker deploy from that branch could therefore also configure the personal-signal forwarding destination, even though the FadeHost listener/feature gate remained disabled and no personal endpoint activation had been approved.
- This is a configuration/release-boundary risk, not evidence that the production Worker currently has that variable. The active deployed Worker version/config was not re-queried.
- Removed `FADEHOST_API_ORIGIN` from the clean integration branch's Wrangler config. The protected Worker route already fails closed with 503 when the origin is absent; Worker tests explicitly cover this missing-origin case. Added comments/docs that the origin must not be added without separate approval and host preflight.
- Expanded validation #52646599500 passed on SHA `10f8c1ffae6a34893b63617f5f331e9888a8a19f`, including HTML/JS-module/CSS reference checks and artifact upload. That run preceded the origin removal.
- Validation for the origin-omitted config is running as run #52646954201, attempt 2, on `ac9bfd48fe568c38c9053983b9fa14127fa3e1de`. The first attempt was cancelled during GOLD browser testing; it is being rerun. Do not claim the latest config is fully validated until attempt 2 completes.
- No Worker deployment, Pages publication, FadeHost env/listener change, runtime restart, DB change or trading action was performed.

## Follow-up — FadeHost and external dependency audit

Official FadeHost documentation reviewed:
- Every app receives PORT (default 8080); HTTP listeners bind 0.0.0.0. The current signal_api.py listener shape matches this contract.
- No separate public TCP/UDP port is required for HTTP API traffic.
- Telegram polling needs no port/address. A web-facing API requires enabling the app's HTTPS Web address.
- FadeHost documents that a free-tier Web address/app sleeps when idle and wakes on the next request. The exact effect on this existing polling bot when a Web address is enabled has not been proven for the actual account/app. Do not enable it until the host's sleep behavior is confirmed.
- Free plan limits are 256 MB RAM and 0.25 vCPU. No runtime headroom has been measured.

Official references: https://fadehost.com/docs/app-hosting/ ; https://fadehost.com/docs/telegram-polling-vs-webhook/ ; https://fadehost.com/docs/app-free-plan/

## Follow-up — GOLD collector dependency gap

Review of the clean integration tree found that miniapp/gold/index.html points:
- gold-api to the market Worker for /api/v1/gold/*;
- gold-paper-api to https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev.

miniapp/gold/gold.js uses the second origin for /api/forecasts, /api/entry-check and POST alert operations. However, the preserved miniapp/gold-collector/ subtree in the clean integration branch contains only a partial archive of audit/research files; deployable src/index.js, wrangler.toml and D1 migrations are absent. The historical deployment workflow checks out feature/gold-scalper-module, and the deployment plan records D1 authorization as blocked. A configured URL in HTML is not proof of a healthy service. The GOLD page must be treated as partially integrated until this dependency is recovered and independently verified.

## Protected Worker origin safeguard

The research branch Wrangler config contained FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app. That would have configured personal-signal forwarding as part of a public market Worker deploy, despite separate approval still being required. The clean branch removes the variable; the protected route fails closed when absent. A regression assertion was added to miniapp/worker/test.mjs. CI run #52647289858 was cancelled during Playwright browser installation while successive commits were updating the config/workflow. No successful CI run is claimed for the latest security-test change. The last fully successful expanded run remains #52646599500 on SHA 10f8c1ffae6a34893b63617f5f331e9888a8a19f; it preceded the Wrangler origin removal and new assertion.

## Current branch checkpoint at follow-up

- Branch: integration/miniapp-clean-main-20261230.
- HEAD at report update: f39a8c20515302b90a8acec31bc882f2ed0cf898.
- main remains 2016119cde006a1c92afed1d93270e7edcd1cc63; clean branch is 61 commits ahead, 0 behind, with main as exact merge base.
- No PR opened, merge, Pages publication, Worker deployment, FadeHost setting change, API activation, restart, DB change or trading operation performed.

## Final follow-up — targeted Worker safety validation and CI pin correction
- Clean branch Wrangler config omits `FADEHOST_API_ORIGIN`; Worker code returns 503 when it is absent. Worker test fixture covers both the configured forwarding case and the absent-origin fail-closed case.
- Added a small dedicated workflow `.github/workflows/miniapp-worker-safety-validation.yml` to validate Worker syntax/tests and assert the personal API origin is absent from Wrangler config. This avoids repeating the full browser suite for a configuration-only security invariant.
- The first version of that small workflow failed before checkout because I copied a shortened `actions/setup-node` SHA (39 hex characters) instead of the full 40-character pin. Corrected to `395ad3262231945c25e8478fd5baf05154b1d79f`. This was a process error, not a product-code defect; the workbench now requires exact 40-character action SHA validation.
- Targeted run [#52647690941](https://github.com/danil0555/gold-bot/actions/runs/52647690941) SUCCESS on `1722a8a65f981db27e46fca863da3eb57a6f1be2`: Worker syntax, Worker tests and the absent-origin config assertion all passed.
- Full browser rerun #52646954201 was cancelled during Playwright installation/browser testing (attempt 1 during GOLD browser run; attempt 2 during Playwright installation). Do not report it as a pass. Full browser suite #52646599500 remains SUCCESS on `10f8c1f`; targeted Worker safety is green on the origin-omitted config.
- The current production Worker version/config was not re-queried. No Pages/Worker deploy, FadeHost setting/restart, DB, bot runtime or trading change occurred.

## GOLD Paper API dependency verification and source recovery
- Code review found that `miniapp/gold/index.html` points `gold-paper-api` to the external `gold-scalper-shadow-collector` Worker. `miniapp/gold/gold.js` uses it for forecast history, entry checks and opt-in Telegram subscription endpoints.
- The initial clean integration branch had only a partial Collector archive and lacked the matching runtime. The current UI contract was compared with the research branch's newer Worker source; the runtime implements `GET /api/forecasts`, `POST /api/entry-check`, `POST /api/telegram/subscribe` and `POST /api/telegram/unsubscribe`.
- Selectively imported from `research/telegram-mini-app` checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`: Worker runtime modules, D1 migrations 0001–0007, Wrangler configs, focused schema/provenance/Telegram/freshness/forecast tests and package metadata. Did not import deployment workflows or merge research history.
- Preserved the two old main-branch test files in `miniapp/gold-collector/archive/` because they referenced a different, absent implementation. The canonical test files now match the imported runtime.
- Added `test-miniapp-api-contract.mjs` to assert that client routes/methods match the Worker and that Telegram initData is validated server-side.
- Collector CI [#52649166409](https://github.com/danil0555/gold-bot/actions/runs/52649166409) and push CI [#52649163487](https://github.com/danil0555/gold-bot/actions/runs/52649163487) both SUCCESS on code SHA `fe9f048101206465cfbe75a5b862d19d5803e18e`. They passed source syntax, route contract, forecast/freshness, Telegram auth/outbox, D1 paper-store/schema, provenance and default-off migration assertions.
- Targeted market Worker safety CI [#52649166509](https://github.com/danil0555/gold-bot/actions/runs/52649166509) SUCCESS on the same SHA.
- Live smoke [#52649166545](https://github.com/danil0555/gold-bot/actions/runs/52649166545) SUCCESS on the same SHA. GET-only `/health` and `/api/forecasts` returned 311 forecasts, `paper_engine_enabled=false`, and `telegram_delivery_configured=true`. The latter proves secret configuration only, not a user subscription or delivery. No POST, D1 write or subscription change occurred.
- Earlier smoke #52648351112 had its GET step succeed but the overall workflow was cancelled; it is not counted as a successful run.
- Active Worker version, Cron continuity, remote D1 integrity, POST entry-check, actual Telegram subscription/delivery and source-to-deployed-version provenance remain unverified. The main deployment workflow still checks out `feature/gold-scalper-module`, so do not dispatch it without a separate workflow review and explicit approval.
- Draft PR #355 opened for code review/CI only; it is not merged.

## Final CI status at 2026-12-30 00:51 UTC
- PR #355 remains draft/open; branch head at latest check: `73510e0b5be2e35e5a8017c107c336cfe0589a97`, 138 commits ahead of main, 0 behind. Later commits after collector CI SHA `fe9f048...` are documentation/plan updates only.
- Full Mini App rerun #52649166476 was cancelled during Playwright browser installation/Chromium startup after documentation-only pushes. Do not claim it passed. The earlier full suite #52646599500 remains successful on `10f8c1f`; no Mini App client code changed after that run.
- Broad Python validation #52649166530 was cancelled after documentation-only pushes. This PR changes no production Python runtime code; the collector-specific Python schema/provenance tests passed in #52649166409.
- No Pages publish, Worker deploy, FadeHost changes, D1 migration/write, bot restart, production DB change or trading operation occurred.

## CI efficiency follow-up
- The broad main-bot Python validation workflow was being launched for a Mini App-only PR, then cancelled when subsequent documentation commits synchronized the PR. Its test suite covers the main Python bot, not the Mini App JS collector.
- Added safe `paths-ignore` entries for `miniapp/**`, `docs/**`, `chat_history/**`, `planned_tasks/**` and Mini App workflow files to `.github/workflows/python-validation.yml`. Any non-ignored PR path still runs the Python suite; manual `workflow_dispatch` remains. This prevents unrelated Python strategy jobs from consuming runners/cancelling useful Mini App jobs on frontend/docs-only work.
- The one validation run caused by editing the Python workflow itself (#52649702135) was cancelled by a subsequent docs-only PR update. No Python runtime source was changed by this PR; the collector's own Python schema/provenance tests passed in #52649166409.
- The follow-up Worker safety workflow [#52649702114](https://github.com/danil0555/gold-bot/actions/runs/52649702114) passed on SHA `cc51ecea3710bbece38c2ec9e01fab6c8a504926`.
- Follow-up full Mini App #52649702129, Collector #52649702215 and external smoke #52649702132 runs were cancelled after a later documentation-only PR update. No test failure was reported. Earlier relevant successes remain: full Mini App #52646599500 (SHA `10f8c1f`), collector #52649166409 (SHA `fe9f048`), live Collector smoke #52649166545 (SHA `fe9f048`).
- Draft PR [#355](https://github.com/danil0555/gold-bot/pull/355) remains open/draft for review only. No merge or deployment.

## Deployment workflow mismatch — hard release blocker
- Reviewed .github/workflows/gold-collector-deploy.yml on the clean branch. It checks out feature/gold-scalper-module, then runs remote D1 migrations and deploys the Worker. It is not aligned with the imported current source.
- Old feature branch migration sequence: 0003_paper_ledger.sql, 0004_history_export_indexes.sql, 0005_collection_decision_time.sql. Current imported research sequence: 0003_contract_specs.sql, 0004_telegram_alerts.sql, 0005_capture_provenance.sql, 0006_forecast_evaluation_lineage.sql, 0007_order_book_depth_history.sql. These migration numbers are not semantically interchangeable.
- The old feature Worker exposes /api/v1/paper/snapshot and /api/v1/history/export, but not the current Mini App's /api/forecasts, /api/entry-check, /api/telegram/subscribe or /api/telegram/unsubscribe.
- The live GET-only smoke proved /api/forecasts is reachable on the currently deployed service. Therefore dispatching the existing workflow could replace it with an incompatible Worker and apply the wrong D1 migration chain.
- Created planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md with a safe read-only provider audit, source alignment, migration reconciliation, explicit approval, post-deploy verification and rollback sequence.
- Updated Collector README, AI workbench and project state with this guardrail. Existing workflow was not modified or dispatched. No D1/Worker/secret/subscription change occurred.
