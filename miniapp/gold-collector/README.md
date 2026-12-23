# GOLD SCALPER shadow collector

This is an isolated, read-only BingX market-data collector. It never submits orders and writes only to the dedicated D1 research database.

## Dedicated database

- Database name: `gold-scalper-research`
- D1 binding: `GOLD_RESEARCH_DB`
- Database ID is configured in `wrangler.toml`.
- Migrations: `migrations/0001_init.sql`, `migrations/0002_quotes.sql`, and `migrations/0003_paper_ledger.sql`.

## Deploy

A manual, approval-gated GitHub Actions workflow is provided on the isolated `feature/gold-scalper-integrated` branch. Deployment requires a separate explicit approval and the Cloudflare credentials in the `miniapp-worker-production` GitHub Environment. Do not dispatch it until the Cloudflare D1 authorization issue has been resolved and the migration plan has been reviewed.

When approved, the workflow applies the D1 migrations remotely, deploys the isolated Worker and checks its `/health` endpoint. The Cron Trigger is configured for once per minute (UTC). These source changes and the research PR do not deploy the collector.

## What it records

- Closed BingX 1m and 5m candles for the fixed symbol `NCCOGOLD2USD-USDT`.
- One public top-of-book Bid/Ask price and size snapshot per scheduled minute via `GET /openApi/swap/v2/quote/bookTicker`.
- Collection-run status, candle count, quote count and timestamps.
- Data is collected only after public contract metadata says the contract is active and the trading schedule says the market is open.
- Candle rows are idempotent on (symbol, interval, open_time); quote rows are idempotent on (symbol, observed_at).

The API symbol still must be confirmed against the user's exact GOLD(XAU)-USDT instrument from a live BingX response. The collector fails closed if metadata/schedule do not match.

## Integrity rules

- Only UTC-aligned candles whose full interval has elapsed are accepted.
- At most the newest still-forming candle may be excluded from a response.
- A gap or additional invalid candle rejects that interval's collection; partial windows are not marked successful.
- Quotes must match the exact contract, have positive sizes, non-crossed Bid/Ask, and an exchange timestamp no older than 15 seconds.

## Deliberate limitations

- No historical backfill; data accumulates only after a separately approved deployment.
- One quote snapshot per minute is not tick data. It cannot reconstruct intraminute spread changes, queue position, slippage, or actual fills.
- The server-side five-minute shadow cycle is implemented in `src/paper-cycle.js`; it creates closed-candle forecasts, reserves at most one virtual trade, attempts fills only on fresh Bid/Ask, and evaluates TP/SL/timeout from closed 1m candles plus a fresh executable quote. The Mini App is wired to the persistent read API, but the new server-side cycle/API are not active until the manual deployment applies migration 0003.
- The read-only paper snapshot API is `GET /api/paper/state`; the GOLD Mini App now reads balance, active trade, closed history and aggregate stats from this server endpoint.
- Server-generated forecasts and virtual trades are displayed from the persistent D1 journal; the browser-local forecast stream and old leverage/margin calculator are no longer used as the GOLD SCALPER source of truth. The server ledger targets a maximum 10 USDT notional without leverage; actual quantity is rounded down to BingX contract precision and the resulting notional is stored.
- Paper execution blocks spreads wider than five contract price ticks and blocks quotes older than 90 seconds by Worker receipt time.
- Virtual exits use LONG Bid / SHORT Ask, BingX taker fee metadata, contract size, and a provisional one-tick-per-side slippage assumption. Same-candle TP/SL ambiguity is SL-first. M1 candle alignment uses the exchange quote timestamp captured at entry; a missing M1 candle after entry causes a conservative DATA_GAP exit at the next fresh executable quote.
- These are simulated research outcomes, not exchange fills. One quote snapshot per minute cannot reconstruct intraminute queue position or true execution.
- No credentials, account endpoints, trading endpoints or order permissions.
- No fallback to XAUT or arbitrary symbols.
- A successful collection is not evidence of a profitable strategy.


## Persistent virtual ledger (migration 0003)

The isolated research D1 now has a third migration, 0003_paper_ledger.sql, which adds:
- One seeded paper account: 100 USDT starting balance and 10 USDT fixed position notional.
- Forecast, virtual-trade and append-only event tables.
- A database-level unique partial index that permits at most one PENDING_ENTRY or OPEN virtual trade.
- Unique event keys for idempotent event writes.

The D1 repository is in src/paper-store.js. It uses D1 batch transactions for state changes and never calls BingX account or order endpoints. LONG entry/exit sides are Ask/Bid; SHORT entry/exit sides are Bid/Ask. Quantity is derived from the fixed notional and fill price. A close updates the account balance once and releases the active-trade pointer in the same transaction.

Before any remote migration, run the schema and repository integration tests:
- python3 test-paper-schema.py
- node --experimental-sqlite test-paper-store.mjs

Migration 0003 has been added to the repository but has NOT been applied to the remote D1 database. The Worker source now wires the paper cycle into its existing once-per-minute Cron and exposes the read-only snapshot API, but these new paths are NOT active until the manual deployment workflow applies migration 0003 and deploys the Worker. The guarded deployment workflow remains manual-approval-only.


## Contract execution specifications

The collector now reads and persists the public BingX contract metadata required for safe paper sizing:
- contract size;
- quantity and price precision;
- minimum quantity and minimum USDT notional;
- maker and taker fee rates.

Source fields follow the public BingX swap contract-info response. If required sizing or fee metadata is missing, market-data collection continues, but the future shadow execution engine must fail closed rather than invent contract units or fee assumptions. The metadata is refreshed on each successful collection cycle.
