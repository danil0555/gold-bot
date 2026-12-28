# 2026-12-27 — Unified Mini App: GOLD observations in Signals

## Branch and release state
- Repository: `danil0555/gold-bot`
- Branch: `feature/unified-miniapp-shell-20261227`
- Draft PR: https://github.com/danil0555/gold-bot/pull/348
- Base: `research/telegram-mini-app`
- Latest code HEAD at checkpoint: `9fb1977b7e0740481b8d7ed8a3108bc4ad92f45a`
- PR remains draft. No merge and no production Pages publication.

## Implemented in this increment
- The unified Signals page now explicitly separates two information streams:
  1. Personal Telegram signals (existing protected API, existing active/history controls).
  2. GOLD SCALPER shadow observations (separate detector, local forecast semantics).
- Added a clearly labeled GOLD observation panel: SHADOW / READ ONLY, with a direct link to `gold/#movement-events`.
- GOLD movement event section now has a stable `movement-events` anchor.
- Copy explicitly states that GOLD events are not mixed with Telegram bot signals and do not mean a trade was opened.
- Existing GOLD event detector remains unchanged: closed M1 bars, observation-only, no hard filter; crypto markets do not inherit GOLD forecasts.
- Updated stylesheet cache version.
- Browser smoke now asserts the GOLD observation panel is visible on Signals, verifies its SHADOW/read-only wording and exact anchor link, and loads the GOLD page at the movement-events anchor.
- Global crypto market switching now preserves the currently open primary section (e.g. Signals stays open while SOL/BTC is selected); selecting a market from the chart/market list can still navigate to the chart as before. Browser smoke asserts this behavior.

## Validation
- Prior exact PR head `b617ef8`: Mini App browser validation SUCCESS; read-only API validation SUCCESS; static artifact build SUCCESS (publication skipped for PR).
- Exact head `a879652` validation runs were still installing browsers at checkpoint; newer code head `9fb1977` triggered run #52107224187, queued at the latest check. Verify exact latest-head result before considering this increment complete.
- CSS uses existing `--muted` variable.
- No production release.

## Safety / untouched systems
- Read-only public market data only. No account connection/private API/trading keys/orders/position management.
- No Worker deployment, D1 migration, Telegram subscription activation, Paper Engine activation, FadeHost/main.py/production DB changes.
- No multi-asset forward capture restart.
- Do not merge or publish until the app's key sections are complete, exact-head tests pass, and the user explicitly approves release.

## Next steps
1. Confirm exact-head browser/API/static checks for `a879652`.
2. Continue improving the overview page so it presents current data freshness and market summaries rather than generic/static process descriptions.
3. Improve Analytics information architecture to clearly separate live public order-book snapshots from descriptive movement observations and unconnected roadmap items.
4. Verify all market routes and primary tabs in desktop/mobile browser tests.
5. Keep PR draft and production untouched until user-facing completion and explicit release approval.
