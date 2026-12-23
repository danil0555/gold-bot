# GOLD SCALPER — chart usability redesign

Date: 2026-12-23 13:08 Europe/Moscow  
Branch: `feature/gold-chart-redesign`  
Base: `research/telegram-mini-app` at merge `a92a14a9cd17731f7aa86acd8847e6adc1e717f4`

## User goal
Make the GOLD chart clear, visually polished and useful for manual trade review on a phone. The chart may be collapsed when not needed; it must not imply that a forecast is an executed order.

## Implemented in PR #284
- Reworked Canvas chart defaults: candles + volume + support/resistance; EMA, VWAP and market-structure overlays are off by default to reduce clutter.
- Added readable price and time axes, a current-price reference line and distinct support/resistance levels.
- Added pointer crosshair with timestamp and OHLCV tooltip.
- Added zoom in/out/reset, compact collapse/expand and retained fullscreen mode.
- Added Chromium/WebKit browser smoke assertions for chart controls, tooltip values, collapse/expand and fullscreen.

## Exact-head validation
- Head: `c3c5e3ec08991ef82d1d82890883e6c42b3cab1b`.
- Mini App validation run #51305593279: SUCCESS.
- Chromium: success; mobile WebKit: success; JavaScript syntax: success; live read-only market proxy smoke: success; static/API/security checks: success.
- Run: https://github.com/danil0555/gold-bot/actions/runs/51305593279
- PR: https://github.com/danil0555/gold-bot/pull/284 (Draft; not merged, not published).

## Boundaries and limitations
- No production runtime, DB/schema, strategies, risk settings, credentials, account access or order APIs changed.
- The chart remains a read-only visualization. No automated entry recommendation is presented.
- Manual Entry/SL/TP planning overlay is a possible next increment, but should be added only after live GOLD contract and candle feed are confirmed and must remain a user-entered plan, not an order.
- Page collapse is available; chart data continues to refresh in the background while the page is open.
- The current canvas uses native drawing rather than a heavy chart dependency; verify touch ergonomics and legibility on the user's actual iPhone before considering further complexity.

## Next
1. Keep PR #284 isolated until exact-head CI and diff are rechecked after documentation update.
2. Do not publish automatically; Pages release remains manual-approval only.
3. After the user reviews the visual change on iPhone, consider user-controlled Entry/SL/TP guide lines and risk/reward display, only on verified live data.
