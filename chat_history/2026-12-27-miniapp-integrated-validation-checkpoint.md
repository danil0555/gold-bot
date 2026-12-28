# 2026-12-27 — Mini App integrated browser validation checkpoint

## Scope and release state
- PR #348: https://github.com/danil0555/gold-bot/pull/348
- Branch: `feature/unified-miniapp-shell-20261227`
- Current PR HEAD: `c5f4746ed73c225403e854ca3579707b6f008d71`
- Latest application-code commit: `0b64d1b2ca78e03e2c9d58b9c2d31958ef0b4ee4`; commits after it are documentation/checkpoint-only.
- PR remains OPEN / DRAFT, base `research/telegram-mini-app`, unmerged.

## Validation results
- Mini App browser validation #52130764640 — SUCCESS on PR HEAD `c5f4746e`.
  - GOLD multi-market smoke: Chromium SUCCESS; mobile WebKit SUCCESS.
  - Unified Mini App fixture smoke: Chromium SUCCESS; mobile WebKit SUCCESS.
  - JavaScript syntax, static assets, API contract and security-boundary assertions SUCCESS.
  - Covers chart closed-candle pivots, missing candle gaps, multi-timeframe context, stale ticker/depth, delayed depth on market switch, stale-response handling in Signals, Telegram initData fixture, GOLD observation vs personal signals, internal virtual ledger vs BingX Demo disclosure, Settings and Control disclosures.
- Live push validation #52130481056 — SUCCESS on application code commit `0b64d1b2`.
  - Unlike pull_request events, this push run executed the live read-only market-proxy smoke; it passed.
  - Browser Chromium + mobile WebKit, syntax, static/API/security checks also passed.
- Static preview build #52130749909 — SUCCESS; checked live GOLD contract and fresh M1 data, assembled static artifact and uploaded it. Production `publish` job was SKIPPED.
- Read-only Worker validation #52130764636 for PR HEAD `c5f4746e` remained pending at the checkpoint. The Worker source `miniapp/worker/src/index.js` and its test file are byte-identical between the last successful API validation source commit `7fb043825c17` and current application code `0b64d1b2`; no API/Worker source changes were introduced after that prior validation.
- PR #349 independent research branch: on HEAD `55e99706d3b78e15eef9c68881c4ce6c1ffa3d4d`, GOLD shadow collector validation #52130818640 SUCCESS, read-only API validation #52130818737 SUCCESS, browser validation #52130818741 SUCCESS (Chromium + mobile WebKit), static preview #52130818835 SUCCESS with production publish SKIPPED.

## Product review conclusions
- Root Mini App has the approved five primary tabs: Overview, Signals, Chart, Analytics, More, with a global market switcher.
- Overview shows selected market price, 24h change, timestamp and freshness state.
- Chart keeps the forming candle visible but excludes it from pivot/structure confirmation.
- Analytics includes public order-book snapshot metrics and descriptive M1/M5/M15/H1 context; stale/gapped data fails closed.
- Signals distinguishes personal Telegram-delivered signals from the separate GOLD SHADOW/READ-ONLY observation stream. Stale filter responses cannot overwrite the latest selected Active/History view.
- More exposes Learning, internal Demo Statistics, Control and Settings. Demo Statistics explicitly does not represent BingX Demo Trading/VST, BingX demo order history or actual demo/live PnL.
- Settings discloses public-market-only data, no account connection, real orders disabled, Paper Engine disabled and Telegram subscriptions disabled.
- Browser tests assert that neither Mini App nor GOLD module calls order/trade/position endpoints.

## Remaining gaps before a release decision
1. The pending read-only Worker validation run should finish or be reconciled; no Worker code changed after its previous successful validation.
2. Run a final user-facing visual pass on a real iPhone inside Telegram (layout, touch targets, safe areas, navigation and actual Telegram initData). Automated mobile WebKit is not a substitute for this.
3. Confirm the user's actual BingX Demo Trading/VST screen exposes the exact `NCCOGOLD2USD-USDT` contract before describing GOLD demo execution as available. Public TradFi product availability does not prove VST demo availability.
4. Review the final static artifact and all disclosures, then ask for explicit release approval.

## Safety
- No merge, production GitHub Pages publication, Worker deployment, D1 mutation, Telegram opt-in, Paper Engine activation, FadeHost/main.py change, exchange-account connection or order operation.
- PR #348 and PR #349 remain separate drafts. The user manually decides and executes any demo trade in BingX; the Mini App is read-only signal assistance.


## Final reconciliation after the initial checkpoint

- Read-only Worker validation #52130764636 — SUCCESS on PR HEAD `c5f4746e`.
- Read-only Worker validation #52131219586 — SUCCESS on the documentation checkpoint HEAD `442593e0`.
- Static preview build #52131219359 — SUCCESS; production publish SKIPPED.
- Full browser validation #52130764640 — SUCCESS on PR HEAD `c5f4746e`.
- A documentation-only checkpoint rerun #52131219367 was still in progress at the time of this addendum; no application code changed after the already-successful browser run.


## Telegram-context negative test — final code checkpoint

- Added a second isolated browser page with no Telegram WebApp object and no `initData`.
- Opened the Signals tab directly and asserted that the UI explains it must be opened through the Telegram bot.
- Asserted that no `/api/v1/me/signals/*` request is made at all without Telegram initData.
- Full push validation #52131502534 — SUCCESS on code HEAD `c8db5667`: GOLD multi-market Chromium + mobile WebKit; unified Mini App Chromium + mobile WebKit; syntax; live public market-proxy smoke; static/API/security assertions all passed.
- Exact PR validation #52131508937 — SUCCESS on `c8db5667`: Chromium + mobile WebKit, including the new no-Telegram-initData negative test; syntax and static/security assertions passed. The live-proxy step is correctly skipped for pull_request events.
- Read-only Worker validation #52131508864 — SUCCESS.
- Static preview build #52131508910 — SUCCESS; production publish SKIPPED.
- PR #348 remains OPEN / DRAFT and unmerged.
