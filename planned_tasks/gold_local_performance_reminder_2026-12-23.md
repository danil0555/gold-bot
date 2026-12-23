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

- BingX's current GOLD Futures page states that GOLD has a TradFi base fee from 0.003% in most regions, with maker fees from 0.0200% and taker fees from 0.0500%.
- Source: https://bingx.com/en/gold-futures-trading (official BingX page; fee details are in the GOLD FAQ).
- The panel defaults to 0.05% taker per side for a conservative market-like entry/exit. The 0.003% base fee and 0.0200% maker fee are alternatives, but the user's actual tariff may differ by region/account. The panel does not claim any public rate is the user's confirmed tariff.
- BingX's article also lists regional restrictions for Commodity Perpetual, including the UK. Availability must be checked in the actual BingX product page for the user's region; this local calculator does not connect to or alter account access.

## Model limitations (must remain visible)

- Forecasts are generated only while the GOLD page is open and the 1m timeframe is selected; this is not a server-side record of every signal ever generated.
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

## Validation checkpoint

- Functional PnL/UI code head: `173c65c545fc1fdf95d479edc64425ae868d03c9`.
- Push validation #51303732057 passed on that functional head: Chromium, mobile WebKit, JS syntax, GOLD paper-performance tests, existing GOLD ledger/execution/forecast tests, live read-only market proxy smoke, and static/security checks.
- After that green functional validation, only documentation and explanatory fee/1m-collection copy were adjusted. Latest exact-head browser validation was queued/in progress at checkpoint: #51303953481 on `8221c0d43709919f22900db0aa1966e8c122f228`.
- PR #283 remains Draft and is not merged or published: https://github.com/danil0555/gold-bot/pull/283
- Previous contract-sizing Draft PR #282 was closed as superseded; no code from it was merged.
