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
- Mini App API validation passed on exact integration head `2128a66246e5d3ec546fb352aef83ed288535ea2` (run #52080425626).
- Static Pages artifact build passed on the same head (run #52080425535); the publish job was skipped as required.
- The dedicated GOLD subpage browser smoke passed in both Chromium and mobile WebKit on code-equivalent head `39c0fc909215279a1b62972e1c2e7aa168507c97` (run #52080353148). It switched GOLD → SOL → SUI → ETH → GOLD and verified crypto forecast/Telegram isolation, quote labelling, and hidden GOLD-only strategy/ledger panels.
- The broader existing root Mini App browser smoke then failed at `miniapp/browser-smoke.mjs:154` waiting for its fixture. That file and the root Mini App were not modified in this PR; keep this as a separate unresolved suite failure, not evidence that the GOLD subpage test failed.
- The final browser workflow for head `2128a66246e5d3ec546fb352aef83ed288535ea2` was still running when this report was updated. Do not claim every CI check is green until it completes.

## Remaining work

1. Finish exact-head CI and diagnose any browser-suite failure.
2. Add/verify an end-to-end browser test for the GOLD subpage market selector and its mocked public endpoints.
3. Only after tests pass, request a separate explicit decision for merging/publishing. PR #347 is Draft and unmerged; the live Mini App has not changed.
