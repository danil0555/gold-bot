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

## Remote application and deployment completed

- D1 migration workflow #51820942565 SUCCESS: local SQLite migration tests passed, dedicated D1 credentials were present, pending migration list completed, migration 0007 applied, and read-only verification confirmed `gold_depth_snapshots` exists with no FK violations.
- Collector Validation #51820942603 SUCCESS on commit c61cfc7bbe4c7603a86d2ef37c42bcb0472c500e.
- Worker deploy workflow #51821031001 SUCCESS on commit abaa06d0ee8d0890e522bb91dd8767104990bb95. It passed source validation, credential presence, read-only provenance/forecast/depth schema check, remote foreign-key check, Cloudflare deploy and `/health` endpoint check.
- Post-deploy read-only D1 audit #51821158583 SUCCESS: migration list, token/target verification, Telegram bot identity verification (read-only `getMe` only), health/forecast API, schema, foreign keys, collection continuity, cooldowns, forecast/outbox state and depth snapshot aggregate query all completed successfully.
- Read-only export workflow #51821143989 completed the export and regime-readiness steps successfully; artifact ID `17862426061`, 329,825 bytes. Export timestamp `2026-12-25T17:22:03.505Z`.
- Export inventory at that point: M1 2,403; M5 511; quotes 1,986; forecasts 231; collection runs 3,115; capture headers 1,216; candle mappings 608; quote mappings 304; historical contract snapshots 304; depth snapshots 1.
- The first depth row was captured by a real collector cycle and contains 20 levels per side, request start `1798219307713`, response/capture `1798219307895`, exchange event time `1798219307810`, SHA-256 `735e1d40665db857883bee87757a10d2df231c2e5bc98f34a41547494271872b`. One row confirms end-to-end capture only; it is not sufficient for slippage calibration.
- Read-only exporter now includes optional `depth_snapshots`; the D1 audit now checks depth count and event/capture timestamps. No Mini App Pages publication was made.
- No Telegram messages were sent; bot identity was checked read-only. No subscription settings were changed.

## Remaining

- Continue accumulating real depth observations. Do not extrapolate future exits from one snapshot.
- Build an empirical, strictly chronological walk-forward TP/SL exit VWAP/slippage study segmented by notional, spread and volatility.
- Keep all manual entry decisions `НЕ ВХОДИТЬ` until exit-side slippage, fees and funding are fully covered.