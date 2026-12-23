# GOLD SCALPER — live position monitoring and risk-aware guidance

Date: 2026-12-23
Branch: feature/gold-position-monitor
Base commit: b3dd2f8d499ef3b2d4d3bd41398a7d91c973f53c
Status: research-only monitor engine and manual Mini App UI merged into `research/telegram-mini-app`; not published to Pages and not integrated with real trading.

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

## Delivered implementation
- PR #286 advisory engine merged at `7335141e81ea07219661cbac620e05ba1c4268ce`.
- PR #287 manual/local UI merged at `e5ff3ffea65de9eaa83e59b19ff7a40adf0338a8`.
- Exact-head CI: prototype run #51323534929 passed; read-only API run #51323534951 passed; second prototype run #51323527743 passed including live proxy smoke.
- The monitor uses the current public quote and independently polled 1m candles; structural analysis uses only the penultimate closed candle and fails closed on stale candle/quote data.
- Local journal requires explicit user confirmation of manual closure. No actual BingX account state or fills are verified.

## Current limitations
- The monitor is foreground-only and localStorage-based; closing the page stops monitoring. It is not a background service.
- Default spread/ATR/cooldown thresholds are provisional engineering guardrails, not empirically calibrated market parameters. They must be validated against observed GOLD quote history before production use.
- Current engine.js scenario is an unvalidated research heuristic and must not be treated as an actionable opposite setup.
- Current GOLD forecast generation remains 5m, browser foreground/localStorage only. It is not a continuous server-side signal service.
- Cloudflare D1 collector remains blocked; durable state and background scanning are not solved by this change.
- No validated profitable model exists yet. The monitor cannot make an unprofitable entry strategy profitable.

## Next implementation sequence
1. Separately approve Pages publication before testing the merged panel on the real iPhone; this merge itself did not publish anything.
2. Validate manual SHORT valuation (Ask), stale quote/candle states, stop/target touch wording, local close journal and persistence after reload in a real browser session.
3. Build and validate 1m/5m/10m candidate evaluators using historical GOLD bid/ask data, realistic costs, walk-forward and untouched holdout. Keep unvalidated technical scenarios out of actionable signals.
4. Resolve durable server-side scanning/persistence so monitoring can continue while the page is closed; do not ask the user to revisit Cloudflare UI without a materially simpler path.
5. Calibrate provisional spread/ATR/cooldown and fee assumptions against captured GOLD quote history before production integration.

## Safety boundary
Research branch only. No production main.py, DB/schema, Strategy A/B, leverage/risk settings, secrets, private BingX account API, real orders, FadeHost or Pages publication changes.