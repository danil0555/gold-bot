# 2026-12-25 — GOLD SCALPER Mini App tabs

## User request
The user confirmed the local five-minute LONG/SHORT shadow statistics are now visible, but said the GOLD SCALPER page is too long and requires constant scrolling. The requested UX improvement is tabbed navigation.

## Implemented on research branch
- Added three mobile-first top-level tabs: **РЫНОК**, **ПРОГНОЗЫ**, **СТАТИСТИКА**.
- Market tab groups contract/price, data quality, chart, executable quote, market analysis, disabled paper-ledger notice and disclaimer.
- Forecasts tab groups server forecast history and browser-local five-minute forecast history.
- Statistics tab separates browser-local directional accuracy and server forecast outcome summary from the forecast lists.
- Tab bar is sticky within the page; active panel changes without a reload.
- Market polling and forecast refresh timers remain active independently of selected tab. Chart redraw is requested when returning to Market so hidden-canvas dimensions are recalculated.
- Added accessible tab roles, selected state and labelled panels.
- Updated CSS/JS cache versions in `miniapp/gold/index.html`.
- Extended `miniapp/browser-smoke.mjs` to navigate tabs and assert both local and server statistics are visible on Statistics.

## Commits
- `9ea20f14066290f9b8c1f8feaca2745b35b0a511` — tab grouping/navigation logic.
- `6b163cf1c78efff61c26dbb406670343f3cb35a0` — sticky responsive tab styling.
- `2f105dd83692376e170612698c1a478da6b9c0ba` — cache-busted GOLD assets.
- `d972a69ca271e0fbfadd1b2ce3f6eb3c49dc5019` — browser smoke coverage.

## Validation
- Mini App prototype validation [#51796847927](https://github.com/danil0555/gold-bot/actions/runs/51796847927) — SUCCESS.
  - Chromium browser smoke — SUCCESS.
  - Mobile WebKit browser smoke — SUCCESS.
  - Frontend/Worker JavaScript syntax and existing test suites — SUCCESS.
  - Live read-only market proxy smoke — SUCCESS.
  - Static asset/API/security-boundary assertions — SUCCESS.
- GOLD SCALPER static preview [#51796847917](https://github.com/danil0555/gold-bot/actions/runs/51796847917) — SUCCESS; static artifact built and uploaded; publication step SKIPPED.
- Pages publish workflow [#51796847948](https://github.com/danil0555/gold-bot/actions/runs/51796847948) — SKIPPED by approval guard.
- GOLD Collector Worker deployment workflow — SKIPPED by approval guard.

## Safety boundary
No Pages publication, Worker deployment, D1 write/migration, Telegram subscription change, Paper Engine activation, real order, FadeHost/main edit, secret change, or PR merge. The user must separately approve publication of this tabbed UI version.

## Next step
Ask the user whether to publish the tested tabbed Mini App to GitHub Pages. After approval, use the Pages-only approval marker path; do not trigger Worker deployment.
