# Mini App clean import manifest

**Target branch:** `integration/miniapp-clean-main-20261230`  
**Base:** `main` at `2016119cde006a1c92afed1d93270e7edcd1cc63`  
**Primary source:** `research/telegram-mini-app` at reviewed checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`  
**Policy:** selective file import only; no source-branch merge or cherry-pick of its full history.

## Imported application files

### Telegram Mini App shell
- `miniapp/index.html`, `styles.css`, `app.js`, `trade-ws.js`
- `miniapp/browser-smoke.mjs`, `session_open_event_study.json`, `preview/index.html`

### GOLD SCALPER client
- `miniapp/gold/index.html`, `gold.css`, `gold.js`
- Engine, forecast stream, movement detector, multi-market, paper-performance and position-monitor modules and tests.

### Public market Worker
- `miniapp/worker/src/index.js`, tests, Wrangler config, README and read-only smoke script.
- The clean config intentionally omits `FADEHOST_API_ORIGIN`; personal-signal forwarding fails closed until separately approved.

### GOLD shadow collector Worker
- Runtime: `miniapp/gold-collector/src/index.js`, `paper-cycle.js`, `paper-store.js`, `telegram-alerts.js`, `execution-freshness.js`.
- Supporting modules: `forecast-outcomes.mjs`, `manual-entry-freshness.mjs`.
- D1 migrations: `0001_init.sql` through `0007_order_book_depth_history.sql`.
- Wrangler: default runtime config plus the three migration-only configs.
- Tests: current Worker test, forecast/paper-cycle tests, Telegram auth/outbox tests, freshness tests, D1 schema/provenance tests and `test-miniapp-api-contract.mjs`.
- `GOLD_PAPER_ENGINE_ENABLED=false` remains the checked-in default. `GOLD_TELEGRAM_BOT_TOKEN` is a runtime secret and is not committed.
- The new collector validation workflow has no Cloudflare credentials, D1 migration commands or deployment steps.

## Deliberately preserved from main

- `miniapp/gold/paper-ledger.js`, its test, `scenario-engine.js` and its test were not overwritten.
- Main's unique GOLD Collector audit reports and research artifacts were preserved.
- Main's orphaned older collector tests were copied to `miniapp/gold-collector/archive/`; the canonical `test.mjs` and `test-execution-freshness.mjs` now match the imported runtime checkpoint.
- No research branch history, Pages publication workflow or Worker deployment workflow was merged wholesale.

## Findings and integration corrections

1. Main already contained a partial `miniapp/` tree; the statement “main has no Mini App” is incorrect.
2. The research branch was divergent (audit: 1,658 ahead / 289 behind). Its full history was not merged.
3. The old Pages artifact copy list omitted `trade-ws.js`, although the HTML references it. The clean non-production artifact assembly includes and asserts the file.
4. The research branch Wrangler config contained `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app`. The clean market Worker config omits it, preventing a public market proxy deploy from silently configuring personal-signal forwarding.
5. The GOLD page depends on two backends. Its `gold-paper-api` calls `GET /api/forecasts`, `POST /api/entry-check`, and POST Telegram subscribe/unsubscribe routes. The matching collector source was imported after the first clean import omitted it. `test-miniapp-api-contract.mjs` now checks the client/server route and method contract.
6. The existing main deployment workflow still checks out `feature/gold-scalper-module`, not this clean branch. Do not trigger it as part of this integration; align it only after review and separate approval.

## Live dependency evidence

- Read-only smoke step in [run #52648351112](https://github.com/danil0555/gold-bot/actions/runs/52648351112) completed successfully on SHA `d11cf68287bbb37c099943d548dd982e64bbfb7a`, but the overall workflow was cancelled. A later complete run [#52649166545](https://github.com/danil0555/gold-bot/actions/runs/52649166545) **SUCCESS** on PR head `fe9f048101206465cfbe75a5b862d19d5803e18e`: `/health` and `/api/forecasts` responded, 311 forecasts were reported, Paper Engine was disabled, and `telegram_delivery_configured=true`.
- Both smokes were GET-only. They did not test POST routes, change subscriptions or write to D1; the health flag proves token configuration presence, not a user subscription or message delivery.
- The smoke was GET-only. It did not issue POST requests, alter subscriptions, write to D1, or prove Telegram delivery.
- Active Worker version, Cron continuity and full remote D1 integrity remain unverified.

## Validation state

- Full Mini App integration CI [#52646599500](https://github.com/danil0555/gold-bot/actions/runs/52646599500) SUCCESS on `10f8c1ffae6a34893b63617f5f331e9888a8a19f`; this predates the later collector runtime import.
- Targeted market Worker safety CI [#52647690941](https://github.com/danil0555/gold-bot/actions/runs/52647690941) SUCCESS on `1722a8a65f981db27e46fca863da3eb57a6f1be2`; confirms `FADEHOST_API_ORIGIN` remains absent.
- Collector validation [#52649166409](https://github.com/danil0555/gold-bot/actions/runs/52649166409) SUCCESS on exact SHA `fe9f048101206465cfbe75a5b862d19d5803e18e`. All steps passed: Worker syntax, Mini App/server route contract, capture provenance, forecast/paper-cycle/freshness, Telegram signed-initData/outbox (13/13), D1 paper-store/schema/provenance, migrations and default-off safety.
- The first Collector validation attempt #52648785688 was cancelled; its rerun exposed a missing optional paper-ledger schema fixture. The fixture was imported under `optional-paper-ledger/` (outside active Wrangler migrations), after which #52649166409 passed.
- Full Mini App integration CI #52646599500 remains green on `10f8c1f` but predates the later Collector import. The later exact-head Collector workflow covers the Collector source; the combined full browser suite has not yet been rerun on the latest Collector-import HEAD.
- The 146,344-byte `miniapp-clean-integration-preview` artifact from #52646599500 is a CI artifact, not a Pages deployment.

## Production boundary

No Pages publication, Worker deployment, FadeHost environment change, listener activation, process restart, D1 migration/write, production bot change, real order or trading-strategy/risk change was performed by this integration.
