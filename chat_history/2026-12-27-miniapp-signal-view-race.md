# 2026-12-27 — Mini App signal-view race hardening

## Validation checkpoint
- Reconciled PR #348 at `eba02ddccdb070da8305dbda2ea5f9626fdc2eee`: Browser prototype validation #52135802478 SUCCESS, read-only API validation #52135802457 SUCCESS, static preview build #52135802427 SUCCESS; Pages publish job SKIPPED.
- PR remains OPEN/DRAFT/UNMERGED.

## Defect found
- During a targeted Signals-page review, found that `loadBotSignals()` guarded stale request IDs only in the error handler. A successful response from an earlier tab state could still render after the user switched between Active and History.
- Example: delayed Active request returns after History is selected; the old Active payload could temporarily overwrite the History list and update status using the currently selected state.

## Fix and regression test
- In `miniapp/app.js`, after parsing a successful payload, now require both the request ID and requested state to still match the current view before recording endpoint success, announcing new signals, rendering cards or updating pagination.
- Endpoint health is recorded against the captured `requestedState`, not the mutable global `signalState`.
- In `miniapp/browser-smoke.mjs`, extended the delayed active-request/history-switch scenario to assert that active/waiting-level cards cannot overwrite the selected History view.
- App commit: `53f61ad88197903c777bbb24e06d8f08e285f51c`.
- Regression test commit / current code+test head: `3ec0ee7757098b54605c1d953cf7f0ff3d7ebf0e`.
- Re-read the exact-head app source and verified the stale-response guard is present.

## Exact-head CI state
- Immediately after the two commits, GitHub Actions had not yet published any workflow runs or combined status checks for `3ec0ee7757098b54605c1d953cf7f0ff3d7ebf0e`. Do not claim this new race regression passed until exact-head browser/API/static checks complete.
- Prior exact-head validation at `eba02dd` remains successful as noted above; it does not include this latest fix.

## Safety boundary
- No production Pages publish, merge, Worker deploy, D1 mutation, FadeHost/main bot/database change, Telegram activation, Paper Engine activation, exchange-account access or real order.
- PR #348 remains the isolated Draft development branch.

## Next
1. Reconcile workflow runs/status checks for exact HEAD `3ec0ee7757098b54605c1d953cf7f0ff3d7ebf0e`.
2. Verify the delayed Active -> History race regression in Chromium and mobile WebKit.
3. Continue the personal-signals API and settings/mobile layout audit after exact-head validation.
