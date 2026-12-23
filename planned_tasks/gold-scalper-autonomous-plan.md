# GOLD SCALPER — implementation plan

Updated: 2026-12-23
Repository: danil0555/gold-bot
Working branch: feature/gold-scalper-module
Scope: isolated public-data collector, dedicated Cloudflare Worker/D1 and Mini App shadow product only.

## Hard boundaries
- Do not modify main.py, main, FadeHost runtime, production DB/schema, Strategy A/B, live risk or live-trading settings.
- No private BingX account API, real orders, leverage, Pages publication or secret changes.
- Remote D1 migrations and Worker deployment require a separate explicit user approval.
- REAL_TRADING_ENABLED remains False.

## Product invariants
- Instrument: NCCOGOLD2USD-USDT (public market-data endpoint only).
- Forecast cadence: 5 minutes, based only on closed candles.
- Virtual starting balance: 100 USDT; fixed position notional: 10 USDT.
- At most one active virtual trade globally.
- Opposite forecasts while a trade is active are retained as observation-only forecasts.
- LONG entry uses Ask and exit uses Bid; SHORT entry uses Bid and exit uses Ask.
- Apply fees, slippage and stale-quote guards; TP/SL/timeout; SL-first when both stop and target are crossed.
- NO_TRADE and NOT_FILLED do not change balance.

## Ordered implementation backlog
1. [done] Persistent D1 paper-ledger schema with DB-enforced one-active-trade constraint and idempotent event journal.
2. [in progress] D1 repository layer with atomic state transitions, optimistic account versioning and event idempotency.
3. Scheduled server-side shadow engine; only closed M1/M5 candles; forecast generation every five minutes.
4. Paper execution state machine: fresh Bid/Ask entry, quantity derived from 10 USDT notional, fees/slippage, TP/SL/time exit and conservative SL-first.
5. Worker read API for current state, forecast list, active trade, closed history and aggregate stats.
6. Mini App wiring to server-side API; remove browser-only ledger as source of truth.
7. Deterministic unit/integration tests and adversarial concurrency/idempotency tests.
8. Independent historical replay and out-of-sample validation; report limitations and do not claim profitability without evidence.

## 2026-12-23 implementation checkpoint
- Collector operates in a dedicated D1 and has recorded market candles and quote snapshots.
- User-confirmed checks on the current sample: no M1 gaps, no M5 gaps, no duplicate candle keys, and 7 complete M5 windows matched their five M1 constituents (0 mismatches).
- Quote diagnostics showed three approximately 120-second quote gaps; all three intervals had two Worker runs and a bingx_code_100410 error in the run log. Do not treat minute snapshots as tick-level execution history.
- Existing browser modules include miniapp/gold/paper-ledger.js and paper-execution.js; they are not yet connected to a persistent server-side ledger.
- Added migration 0003_paper_ledger.sql for 100/10 USDT account seed, forecasts, virtual trades, idempotent events and a partial unique index allowing only one PENDING_ENTRY/OPEN trade.
- Added contract_specs to migration 0003 and extended the collector to persist public BingX contract size, quantity/price precision, minimum quantity/notional and maker/taker fee rates whenever the metadata is complete. Missing specs do not stop market-data collection, but must block virtual fills.
- Paper trades now snapshot contract size, quantity/price precision, maker/taker rates and minimum order constraints. Quantity is rounded down to the contract precision; missing fee/sizing metadata blocks trade creation; a fill also records a separate 15-minute default timeout after entry.
- Added parser, schema and repository regression coverage for contract metadata, contract-minimum sizing and timeout storage.
- Added src/paper-store.js with D1 batch-based forecast creation, fill, NOT_FILLED, close and read-snapshot operations. Quantity and Bid/Ask execution sides are derived server-side; insufficient paper balance is rejected; P&L is applied only once because the active account pointer is cleared in the same D1 batch.
- Added test-paper-store.mjs using Node 22 node:sqlite to exercise repository operations against real SQLite semantics: one active trade, opposite observation, NO_TRADE, LONG Ask/Bid, net P&L, duplicate close, NOT_FILLED, insufficient balance and event uniqueness.
- Updated validation and guarded deploy workflows to syntax-check the repository and run both schema and repository tests.
- Exact-head CI passed: run #80 (SHA eaec8912cf43e0f7ae48d643b1202c947342676b), run #79 (SHA 502c11ef01e90cb45df8867722f3b0407d00bbbf), run #82 (SHA 1f9bfedb6ae60413c0d8db1156bed84ae2ccb06a), run #86 (SHA 79d7c7599eeee39553e788e3362cd2dd45432ece), and run #94 (SHA 870f6b3024b3284b237a8bb09b0e0ef3fe87ed03), and run #97 (SHA 5aecd2b53cdc0202591a119112c2a22922a3775a). Run #82 includes LONG Ask/Bid and SHORT Bid/Ask integration cases; run #86 adds contract metadata parsing and schema coverage; run #94 validates contract snapshots, rounded sizing and timeout storage; run #97 validates atomic pending-entry expiry and concurrent forecast creation. Run #98 exposed a test-fixture mistake in the minimum-quantity regression; fixture corrected at SHA 4a0fe4ed66862d24489db9f6b995ce39b283dac0, and run #99 passed. Added a pre-migration table-existence guard to the collector at SHA f8a14e078a06cbe85e781c491f02188ba0092704 so automatic Worker builds do not break candle/quote collection before migration 0003 is applied; Run #101 passed exact-head CI for this guard at SHA f8a14e078a06cbe85e781c491f02188ba0092704. The deploy workflow was skipped by its safety gate, as intended.
- No remote migration was applied. No deliberate manual Worker deployment was triggered.

## Next action
Implement and test the D1 repository module for atomic forecast/trade transitions. Ensure concurrent scheduled invocations cannot open a second trade or double-apply P&L. Only after code and CI pass should a separately approved remote migration/deployment be considered.
