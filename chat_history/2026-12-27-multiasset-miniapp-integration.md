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
- Latest code head at this update: `b0a2a66ba353c23ced2c1756e324a58a90ace9bd`.
- Previous exact-head validation runs #52084777042 (prototype), #52084776961 (API/security), #52084776979 (static artifact build), and #52084777017 (GOLD shadow collector) all completed successfully on `0ee8e7943dd12fea014034b1e13171ebe274301d`. Chromium and mobile WebKit passed both the dedicated GOLD multi-market smoke and the existing root Mini App browser suite. The static artifact build passed; its `publish` job was SKIPPED.
- Added synthetic regression coverage for all four detector families: pre-breakout compression, impulse expansion, range breakout, and failed-breakout reversal in both directions, plus zero-volume diagnostic handling and fail-closed behavior on M1 gaps. This update is commit `b0a2a66ba353c23ced2c1756e324a58a90ace9bd`; exact-head CI for this final test-only update is running.
- The separate Cloudflare GitHub App check `Workers Builds: gold-scalper-shadow-collector` still fails (check run #161049043318; build ID `77dc9ba2-8456-43a4-bc5b-7941a07473ce`) and Cloudflare's PR comment explicitly reports `Not deployed`. The user-confirmed Worker Production branch is `feature/gold-scalper-module`; this PR branch is `feature/gold-multiasset-miniapp-ui-20261227`. `miniapp/gold-collector/wrangler.toml` has a D1 binding to the production database and an empty `[previews]` block. Preview D1 configuration is a plausible issue, but the actual Cloudflare build log is inaccessible here, so root cause is NOT confirmed. Do not bind preview builds to production D1 or change Worker/Cloudflare configuration without a separately approved isolated preview database.
- PR #347 remains Draft and unmerged. No Pages publication, Worker deployment, D1 access/migration/write, secret change, Cron change, Telegram change, FadeHost change, Paper Engine activation, or real order was performed.

## Remaining work

1. Finish exact-head CI for commit `b0a2a66ba353c23ced2c1756e324a58a90ace9bd`, which adds detector edge-case tests.
2. Resolve or explicitly waive the separate Cloudflare preview-build failure without ever sharing production D1 with a preview.
3. Obtain explicit approval before merging PR #347 into `research/telegram-mini-app` and separately before any Pages publication. PR #347 remains Draft and unmerged; the live Mini App has not changed.
