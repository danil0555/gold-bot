# Unified Mini App terminal — UI consolidation plan (2026-12-27)

## User request
Consolidate the current root Mini App and the separate GOLD SCALPER page into one coherent, mobile-first application with clear navigation. Keep different markets and their distinct analytics, but remove the feeling of multiple loosely connected apps and excessive tabs.

## Repository inspection
Inspected branch `feature/gold-multiasset-miniapp-ui-20261227`:
- `miniapp/index.html` currently contains eight bottom-navigation destinations: overview, chart, flow, strategy, signals, learning, control and demo, plus a separate settings view.
- The root overview links to `miniapp/gold/` as a separate GOLD SCALPER terminal.
- `miniapp/gold/index.html` is a standalone page with its own markup, CSS and JavaScript.
- Root crypto market selector already supports GOLD, SOL, SUI and ETH data paths, but GOLD-specific forecast/collector functionality is implemented separately.
- The root shell and GOLD module therefore duplicate navigation/context rather than behaving as one app.

## Proposed information architecture
One application shell and one persistent market context:
1. **Home** — compact market overview, data freshness, top observations and recent signal summary.
2. **Signals** — one unified feed with market/direction filters. Preserve distinct source/model labels and GOLD-vs-crypto semantics.
3. **Chart** — shared chart workspace; instrument selector follows the global market context.
4. **Analytics** — order book, market structure/flow, opportunity observations, forecast quality and research summaries, grouped with collapsible subsections.
5. **More** — history, learning, demo statistics, system diagnostics and settings.

A compact market switcher (GOLD, BTC, ETH, SOL, SUI, More) stays visible in the common shell. It changes the selected instrument without navigating to a separate app. The selected market should be reflected consistently in Home, Signals, Chart and applicable Analytics panels.

## Important domain boundaries
- GOLD uses its dedicated TradFi contract, GOLD forecast API, provenance/quality fields and collector history.
- Crypto uses the existing public read-only market proxy and crypto observation detector.
- Do not fabricate crypto forecast probabilities or expose GOLD-only forecast/Telegram/ledger functions as if they applied to crypto.
- A shared UI must not imply shared model validation or comparable performance where evidence does not exist.
- All content remains analysis/read-only. No exchange account connection, private endpoints, order placement, position management or execution automation.
- User manually decides whether to open any position in BingX Demo.
- Internal virtual ledger, if shown, must be explicitly labelled as Mini App simulation and remain separate from the user's manual BingX demo PnL. Paper Engine remains disabled unless separately authorized.

## Design rules
- Five primary navigation items maximum.
- Move low-frequency destinations into grouped secondary sections, not additional permanent tabs.
- Avoid duplicated status banners and repeated explanations; show data quality once globally and detailed diagnostics on demand.
- Preserve clear stale-data, missing-data and unsupported-market states.
- Keep signal cards compact but retain direction, reference/entry context, TP, SL, expiry, timestamp, model/source and reasons/risks.
- Do not hide candidate events through a new hard filter; navigation consolidation must not change detection semantics or reduce observed opportunities.

## Implementation plan
1. Create a unified shell and global market context without changing market-data or strategy behavior.
2. Integrate GOLD SCALPER content into the shared shell as a market-specific module; retain existing GOLD modules/API contracts and tests.
3. Reorganize root sections into the five destinations above; move secondary sections into grouped panels.
4. Add route/state compatibility so the old `/gold/` URL redirects or opens the unified shell with GOLD selected, preserving Telegram Mini App entry points and bookmarks.
5. Add browser coverage for market switching, navigation, GOLD-specific panels, crypto restrictions, mobile viewport, and stale-response guards.
6. Run existing GOLD, multi-market, root browser and static artifact tests on the exact branch head.
7. Only after exact-head validation, review publication separately. This planning commit does not publish Pages, deploy Workers, migrate D1 or change FadeHost/main.

## Current status
Planning only. No UI source files, strategies, data collection, Worker, D1, Telegram subscriptions, Paper Engine, Pages deployment or production services were changed by this task.
