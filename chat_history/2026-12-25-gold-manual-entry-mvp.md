# GOLD SCALPER — manual entry freshness MVP
Date: 2026-12-25
Repository: danil0555/gold-bot
Branch: research/telegram-mini-app

## User direction
The user challenged the prior 7–12 working-day estimate and requested acceleration, noting the first working version should be achievable in hours. Work remains confined to the existing GOLD SCALPER module. No production deployment or D1 migration was authorized by this request.

## Implemented
1. Added `POST /api/entry-check` in `miniapp/gold-collector/src/index.js`:
   - accepts a forecast ID only;
   - reads the authoritative forecast row from D1 (browser cannot provide entry, TP or SL);
   - runs `validateForecastForDelivery()` against live BingX data;
   - returns explicit `NO_ENTRY` reasons or a validated read-only snapshot;
   - rejects missing forecasts and invalid request payloads.
2. Added per-forecast `ПРОВЕРИТЬ ВХОД` in `miniapp/gold/gold.js`:
   - appears only for unresolved and unexpired SIGNAL forecasts;
   - expired signals show disabled `СИГНАЛ УСТАРЕЛ`;
   - localizes common stale quote, stale depth, market closed, spread and price-outside-entry reasons;
   - on success shows LONG Ask / SHORT Bid, Bid, Ask, spread and quote age;
   - warns that Telegram/UI transit and exchange execution can still change price.
   - successful UI check is automatically invalidated after one second; user must refresh immediately before making an entry decision.
3. Added responsive button/result styling in `miniapp/gold/gold.css`.
4. Reordered final quote collection in `execution-freshness.js`:
   - fetch depth first;
   - wait 1.2 seconds to respect the public REST interval;
   - fetch executable `bookTicker` last, minimizing the age of Bid/Ask returned to the user.
5. Added endpoint integration tests to `test.mjs` using mocked D1 and mocked BingX schedule, server time, depth and bookTicker.

## Commits
- `cf021aeea675759fa47087d246be2d86713ac77e` — read-only entry-check API.
- `a251dc4113e016aad5a82aabc7c553929a94ccc1` — Mini App button and result rendering.
- `5e57773614294ba194bfe2253fa9b74ce3f0dfba` — responsive styling.
- `cdfde16b5edb24de2608d38fdc729acbc05a5cb9` — Worker route integration tests.
- `936f249f2d1d5482217e69d5eb1246f0c5abc386` — fetch bookTicker last for freshness.
- `dbe0dc857b21b21591c26a03410ac41efe338798` — hide entry check for resolved forecasts.
- Docs commits: `441764e718047ebfd4781e4f5445501619f37f5f`, `821f39a5843e66db63f99eeb30d31e50c26a3963`, `77bcff144a0d4bdbbdee65a2248b1b003731f350`.

## Verification
- GOLD Collector Validation #51809533390: SUCCESS at commit `936f249f2d1d5482217e69d5eb1246f0c5abc386`.
- Logs explicitly show:
  - Manual-entry freshness tests passed.
  - Execution freshness tests passed.
  - GOLD collector tests passed (including the endpoint integration test).
- Mini App prototype validation #51809533355: still running mobile WebKit at the last checkpoint. The final unresolved-only UI guard and documentation commits followed; exact-head browser validation must be rechecked.
- Static preview workflow completed successfully on the previous validated commit. Production Pages publication and Worker deployment were skipped by approval guards.

## Scope and limits
This MVP is a fresh quote/depth and forecast-geometry check. It is not a guaranteed execution or full profitability decision. Still outstanding:
- user-entered USDT notional and current contract quantity/minimum sizing;
- account-specific taker fee schedule verification;
- entry and estimated exit slippage/net edge;
- funding cost/horizon coverage;
- actual Telegram delivery-to-iPhone-open latency replay;
- full Mini App browser validation at the final branch head.
No orders are submitted. Real trading and Paper Engine remain disabled. No D1 migrations, Worker deployment, Pages publication, secrets, FadeHost/main changes, or PR merge were performed.
