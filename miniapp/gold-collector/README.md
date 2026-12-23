# GOLD SCALPER shadow collector

This is an isolated, read-only BingX market-data collector. It never submits orders and writes only to the dedicated D1 research database.

## Dedicated database

- Database name: `gold-scalper-research`
- D1 binding: `GOLD_RESEARCH_DB`
- Database ID is configured in `wrangler.toml`.
- Migrations: `migrations/0001_init.sql` and `migrations/0002_quotes.sql`.

## Deploy

A manual, approval-gated GitHub Actions workflow is provided on the isolated `feature/gold-scalper-module` branch. Deployment requires a separate explicit approval and the Cloudflare credentials in the `miniapp-worker-production` GitHub Environment. Do not dispatch it until the Cloudflare D1 authorization issue has been resolved and the migration plan has been reviewed.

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
- No forecast generation, paper fills, PnL or model training.
- No credentials, account endpoints, trading endpoints or order permissions.
- No fallback to XAUT or arbitrary symbols.
- A successful collection is not evidence of a profitable strategy.
