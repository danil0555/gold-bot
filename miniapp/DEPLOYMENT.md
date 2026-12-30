# Mini App integration and release status

## Current source state
- The clean integration branch is based directly on `main`; it does not merge the divergent research-branch history.
- The top-level Mini App shell, public trade WebSocket, GOLD UI/runtime, market Worker, and required deterministic tests were selectively imported from the reviewed research checkpoint.
- Existing main-branch `miniapp/gold/paper-ledger.js`, `paper-ledger.test.mjs`, `scenario-engine.js`, and `scenario-engine.test.mjs` were preserved because their source differs from the research branch.
- The Collector runtime, supporting modules, D1 migrations 0001–0007, Wrangler config and tests were subsequently imported from the reviewed research checkpoint. Existing audit/research files and non-overlapping tests were preserved; orphaned tests for an older absent collector were moved to `miniapp/gold-collector/archive/`.
- Collector config keeps `GOLD_PAPER_ENGINE_ENABLED=false`. The optional paper-ledger schema fixture is under `optional-paper-ledger/`, outside the active Wrangler `migrations/` directory; it is used for isolated local tests and has not been applied to remote D1.
- The market Worker's `wrangler.toml` deliberately omits `FADEHOST_API_ORIGIN`; personal signal forwarding fails closed until separately approved. The Collector's D1 binding is separate from main bot SQLite.

## External GOLD Collector observation
- GET-only smoke #52648351112 passed on 2026-12-30: `/health` and `/api/forecasts` responded, 311 forecast rows were reported, and Paper Engine was disabled.
- The health endpoint reported `telegram_delivery_configured=true`; this only indicates a token is configured, not a user subscription or actual message delivery.
- No POST requests, D1 writes, Telegram subscription changes or paper execution occurred during the smoke.
- Active deployed Worker version, remote D1 migration state/integrity, Cron continuity, entry-check POST behavior and real Telegram delivery remain unverified.

## Publication status
- This branch has not published GitHub Pages and has not deployed either Cloudflare Worker.
- No new Pages or Collector deployment workflow was imported. The repository still inherits a legacy main-branch Collector deployment workflow that checks out `feature/gold-scalper-module`, not this clean branch. Do not dispatch it; it must be reviewed and aligned only after separate approval. The new workflows in this branch are validation/build/smoke only and do not contain Cloudflare credentials, `wrangler deploy`, D1 migration commands or provider mutation steps.
- The static Pages artifact must be assembled from an explicit allowlist. It must not include `miniapp/worker/`, `miniapp/gold-collector/`, tests, research files, credentials, database files or environment files.
- A green CI run or uploaded artifact is not a production release.

## Protected personal signals
- Client feature gate: `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`, default false.
- FadeHost API listener: `ENABLE_SIGNAL_API=false` by default.
- Market Worker protected route forwards only to a fixed HTTPS `FADEHOST_API_ORIGIN`; that variable is intentionally absent from the clean branch config.
- FadeHost must validate Telegram WebApp `initData` server-side and scope rows to confirmed recipient deliveries.
- Keep the client flag off, Worker origin unconfigured and FadeHost listener disabled until separate user approval and completed port/runtime/resource/rollback preflight.
- Do not use personal signal data as account PnL or verified TP/SL outcomes. Legacy outcomes remain `NOT_TRACKED`.

## Release checklist — future, not executed
1. Review exact integration diff against current main and ensure existing GOLD/Collector code remains intact.
2. Run exact-head Mini App, Collector, Worker, unit, browser and static artifact validation.
3. Review the allowlisted artifact file-by-file and verify excluded directories.
4. Obtain explicit approval for Pages publication of this exact build.
5. Publish Pages only through a manual, confirmation-gated workflow; verify the deployed URL independently.
6. Treat market Worker and Collector deployment as separate approvals/actions. Before any deployment, inspect the active provider version/config, D1 bindings, migrations and intended route set.
7. For personal signals, separately preflight FadeHost port exposure, injected `PORT`, memory headroom, listener startup failure behavior, authenticated Worker-to-FadeHost request, Telegram polling health and rollback. Do not restart or redeploy FadeHost without explicit approval.
8. Verify actual Telegram WebView on a device separately; CI cannot establish this.

## Rollback principles
- Static Pages rollback: republish the last known approved artifact from its recorded SHA; do not assume reverting Git alone changes the deployed site.
- Worker rollback: restore the last known approved Worker version/config through its provider workflow; verify the actual active version and public health route.
- D1 rollback: never apply an ad-hoc destructive rollback. Inspect applied migration history and take an approved backup before any schema change.
- FadeHost rollback: restore the exact previous environment values and runtime release only after preserving the current state; never modify the production DB as a rollback shortcut.
