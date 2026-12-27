# 2026-12-27 — Mini App hidden polling and WebKit CORS investigation

## Hidden-tab network audit
A broader pass found that hidden-tab guards were missing from chart, order book, multi-timeframe context, and Learning loaders. These can be called by intervals or tab activation while the Telegram WebView is backgrounded.
- `loadLiveChart()`, `loadOrderBook()`, `loadMarketContext()`, and `loadLearningData()` now return immediately when `document.visibilityState !== "visible"`.
- Existing foreground resume logic still triggers fresh loads for the active view.
- Browser smoke now directly calls the four loaders plus ticker while hidden and asserts no ticker, klines, or depth network requests occur.
- App commits: `1fe158c96fe83f5689f56907dd3c39a22d0ce267`, `6f5abffa27f640850edaa324bbd6cfa5e1994b8a`.
- Hidden-state browser regression commits: `a76a75522fe8062b0a0d812268d8922d9711ac8e`, `1245d5761468e0036d976c5a11362f3a30b25e22`.

## Responsive and accessibility work
- Browser fixture covers widths 320, 360, 375, 390, 430px for horizontal overflow and the five-column navigation.
- Navigation exposes selected section with `aria-current="page"`; selected crypto market exposes `aria-pressed`.
- Chromium completed these assertions successfully in workflow #52139836546 before later CORS diagnostics were added. The same run's Mobile WebKit step failed with CORS errors, not with a viewport assertion.

## WebKit CORS investigation
- On code/test head `d24f6141843d387f4c2979694c7f4c252a980524`, push browser run #52140040576: GOLD Chromium/WebKit passed and Mini App Chromium passed; Mini App mobile WebKit failed with CORS errors on ticker and personal-signal fetches.
- Extended Worker CORS allow-header list to include `Accept`, `Cache-Control`, and `Pragma`, retaining exact allowed-origin checks and GET/OPTIONS methods.
- Added Worker test assertions for cache headers and Telegram initData. Worker/API validation #52140047638 SUCCESS; static preview #52140047765 SUCCESS.
- Updated browser fixture's OPTIONS response with the same allow-header list. This alone did not resolve the WebKit failure.
- Added diagnostics to collect OPTIONS request headers, request failures, and console errors. Diagnostics first added at `2f9e3c0e1a19862f2c0d87a5ed5d41d032f97aff`; extended with page-error stacks, response CORS metadata, and page origin at `152b9253b039898a1afb27b2e8b88c86718e8228`.
- At checkpoint: PR browser #52140512800 IN_PROGRESS (Chromium/WebKit installation stage) for latest diagnostic head; prior run #52140276021 still failed at mobile WebKit, with no OPTIONS requests, failed requests, or console errors captured. No success is claimed for the diagnostic run. Need inspect `corsPreflights` and `failedRequests` from the next completed WebKit run before changing CORS again.

## Safety and PR
- PR #348: OPEN, Draft, unmerged; branch `feature/unified-miniapp-shell-20261227`.
- No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, Paper Engine activation, account connection or exchange order.
- GOLD SCALPER and crypto algorithms remain separate.

## Next
1. Inspect WebKit preflight request/response evidence from diagnostic run #52140280954 or #52140276021.
2. Fix only the demonstrated CORS issue; do not broaden origins or methods.
3. Re-run both browsers, API/security tests and static preview.
4. Continue Telegram WebView safe-area/resume/deep-link/focus/fullscreen review.
