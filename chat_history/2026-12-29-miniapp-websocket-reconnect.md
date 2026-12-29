# 2026-12-29 — Mini App WebSocket reconnect validation checkpoint

## Context
- GOLD Collector was restored independently on 2026-12-29: Worker v239 serves `GET /api/forecasts` (HTTP 200); Paper Engine remains disabled. See `2026-12-29-gold-collector-deployment-restored.md`.
- Continued Mini App work is isolated on branch `feature/miniapp-trade-ws-20261229`; it has not been merged or published.
- The production Pages app was not changed in this session.

## Feature-branch history and validation
- `7f5bcab3f85f89f3109435a118e8becc3a3869ca` — localized WebSocket trade count assertions; validation #52417392355 failed at the reconnect lifecycle assertion.
- `5dd3e7310b89db8d7f5c71ca6651e27507fcd531` — removed the explicit mocked WebSocket close-forwarding handler; validation #52417680747 failed at `BingX WebSocket did not reconnect after disconnect`.
- `36bdd26434e2d733c48847c5c97fa378be30240d` — changed the injected failure to a malformed GZIP payload; validation #52417954978 again failed at the reconnect assertion.
- `763bc57b4309b80eb934113d9848438f1f1675ca` — added diagnostic context to the failing assertion (client active state, retry attempt/timer, socket readyState, active tab/visibility, UI state, route connection counts and recent fetch diagnostics).
- Exact-head validation #52418184952 is running for `763bc57...`. At checkpoint, dependency/browser installation is in progress; no conclusion is available yet.

## Evidence so far
- GOLD SCALPER multi-market browser smoke passes in Chromium and mobile WebKit on both recent feature-branch validation attempts.
- The Mini App Chromium test reaches the WebSocket lifecycle section but does not observe a new browser WebSocket connection after the injected disconnect/malformed frame.
- This is not yet classified as an application reconnect defect versus a Playwright mock/observation issue. The diagnostic rerun is intended to distinguish these cases; do not weaken the test or change production behavior without evidence.
- The failure is isolated to the feature-branch browser test; it does not affect the deployed GOLD Collector forecast endpoint.

## Boundaries
- No Pages publish, Worker deployment, D1 read/write/migration, Telegram activation, Paper Engine activation, FadeHost/main runtime change, or exchange order was performed for this Mini App work.
- Do not merge this feature branch or publish it until exact-head Chromium + mobile WebKit validation passes and the separate iPhone Telegram WebView check is complete.
- Next: inspect run #52418184952; use the captured state to fix either the test harness or the stream client's reconnect path; rerun exact-head validation before opening/advancing a PR.
