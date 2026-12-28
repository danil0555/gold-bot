# 2026-12-27 — Hidden Mini App refresh guard

## Finding
A focused runtime audit found that the global ticker refresh interval called `loadLiveMarket()` every 15 seconds without checking `document.visibilityState`. Chart and depth loaders already guard their active views, and signal notification polling already checks visibility, but the ticker could continue making public API requests while the Telegram Mini App/browser page was hidden. The Control readiness loader also needed an explicit visibility guard.

## Change
- `miniapp/app.js`: `loadLiveMarket()` now exits while the document is hidden. Returning to the foreground still triggers the existing `refreshAfterResume()` path, which immediately refreshes the ticker and the currently active data panel.
- `miniapp/app.js`: `loadExecutionReadiness()` now also exits while hidden, in addition to its existing active-view and in-flight guards.
- `miniapp/browser-smoke.mjs`: added a regression fixture that switches document visibility to hidden, invokes the ticker loader, and asserts that no ticker API request is issued.

## Commits
- App change: `0d6c2677567a94339fd14340c96940d7437b69b6`.
- Browser regression: `0e6341dc20a02fae91e3f85c546fefcaeae9b315`.

## CI status at checkpoint
- PR #348 prototype validation #52137971248: IN_PROGRESS; browser job #161219958995 was installing Chromium/WebKit.
- Push prototype validation #52137967746: IN_PROGRESS; browser job #161219947624 was installing Chromium/WebKit.
- PR read-only API validation #52137971179: IN_PROGRESS.
- Static preview #52137971232: IN_PROGRESS. This is a build/preview workflow; production Pages publishing is not authorized and must not be performed.
- No PASS is claimed for the new hidden-state regression until the exact-head browser runs complete.

## Safety and next step
PR #348 remains OPEN/DRAFT/unmerged. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, Paper Engine activation, account connection or exchange order was performed. Next: reconcile all exact-head workflows, inspect any failure logs, and then continue mobile/Telegram WebView audit.
