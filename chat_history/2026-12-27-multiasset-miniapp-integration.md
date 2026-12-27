# Multi-market GOLD SCALPER Mini App integration — 2026-12-27

## Decision

Stop expanding market-data collection and reuse the already-available 90-day M1 archive plus the existing public BingX market proxy. Integrate SOL and SUI into the existing GOLD SCALPER interface as observation markets; keep ETH as a control and GOLD as the existing control.

## Cloudflare boundary

The user confirmed that the Cloudflare Worker `gold-scalper-shadow-collector` Production branch is `feature/gold-scalper-module`. The Mini App integration is isolated on `feature/gold-multiasset-miniapp-ui-20261227`, with PR #347 targeting only `research/telegram-mini-app`. No commit was made to the Cloudflare Production branch. No Worker deployment, Pages publication, D1 access/migration/write, secret change, Cron change, Telegram change, FadeHost change, Paper Engine activation, or real order was performed.

The Gold page's `gold-api` points to the existing `gold-bot-miniapp-market-proxy`. Its source already exposes read-only `/api/v1/klines` and `/api/v1/depth` routes with a fixed 14-symbol allowlist including SOL, SUI and ETH. No new data collector or Worker route is required for this UI increment.

## Implemented

- Added market selector: GOLD (control), SOL (candidate), SUI (candidate), ETH (control).
- GOLD continues to use its separately verified `/api/v1/gold/*` routes.
- Crypto markets use the existing generic public `/api/v1/klines` and `/api/v1/depth` routes.
- Crypto Bid/Ask display is labelled as an order-book snapshot, not an executable fill; the page rejects snapshots older than 10 seconds.
- GOLD local/server forecast history and Telegram alert controls remain GOLD-only.
- No GOLD model forecast is generated for SOL/SUI/ETH. The historical screen found incomplete detector transfer and does not establish a profitable edge.
- Added a static integration-contract test and wired it into Mini App Worker validation.

## Validation

- PR #347: https://github.com/danil0555/gold-bot/pull/347
- Branch: `feature/gold-multiasset-miniapp-ui-20261227`
- Latest code/test head at report creation: `ad7826f7570f8c977dd90a345c61a2b2d2800b10`.
- On prior exact head `1e10e3057e984120e8bbb2a96a7422b9b44c8579`, Mini App API validation passed and static Pages artifact build passed; its publish job was skipped.
- Latest exact-head browser and API validations were still running when this report was written. Do not mark the integration fully validated until those checks finish.
- An earlier Chromium run on an intermediate commit failed at `miniapp/browser-smoke.mjs:154` waiting for the root Mini App fixture. That test exercises the existing main Mini App page, not the GOLD subpage; treat it as an unresolved browser-suite failure until an exact-head rerun passes. Do not attribute it to the multi-market code without evidence.

## Remaining work

1. Finish exact-head CI and diagnose any browser-suite failure.
2. Add/verify an end-to-end browser test for the GOLD subpage market selector and its mocked public endpoints.
3. Only after tests pass, request a separate explicit decision for merging/publishing. PR #347 is Draft and unmerged; the live Mini App has not changed.
