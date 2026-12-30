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

The complete existing `miniapp/gold-collector/` subtree was preserved. It was not replaced with the research branch version.

## Findings that influenced the import

1. Main already contained a partial `miniapp/` tree for GOLD paper/scenario modules and the GOLD Collector. The statement “main has no Mini App” is incorrect; only the top-level Telegram shell and Worker were absent.
2. The research branch is divergent (compare at audit: 1,658 ahead / 289 behind). Its history must not be merged wholesale.
3. The source branch Pages workflow copied `index.html`, `styles.css`, and `app.js` but the imported HTML also references `trade-ws.js`. The new non-production artifact assembly includes `trade-ws.js` and asserts it exists, preventing a missing-script artifact.
4. The source branch validation workflow has dependencies on several other deployment workflows and documents. Rather than copying those assumptions into the clean branch, a separate read-only integration validation workflow was authored.
5. The Pages publication and Worker deployment workflows were intentionally not imported. This branch builds and uploads a short-lived non-production CI artifact only.
6. The research branch's `miniapp/worker/wrangler.toml` contained `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app`. That value is deliberately omitted from the clean integration config: a public market-proxy deployment must not silently activate the personal-signal forwarding destination. The protected Worker route therefore fails closed until a separately approved origin is configured.

## Validation state

- Workflow: [#52645255928](https://github.com/danil0555/gold-bot/actions/runs/52645255928)
- Trigger SHA: `7c2502ebe769ae3d862600ee1d35589ec54a76c7`
- Status at manifest creation: running; do not report success until all jobs/steps finish.
- Production Pages, Worker, FadeHost, bot runtime, DB and trading behavior were not changed.
