# GOLD SCALPER — simple local hypothetical performance panel

Date: 2026-12-23  
Base: `research/telegram-mini-app` at `3e05b94703c93786d07cc52eda1e1ec4ce443068`  
Branch: `feature/gold-local-performance-reminder`

## User clarification

The requested feature is a small reminder/estimate only: “If I had followed every directional GOLD Mini App forecast, how much would I have gained or lost as a percentage of my deposit?” No BingX account connection, API key, order placement, or authenticated endpoint is wanted.

## Implemented

- `miniapp/gold/paper-performance.js`: pure local calculator over completed LONG/SHORT shadow forecasts.
- `paper-performance.test.mjs`: checks win/loss, fee arithmetic on entry and exit, return as percentage of deposit, neutral/pending/data-gap exclusion and invalid settings.
- GOLD page panel with editable deposit, margin allocation, leverage and fee-per-side assumption.
- Defaults: 100 USDT deposit; 10% deposit margin allocation per forecast; 5x leverage; 0.05% assumed taker fee per side for market-like entry/exit.
- Notional per hypothetical position is deposit × margin allocation × leverage (50 USDT at defaults).
- Position sizing is fixed against the initial deposit; no compounding. Every resolved directional forecast is treated as a completed hypothetical trade. Neutral forecasts and unresolved data gaps are excluded.
- Result displays net USDT, return % of initial deposit, wins/losses, total estimated fees, trade count, pending count, position notional and maximum drawdown.
- Settings are stored locally in browser localStorage. Forecast history is also local and currently capped at 2,000 rows (about 6.9 days at one forecast per five minutes if the page remains open continuously).
- The Pages static artifact allowlist includes the new calculation module; no test files or Worker source are published.

## Fee research (official BingX help center)

- BingX identifies GOLD among Commodity Perpetual products and states that their trading fee is calculated separately, with promotional rates as low as 0–0.003%; the same page warns promotional rates were gradually ending in some regions from 2026-03-11 and tells users to check the fee page for actual rates.
- Source: https://bingxservice.zendesk.com/hc/en-001/articles/14044674770447-Commodity-Perpetual-Supports-Commodity-Trading-Pairs-Like-Gold-and-Silver-Access-Popular-Global-Markets-All-in-One-Place
- Therefore 0.003% per side in this panel is an editable modeling assumption, not a verified user/account-specific tariff. The panel deliberately does not claim it is the user's actual fee.
- Do not use the generic crypto perpetual 0.05% taker / 0.02% maker rate as the GOLD Commodity Perpetual tariff; BingX describes commodity fees separately.
- BingX's article also lists regional restrictions for Commodity Perpetual, including the UK. Availability must be checked in the actual BingX product page for the user's region; this local calculator does not connect to or alter account access.

## Model limitations (must remain visible)

- Forecasts are generated only while the GOLD page is open; this is not a server-side record of every signal ever generated.
- Only completed local five-minute directional shadow forecasts are counted; this is not a validated production signal stream.
- Entry is approximated by forecast reference close; exit by the existing forecast outcome (TP/SL or horizon close).
- Spread, slippage, funding, liquidation, gaps/market reopen effects and execution delays are not modeled.
- The 5m OHLC outcome resolver can select exact TP/SL levels; results are therefore a simplified estimate, not actual fills or a profitability claim.
- This is independent of the BingX account: no credentials, account balances, positions or orders are accessed.

## Next validation gates

- Pass exact-head Chromium and mobile WebKit browser tests.
- Pass all GOLD unit tests including the new PnL test and existing paper ledger/execution tests.
- Confirm Pages allowlist includes `paper-performance.js` but excludes test files and Worker source.
- Review PR diff; keep draft until exact-head CI is green.
- Later, if the user wants, consider a more realistic bid/ask-aware model using only public quotes already exposed by the read-only market proxy. Do not add account connectivity or real orders.
