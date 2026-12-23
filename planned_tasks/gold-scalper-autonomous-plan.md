# GOLD SCALPER — implementation plan

Updated: 2026-12-23
Repository: danil0555/gold-bot
Working branch: feature/gold-scalper-module
Branch checkpoint before this documentation update: 955b2461998bc630d9789ed3ce5ceabb2e9ad32b

## Hard boundaries
- Work only on the isolated GOLD SCALPER research product, its dedicated Worker/D1 and the isolated `miniapp/gold/**` UI.
- Do not modify `main.py`, production `main`, FadeHost runtime, production DB/schema, Strategy A/B, live risk or live-trading settings.
- No private BingX account API, real orders, leverage, secrets changes or Pages publication.
- Remote D1 migrations and deliberate Worker deployment require separate explicit user approval.
- `REAL_TRADING_ENABLED` remains False.

## Product invariants
- Instrument: `NCCOGOLD2USD-USDT`; public market-data API only.
- Forecast cadence: 5 minutes, based only on closed M1/M5 candles.
- Virtual starting balance: 100 USDT; fixed position notional: 10 USDT.
- At most one active virtual trade globally. Opposite forecasts remain observation-only.
- LONG entry uses Ask and exit uses Bid; SHORT entry uses Bid and exit uses Ask.
- Use contract-derived size, precision, minimums and taker fee; missing/stale metadata blocks execution.
- Fees and conservative slippage are charged; TP/SL/timeout; SL-first for ambiguous historical bars.
- Maximum virtual holding time is 10 minutes. NO_TRADE and NOT_FILLED do not change balance.

## Ordered implementation backlog
1. [done in code] D1 paper-ledger schema with DB-enforced one-active-trade constraint, idempotent event journal, contract snapshots and engine-run journal. Remote migration 0003 is NOT applied.
2. [done in code] D1 repository primitives for forecast creation, pending expiry, fill, close, account snapshot, contract sizing and idempotent P&L.
3. [done in code] Enforce the agreed short horizon: default and hard maximum are both 10 minutes.
4. [done in code] Scheduled server-side shadow engine. It manages pending/open trades each minute and evaluates a candidate forecast only at the five-minute boundary from closed candles.
5. [done as experimental v1] Candidate model: M5 EMA 8/21 trend alignment + M1 EMA 5/13 momentum + candle direction and volume confirmation. ATR-based entry/TP/SL. This is not historically validated and must not be presented as profitable.
6. [done in code] Read-only Worker endpoint `GET /api/v1/paper/snapshot`; public write methods are not exposed. CORS is restricted to the Pages origin and loopback development origins.
7. [done in code, not published] Isolated GOLD Mini App now reads the server-side paper snapshot; localStorage forecast previews remain separately labelled and are not the virtual-ledger source of truth.
8. [done in code] Deterministic SQLite tests for stale data, Ask/Bid entry/exit, fees, slippage, timeout, SL-first, concurrency, idempotency and API read-only behavior.
9. [next] Build a historical quote-snapshot replay and out-of-sample validation. Track missing data and limitations; do not infer tick fills from one-minute quotes.
10. [next] Add timestamped contract-spec history so replay uses the contract/fee snapshot valid at each historical entry.
11. [blocked by explicit approval] Apply D1 migration 0003 and deliberately deploy the Worker only after code, CI and migration plan are reviewed.

## Engine v1 operational rules
- Collector requests 30 M1 and 26 M5 candles. The accepted candle-age window is 3 hours so the complete 26-bar M5 window (130 minutes) is not rejected as stale.
- Engine requires 22 continuous closed M1 and 22 continuous closed M5 candles.
- Quote must be no older than 15 seconds; contract metadata no older than 5 minutes; M1/M5 last-closed candle age limits are 2/6 minutes.
- Entry zone is ±0.10 ATR around executable Ask/Bid; pending window is 90 seconds.
- TP distance is 1.25 ATR; SL distance is 0.90 ATR; post-fill timeout is 10 minutes.
- LONG entry/exit = Ask/Bid; SHORT entry/exit = Bid/Ask.
- Fee uses the trade's immutable taker-fee snapshot. Slippage is charged as one price tick per side; spread is naturally reflected in Ask/Bid execution.
- Live engine uses fresh quote snapshots for execution decisions. It does not infer a live fill from candle OHLC. The historical bar resolver returns SL-first when both levels are crossed in one bar.
- If collection fails, engine still runs expiry checks; fill/close remain blocked unless quote and contract data are fresh.
- Engine decisions are recorded in `paper_engine_runs`. Forecasts with no aligned setup are recorded as NO_SETUP in the run journal, not fabricated as directional forecasts.

## Verified market-data state and limitations
- User-confirmed sample checks: no M1 gaps, no M5 gaps, no duplicate candle keys; 7 complete M5 windows matched their five M1 constituents (0 mismatches).
- Three earlier quote gaps were approximately 120 seconds; each contained two Worker runs and a `bingx_code_100410` error. Root cause is not established.
- One quote snapshot per minute cannot reconstruct tick-level fills, spread path, queue position or intraminute TP/SL ordering.
- No historical backfill beyond the recent public API window is guaranteed. Replay must disclose sample length and quote gaps.
- The model is a research candidate only; no OOS results or profitability claims exist.

## Read-only Mini App API
- `GET /health`
- `GET /api/v1/paper/snapshot?limit=30`
- GET/OPTIONS only; no public mutation endpoint.
- CORS: `https://danil0555.github.io` plus `localhost` / `127.0.0.1` for local browser testing.
- Mini App panel displays server balance, active trade, closed history and aggregate stats. It is not published.

## 2026-12-23 latest code and CI checkpoint
- Added `src/shadow-engine.js`, integrated after each collection attempt in the isolated Worker.
- Added deterministic integration coverage in `test-shadow-engine.mjs`: fresh/stale guards, M5/M1 aligned candidate, SL-first resolver, pending forecast, LONG Ask fill, hard 10-minute timeout, LONG Bid stop exit, fees/slippage and read-only D1 snapshot API.
- Added `paper_engine_runs` to migration 0003.
- Added GET-only snapshot API with strict CORS and explicit 503 while the remote paper ledger is not initialized.
- Added server-ledger panel to `miniapp/gold/index.html` / `gold.js`; local browser forecasts remain separate.
- Corrected a 26×5m window parser-age mismatch: 2h max age rejected the oldest candles in a 130m M5 request; max age is now 3h and the stale-candle test uses a 4h-old row.
- Exact-head collector validation run 51357338608 passed on SHA 91a6c75a622c82ca34167dfe0e80667cd7181f4e, including D1 repository, shadow-engine and read-only API integration tests.
- Collector validation run 51357091531 passed on SHA 984278cda58ae03e8f139fe819245a1f29af94ec.
- Mini App validation run 51357091707 passed on SHA 984278cda58ae03e8f139fe819245a1f29af94ec before the server-ledger panel was added.
- Run 51357503187 exposed a WebKit CORS failure because the local browser smoke test uses a loopback origin. The Worker now allows only loopback development origins in addition to the production Pages origin; follow-up validation is queued.
- At documentation time, latest collector validation run 51357972349 and Mini App validation run 51357972372 were queued on commit 700ea107b353eb67761b84b4428c1cf4d8630262. Do not mark them passed until GitHub reports success.
- Protected deploy workflow runs are skipped by the manual-approval gate. No remote D1 migration 0003, deliberate Worker deployment or Pages publication was performed.

## Next action
Verify the latest collector and Mini App CI after the loopback CORS and three-hour candle-window fixes. Then implement timestamped contract-spec history and a deterministic quote-snapshot replay. Do not apply migration 0003 or deploy remotely without separate explicit approval.
