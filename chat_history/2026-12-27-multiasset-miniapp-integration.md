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
- Exact validated code head: `68c76e34b0381d54c8f9e63ff74310261a29256f`.
- Mini App prototype validation run #52082592155: SUCCESS. Chromium and mobile WebKit passed the dedicated multi-market test (including delayed SOL→SUI race and separate LONG/SHORT event observations) and root Mini App browser smoke tests; syntax and static security checks passed.
- Duplicate prototype validation run #52082587689: SUCCESS.
- Mini App read-only API validation run #52082592061: SUCCESS, including synthetic LONG/SHORT detector checks.
- GOLD shadow collector validation run #52082592086: SUCCESS; the existing research detector tests continue to pass through the shared-module re-export.
- Static Pages artifact build run #52082592115: SUCCESS. The artifact includes the detector module; upload succeeded and the publish job was SKIPPED. This is not a Pages deployment.
- No Cloudflare Worker deployment, Pages publication, D1 access/migration/write, secret change, Cron change, Telegram change, FadeHost change, Paper Engine activation, or real order was performed.
- Earlier failed runs were due to stale assertions, Node/browser test-context mistakes, missing `.mjs` MIME in the test server, and the test harness entering native browser fullscreen. These were corrected; the final exact-code-head suite passed.

## Remaining work

1. Finish exact-head CI and diagnose any browser-suite failure.
2. Add/verify an end-to-end browser test for the GOLD subpage market selector and its mocked public endpoints.
3. Only after tests pass, request a separate explicit decision for merging/publishing. PR #347 is Draft and unmerged; the live Mini App has not changed.
