# Multi-market GOLD SCALPER Mini App integration — 2026-12-27

## Decision

Stop expanding market-data collection and reuse the already-available 90-day M1 archive plus the existing public BingX market proxy. Integrate SOL and SUI into the existing GOLD SCALPER interface as observation markets; keep ETH as a control and GOLD as the existing control.

## Cloudflare boundary

The user confirmed that the Cloudflare Worker `gold-scalper-shadow-collector` Production branch is `feature/gold-scalper-module`. The Mini App integration is isolated on `feature/gold-multiasset-miniapp-ui-20261227`, with PR #347 targeting only `research/telegram-mini-app`. No commit was made to the Cloudflare Production branch. No Worker deployment, Pages publication, D1 access/migration/write, secret change, Cron change, Telegram change, FadeHost change, Paper Engine activation, or real order was performed.

The Gold page's `gold-api` points to the existing `gold-bot-miniapp-market-proxy`. Its source already exposes read-only `/api/v1/klines` and `/api/v1/depth` routes with a fixed 14-symbol allowlist including SOL, SUI and ETH. No new data collector or Worker route is required for this UI increment.

## Implemented

- Added market selector: GOLD (control), SOL (candidate), SUI (candidate), ETH (control).
- GOLD continues to use its separately verified `/api/v1/gold/*` routes.
- Crypto markets use existing public `/api/v1/klines` and `/api/v1/depth` routes.
- Crypto Bid/Ask is explicitly labelled as a public order-book snapshot, not an executable fill; stale snapshots older than 10 seconds are rejected.
- GOLD local/server forecast history, Telegram alert controls, model-bias card and virtual ledger remain GOLD-only. Crypto has no transferred GOLD forecasts.
- Added request-generation guards to contract selection, candles, depth and quotes. Responses from a previously selected market cannot overwrite the currently selected market after rapid switching.
- Added a shared, pure M1 movement-event detector to the read-only Mini App. Research collector now re-exports the same module to avoid divergent detector implementations.
- Added a separate observation-only event panel for pre-breakout compression, impulse expansion, range breakout and failed-breakout reversal. It uses only closed M1 bars, past-only baselines, independent LONG/SHORT events and the latest contiguous data segment. Missing minutes are not filled; volume is diagnostic and never a hard event filter.
- The event panel is not a forecast, trade entry, probability estimate or trade-approval filter. It is labelled as observation only.
- Static Pages artifact explicitly includes `movement-detector.mjs`; no collector/Worker source is copied into the artifact.
- Added static integration and synthetic detector tests plus Chromium/mobile WebKit browser tests for market switching, delayed SOL→SUI response races, LONG/SHORT event display and GOLD-only feature isolation.
- Corrected root browser smoke test MIME handling for `.mjs` and isolated CSS fullscreen testing from the browser's native fullscreen top layer.

## Validation

- PR #347: https://github.com/danil0555/gold-bot/pull/347
- Branch: `feature/gold-multiasset-miniapp-ui-20261227`
- Latest code head at this update: `2648dc9208a2e5ab63319c60082c819f4b74b42f`.
- Mini App prototype validation runs #52084567686 and #52084570835: SUCCESS. Chromium and mobile WebKit passed the dedicated multi-market browser smoke and the root Mini App browser smoke.
- Mini App read-only API/security validation run #52084570938: SUCCESS.
- Static Pages artifact build run #52084570836: SUCCESS. Artifact assembly passed; publication was SKIPPED. This is not a Pages deployment.
- GOLD shadow collector validation run #52084570840: SUCCESS.
- The previous static validation failure was a stale assertion expecting the older static asset copy list. It was corrected to explicitly verify `forecast-stream.js`, `movement-detector.mjs`, and the other runtime modules. The latest GitHub Actions validations are green.
- Separate Cloudflare GitHub App check `Workers Builds: gold-scalper-shadow-collector` failed (check run #161049043318; build ID `15c94432-4c4d-4f6b-b442-b472b574fe5b`). Its check output exposes no failure reason, only a Cloudflare dashboard link: https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/services/view/gold-scalper-shadow-collector/production/builds/15c94432-4c4d-4f6b-b442-b472b574fe5b. This PR does not modify Worker source. User-confirmed Production branch is `feature/gold-scalper-module`, while this PR head is `feature/gold-multiasset-miniapp-ui-20261227`; the failed external build is not evidence of a successful production deployment. Root cause remains unverified.
- PR #347 remains Draft and unmerged. No Pages publication, Worker deployment, D1 access/migration/write, secret change, Cron change, Telegram change, FadeHost change, Paper Engine activation, or real order was performed.

## Remaining work

1. Finish exact-head CI and diagnose any browser-suite failure.
2. Add/verify an end-to-end browser test for the GOLD subpage market selector and its mocked public endpoints.
3. Only after tests pass, request a separate explicit decision for merging/publishing. PR #347 is Draft and unmerged; the live Mini App has not changed.
