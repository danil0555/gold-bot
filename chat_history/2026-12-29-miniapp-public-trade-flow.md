# Mini App public trade-flow checkpoint — 2026-12-29

## Context restored
- Continued the unified Mini App, not the separate GOLD SCALPER shadow engine and not the production Telegram bot.
- Base branch: `research/telegram-mini-app`, base SHA at PR creation: `c26e881b9e0f83fb8bf9415717909d743a03de26`.
- Isolated branch: `feature/miniapp-trade-flow-20261229`.
- Draft PR #351: https://github.com/danil0555/gold-bot/pull/351.
- Code head at PR creation: `6dd2d068fb43ea2fce4e5b938a28c8a9c6f90b5f`.

## Delivered
- Added allowlisted GET `/api/v1/trades` to `miniapp/worker/src/index.js`, using public BingX `GET /openApi/swap/v2/quote/trades`.
- Current response contract is `fillId`, `price`, `qty`, `quoteQty`, `time`, `isBuyerMaker`. The Worker requires a non-empty `fillId`, finite positive price/quantity/notional, positive millisecond timestamp and boolean maker flag. It deliberately does not rely on the older `id` / `buyerMaker` field names.
- Taker-side mapping: `isBuyerMaker=true` => aggressive SELL; `false` => aggressive BUY.
- Limit is restricted to 50/100/250/500; response is sorted by exchange timestamp and bounded locally because BingX may not enforce the requested count. Existing 10-second edge cache is reused.
- Added a Mini App panel showing recent aggressive buy/sell turnover in USDT, difference, last returned trade rows and freshness. Polls every 15 seconds only while the Flow tab is active and WebView visible.
- Latest exchange trade older than 60 seconds is rejected in the UI. Invalid or stale data is shown as unavailable, never as zero or a synthetic quote.
- Market switch clears the previous market's flow panel before requesting the new symbol.
- Added browser/Worker regression coverage, including cache reuse, schema validation, invalid rows, allowlist/limit checks, GET-only guard and hidden-state polling.
- Bumped app.js and styles.css cache-busting versions.

## Changed files
- `miniapp/worker/src/index.js`
- `miniapp/worker/test.mjs`
- `miniapp/worker/README.md`
- `miniapp/index.html`
- `miniapp/app.js`
- `miniapp/styles.css`
- `miniapp/browser-smoke.mjs`

## Validation evidence
- Mini App prototype validation run #52413088380 SUCCESS on exact code head `6dd2d068fb43ea2fce4e5b938a28c8a9c6f90b5f` (rerun attempt 2 after one transient timeout in the unrelated GOLD multi-market smoke). Final rerun passed GOLD Chromium/WebKit, Mini App Chromium/WebKit, frontend/Worker syntax, live existing read-only market proxy smoke, static/API/security checks and isolated Render preview build/shutdown.
- Dedicated read-only API validation run #52413050215 SUCCESS on Worker component head `905777105ead58afc3c9a8ba52c4b5a830c8ffeb`. The Worker source and test files are unchanged after that component run.
- Draft PR #351 opened against `research/telegram-mini-app`. PR-event exact-head Worker and Mini App validation are expected to run against the PR head; record their outcomes after completion.
- No Pages production publication and no Cloudflare Worker deployment were performed.

## Limitations
- This is REST polling of a bounded recent-record window, not a complete trade history or full-market CVD. No persistent tape or deduplication across polls.
- No WebSocket sequencing, coverage model, OI/funding/basis, liquidations, prediction or trade signal is added.
- No production Worker deployment, Pages publication, D1 read/write/migration, secrets change, private BingX account API, Telegram activation, FadeHost/main.py change, Paper Engine activation or real orders.

## Next steps
1. Wait for PR #351 exact-head Mini App and read-only API workflows; inspect failures and fix only evidence-backed issues.
2. Keep PR #351 Draft and unmerged. Do not deploy Worker or publish Pages without separate explicit approval.
3. After the REST flow is reviewed, continue the roadmap's next market-data layer (selected-symbol WebSocket only after protocol/gap/reconnect validation, or OI/funding with provenance); do not label REST snapshots as streaming CVD.


## PR exact-head validation follow-up — 2026-12-29
- PR #351 exact head `d6cb749aff0debf384211f0853b444bb6196636b` passed Mini App prototype validation #52413694195 SUCCESS. GOLD and Mini App Chromium/mobile WebKit, syntax, static/API/security checks and isolated Render preview build/shutdown all passed.
- Dedicated read-only Worker/API validation #52413694180 SUCCESS on the same PR head.
- Static GOLD preview workflow #52413694256: artifact build SUCCESS; publish job SKIPPED. No Pages publication occurred.
- PR remains Draft/open/unmerged. The following archive commit updates only project notes and does not change application or Worker code; the PR workflows will validate the new exact head.


## Delayed market-switch regression — 2026-12-29
- Added a browser fixture that delays the old SOL trade response and separately delays the new BTC response. The test verifies the SOL snapshot is not rendered during the pending BTC refresh and that the final panel is BTC.
- Exact application-code head `d355e1b6d9fff47d101f2a74c7eb51dd44e7c128`: Mini App prototype validation #52414358210 SUCCESS. GOLD and Mini App Chromium/mobile WebKit, the delayed trade-flow race regression, JavaScript syntax, live existing read-only proxy smoke, static/API/security checks and isolated Render preview build/shutdown all passed.
- Worker source/tests remain unchanged since exact current PR-head read-only API validation #52414058767 SUCCESS on `259c9cc024091f9ba1263bb2872d947c0ac92cf6`.
- PR #351 remains Draft/open/unmerged. The following archive commits are documentation-only; no frontend or Worker implementation changes are made after the passing code/component heads.


## Next-slice protocol research — 2026-12-29
- Verified the official BingX USDT-M public trade WebSocket protocol and wrote a separate implementation design with acceptance tests: `planned_tasks/miniapp-orderflow-websocket-design-2026-12-29.md`.
- Key constraints: GZIP binary frames, Ping/Pong, one selected-symbol `@trade` topic, exact string trade IDs, millisecond timestamps, maker flag side mapping, and approximate WS notional `p × q` (distinct from REST `quoteQty`).
- Design includes visible-tab lifecycle, one socket/one topic, epoch invalidation, bounded dedupe, reconnect backoff/jitter, and fail-closed REST fallback. No WebSocket implementation or deployment was made.
