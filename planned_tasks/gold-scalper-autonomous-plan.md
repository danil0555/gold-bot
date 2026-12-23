# GOLD SCALPER — implementation plan

Updated: 2026-12-23
Repository: danil0555/gold-bot
Working branch: feature/gold-scalper-module
Current branch checkpoint before this documentation update: cfb47fd1a2605d35d64c7d1eb3af8197c698c5d4

## Hard boundaries
- Work only on the isolated GOLD SCALPER research product and its dedicated Worker/D1.
- Do not modify main.py, main, FadeHost runtime, production DB/schema, Strategy A/B, live risk or live-trading settings.
- No private BingX account API, real orders, leverage, Pages publication or secret changes.
- Remote D1 migrations and deliberate Worker deployment require separate explicit user approval.
- REAL_TRADING_ENABLED remains False.

## Product invariants
- Instrument candidate: NCCOGOLD2USD-USDT; public market-data API only. Contract identity still requires explicit verification against the intended GOLD/XAU product.
- Forecast cadence: 5 minutes, based only on closed candles.
- Virtual starting balance: 100 USDT; fixed position notional: 10 USDT.
- At most one active virtual trade globally. Opposite forecasts remain observation-only.
- LONG entry uses Ask and exit uses Bid; SHORT entry uses Bid and exit uses Ask.
- Use current contract metadata for size, precision, minimums and taker fee; missing/stale metadata blocks fills.
- Apply fees and conservative slippage; TP/SL/timeout; SL-first for ambiguous stop/target ordering.
- Maximum virtual holding time is 10 minutes. NO_TRADE and NOT_FILLED do not change balance.

## Ordered implementation backlog
1. [done locally] D1 paper-ledger schema with DB-enforced one-active-trade constraint, idempotent event journal and contract metadata snapshots. Remote migration 0003 is NOT applied.
2. [done locally] D1 repository primitives for forecast creation, pending expiry, fill, close, account snapshot, sizing checks and idempotent P&L. Code is not yet wired into the live scheduled Worker.
3. [in progress] Enforce agreed 5–10 minute trade horizon in the repository; default and hard maximum are now 10 minutes. Exact-head CI is pending for commits 0aee00e and 5ba2c67.
4. [next] Implement a scheduled server-side shadow engine. It must manage pending/open trades every minute, use fresh executable quotes, and create forecasts every five minutes from closed M1/M5 candles only.
5. [next] Specify and test a conservative v0 signal model and explicit entry/TP/SL/expiry levels. Do not invent profitability or deploy a model before historical replay.
6. [next] Add read-only Worker endpoints for account state, forecasts, active trade, closed history and statistics. No public mutation routes.
7. [next] Wire the Mini App to the server-side read API; browser localStorage must not remain the source of truth.
8. [next] Add deterministic tests for stale data, quote-side execution, fees, slippage, timeout, SL-first, concurrency and idempotency.
9. [next] Independent historical replay and out-of-sample validation; publish a limitations report. No profitability claim without evidence.
10. [blocked by explicit approval] Apply D1 migration 0003 and deliberately deploy the Worker only after code and CI are complete.

## Verified collector/data state
- Dedicated Worker: gold-scalper-shadow-collector; dedicated D1: gold-scalper-research.
- User-confirmed sample checks: no M1 gaps, no M5 gaps, no duplicate candle keys; 7 complete M5 windows matched their five M1 constituents (0 mismatches).
- Three earlier quote gaps were approximately 120 seconds; each contained two Worker runs and a bingx_code_100410 error. Root cause is not established.
- One quote snapshot per minute cannot reconstruct tick-level fills, spread path, queue position or intraminute TP/SL ordering.
- Collector's contract_specs write is guarded so collection can continue before remote migration 0003 exists.

## 2026-12-23 latest code checkpoint
- D1 migration 0003 and src/paper-store.js are present in the feature branch.
- Repository tests cover single active trade, opposite observation, NO_TRADE, LONG/SHORT Bid/Ask, contract minimums, quantity rounding, net P&L once-only, pending expiry, concurrency and event idempotency.
- Found and corrected a product-rule mismatch: paper-store.js previously defaulted to 15 minutes and allowed up to 60 minutes, although the agreed GOLD SCALPER horizon is 5–10 minutes. Commit 0aee00e8cf1746e96ca9c845e6f8bbfd8599b2cc changes default and hard cap to 10 minutes; commit 5ba2c6798b4f017ffbab54eebff6369d76ce4162 updates the regression assertion to 10 minutes.
- Exact-head collector validation run 51355640015 passed on 5ba2c6798b4f017ffbab54eebff6369d76ce4162. Parent run 51355626955 failed only because its test still expected the old 15-minute timeout (actual corrected value was 10 minutes); the test expectation was updated in 5ba2c67 and exact-head validation then passed.
- Latest earlier collector validation: run 51355197022 passed on d99b2310082fc4e14ada12e930100715ddd03fa5. Mini App prototype validation run 51355197349 passed on the same SHA.
- Protected deploy workflow runs are skipped by the manual-approval gate. This is expected; it does not mean a deployment happened.
- Remote D1 migration 0003 has not been applied. No deliberate manual Worker deployment or Pages publication was performed.

## Next action
Finish checking exact-head CI for 5ba2c67. Then implement the scheduled engine in isolated Worker code with a strict 10-minute maximum holding period and stale-quote fail-closed behavior. Do not apply migration or deploy remotely without separate approval.
