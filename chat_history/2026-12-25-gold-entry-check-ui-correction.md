# GOLD SCALPER — manual-entry UI correction
Date: 2026-12-25
Branch: `research/telegram-mini-app`
Repository: `danil0555/gold-bot`

## Context restored
The previous session's implementation added a Worker `POST /api/entry-check` route and a Mini App client function. The endpoint loads the forecast row from D1 and invokes the pre-send BingX validator for current market session, exchange clock, contract-spec freshness, depth and final bookTicker. The previous Mini App CI run #51810082367 subsequently completed SUCCESS, including Chromium, mobile WebKit, syntax, live proxy smoke and static/security contract checks. Static preview #51810082287 built successfully; its publish job was skipped by the manual approval guard.

## Code audit findings
1. The `ПРОВЕРИТЬ ВХОД` control had been attached to the browser-local five-minute shadow forecast list. Those local records do not have authoritative D1 `forecast_id` values, so the button could submit an invalid/undefined identifier.
2. The actual server forecast history renderer (`loadServerForecasts`) did not contain the check control, even though its rows have the D1 forecast ID.
3. The successful endpoint response only validates quote/depth/entry geometry. It does not yet include position sizing, complete fee model, target/stop exit slippage or funding-adjusted net edge. Therefore it must never be presented as a trade authorization.

## Changes committed
- Commit `2b77f5c9d6aec8f0e6c1ef11f4da07c9ff306d82`: moved the check button from local shadow rows to unresolved server-backed SIGNAL forecast rows, where the D1 forecast ID is available.
- Commit `99e5efd271c4b3c27034bbe971e1320a06de65fa`: changed a successful quote/depth response to an explicit red `НЕ ВХОДИТЬ` state until fee, slippage and funding calculations are integrated. The UI now states that a fresh snapshot is not entry permission and expires its displayed result after one second.
- Both commits target only `miniapp/gold/gold.js` on `research/telegram-mini-app`.

## Validation and release boundary
- Prior exact-head Collector Validation #51809989332: SUCCESS.
- Prior exact-head Mini App Validation #51810082367: SUCCESS (Chromium + mobile WebKit).
- Prior Static Preview #51810082287: build SUCCESS; publish SKIPPED.
- The two later UI correction commits have not yet been associated with a new CI run. Do not claim these exact commits passed CI.
- No Worker deployment, Pages publication, D1 migration, Telegram subscription change, Paper Engine activation, real order, secret change, FadeHost/main modification or PR merge was performed.

## Next steps
1. Add deterministic browser tests that assert local shadow rows never show the server entry-check control and server-backed unresolved SIGNAL rows do.
2. Implement the notional input and server-side contract/depth sizing using `calculateManualOrderSizing()`; compute depth VWAP from base-asset quantities without multiplying depth levels by contract size.
3. Integrate conservative fee, target/stop exit slippage and funding coverage into `validateManualEntryNetEdge()`. Missing/stale costs must return `НЕ ВХОДИТЬ`.
4. Keep the final approval result short-lived and bind it to the checked forecast, notional, quote and depth snapshot.
5. Re-run Collector and Mini App validation on the exact new head.
6. Keep Worker deployment and Pages publication behind their separate explicit approval gates. No real trading or Paper Engine.
