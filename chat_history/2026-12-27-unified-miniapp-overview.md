# 2026-12-27 — Unified Mini App: live selected-market overview

## Branch and release state
- Repository: `danil0555/gold-bot`
- Branch: `feature/unified-miniapp-shell-20261227`
- Draft PR: https://github.com/danil0555/gold-bot/pull/348
- Base: `research/telegram-mini-app`
- Latest code HEAD at checkpoint: `9ce76eb351ae177a2acf1921993b5fdcaa68cb0f`
- PR remains draft. No merge and no production Pages publication.

## Implemented
- Added a selected-market panel to the overview, showing the active symbol, public BingX last price, 24-hour percentage change, and quote timestamp.
- The panel has explicit fresh/stale/no-data states. It only renders a price when the existing ticker snapshot is fresh (30-second freshness contract); it never substitutes fixture/demo values in production.
- The panel follows the global market selector, including SOL/BTC changes, without forcing the user out of the current primary section.
- Added a direct action to open the selected market chart.
- Removed the static four-stage process illustration from the overview. It was explanatory artwork rather than live system state and occupied valuable first-screen space.
- Kept the broader market list, diagnostics, ticker context, and transparency note below the selected-market panel.
- Added responsive styling and bumped the stylesheet cache key.

## Browser coverage added
- In isolated fixtures, asserts BTC selected symbol, $100 fixture price, 0.00% 24h change, and fresh quote label.
- Switches to SOL and asserts the overview changes to SOL / USDT and the corresponding $103 fixture price, then returns to BTC.
- Prior tests still cover Signals stream separation, section persistence, GOLD movement anchor, and the GOLD/crypto navigation.

## Validation
- Exact HEAD `9ce76eb`: Mini App validation run #52107552194 was queued at the checkpoint. Must confirm success before treating this increment as validated.
- Previous exact head `5f4b69d`: read-only Worker/API validation and static build succeeded; Pages publication was skipped for the draft PR. Browser validation was still running at that checkpoint.

## Safety and untouched systems
- Read-only public market data only. No account connection/private API/trading keys/orders/position management.
- No Worker deployment, D1 migration, Telegram subscription activation, Paper Engine activation, FadeHost/main.py/production DB changes.
- No multi-asset forward capture restart.
- Do not merge or publish until the app's key sections are complete, exact-head tests pass, and the user explicitly approves release.

## Next steps
1. Confirm exact-head browser/API/static checks for `9ce76eb`.
2. Continue redesigning Analytics so public order-book snapshots, movement observations, and unavailable roadmap data are clearly separated.
3. Revisit GOLD integration: provide a consistent in-app transition and clearly distinct data semantics while preserving its validated specialized screen.
4. Test all markets, routes, freshness transitions, and mobile layouts.
