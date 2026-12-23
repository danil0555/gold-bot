# GOLD SCALPER shadow collector

This is an isolated, read-only BingX market-data collector. It never submits orders and writes only to the dedicated D1 research database.

## Dedicated database
- Database name: `gold-scalper-research`
- D1 binding: `GOLD_RESEARCH_DB`
- Database ID is configured in `wrangler.toml`.
- Migration: `migrations/0001_init.sql`

## Deploy
A manual, approval-gated GitHub Actions workflow is provided:
1. Open **Actions → Deploy GOLD shadow collector (manual approval only)**.
2. Select branch `feature/gold-scalper-module`.
3. Press **Run workflow** and enable the confirmation checkbox.
4. The workflow applies the D1 migration remotely, deploys the isolated Worker and checks its `/health` endpoint.
5. Verify the Cloudflare Worker Cron Trigger is `*/5 * * * *` (UTC), then inspect `collection_runs` and `gold_candles` in D1.

The GitHub Actions environment `miniapp-worker-production` must contain `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The API token needs permission to edit Workers Scripts and D1 databases. Secrets are never printed by the workflow.

## What it records
- Actual BingX 1m and 5m candles for the fixed symbol `NCCOGOLD2USD-USDT`.
- Only after public contract metadata says the contract is active and the trading schedule says the market is open.
- Candle rows are idempotent on (symbol, interval, open_time); reruns do not duplicate data.
- Every run records success/error, counts and timestamps.

## Deliberate limitations
- No forecast generation, paper fills, PnL or model training yet.
- No credentials, account endpoints, trading endpoints or order permissions.
- No fallback to XAUT or arbitrary symbols.
- The API symbol still must be confirmed as the user's exact GOLD(XAU)-USDT instrument from a live BingX response. The collector fails closed if metadata/schedule do not match.
- A successful schedule invocation does not guarantee candles are returned; inspect run status and database rows.
