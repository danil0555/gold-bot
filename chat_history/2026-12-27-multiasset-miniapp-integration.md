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
- Added a request-generation guard to contract selection, candles, depth and quotes. Responses from an earlier selected market cannot overwrite the currently selected market after rapid switching.
- Added a deterministic browser race test: deliberately delay SOL responses, switch to SUI, and assert that the late SOL data cannot replace SUI.
- Added static integration-contract checks and wired them into validation.
- Corrected the pre-existing root Mini App browser smoke test to wait for loaded GOLD data instead of matching obsolete status wording.

## Validation

- PR #347: https://github.com/danil0555/gold-bot/pull/347
- Branch: `feature/gold-multiasset-miniapp-ui-20261227`
- Exact validated head: `5599a3078b4895b71dbd231fc2863e238470e383`.
- Mini App prototype validation run #52081277796: SUCCESS. Chromium and mobile WebKit market-switch tests passed, including delayed SOL → SUI race case; root Mini App Chromium and WebKit smoke tests passed; JavaScript syntax and security/static checks passed.
- Duplicate prototype validation run #52081285193 on the same head: SUCCESS.
- Mini App read-only API validation run #52081285160: SUCCESS.
- Static Pages artifact build run #52081285130: SUCCESS. Artifact uploaded; publish job was SKIPPED. This is not a Pages deployment.
- No Cloudflare Worker deployment, Pages publication, D1 access/migration/write, secret change, Cron change, Telegram change, FadeHost change, Paper Engine activation, or real order was performed.
- Earlier failed runs were caused by stale test assertions and a Node-side test using browser `document`; both test defects were corrected. The race guard itself passed the final Chromium and WebKit suite.

## Cloudflare boundary

The user confirmed that the Cloudflare Worker `gold-scalper-shadow-collector` Production branch is `feature/gold-scalper-module`. This PR targets only `research/telegram-mini-app`; its feature branch is `feature/gold-multiasset-miniapp-ui-20261227`. No commit was made to the Cloudflare Production branch. The existing public market proxy is reused; no new Worker route or data collector is required.

## Remaining work

1. Finish exact-head CI and diagnose any browser-suite failure.
2. Add/verify an end-to-end browser test for the GOLD subpage market selector and its mocked public endpoints.
3. Only after tests pass, request a separate explicit decision for merging/publishing. PR #347 is Draft and unmerged; the live Mini App has not changed.
