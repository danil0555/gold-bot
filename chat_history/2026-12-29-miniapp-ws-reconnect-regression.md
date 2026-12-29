# WebSocket reconnect regression follow-up — 2026-12-29

- Previous WebSocket lifecycle browser run #52491923366 failed in the Mini App Chromium test at the assertion waiting for the UI's `#trade-flow-updated` text to contain “WebSocket подтверждён”.
- The test had already observed a newly created reconnect socket. The failing assertion coupled protocol acknowledgement to a UI text field that is also updated by REST refreshes, making it a brittle proxy for the actual transport state.
- Updated both reconnect acknowledgement waits in `miniapp/browser-smoke.mjs` to assert the actual client state: `tradeWsClient.active`, selected symbol `BTC-USDT`, and `tradeWsClient.acked === true`.
- Test-only commit on PR #352 branch: `7bea0510a56a98e24aaff24ec2967db54497ac93`.
- Exact-head CI run #52492528539 was in progress at checkpoint time, still installing Chromium/WebKit. Do not claim this correction passed until that run completes.
- Latest exact-head REST lifecycle CI #52491944947: SUCCESS.
- Latest exact-head WebSocket code lifecycle CI #52491954907: SUCCESS.
- No production release, Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, or trading action.
