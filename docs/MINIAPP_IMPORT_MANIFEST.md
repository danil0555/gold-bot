# Mini App clean import manifest

**Target branch:** `integration/miniapp-clean-main-20261230`  
**Base:** `main` at `2016119cde006a1c92afed1d93270e7edcd1cc63`  
**Source:** `research/telegram-mini-app` at reviewed checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`  
**Policy:** selective file import only; no source-branch merge or cherry-pick of its full history.

## Imported files

### Top-level shell
- `miniapp/index.html`
- `miniapp/styles.css`
- `miniapp/app.js`
- `miniapp/trade-ws.js`
- `miniapp/browser-smoke.mjs`
- `miniapp/session_open_event_study.json`
- `miniapp/preview/index.html`

### GOLD SCALPER module
- `miniapp/gold/index.html`
- `miniapp/gold/gold.css`
- `miniapp/gold/gold.js`
- `miniapp/gold/engine.js` + `engine.test.mjs`
- `miniapp/gold/forecast-stream.js` + `forecast-stream.test.mjs`
- `miniapp/gold/movement-detector.mjs`
- `miniapp/gold/multi-market-browser-smoke.mjs`
- `miniapp/gold/multi-market.test.mjs`
- `miniapp/gold/paper-performance.js` + `paper-performance.test.mjs`
- `miniapp/gold/position-monitor.js`
- `miniapp/gold/position-monitor-ui.js`
- `miniapp/gold/position-monitor.test.mjs`

### Cloudflare Worker
- `miniapp/worker/README.md`
- `miniapp/worker/live-gold-smoke.mjs`
- `miniapp/worker/src/index.js`
- `miniapp/worker/test.mjs`
- `miniapp/worker/wrangler.toml`

### New integration docs and CI
- `docs/AI_WORKBENCH.md`
- `docs/PROJECT_MAP.md`
- `docs/PROJECT_STATE.md`
- `docs/MINIAPP_IMPORT_MANIFEST.md`
- `miniapp/README.md`
- `miniapp/DEPLOYMENT.md`
- `.github/workflows/miniapp-integration-validation.yml`

## Deliberately preserved from main

The following existing files were not overwritten because their main-branch versions differ from the research branch:
- `miniapp/gold/paper-ledger.js`
- `miniapp/gold/paper-ledger.test.mjs`
- `miniapp/gold/scenario-engine.js`
- `miniapp/gold/scenario-engine.test.mjs`

The existing `miniapp/gold-collector/` subtree was preserved and not replaced. Important: on this clean integration branch that subtree is only a partial archive of audit documents/research scripts; it does not contain the deployable collector `src/index.js`, `wrangler.toml` or D1 migrations. The historical deployment workflow checks out `feature/gold-scalper-module`.

## Findings that influenced the import

1. Main already contained a partial `miniapp/` tree for GOLD paper/scenario modules and the GOLD Collector. The statement “main has no Mini App” is incorrect; only the top-level Telegram shell and Worker were absent.
2. The research branch is divergent (compare at audit: 1,658 ahead / 289 behind). Its history must not be merged wholesale.
3. The source branch Pages workflow copied `index.html`, `styles.css`, and `app.js` but the imported HTML also references `trade-ws.js`. The new non-production artifact assembly includes `trade-ws.js` and asserts it exists, preventing a missing-script artifact.
4. The source branch validation workflow has dependencies on several other deployment workflows and documents. Rather than copying those assumptions into the clean branch, a separate read-only integration validation workflow was authored.
5. The Pages publication and Worker deployment workflows were intentionally not imported. This branch builds and uploads a short-lived non-production CI artifact only.
6. The research branch Wrangler config included `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app`. The clean integration config deliberately omits this value so a public market-proxy deployment cannot silently activate protected personal-signal forwarding. CI asserts that the variable remains absent by default.
6. The research branch's `miniapp/worker/wrangler.toml` contained `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app`. That value is deliberately omitted from the clean integration config: a public market-proxy deployment must not silently activate the personal-signal forwarding destination. The protected Worker route therefore fails closed until a separately approved origin is configured.
6. The research branch's `miniapp/worker/wrangler.toml` contained `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app`. That value is deliberately omitted from the clean integration config: a public market-proxy deployment must not silently activate the personal-signal forwarding destination. The protected Worker route therefore fails closed until a separately approved origin is configured.

## GOLD Paper API dependency

- The clean branch's `miniapp/gold-collector/` folder is a partial research archive only; deployable Worker source, full modules, D1 migrations and Wrangler config remain on the research branch.
- GET-only live smoke [#52648351112](https://github.com/danil0555/gold-bot/actions/runs/52648351112) SUCCESS on `d11cf68287bbb37c099943d548dd982e64bbfb7a`: `/health` and `/api/forecasts` responded, 311 forecast rows were reported, and Paper Engine was disabled. The health response reported Telegram delivery configuration, but no user subscription or actual delivery was tested. No POST or D1 write occurred.
- The service was reachable at test time, but active Worker version, Cron continuity, D1 integrity and source provenance remain unverified. Source reproducibility is tracked in `planned_tasks/miniapp-gold-paper-api-source-reproducibility-2026-12-30.md`.

## Validation state

- Initial integration validation: [#52645681438](https://github.com/danil0555/gold-bot/actions/runs/52645681438) SUCCESS on `57749f12f971fe88ab5ed326687bdf92c1b8b10f`.
- Expanded static-reference validation: [#52646599500](https://github.com/danil0555/gold-bot/actions/runs/52646599500) SUCCESS on `10f8c1ffae6a34893b63617f5f331e9888a8a19f`; passed Worker/GOLD tests, Mini App and GOLD browser smoke in Chromium/mobile WebKit, HTML/JS-module/CSS local-reference checks and artifact upload.
- After removing the personal API origin from Wrangler config, targeted Worker safety validation [#52647690941](https://github.com/danil0555/gold-bot/actions/runs/52647690941) SUCCESS on `1722a8a65f981db27e46fca863da3eb57a6f1be2`. It passed Worker syntax/tests and asserted that `FADEHOST_API_ORIGIN` is absent.
- A full browser suite rerun after the Wrangler-only change (#52646954201) was cancelled during Playwright installation/browser testing; do not claim that rerun succeeded. The prior full suite remains green on `10f8c1f`, and the targeted Worker safety check is green on the origin-omitted config.
- Artifact `miniapp-clean-integration-preview`: 146,344 bytes from #52646599500. This is a CI artifact, not a Pages deployment.
- Production Pages, Worker, FadeHost, bot runtime, DB and trading behavior were not changed.
