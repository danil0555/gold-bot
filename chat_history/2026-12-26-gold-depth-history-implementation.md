# GOLD SCALPER — depth-history capture implementation

Date: 2026-12-26
Branch: research/telegram-mini-app

## Implemented on the research branch

- Added migration `0007_order_book_depth_history.sql` with append-only `gold_depth_snapshots` linked to `collection_runs`.
- Added a dedicated Wrangler migration config and environment-gated workflow that applies only migration 0007 and verifies the table plus foreign-key integrity.
- Collector now requests the exact GOLD USDT-M public depth endpoint once per successful collection cycle, with limit 20.
- Strict parser checks event-time freshness, future timestamps, non-empty levels, positive finite prices/quantities, bid-descending / ask-ascending order, uncrossed top of book and monotonic request/response timestamps.
- Persisted raw bid/ask level arrays, exchange event time, request start, response receipt/capture time, level count, SHA-256 payload hash, endpoint, collector version and collector run ID.
- No historical backfill. One depth snapshot row per successful cycle; no separate per-level row explosion.
- Added deterministic parser and integration assertions plus SQLite migration/constraint tests.
- Collector deploy gate now requires the depth-history table as well as the existing provenance and forecast-lineage schema.

## Validation

- Collector Validation #51820746807 failed only in the manual workflow guard step because its expected schema-ready status string had not been updated after adding the depth table. Collector source tests and migration/schema checks passed in that run.
- Updated the guard to the new `provenance_forecast_lineage_and_depth_schema_ready` marker and added YAML parsing of the new migration workflow.
- Latest Collector Validation #51820823395 was running at the last checkpoint; do not claim pass until it finishes.

## Deployment boundary

- No remote D1 migration has been applied yet.
- No Worker deployment has been run.
- The existing deployed Collector is still schema-compatible with the old D1 schema; new depth writes will begin only after migration 0007 succeeds and the Worker deploy workflow verifies it.
- Mini App Pages publication is not part of this change.
- Real exchange orders and Paper Engine remain disabled. Manual-entry decisions remain `НЕ ВХОДИТЬ` until exit-side slippage and all net costs have credible coverage.

## Next steps

1. Confirm latest Collector Validation passes on current branch head.
2. Apply only migration 0007 through the environment-gated workflow; verify the new table and foreign keys.
3. Deploy the updated isolated GOLD Collector only after migration verification succeeds.
4. Confirm `/health`, then audit the D1 table count and timestamp progression read-only.
5. Accumulate depth observations and build a walk-forward, strictly point-in-time exit-side VWAP/slippage study before enabling any entry approval.
