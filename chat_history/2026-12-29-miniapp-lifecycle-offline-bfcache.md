# Mini App WebView lifecycle hardening — 2026-12-29

## Scope
Read-only frontend lifecycle safety on the isolated Mini App branch. No production deployment, Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, credentials, or trading.

## Confirmed validation
- Full browser validation #52491080689 passed on exact application/test SHA `2829920905d8cfef5651604e5af38bf050abf0a0`.
- GOLD SCALPER multi-market browser smoke: Chromium and mobile WebKit passed.
- Mini App isolated-fixture browser smoke: Chromium and mobile WebKit passed.
- Frontend/Worker syntax, live existing read-only market proxy smoke, static/API/security checks, isolated Render preview build and shutdown passed.
- The later documentation-only commits do not alter this tested code SHA.

## Changes after that passing SHA
1. Main Mini App network-loss handling now calls the common `invalidateLiveRequests()` helper. This also increments the recent-trades request generation, so a response started before an offline transition cannot overwrite the panel after the network changes.
2. Added an offline → online regression for the recent-trades request generation.
3. `pageshow` now calls `refreshAfterResume(true)`, bypassing the five-second resume throttle when restoring from the back-forward cache.

## Current exact-head validation
- Main branch `feature/miniapp-trade-flow-20261229`: code/test head `696659342901c9b1f14f7ce0d59e7322f57ec9cb`, workflow #52491775048 SUCCESS. A subsequent code-only `pageshow` force-refresh commit is `637f39431acbeb63b920ab52537b8668b7bfeb40`; workflow #52491944947 is the exact-head validation for that branch and was still running at the latest poll. A subsequent code-only `pageshow` force-refresh commit is `637f39431acbeb63b920ab52537b8668b7bfeb40`; workflow #52491944947 is the exact-head validation for that branch.
- Stacked WebSocket branch `feature/miniapp-trade-ws-20261229`: added `pagehide` shutdown/invalidation and forced `pageshow` refresh. The browser test now verifies pagehide stops the socket and invalidates trade requests, then pageshow reconnects the selected-symbol socket. Test head `4c944e2e6176bcb9aaba998ed2089abd9779927a`; workflow #52491923366 was still running at the latest poll. The subsequent code-only `pageshow` force-refresh commit is `007ed2fb2d7a490070f1463eb799a5907c5e8985`; exact-head workflow #52491954907 was also still running at the latest poll. A subsequent code-only `pageshow` force-refresh commit is `007ed2fb2d7a490070f1463eb799a5907c5e8985`; the latest exact-head workflow must be checked before claiming validation.

## Findings and boundaries
- The original pagehide regression covered REST recent trades on PR #351 but did not yet cover the separate WebSocket client on PR #352. That client now has its own pagehide/pageshow regression.
- The pageshow callback previously used the normal five-second throttle; an immediate bfcache restoration could therefore skip a forced refresh. It now bypasses the throttle.
- These are browser-simulated lifecycle events. They do not prove physical Telegram iOS WebView behavior under real app suspension or OS memory pressure.
- PR #351 remains Draft and has a dirty mergeability state; PR #352 remains Draft and stacked on #351. Neither is merged. No production publication or deployment is authorized by a request to continue development.

## Next steps
1. Poll workflows #52491775048, #52491944947 and #52491923366 and inspect failures if any.
2. Re-run or repair the latest exact-head workflow for PR #352 after its final `pageshow` commit.
3. Continue the audit for hidden-tab polling and cancellation/timeout behavior; add focused tests only where a concrete stale-state or resource issue is demonstrated.
4. Resolve stacked-PR base/conflict state only as a review preparation task; do not merge.
5. Keep the final cache-busting asset version aligned with the final code before any future release review.
