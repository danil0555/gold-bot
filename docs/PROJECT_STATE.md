# GOLD BOT — verified state snapshot

**Last verified:** 2026-12-30  
**Purpose:** compact facts for session recovery. Refresh after substantial repository or deployment changes.

## Repository refs

- Repository: `danil0555/gold-bot`.
- `main` HEAD at latest audit: `5b93c55f103a32f4c67309015a3cfea57dbc84c0` (2026-12-30).
- Long-lived research branch: `research/telegram-mini-app`.
- Research-branch compare at audit: `diverged`, 1,658 commits ahead and 289 behind main. Do not merge that branch wholesale.
- Clean integration branch: `integration/miniapp-clean-main-20261230`.
- Last runtime/config source checkpoint validated by exact-branch Collector CI: `3148ef63a0e0eff66a573899660b160b5e8546df`. Subsequent branch commits are documentation/history or main-sync merge only; no runtime source changed.
- Main-sync merge commit `5d8a10dbf42cdf3ffd97263f12d45175e95ebb40` is now an ancestor of PR #355; later branch commits update documentation/history only. Base `main` is `5b93c55f103a32f4c67309015a3cfea57dbc84c0`. PR remains Draft/open/unmerged and currently mergeable.
- Five principal PR workflows passed on synthetic merge candidate `07694285f86c623a11214023509b3c54217c62d2`, not directly on the branch HEAD. See the corrected CI evidence below.
- Compare clean integration branch to main at latest audit: status `ahead`, 243 commits ahead, 0 behind; merge base is exactly current main SHA `5b93c55f103a32f4c67309015a3cfea57dbc84c0`. Main was synced into the integration branch with a two-parent docs-only merge commit; no research branch history was merged.

## Clean import scope

- Imported top-level Mini App shell: `miniapp/index.html`, `styles.css`, `app.js`, `trade-ws.js`, browser smoke and required assets.
- Imported the required GOLD SCALPER UI/runtime modules and deterministic tests.
- Imported Worker source, tests, Wrangler config and README.
- Preserved main's differing `miniapp/gold/paper-ledger.js`, `paper-ledger.test.mjs`, `scenario-engine.js`, and `scenario-engine.test.mjs`.
- Preserved the entire pre-existing `miniapp/gold-collector/` subtree.
- Did not import the research branch's entire history or entire Collector tree. Only the reviewed runtime modules, D1 migrations, Wrangler config and relevant tests were imported; research artifacts and all deployment/publication workflows remain excluded.
- Full file list and provenance: `docs/MINIAPP_IMPORT_MANIFEST.md`.

## Documentation/workbench created

- `docs/README.md`: documentation entrypoint.
- `docs/AI_WORKBENCH.md`: recovery order, source-of-truth hierarchy, safety boundaries, engineering loop and session close checklist.
- `docs/PROJECT_MAP.md`: module map and system/data boundaries.
- `docs/PROJECT_EVOLUTION.md`: documented Mini App development history and recurring lessons.
- `docs/PROJECT_STATE.md`: this verified snapshot.
- `docs/MINIAPP_IMPORT_MANIFEST.md`: import scope and preserved files.
- Rewritten `miniapp/README.md`, `miniapp/DEPLOYMENT.md`, and `miniapp/API_CONTRACT.md` for the clean integration state.

## PR merge-candidate validation evidence

- Initial workflow: [Mini App clean integration validation #52645681438](https://github.com/danil0555/gold-bot/actions/runs/52645681438), SUCCESS on `57749f12f971fe88ab5ed326687bdf92c1b8b10f`.
- Expanded workflow: [#52646599500](https://github.com/danil0555/gold-bot/actions/runs/52646599500), **SUCCESS** on `10f8c1ffae6a34893b63617f5f331e9888a8a19f`.
- Targeted Worker safety workflow: [#52647690941](https://github.com/danil0555/gold-bot/actions/runs/52647690941), **SUCCESS** on `1722a8a65f981db27e46fca863da3eb57a6f1be2`; Worker syntax/tests passed and the config assertion confirmed `FADEHOST_API_ORIGIN` is absent.
- GOLD Collector GET-only dependency smoke: run [#52648351112](https://github.com/danil0555/gold-bot/actions/runs/52648351112) was **cancelled overall**, but its `Verify live GOLD Collector dependency (GET only)` step completed successfully on `d11cf68287bbb37c099943d548dd982e64bbfb7a`; `/health` and `/api/forecasts` responded, 311 forecasts reported, Paper Engine disabled. No POST or D1 write. Do not label the workflow itself successful.
- Full browser rerun #52646954201 after the Wrangler-only change was cancelled during Playwright installation/browser testing; do not report that rerun as successful. The earlier full suite remains green; the targeted Worker safety check validates the origin-omitted config.
- The isolated GOLD collector source/migrations and API contract test were imported before SHA `fe9f048...`; the dedicated collector workflow passed on that exact code SHA. Later branch commits are documentation/plan updates only.
- GOLD collector validation [#52649166409](https://github.com/danil0555/gold-bot/actions/runs/52649166409) SUCCESS on PR head `fe9f048101206465cfbe75a5b862d19d5803e18e`; push validation [#52649163487](https://github.com/danil0555/gold-bot/actions/runs/52649163487) also SUCCESS on the same SHA. Both passed Worker syntax/routes, Mini App API contract, forecast/freshness, Telegram auth/outbox, D1 paper-store/schema and migration/default-off checks. The optional paper-ledger schema fixture is only used for local tests and remains outside active migrations.
- Targeted market Worker safety [#52649166509](https://github.com/danil0555/gold-bot/actions/runs/52649166509) SUCCESS on the same PR head; live GOLD Collector GET-only smoke [#52649166545](https://github.com/danil0555/gold-bot/actions/runs/52649166545) SUCCESS on the same PR head (311 forecasts, Paper Engine disabled, Telegram delivery secret configured; no POST/D1 write).
- Follow-up Worker safety validation [#52649702114](https://github.com/danil0555/gold-bot/actions/runs/52649702114) SUCCESS on `cc51ecea3710bbece38c2ec9e01fab6c8a504926`.
- Follow-up full Mini App #52649702129, Collector #52649702215 and Python #52649702135 runs were cancelled after a later documentation-only PR update. No test failure was reported. Source code remained unchanged from the successful Collector SHA `fe9f048...`; the full Mini App browser suite remains successful on `10f8c1f`.
- `.github/workflows/python-validation.yml` now uses `paths-ignore` for Mini App/docs/history/plans, so future frontend-only or documentation-only PRs will not launch the unrelated main-bot Python strategy suite. `workflow_dispatch` remains available.
- Passed steps:
  - frontend/Worker/GOLD JavaScript syntax;
  - deterministic Worker tests;
  - GOLD engine, forecast-stream, multi-market, paper-performance and position-monitor tests;
  - Mini App browser smoke in Chromium and mobile WebKit;
  - GOLD SCALPER browser smoke in Chromium and mobile WebKit;
  - static artifact assembly and referenced-asset assertions, including HTML links/scripts, JS module imports and CSS `url()` references;
  - non-production artifact upload.
- Artifact: `miniapp-clean-integration-preview`, 146,344 bytes, uploaded to the Actions run; not a Pages deployment.
- The artifact assembly explicitly includes `trade-ws.js`, which the root HTML references. The earlier research Pages workflow's copy list omitted this script.
- The clean Worker Wrangler config deliberately omits `FADEHOST_API_ORIGIN`. The research branch config contained a FadeHost URL; the clean branch prevents public market Worker deployment from silently enabling the protected personal-signal destination. Targeted safety CI verified the omission. The currently active production Worker config/version was not re-queried.
- Earlier runs #52645255928 and #52645557341 were cancelled during Playwright browser installation because subsequent commits under broad `miniapp/**` path filters superseded them. The workflow path filters were narrowed to source/test paths; documentation-only edits no longer start or cancel browser CI.

## Production and safety status

- No Pages publication or Pages workflow dispatch.
- No Cloudflare Worker deployment or production binding change.
- No FadeHost environment change, listener activation, process restart or redeploy.
- No production DB/schema, main bot runtime, trading strategy/risk, account API or order changes.
- Personal Signals client remains default-off; FadeHost listener remains `ENABLE_SIGNAL_API=false`; the clean integration Worker config omits `FADEHOST_API_ORIGIN`. The active production Worker config/version has not been re-queried.
- Real exchange orders remain disabled.
- GOLD Collector D1 and main bot SQLite remain separate. The clean branch includes the matching Worker runtime, Wrangler config and migrations 0001–0007 from reviewed research checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`. The dedicated Collector CI verified the imported source on SHA `fe9f048101206465cfbe75a5b862d19d5803e18e`. Live GET-only smoke #52649166545 confirmed 311 forecasts, Paper Engine disabled and `telegram_delivery_configured=true`; this does not prove any user subscription or actual delivery. No POST or D1 write was performed. Active Worker version, Cron continuity and full remote D1 integrity remain unverified. The main-branch deployment workflow still checks out `feature/gold-scalper-module`; it must be reviewed before any future deployment. Deployment audit confirmed a hard blocker: `.github/workflows/gold-collector-deploy.yml` checks out that old feature branch, then applies remote D1 migrations and deploys. Its migrations 0003–0005 differ from the imported current chain 0003–0007, and its Worker lacks the Mini App's `/api/forecasts`, `/api/entry-check` and Telegram subscription routes. It could break API compatibility and apply an incompatible schema chain. It was not dispatched. See `planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md`.
- CI success proves automated code/fixture checks and artifact assembly only; it does not prove actual Telegram iPhone WebView behavior, production personal API reachability or signal outcome tracking.

## FadeHost compatibility preflight — official docs reviewed 2026-12-30

- FadeHost App Hosting documents that every app receives `PORT` (default 8080); an HTTP listener must bind `0.0.0.0`. The current `signal_api.py` listener shape is compatible with that interface. No separate raw public TCP/UDP port is needed for HTTP.
- FadeHost's Telegram bot guidance says polling needs no port or address and works on the free tier. A webhook or additional web-facing API requires enabling the app's HTTPS Web address.
- FadeHost's Web address documentation says the free-tier address/app sleeps when idle and wakes on the next request; the first request can wait several seconds. The free tier cannot turn off this sleep behavior. The exact effect on this existing polling bot when a Web address is enabled has not been proven for this app.
- This is a material operational blocker: do not enable Web address or `ENABLE_SIGNAL_API` until the host's actual sleep setting/behavior for this bot is confirmed. A sleeping process could interrupt Telegram polling. A paid always-on address may avoid that sleep behavior but is a cost/plan change and is not authorized.
- Free plan limits are documented as 256 MB RAM and 0.25 vCPU. No runtime memory headroom or incremental listener cost has been measured on the actual bot.
- Official docs: [App Hosting — ports and web address](https://fadehost.com/docs/app-hosting/), [Telegram polling vs webhook](https://fadehost.com/docs/telegram-polling-vs-webhook/), [Free plan limits](https://fadehost.com/docs/app-free-plan/).

## Next work

1. Continue code review of draft PR #355. Current code evidence is: full Mini App suite #52646599500 SUCCESS on 10f8c1f; Collector suite #52649166409 SUCCESS on fe9f048; Worker safety #52649702114 SUCCESS on cc51ece. Reruns cancelled during subsequent docs-only updates, with no reported test failures.
2. Keep the existing Collector deploy workflow blocked. Before any future release, obtain read-only Cloudflare confirmation of active Worker version and D1 migration journal, then prepare a reviewed forward-only migration/deploy workflow against the exact approved source SHA.
3. Review the GOLD module's use of the existing main-branch paper-ledger/scenario-engine files; do not overwrite them without an explicit compatibility test and rationale.
4. Continue review of draft PR #355. Do not merge or publish automatically.
5. Confirm FadeHost Web address/sleep behavior for the actual polling bot and measure RAM/CPU headroom before any listener activation; keep personal Signals disabled pending explicit approval.


## 2026-12-30 follow-up — exact PR-head validation and integration review

- Re-read the detailed session report, current state snapshot and index; checked live GitHub state rather than relying on stale checkpoints.
- PR #355 is still open, draft, unmerged; base main at 2016119cde006a1c92afed1d93270e7edcd1cc63, head branch integration/miniapp-clean-main-20261230; source checkpoint SHA 827f267c6cbf71be5de7151ff6417494bed4d298.
- All five principal PR workflows completed successfully for synthetic PR merge candidate `07694285f86c623a11214023509b3c54217c62d2`, whose parents were PR source checkpoint `827f267c6cbf71be5de7151ff6417494bed4d298` and base `main` `2016119cde006a1c92afed1d93270e7edcd1cc63`. Job logs explicitly show checkout of the synthetic merge commit, not the head branch SHA:
  - Mini App clean integration validation #52650366985: frontend/Worker syntax, deterministic Worker and GOLD tests, Chromium + mobile WebKit Mini App/GOLD browser smoke, static artifact reference checks and artifact upload all passed.
  - GOLD Collector integration validation #52650366855: Worker syntax/routes, Mini App API contract, forecast/freshness, Telegram auth/outbox, D1 schema/store/provenance and migration/default-off checks passed.
  - GOLD Collector external dependency smoke #52650366936: GET-only live check returned ok=true, service gold-scalper-shadow-collector, 311 forecasts, paper_engine_enabled=false, telegram_delivery_configured=true; no D1 writes or Telegram subscription changes. Secret configured does not prove a user subscription or message delivery.
  - Mini App Worker safety #52650366858: Worker tests passed and confirmed FADEHOST_API_ORIGIN is absent from clean integration config.
  - Python validation #52650366877: syntax, safe defaults and deterministic production-isolation/regression suites passed; optional online research jobs were skipped as configured.
- Jobs and individual steps were inspected for all five runs. They validate the PR merge candidate above, not the branch HEAD directly. A push-event lookup for branch SHA `827f267...` returned no runs. The PR head has since moved through documentation-only commits; these paths are excluded from the relevant test workflows, and no runtime source changed after the validated candidate. Therefore no claim is made that the current documentation-updated head has a new CI run.
- Integration review: miniapp/gold/gold.js imports engine.js, forecast-stream.js and movement-detector.mjs; it does not import the preserved main-branch paper-ledger.js or scenario-engine.js. The top-level miniapp/app.js has no imports of those modules. The main-branch files remain preserved, but no direct runtime dependency from the reviewed GOLD page was found.
- API/security review: Telegram subscribe/unsubscribe POSTs send signed Telegram initData; the Worker validates HMAC and a 10-minute freshness window server-side and derives the Telegram user ID from verified data. The entry-check route reads forecast state and performs validation; no exchange order endpoint is present in the route. Collector source keeps the optional paper engine behind GOLD_PAPER_ENGINE_ENABLED === true.
- No code, production settings, Pages, Worker, D1, FadeHost, Telegram subscription, bot DB, strategy, risk or order state was changed in this follow-up.
- Remaining blockers: active Cloudflare Worker version/Cron and remote D1 migration journal are not yet independently verified; the existing deployment workflow still checks out stale feature/gold-scalper-module with an incompatible migration chain. Do not dispatch it. Read-only Cloudflare audit still requires separate explicit user authorization.
- Next: continue focused review of the remaining PR source and workflow diff; retain Draft status and do not merge/publish.


## 2026-12-30 follow-up — PR #355 abuse-surface and release-cache review

- Reviewed PR changed-file list and patches for Mini App, public market Worker, Collector Worker, validation workflows, Telegram auth/outbox, freshness validator, forecast cycle, D1 config and API contract.
- No review comments or review threads were present.
- New availability finding: public `POST /api/entry-check` is unauthenticated and unthrottled. One request triggers several BingX public REST reads (schedule, server time, premium index, depth, bookTicker), D1 reads and a deliberate 1.2-second wait. Repeated calls could consume Worker capacity and upstream request quota. This is not an account/order authorization bypass; the route contains no exchange order call and uses public data. Wildcard CORS is not an abuse control.
- New pre-release cache finding: GOLD HTML references manually versioned `gold.js?v=unified-shell-20261227-5` and `gold.css?v=unified-shell-20261227-6`. The tokens are not content-derived; this is a possible stale-WebView-cache risk, not proof of an observed stale cache.
- Created `planned_tasks/gold-collector-entry-check-abuse-controls-and-static-cache-busting-2026-12-30.md` with proposed edge rate limiting, freshness-bounded cache/idempotency, Retry-After handling, deterministic tests and content-derived asset identity.
- No runtime code or production state was changed. No deployment, D1 mutation, Telegram subscription change, FadeHost activation, real order or Pages publication occurred.


## 2026-12-30 follow-up — Chat №23 audit correction

- Corrected the Chat №22 finding: current source already protects POST /api/entry-check with signed Telegram initData, HMAC/freshness validation, two Cloudflare rate-limit bindings and 401/429 handling in the Mini App. Missing auth secret or limiter bindings fail closed.
- Deterministic Worker tests cover unauthenticated requests before upstream calls, per-user and shared per-location rate-limit rejection before BingX calls, and missing bindings. API contract tests verify the signed initData payload and both limiters.
- GOLD HTML already uses matching gold-release-20261230-1 cache tokens for JS and CSS; contract test asserts both.
- Cloudflare official docs confirm the Wrangler binding configuration, but note limits are approximate and per Cloudflare location. They are not a strict global quota; Durable Objects are the strict alternative. No current evidence justifies adding that complexity.
- Superseded the duplicate hardening plan and added a workbench rule requiring complete-file/current-ref review plus call-site/tests/config verification before recording security/cache findings.
- No runtime or production changes. No deployment, D1 mutation or Pages publication.

## 2026-12-30 — Chat №25 read-only audit workflow hardening

- Manual Cloudflare audit workflow is guarded by `workflow_dispatch`, main-only job condition, and explicit boolean confirmation default false. It checks out a full exact source SHA and validates ancestry against the clean integration branch.
- Uses dedicated GitHub Environment `miniapp-worker-readonly-audit` and secret `CLOUDFLARE_READONLY_API_TOKEN`; it must never reuse the deployment token. The environment still requires owner configuration (required reviewers + read-only secret); YAML comments do not configure GitHub settings.
- Four bounded Cloudflare GET requests inspect account token status, Worker deployments, Cron schedules and D1 identity. Wrangler 4.36.0 reads D1 info, unapplied migration list and two hard-coded SELECT-only metadata queries. No apply/deploy/write methods are included.
- Canonical test: `scripts/test_gold_collector_readonly_audit_workflow.mjs`; wired into Collector validation and audit preflight.
- Collector CI [#52726022780](https://github.com/danil0555/gold-bot/actions/runs/52726022780) SUCCESS on exact source SHA `3148ef63a0e0eff66a573899660b160b5e8546df`; all Collector validation steps passed, including YAML/security contract, Worker/API, forecast/freshness, Telegram auth/outbox, D1 store/schema, Wrangler dry-run and default-off checks. Dry-run is not a deployment or proof of production bindings.
- Runs #52725675589 and #52725890153 were cancelled during successive commits by `cancel-in-progress`; no test failure. Final run #52726022780 passed.
- Latest branch documentation-only commits after the validated source SHA do not change runtime code. PR #355 remains Draft/open/not merged. Current main is `5b93c55f103a32f4c67309015a3cfea57dbc84c0`, two commits ahead of PR base; both main commits touch documentation paths also changed by PR, so GitHub reports mergeable=false. Reconcile those two documentation conflicts while preserving Chat №23 correction; do not merge/publish.
- No Cloudflare access, audit dispatch, D1 mutation, Worker deployment, Pages publication, FadeHost activation, Telegram subscription change or bot/strategy/risk/order mutation occurred.
- Detailed record: `chat_history/2026-12-30-chat-25-readonly-audit-ci-hardening.md`.


## 2026-12-30 latest follow-up — Chat №25 audit hardening and base reconciliation

- PR #355 remains Draft/open/unmerged, and is mergeable. Current head: `5d8a10dbf42cdf3ffd97263f12d45175e95ebb40`; base main: `5b93c55f103a32f4c67309015a3cfea57dbc84c0`. Compare: 0 behind; integration branch ahead of main; merge base equals main.
- Main's two docs-only additions (Chat №22 report and original entry-check plan) were reconciled. The Chat №22 report now exists on the integration branch and its index link resolves. The original plan path matches main for clean merge; Chat №23 correction and `planned_tasks/gold-entry-check-hardening-2026-12-30.md` preserve the superseded status/current implementation evidence.
- The branch was synced with main by merge commit `5d8a10db...` (parents: prior integration HEAD `8d12dbd...` and main `5b93c55...`). This did not merge PR #355 and did not publish/deploy.
- GOLD entry-check safeguards in current source: signed Telegram initData required; verified Telegram user ID used for 1-per-10s user limiter; 3-per-10s shared per-Cloudflare-location limiter; missing token/bindings fail closed; 401/429 and Retry-After client handling; no upstream BingX calls after auth/rate-limit rejection. Cloudflare limits are approximate per location, not a strict global quota.
- GOLD JS/CSS query version is aligned at `gold-release-20261230-1`.
- Collector CI [#52726022780](https://github.com/danil0555/gold-bot/actions/runs/52726022780) SUCCESS on source checkpoint `3148ef63...`; audit workflow YAML/security contract, Worker/API, forecast/freshness, Telegram auth/outbox, D1 schema/store, Wrangler 4.36.0 dry-run and default-off checks passed.
- Mini App browser suite [#52725077188](https://github.com/danil0555/gold-bot/actions/runs/52725077188) SUCCESS on client source checkpoint `443a7a6...`; Chromium and mobile WebKit checks passed. No runtime source changed after that browser-tested checkpoint.
- External GET-only Collector smoke is intermittent: [#52724812988](https://github.com/danil0555/gold-bot/actions/runs/52724812988) SUCCESS with 311 forecasts, Paper Engine false and Telegram delivery secret configured; [#52725077238](https://github.com/danil0555/gold-bot/actions/runs/52725077238) later FAILED because `/api/forecasts` returned HTTP 503 `forecast_history_unavailable`. No deployment occurred between these runs; do not retry repeatedly. Active Worker/D1 provenance and intermittent read availability remain unverified.
- Read-only audit workflow is manual-only, main-only, requires explicit boolean confirmation default false, exact source SHA/ancestry, dedicated `CLOUDFLARE_READONLY_API_TOKEN`, four bounded GETs, pinned Wrangler 4.36.0 and fixed SELECT-only D1 metadata queries. Its contract test is integrated into Collector CI and audit preflight.
- The GitHub Environment `miniapp-worker-readonly-audit` required reviewers and its dedicated secret are not configured/verified. Do not dispatch the workflow or access Cloudflare until the user separately authorizes read-only access and the owner configures the environment/token.
- The inherited `gold-collector-deploy.yml` remains unsafe and must not be dispatched.
- No Cloudflare access, Worker deployment, D1 mutation, Pages publication, FadeHost activation, bot restart, Telegram subscription change, strategy/risk change or real exchange order occurred.

## Final Chat №25 follow-up — PR validation on main-sync merge

- Main-sync merge commit: `5d8a10dbf42cdf3ffd97263f12d45175e95ebb40`, parents are integration head `8d12dbd...` and main `5b93c55f...`. This is a branch sync, not a PR merge.
- PR #355 remains Draft/open/unmerged; main base is `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; compare is 243 ahead / 0 behind; GitHub reports mergeable=true. Subsequent commits update documentation/history only. Latest observed head at this update: `ed7818a1e9d7e8c88cc531d0dc4c32c9cab61e10`.
- Exact PR validation on merge commit `5d8a10db...`:
  - Worker safety #52726643647 SUCCESS.
  - Collector integration validation #52726643690 SUCCESS (includes audit contract test and full Collector suite).
  - External Collector GET-only smoke #52726643698 SUCCESS: `ok=true`, 311 forecasts, Paper Engine false, Telegram delivery secret configured; no D1 writes or subscription changes.
  - Mini App clean integration validation #52726643735 CANCELLED before browser dependency installation completed.
  - Python validation #52726643749 CANCELLED during deterministic addon/reliability/API stage; earlier compile/import and several feed/reconciliation tests had passed. Neither cancelled workflow is a pass.
- Earlier full Mini App browser suite #52725077188 SUCCESS on client checkpoint `443a7a6...`; no runtime code changed after that browser-tested checkpoint. Collector CI #52726022780 also remains SUCCESS on `3148ef63...`.
- External smoke #52725077238 previously failed with `forecast_history_unavailable` after #52724812988 succeeded. The new #52726643698 GET-only smoke succeeded; treat live availability as intermittent, not a stable guarantee. Do not repeat without a new reason.
- Audit workflow remains undispatched. Dedicated Cloudflare read-only token and GitHub Environment required reviewers remain unconfigured/unverified. No Cloudflare access, deployment, D1 mutation, Pages publication, FadeHost activation, bot runtime/DB, Telegram subscription, strategy/risk or exchange-order change.

## Final branch pointer — Chat №25

- Latest PR #355 head after documentation/history updates: `75344c341af2cc2064b2945848fda9609b246d1d`; base main `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- Branch compare from main-sync merge commit `5d8a10db...` to latest head contains only chat history, index and project/workbench documentation; no runtime/config changes.
- PR #355 remains Draft/open/unmerged. GitHub reports mergeable=true (mergeable_state may be unstable while checks are pending/cancelled). No merge or publication approval has been given.
- Exact merge-commit CI: Worker safety #52726643647 SUCCESS, Collector validation #52726643690 SUCCESS, external GET-only smoke #52726643698 SUCCESS (311 forecasts, Paper Engine off, no writes/subscription changes); browser #52726643735 CANCELLED and Python #52726643749 CANCELLED, not passes. Earlier browser suite #52725077188 SUCCESS on prior client source checkpoint.
- Cloudflare audit workflow remains undispatched. Dedicated read-only token and GitHub Environment reviewers are not configured/verified. No production mutation occurred.

## Chat №26 — staged deployment workflow design

- Confirmed repository is public; existing read-only audit workflow can fetch integration branch ancestry anonymously while checkout credentials remain unpersisted.
- Reconfirmed legacy .github/workflows/gold-collector-deploy.yml is unsafe: manual dispatch or a special push marker can run it; it checks out feature/gold-scalper-module, applies an incompatible migration chain and deploys stale Worker code. Do not dispatch.
- Current Worker config: gold-scalper-shadow-collector; D1 gold-scalper-research UUID 8f2c116c-6342-4e90-b34f-70d162207d00; migrations_dir=migrations; Cron every minute; rate limits 1/user/10s and 3/location/10s; Paper Engine false.
- Canonical migrations: 0001–0007 under miniapp/gold-collector/migrations. optional-paper-ledger/0001_paper_ledger.sql is separate and not in the default migration directory.
- Wrangler d1 migrations apply applies every pending migration in the configured directory. A future migration workflow must compare the remote journal to an exact reviewed migration manifest and fail closed on any unexpected pending file.
- Updated planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md with design-only stages: existing read-only audit; future migration-only workflow; future Worker-deploy-only workflow. Each future stage must be manual/main-only, bind to immutable source SHA, require false-by-default explicit confirmation, separate protected GitHub Environment and distinct least-privilege token. Migration manifest must include filenames and SHA-256 digests. Deploy requires confirmed post-migration journal and GET-only health/forecast checks.
- No executable migration/deploy workflow created. Legacy workflow unchanged. No Cloudflare access, audit dispatch, D1 mutation, Worker deploy, Pages publication, environment/secret change or bot runtime mutation.
- Chat №26 report: chat_history/2026-12-30-chat-26-staged-deployment-design.md. PR #355 remains Draft/open/unmerged.

## Chat №27 — Collector 503 diagnostics

- At exact PR HEAD `c0f10c74f47fbef816fb2a700d47b4f5f91d45c9`, Python validation #52728107957, Mini App clean integration/browser validation #52728107933, Worker safety #52728107950 and GOLD Collector integration #52728107943 all completed SUCCESS. External GET-only Collector smoke #52728107984 FAILED because `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable`; job logs confirm this is a live endpoint failure, not a browser/build failure.
- The `/api/forecasts` route performs three D1 reads against `gold_forecasts` and previously swallowed the underlying exception. Added bounded server-side diagnostic logging (error name + max 240-character message; no query values/user rows/secrets) while preserving the generic public 503 response. Added a regression test proving the endpoint remains fail-closed and internal error text is not returned publicly.
- Static schema review found a strong candidate cause for the live 503: the route selects/groups by `gold_forecasts.outcome_status`; migration 0004 creates `gold_forecasts` without that column, while migration 0006 adds it. If the remote D1 journal stops before 0006, the current endpoint will fail with a missing-column error. This remains a hypothesis until the authorized read-only audit inspects the remote journal/schema; the diagnostic code has not been deployed.

- Diagnostic source commit: `a56efc376de4a6995101725525a0e4a7fd28c8b6`; regression test commit: `9b28a6001964021d741116f3319d12d4beb99024`.
- New branch HEAD at report time: `9b28a6001964021d741116f3319d12d4beb99024`. Follow-up Mini App validation #52740973892 was pending, external smoke #52740973959 in progress, and Collector integration #52740973872 queued at report time; verify their final conclusions before claiming success.
- User deferred Cloudflare token/environment setup. No Cloudflare API access, read-only audit, D1 query/migration/write, Worker deploy, Pages publication, FadeHost change, Telegram subscription change, bot DB/runtime, strategy/risk or exchange-order mutation occurred. Legacy `gold-collector-deploy.yml` remains unsafe and must not be dispatched.

- Follow-up exact-source run #52740973872 (Collector integration) completed SUCCESS and includes the new D1-failure regression test. External smoke #52740973959 completed FAILURE again with the same HTTP 503; job log confirms the route still returns the generic `forecast_history_unavailable`. Mini App run #52740973892 completed SUCCESS: syntax, deterministic Worker/GOLD tests, Mini App and GOLD SCALPER Chromium + mobile WebKit, static artifact assembly and non-production artifact upload all passed (artifact 146,601 bytes; not Pages publication).
- PR #355 head subsequently advanced to documentation-only commit `b74bb6d3edde60e6293406824c1e9c94a9a3e57e` and remains Draft/open/unmerged, mergeable=true, mergeable_state=clean. The report/index updates after that are documentation-only.
- Detailed report: `chat_history/2026-12-30-chat-27-collector-503-diagnostics.md`.

## Chat №29 — TimesFM research plan and Collector 503 recheck

- PR #355 remains Draft/open/unmerged at head `fdac8e2f600ae0101ef960477c04a83527a03027`; synthetic merge candidate used by PR workflows was `c8a70c7c2d901086c3a93ce88cb30c7895753c3a`.
- PR-associated Python #52741642767, Mini App browser #52741642557, Worker safety #52741642561 and Collector integration #52741642682 completed SUCCESS. External GET-only smoke #52741642723 FAILED: live `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable`. The smoke log confirms the failing step and no POST/write attempt.
- Schema hypothesis remains: migration 0004 creates `gold_forecasts` without `outcome_status`; migration 0006 adds it; the endpoint selects/groups by this column. If remote D1 is before 0006, the 503 is explained. Remote journal/schema is unverified; do not apply migrations blindly.
- Added `planned_tasks/timesfm-shadow-forecast-experiment-plan-2026-12-31.md` (plan commit `a1a90624996ff3248003643edd1371d9c3933e9a`). TimesFM 2.5 is the first self-hosted research candidate; TimesFM 3.0 downloadable weights are non-commercial and must not be self-hosted for production/commercial use. Proposed inference is a separate Python service, shadow-only, based on clean historical GOLD 1m data and strict chronological walk-forward evaluation. No model weights, package, service or runtime integration added.
- No Cloudflare access/audit, D1 read/write/migration, Worker deploy, Pages publication, FadeHost change, Telegram subscription/delivery mutation, bot DB/runtime, strategy/risk or exchange-order change. Legacy deploy workflow remains unsafe.
- Detailed report: `chat_history/2026-12-31-chat-29-timesfm-research.md`.

## Chat №30 — GOLD historical artifact audit for TimesFM

- Starting integration branch HEAD: `d3a04267eae8406b35eca561e33e2541ca062c4c`; PR #355 remains Draft/open/unmerged.
- Repository tree contains no committed raw GOLD candle archive. The event-only GOLD context archive #17980710816 reports 487,734 source bars but stores 109,669 event records/context/overlapping MFE-MAE labels, not the underlying continuous OHLCV; it must not be fed to TimesFM as consecutive bars.
- Second full artifact sweep found raw 360-day GOLD 1m LAST_PRICE OHLCV: artifact `gold-extended-m1-history` #17868128907, successful read-only run #51836199617, branch `research/gold-opportunity-discovery-20261225`, SHA `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`. Artifact ZIP SHA-256 `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`; expires 2027-01-01 19:38:10 UTC.
- Contract `NCCOGOLD2USD-USDT` / `GOLD(XAU)-USDT`, status 1. Range 2025-12-30 19:26 UTC to 2026-12-25 19:25 UTC; 487,734 unique closed rows, 360 pages, 9 empty pages, zero invalid rows, aligned and strictly increasing. Calendar coverage 94.0845%; 51 gaps / 52 segments. Longest contiguous segment: 424,581 rows, 2026-03-05 23:05 UTC to 2026-12-25 19:25 UTC (~295 days). All gaps occur before 2026-03-05; investigate schedule/history discontinuity, do not interpolate.
- Independent overlapping validation: 30d artifact #17864067951 (43,200 1m rows), 7d #17755777905 (10,080 rows) and 28d last-price series #17787468816 (40,320 rows) match the 360d archive exactly across all overlapping OHLCV rows. 28d artifact also includes 40,320 mark-price rows. 30d file includes 5m/15m/1h series. Historical OHLCV has no Bid/Ask, depth, fills, fees or slippage.
- Preliminary forecast baselines on longest contiguous segment, chronological 80/20 split (holdout 2026-10-27 20:09 UTC to 2026-12-25 19:25 UTC), non-overlapping forecast origins: last-value MAE/RMSE 5m 5.2495/8.5166 bps, 10m 7.4403/11.8459 bps; 5m drift extrapolation 5m 7.6045/12.0708 bps, 10m 13.3603/20.9982 bps. These are forecast-error baselines only, not trading results.
- Conclusion: sufficient raw historical data exists for an offline TimesFM 2.5 experiment using the longest uninterrupted segment. Earlier segmented history needs explicit gap-aware handling. Offline research does not depend on live Collector health; the existing Collector 503 remains a separate blocker for live integration. No workflow dispatch, public backfill, Cloudflare/D1 access, model integration, deployment or trading mutation occurred.
- Updated TimesFM plan with artifact provenance, gap analysis and baseline metrics; commits `31fe89b6911342c7128fdddd31139f1e936624c9` and `1a4d3c433322f2f6a9874d5024490f5e37af087c`. Chat №30 report: `chat_history/2026-12-31-chat-30-gold-data-artifact-audit.md`.
