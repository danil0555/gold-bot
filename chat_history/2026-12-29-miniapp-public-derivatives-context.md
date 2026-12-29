# Mini App public derivatives context implementation
Date: 2026-12-29

## Scope
Implemented a read-only public BingX derivatives-context endpoint and a compact selected-market panel in the unified crypto Mini App. The feature is independent from GOLD SCALPER and does not feed signal generation or execution.

## Worker route
- Added GET `/api/v1/derivatives-context?symbol=BASE-USDT`.
- Strictly accepts the existing 14-symbol allowlist; no arbitrary upstream URL, user-supplied host, credentials, or write method.
- Reads only public `premiumIndex` and `openInterest` endpoints on the fixed BingX host.
- Validates exact returned symbol, finite positive mark/index, finite funding rate, supported 1/2/4/8-hour interval, positive exchange timestamps, timestamp age (max 120 seconds), and non-negative OI notional.
- Funding and OI are validated independently. One component may be shown when the other is unavailable; both unavailable yields HTTP 502.
- OI is exposed as BingX quote-currency notional in USDT without multiplying by price or contract size.
- Per-symbol cache key and 15-second edge cache. Both upstream requests run in parallel with an 8-second abort timeout.
- Existing APP_ORIGIN exact-origin gate and GET-only route policy are unchanged.

## Mini App
- Added a market-positioning panel showing latest funding rate, mark/index basis, current OI notional, and next funding time.
- Refreshes only while the Flow tab is active and visible, once on activation/symbol change and every 60 seconds.
- Clears prior-market values on symbol change and rejects stale/in-flight responses for the old symbol.
- Labels partial/unavailable data; no value is carried forward as current.
- Explains funding payer direction and that OI alone is not directional.

## Tests added
- Valid complete snapshot and field normalization.
- Per-symbol cache reuse.
- Unknown symbol rejection.
- Partial upstream failure preserves the independently valid component.
- Malformed funding interval/rate and negative OI fail closed when no component is valid.

## Validation status
Code changes were committed to `feature/miniapp-trade-flow-20261229`. Exact-head workflow results must be checked before marking the slice validated. The previous successful Worker and browser CI runs predate this implementation and do not validate this new code.

## Safety
No production Worker deployment, Pages publication, D1 mutation, FadeHost/main bot change, secret change, Telegram activation, authenticated BingX endpoint, or real trading action. PR #351 remains Draft; PR #352 remains stacked Draft. No merge or release.
