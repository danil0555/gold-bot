# GOLD SCALPER — live position monitoring and risk-aware guidance

Date: 2026-12-23
Branch: feature/gold-position-monitor
Base commit: b3dd2f8d499ef3b2d4d3bd41398a7d91c973f53c
Status: research-only implementation; no Mini App UI wiring or publication yet.

## User's requested workflow
- Search for the next qualifying GOLD setup continuously, including while a manual trade is open.
- While a trade is open, display live market changes and whether the original thesis remains intact.
- Warn when the position approaches SL, when market data becomes stale, when spread/liquidity deteriorates, or when confirmed structure invalidates the entry thesis.
- Show a separate opposite-direction candidate, but never silently close or reverse the current position.
- After the user confirms the current trade is closed, immediately evaluate the newest valid candidate; do not wait for an arbitrary timer.
- Keep the interface simple and phone-friendly.

## Product decision
Build one compact Position monitor panel with four primary states:
1. OK — current thesis remains intact; show executable-side price and estimated unrealized PnL.
2. CAUTION — first structural warning, price near stop, or widening spread.
3. EXIT REVIEW — thesis invalidated on at least two distinct closed 1m candles; recommend manual review, not automatic exit.
4. DATA STALE — quote is missing/stale/invalid; stop issuing directional advice until fresh data returns.
A target/stop touch is a market-price observation, not proof of exchange fill. Always tell the user to verify actual order/position state in BingX. Long exits are valued on bid; short exits on ask.

## Risk rules
- Keep at most one active virtual/manual position in the local journal.
- Position input requires side, entry, SL, TP and notional. Reject invalid geometry (LONG: SL < entry < TP; SHORT: TP < entry < SL).
- Show approximate maximum loss at SL including estimated round-trip taker fees and as a percentage of configured virtual deposit.
- Explicitly state that this estimate excludes slippage, funding, gaps, liquidation, latency and actual fills.
- Never recommend increasing leverage or adding to a losing position.
- Never move SL/TP automatically.
- Never auto-close, auto-reverse, or call private/account/order APIs.
- A new opposite setup remains a separate watch item; it cannot replace an active position until the user confirms closure.
- On stale data, do not calculate or display directional monitor status from the old quote.
- Alert only on unique closed candles; do not count repeated polling of the same candle as multiple confirmations.
- Add alert cooldown to avoid repeated notifications.

## Research module delivered in this branch
- miniapp/gold/position-monitor.js: pure advisory monitor engine.
- miniapp/gold/position-monitor.test.mjs: deterministic tests for bid/ask exit valuation, stale quote fail-safe, SL/TP touch notices, spread warning, near-stop warning, two-distinct-candle invalidation, opposite setup watch and risk estimate.
- Monitor labels and alerts are advisory only; no order execution is possible from this module.

## Current limitations
- The monitor module is not yet connected to the GOLD page or a persistent position input UI.
- Default spread/ATR/cooldown thresholds are provisional engineering guardrails, not empirically calibrated market parameters. They must be validated against observed GOLD quote history before production use.
- Current engine.js scenario is an unvalidated research heuristic and must not be treated as an actionable opposite setup.
- Current GOLD forecast generation remains 5m, browser foreground/localStorage only. It is not a continuous server-side signal service.
- Cloudflare D1 collector remains blocked; durable state and background scanning are not solved by this change.
- No validated profitable model exists yet. The monitor cannot make an unprofitable entry strategy profitable.

## Next implementation sequence
1. Run exact-head CI for this pure monitor module and tests.
2. Add a compact manual-position card to Mini App, clearly labeled manual/local only, with side, entry, SL, TP and notional fields; one active position at a time.
3. Wire public quote polling and 1m closed-candle structure checks to the monitor. Do not monitor on stale data or unconfirmed candles.
4. Display position state, executable-side PnL estimate, risk-at-stop, warning reasons and a distinct opposite-scenario watch. Do not display unvalidated engine scenarios as qualified signals.
5. Add explicit user controls for confirming closure and resetting local position; closure writes to local history and immediately re-evaluates candidates only when the model is validated.
6. In a separate research task, implement and validate 1m/5m/10m candidate evaluators using confirmed historical GOLD bid/ask data, realistic costs, walk-forward and untouched holdout.
7. Only after durable state is available, move monitoring/scanning to a server-side scheduler/worker so it can continue while the page is closed. Until then, clearly state that monitoring runs only while the page is open.

## Safety boundary
Research branch only. No production main.py, DB/schema, Strategy A/B, leverage/risk settings, secrets, private BingX account API, real orders, FadeHost or Pages publication changes.