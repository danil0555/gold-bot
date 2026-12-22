# GOLD SCALPER shadow collector

This is an isolated, read-only BingX market-data collector. It never submits orders and writes only to a dedicated D1 research database.

## Before deployment
1. Create a **new** Cloudflare D1 database named `gold-scalper-research`. Do not select or reuse any existing production database.
2. Replace the placeholder `database_id` in `wrangler.toml` with the ID of that newly created D1 database.
3. Apply the migration in `migrations/0001_init.sql`.
4. Deploy this directory as its own Worker named `gold-scalper-shadow-collector`.
5. Confirm the Worker Cron Trigger shows `*/5 * * * *` (UTC), then inspect `collection_runs` and `gold_candles`.

## What it records
- Actual BingX 1m and 5m candles for the fixed symbol `NCCOGOLD2USD-USDT`.
- Only after public contract metadata says the contract is active and the trading schedule says the market is open.
- Candle rows are idempotent on (symbol, interval, open_time); reruns do not duplicate data.
- Every run records success/error, counts and timestamps.

## Deliberate limitations
- No forecast generation, paper fills, PnL or model training yet.
- No credentials, account endpoints, trading endpoints or order permissions.
- No fallback to XAUT or arbitrary symbols.
- A successful schedule invocation does not guarantee candles are returned; inspect run status and database rows.
- This is not active until a dedicated D1 database is created and this Worker is deployed.
