# 2026-12-27 — Mini App unified-shell regression validation and navigation audit

## Scope
Continued work on PR #348 in `danil0555/gold-bot`, branch `feature/unified-miniapp-shell-20261227`. This checkpoint verifies the previously pending browser run and audits Signals, market switching, More/settings/control navigation, and the relevant browser fixtures.

## Repository and PR state
- PR: https://github.com/danil0555/gold-bot/pull/348
- State: OPEN, Draft=true, merged=false; base `research/telegram-mini-app`.
- PR HEAD at verification: `b826fa21cec3d9afb95065bbda322a7124dcb32b`.
- Branch app.js blob inspected: `928ee9e2e657ab4726b0389861aca59122fe4194`.
- Code/test checkpoint: `3ec0ee7757098b54605c1d953cf7f0ff3d7ebf0e`.
- No merge, production Pages publication, Worker deployment, D1 mutation, FadeHost changes, Telegram activation, or trading changes.

## Exact-head CI results
For code/test commit `3ec0ee7757098b54605c1d953cf7f0ff3d7ebf0e`:

### PR event
- Browser prototype validation #52136263632: SUCCESS.
  - Job `validate` #161214466906: SUCCESS.
  - Chromium install: SUCCESS.
  - GOLD SCALPER multi-market smoke, Chromium: SUCCESS.
  - GOLD SCALPER multi-market smoke, mobile WebKit: SUCCESS.
  - Mini App isolated fixtures, Chromium: SUCCESS.
  - Mini App isolated fixtures, mobile WebKit: SUCCESS.
  - Frontend/Worker JS syntax: SUCCESS.
  - API contract/security boundaries: SUCCESS.
  - Isolated Render preview/API shutdown: SUCCESS.
  - Live deployed market-proxy smoke: SKIPPED by PR-event condition (not a failure).
- Read-only API validation #52136263684: SUCCESS.
- Static preview #52136263635: SUCCESS; build/artifact validation only, no production Pages publish.

### Push event
- Browser prototype validation #52136259987: SUCCESS.
  - Job `validate` #161214456052: SUCCESS.
  - Both Chromium and mobile WebKit GOLD and Mini App fixture tests: SUCCESS.
  - Live deployed read-only market proxy smoke: SUCCESS.
  - API/security boundary checks and isolated Render preview/API shutdown: SUCCESS.

## Code and fixture audit
- Signals success path now rejects stale responses unless both captured request ID and captured requested state still match current state. Endpoint health is recorded against captured state. The Active → History delayed-response regression is explicitly asserted in the browser fixture.
- Busy signal requests queue the latest requested state/reset; a stale response cannot overwrite the selected history view. Pagination and load-more state are updated only by the current request.
- Personal signal requests require Telegram WebApp initData and send it as `X-Telegram-Init-Data`; the browser fixture confirms no personal-signal endpoint request is made in a plain browser without initData.
- Notification polling uses the protected active endpoint and no-store requests. New-signal announcement is gated to the active signal state; polling temporarily scopes announcement to active without rendering or changing the selected view.
- Market switcher updates selected crypto contract, clears previous market context/order-book state, and the fixtures check BTC/SOL context and depth isolation. GOLD navigation remains a separate `gold/` module; ALL markets returns to overview and scrolls to the complete market list.
- More navigation opens Learning, Demo, Control, and Settings. Settings explicitly disclose public read-only market data, no exchange-account connection, real orders disabled, Paper Engine disabled, Telegram subscriptions disabled, and personal signals available only through Telegram Mini App.
- Control view remains a diagnostic/design surface; live execution-risk metrics use read-only public depth snapshots with age/schema/crossed-book validation. It does not activate execution.
- No confirmed new product defect was found in the audited paths. This is a scoped audit, not a claim that every possible mobile/device interaction has been exhaustively tested.

## Next work
1. Continue mobile layout/accessibility review of the five-tab shell and secondary views, including narrow viewport and Telegram WebView behavior.
2. Review market-switcher lifecycle and hidden-tab polling/refresh behavior for unnecessary network activity and stale UI.
3. Continue checking empty/error states and personal-signal pagination/notification interactions.
4. Keep PR #348 Draft/Open/Unmerged. Do not publish Pages or deploy Worker/collector without separate explicit approval.
