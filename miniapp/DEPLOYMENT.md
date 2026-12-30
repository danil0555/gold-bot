# Mini App integration and release status

## Current source state
- The clean integration branch is based on `main` and imports the top-level Mini App shell from `research/telegram-mini-app`.
- Existing `miniapp/gold/paper-ledger.js`, `paper-ledger.test.mjs`, `scenario-engine.js`, and `scenario-engine.test.mjs` from main were intentionally preserved because their source differs from the research branch.
- The imported shell includes the root HTML/CSS/JS, selected-symbol public trade WebSocket, GOLD UI/runtime modules, deterministic tests and Cloudflare Worker source.
- The pre-existing `miniapp/gold-collector/` directory on main is a partial research archive, not the deployable Collector service. Worker source, full modules, D1 migrations and Wrangler config remain on the research branch and are not included here.
- The GOLD UI has an external `gold-paper-api` dependency. GET-only smoke #52648351112 passed on 2026-12-30: `/health` and `/api/forecasts` responded, 311 forecasts were reported, and Paper Engine was disabled. The health response reported Telegram delivery configuration, but this does not prove a user subscription or actual delivery. The smoke did not issue POST requests or write to D1.
- Source reproducibility and safe import remain open: `planned_tasks/miniapp-gold-paper-api-source-reproducibility-2026-12-30.md`.
- Source branch and file provenance are recorded in `docs/PROJECT_STATE.md` and the session report.

## Publication status
- This branch has not published GitHub Pages and has not deployed the Cloudflare Worker.
- No Pages deployment workflow is installed on this integration branch yet. The initial workflow is validation/build only.
- The static artifact must be assembled from an explicit allowlist. It must not include `miniapp/worker/`, `miniapp/gold-collector/`, tests, research files, credentials, database files or environment files.
- Worker deployment is a separate workflow and is not authorized by a Pages publication approval.
- A green CI run or uploaded artifact is not a production release.

## Protected personal signals
- Client feature gate: `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`, default false.
- FadeHost API listener: `ENABLE_SIGNAL_API=false` by default.
- Worker protected route forwards only to a fixed HTTPS `FADEHOST_API_ORIGIN`; it does not authenticate Telegram users.
- FadeHost must validate Telegram WebApp `initData` server-side and scope rows to confirmed recipient deliveries.
- Keep the client flag off, Worker origin unconfigured and FadeHost listener disabled until separate user approval and completed port/runtime/resource/rollback preflight.
- Do not use personal signal data as account PnL or verified TP/SL outcomes. Legacy outcomes remain `NOT_TRACKED`.

## Release checklist — future, not executed
1. Review exact integration diff against current main and ensure existing GOLD/Collector code remains intact.
2. Run exact-head browser, Worker, unit and static artifact validation.
3. Review the allowlisted artifact file-by-file and verify excluded directories.
4. Obtain explicit approval for Pages publication of this exact build.
5. Publish Pages only through a manual, confirmation-gated workflow; verify the deployed URL independently.
6. Treat Worker deployment as a separate approval and action. Before any deployment, inspect the current Worker version/config and verify its intended route set.
7. For personal signals, separately preflight FadeHost port exposure, injected `PORT`, memory headroom, listener startup failure behavior, authenticated Worker-to-FadeHost request, Telegram polling health and rollback. Do not restart or redeploy FadeHost without explicit approval.
8. Verify actual Telegram WebView on a device separately; CI cannot establish this.

## Rollback principles
- Static Pages rollback: republish the last known approved artifact from its recorded SHA; do not assume reverting Git alone changes the deployed site.
- Worker rollback: restore the last known approved Worker version/config through its provider workflow; verify the actual active version and public health route.
- FadeHost rollback: restore the exact previous environment values and runtime release only after preserving the current state; never modify the production DB as a rollback shortcut.
