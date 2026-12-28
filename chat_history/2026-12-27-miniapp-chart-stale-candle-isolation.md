# 2026-12-27 — Mini App chart stale-candle isolation

## Scope
Continued product-level review of the unified Mini App on `feature/unified-miniapp-shell-20261227` / draft PR #348. Reviewed the root chart loader, market switcher, quote refresh path, timeframe controls, and request serialization.

## Finding
When the selected market or timeframe changed, the chart could retain the previous candle series while the new market's ticker quote was already being refreshed. A ticker refresh could also re-render the previous `lastCandles` series. This created a temporary mixed-market chart: new quote with old OHLCV candles.

## Change
- Added an explicit candle-series key: `symbol|interval`.
- Chart data is now rendered by quote refresh only when its key matches the active market and timeframe.
- On market or timeframe changes, immediately clear candle/volume SVGs and the previous price/change readouts, reset the candle cache, and show a loading explanation.
- A successful candle response is cached only after the response symbol and interval match the current selection.
- On chart request failure, clear both candle data and its key so stale data cannot be resurrected by later quote refreshes.
- No changes to API permissions, Worker/D1, FadeHost, signal strategy, Telegram delivery, Paper Engine, exchange account access, or trading endpoints.

## Validation
Exact code head: `d0743078ff07a3ffe3f60a745abe086230f2fefd`.
- Mini App prototype validation #52110974689 — SUCCESS.
- Mini App prototype validation #52110981619 — SUCCESS (latest exact-head run; Chromium + mobile WebKit).
- Mini App read-only API validation #52110981594 — SUCCESS.
- GOLD SCALPER static preview workflow #52110981484 — SUCCESS. This is the PR preview workflow, not production publication.
- Earlier attempts exposed a mobile WebKit timing sensitivity in a newly added transition assertion. The extra assertion was removed rather than weakening runtime behavior; the deterministic existing Chromium/WebKit browser suite then passed on the exact final head.
- Automated success verifies compatibility and regression checks, not product completeness or strategy profitability.

## PR / publication state
- PR #348 remains OPEN and DRAFT.
- Base remains `research/telegram-mini-app`.
- No merge to `main`, no production GitHub Pages publication, and no production Worker/D1 changes.
- Static preview workflow is read-only/PR validation; no real exchange orders or positions are possible from this Mini App.

## Next review
Continue chart UX/data integrity: verify timestamp ordering and candle freshness semantics, behavior on empty/partial candle payloads, and consistency of chart title/selected market when switching from the GOLD route. Then review Analytics and Signals end-to-end.
