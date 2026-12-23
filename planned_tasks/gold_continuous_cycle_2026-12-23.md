# GOLD SCALPER — continuous single-position cycle

Date: 2026-12-23  
Branch: `feature/gold-single-position-ledger`  
Base: `research/telegram-mini-app`  
Purpose: move GOLD SCALPER from independent 5-minute local forecasts toward a continuous, auditable virtual-trade cycle.

## User's required end state

- Evaluate the market on closed data and choose among 1m, 5m, 10m or another empirically justified horizon.
- Emit a clear LONG/SHORT setup only when its model and execution assumptions have passed independent validation.
- Track one active virtual trade at a time against the virtual deposit.
- Keep opposite or overlapping forecasts visible as forecasts/warnings only; they must not open another position, alter the active position or affect the virtual balance.
- Resolve the active trade on target, stop, or horizon expiry; missing/ambiguous data remains unresolved and is never silently scored as a win/loss.
- After the active lifecycle ends, evaluate again and open the next qualifying setup. Do not force a trade when there is no edge.
- Persist the full forecast/trade lifecycle and provide reproducible performance statistics.

## Delivered in this branch

- Reworked `miniapp/gold/paper-performance.js` to replay forecast lifecycles chronologically and enforce a single active virtual position.
- An overlapping LONG/SHORT candidate is retained in forecast history but excluded from virtual trades and PnL while another position is active.
- A candidate created exactly at the previous horizon end may be selected; the slot is released at the recorded expiry.
- A selected pending candidate reserves the slot. A selected DATA_GAP candidate occupies only its stated horizon, contributes no PnL, and then releases the slot.
- Added explicit metrics `selectedForecasts`, `suppressedByActive`, and `lifecycleUnknown`.
- Updated the Mini App performance note to show how many overlapping forecasts were excluded from the virtual ledger.
- Added deterministic tests for overlapping horizons, opposite-side suppression, pending-position reservation, reopening at expiry, DATA_GAP release, fees and config validation.
- Exact local Node test command: `node --experimental-default-type=module miniapp/gold/paper-performance.test.mjs`; focused isolated Node checks passed, including early TP/SL slot release. PR exact-head Mini App CI #51315297081 was still running at the last poll; read-only API validation #51315297123 passed. A documentation follow-up will require a fresh exact-head run.

## Exact code checkpoints

- `miniapp/gold/paper-performance.js`: initial ledger commit `7afb323155ea569e8d6a2626fb763dee1e8c1cd2`; early-close correction `5c380738d629ae2b2beab89e73262689974a71ba` releases the slot at verified `resolvedAt`, not the maximum expiry.
- `miniapp/gold/paper-performance.test.mjs`: initial test commit `68c023ef9c89be553bbfcb8720130d31e1962366`; early-close regression `6668857744c3355fdb903c493d667dfc44083886`.
- `miniapp/gold/gold.js`: commit `f28d0025e7d8a71f7de19e08f86070e28a7c9a7a`.
- Local focused Node tests passed after implementation. GitHub exact-head CI is still required before merge.

## Important current limitations — not solved by this change

- Forecast generation remains local to an open page and still emits one 5-minute forecast per UTC slot. This branch does not yet implement independent 1m/5m/10m candidate models or choose a best horizon.
- Forecast history remains browser localStorage, capped at 2,000 rows. It is not a durable server-side ledger and does not continue while the page is closed.
- The current scenario/forecast engine is a technical heuristic, not a validated trading strategy. No calibrated probabilities or demonstrated edge.
- The paper PnL calculator still uses a simplified fixed initial deposit allocation and a configurable taker-fee assumption; it does not include observed bid/ask, slippage, funding, latency, liquidation, gaps or confirmed fills. It must not be presented as real PnL or as a complete execution backtest.
- The current one-position rule is enforced in the local performance replay. The visible forecast stream itself remains a set of forecasts and is not yet a durable trade-state machine.
- BingX's official 2026-03-26 notice says GOLD(XAU) supports 24/7 trading, but also warns of temporary closures/delayed openings when external market data is unstable or on holidays; the app must gate on live contract status, not assume the market is always open ([official notice](https://bingx.com/en/support/articles/15593776879887)). The public product page is labeled GOLD(XAU)-USDT ([BingX product page](https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT)); the precise REST/WS API symbol and historical endpoint coverage still require live contract-metadata verification. The separate Cloudflare D1 collector remains blocked; do not claim historical capture is running.
- The chart scenario overlay remains a visualization, not an actionable signal.

## Next implementation sequence

1. **Finish and merge this isolated ledger correction** only after exact-head Mini App CI (Chromium, mobile WebKit, engine/performance tests, static/security checks) passes and the final diff is reviewed.
2. Build independent 1m/5m/10m candidate evaluators as research-only modules. Do not use the chart's current composite score as a validated selector.
3. Build a common GOLD replay harness against confirmed contract history. Compare trend/channel, range rejection, breakout/retest, session filters and simple baselines on identical data and costs. Require chronological walk-forward plus untouched holdout, LONG/SHORT and regime splits, sample counts, confidence intervals and multiple-testing controls.
4. Use only a horizon/model with positive out-of-sample net expectancy, stable drawdown and adequate independent sample size. If none qualifies, keep signal generation disabled and continue collecting.
5. Replace localStorage-only state with a durable, idempotent event ledger. The D1 path is blocked at account access code 10000 and must be fixed independently; do not ask the user to revisit Cloudflare UI without a verified new route.
6. Implement a persistent one-position state machine: `FORECASTED -> OPEN_VIRTUAL -> CLOSED_TP/SL/EXPIRY/UNRESOLVED`. Opposite forecasts during an active position remain warnings only. At close, re-evaluate immediately from fresh closed data.
7. Only then connect the validated research candidate to the GOLD Mini App UI. Keep account APIs and real orders disabled; Pages publication requires separate explicit approval.

## Safety boundary

No production `main.py`, FadeHost, production DB/schema, Strategy A/B, risk/leverage, secrets, BingX private/account API, real orders or Pages publication changed. Research branch only.


## Latest continuation checkpoint — 2026-12-23

- User confirmed the target is a continuous manual-trading workflow: one virtual position at a time; after TP/SL/expiry, evaluate again immediately and present the next qualifying candidate. Signal quality takes priority over a forced 5–10-minute cadence.
- Audit found the existing 5m resolver waited for the full horizon and stamped TP/SL at `expiresAt`, even when a barrier was touched in an earlier 1m candle. Updated `forecast-stream.js` to resolve on the first fully closed 1m candle plus 30s grace; same-candle TP/SL ambiguity remains SL-first. Added explicit `horizonMinutes: 5`.
- Exact commits: resolver `406aadd3b4d7c2db22758a8bf54517b6a6987319`; regression test `9070d4c8a553d0c554aeaf189e10e2b27fe52ed5`; corrected missing-data fixture `94e7e18cd270b5a0459286bb8982ba7b1e4d9cc4`.
- Local Node execution passed for forecast-stream tests (including early TP timestamp, close grace, and genuine DATA_GAP) and single-position ledger tests; syntax checks passed. GitHub exact-head Actions were not observed for the later commits; do not merge until a fresh exact-head Mini App run is green.
- Current PR head before the docs update: `94e7e18cd270b5a0459286bb8982ba7b1e4d9cc4`. No Pages publish, production runtime/DB, Strategy A/B, private API or real orders changed.
- Remaining critical gaps: forecast generation is still 5m UTC-slot-only, localStorage-only, foreground-only; no independent 1m/5m/10m selection; no durable server-side lifecycle; no validated trading edge; PnL omits observed spread/slippage/funding/latency and is hypothetical.
- Next: validate the new exact head; then build independent horizon candidates and compare them on identical confirmed GOLD history with bid/ask-aware costs, walk-forward and untouched holdout. Keep real trading disabled.


## Final code checkpoint for this session — 2026-12-23

- Added regression coverage for early SL and same-candle TP+SL ambiguity (SL-first). The initial fixture did not cross the ATR-scaled stop; adjusted the synthetic candle beyond the actual calculated barrier and reran successfully.
- Final code/test checkpoint: `f147d75a9964977b731af53fed2e50f300510cd3`. Local Node tests passed for forecast-stream and single-position ledger; `node --check` passed for forecast stream source/test.
- Latest code changes are not yet covered by a visible GitHub Actions run. PR #285 remains open; no merge or Pages publication.
