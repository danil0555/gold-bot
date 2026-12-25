# Read-only GOLD research D1 export

This procedure is strictly read-only. Every SQL statement is a `SELECT`; it does not create, alter, delete, or update anything.

## Current remote schema (verified against repository migrations and deployed workflow history)

The GOLD research database uses migrations `0001_init.sql` through `0004_telegram_alerts.sql`:
- `gold_candles`: M1/M5 OHLCV plus collector receipt time.
- `gold_quotes`: sampled public Bid/Ask snapshots plus exchange-observed and collector-received timestamps.
- `collection_runs`: aggregate collector run status/counts.
- `contract_specs`: the latest contract metadata snapshot for the symbol.
- `gold_forecasts`, `gold_telegram_subscriptions`, `gold_telegram_outbox`: forecast history and opt-in alert delivery.

The old statement that only migrations 0001/0002 were applied and that the Collector was not deployed is obsolete. The isolated Collector was deployed and the 0003/0004 migrations were applied; do not rerun migrations as part of this export.

## Important replay limitations in the current schema and collector

The current collector source uses:
- swap K-line endpoint `/openApi/swap/v3/quote/klines` for persisted M1/M5 candles;
- public swap `bookTicker` endpoint for persisted Bid/Ask snapshots;
- swap `contracts` endpoint for contract metadata.

However, the current persisted rows do **not** contain endpoint, source version, capture ID, or a foreign key to `collection_runs`. Do not fabricate row-level provenance by joining on nearby timestamps. The collector's mark-price parsing helpers are not used by the active `collect()` persistence path: `gold_candles` currently contains last-price K-lines, not mark-price history. Last-price candles are not liquidation-price evidence.

The `contract_specs` row is upserted by symbol on each collection cycle. It is a latest-value table, not a historical contract-spec timeline. The replay harness requires contract metadata timestamped no later than each forecast boundary; therefore the current single-row metadata table cannot support a defensible multi-day historical replay across earlier periods. Do not copy today's metadata backward and present it as historical fact.

The quote series is sampled top-of-book data (normally around one observation per minute), not tick history or proof of executable fills. It cannot establish queue position, depth, intraminute spread path, latency, market impact, or exchange-confirmed execution.

## Where to run

Open the Cloudflare dashboard, select D1 database `gold-scalper-research`, and use its SQL/console query interface. Run each query separately. Export result sets as CSV if the interface offers CSV export. Preserve exported files unchanged and record the export time separately. Do not run migrations or write statements.

## 1. Collection run audit

```sql
SELECT
  run_id, started_at, completed_at, status,
  candles_seen, quotes_seen, error,
  completed_at - started_at AS duration_ms
FROM collection_runs
ORDER BY started_at ASC
LIMIT 20000;
```

This is an aggregate run log only. Candle and quote rows have no `run_id` relationship.

## 2. Dataset inventory

```sql
SELECT
  interval, COUNT(*) AS row_count,
  MIN(open_time) AS first_open_time,
  MAX(open_time) AS last_open_time,
  MIN(collected_at) AS first_collected_at,
  MAX(collected_at) AS last_collected_at,
  COUNT(DISTINCT symbol) AS symbol_count
FROM gold_candles
GROUP BY interval
ORDER BY interval;
```

```sql
SELECT
  COUNT(*) AS row_count,
  MIN(observed_at) AS first_observed_at,
  MAX(observed_at) AS last_observed_at,
  MIN(collected_at) AS first_collected_at,
  MAX(collected_at) AS last_collected_at,
  COUNT(DISTINCT symbol) AS symbol_count
FROM gold_quotes;
```

## 3. M1 and M5 candles

```sql
SELECT
  symbol, interval, open_time, open, high, low, close, volume, collected_at
FROM gold_candles
WHERE symbol = 'NCCOGOLD2USD-USDT' AND interval = '1m'
ORDER BY open_time ASC
LIMIT 12000;
```

```sql
SELECT
  symbol, interval, open_time, open, high, low, close, volume, collected_at
FROM gold_candles
WHERE symbol = 'NCCOGOLD2USD-USDT' AND interval = '5m'
ORDER BY open_time ASC
LIMIT 2500;
```

## 4. Bid/Ask snapshots

```sql
SELECT
  symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at
FROM gold_quotes
WHERE symbol = 'NCCOGOLD2USD-USDT'
ORDER BY observed_at ASC
LIMIT 12000;
```

## 5. Latest contract metadata

```sql
SELECT
  symbol, contract_size, quantity_precision, price_precision,
  maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt,
  collected_at
FROM contract_specs
WHERE symbol = 'NCCOGOLD2USD-USDT';
```

This query returns the current/latest snapshot only. It must not be treated as a historical series.

## 6. Forecast history and alert state

```sql
SELECT
  forecast_id, created_at, expires_at, side, status, status_reason,
  score, model_version, source_m1_open_time, source_m5_open_time,
  source_quote_observed_at, payload_json
FROM gold_forecasts
ORDER BY created_at ASC
LIMIT 20000;
```

```sql
SELECT
  telegram_user_id, enabled, created_at, updated_at
FROM gold_telegram_subscriptions;
```

Do not export or disclose Telegram user identifiers outside the private research workspace.

## 7. Replay eligibility decision

A replay fixture must preserve the exported rows unchanged and explicitly distinguish:
- exchange event time (`open_time` / `observed_at`);
- collector receipt time (`collected_at`);
- source/endpoint/version/capture provenance (currently absent from individual market-data rows);
- contract metadata as-of each forecast boundary (currently unavailable historically because `contract_specs` is latest-value only);
- candle price basis (`LAST_PRICE` for persisted K-lines; no persisted mark-price history).

The existing `replay-data-quality.mjs` must report missing provenance as UNVERIFIED/PARTIAL. Never fill required provenance fields with guessed values merely to make a diagnostic report green. The existing replay harness must not be run as a historical performance test until contract metadata is historically valid and the missing provenance limitations are explicitly resolved or the replay is redesigned to report them as unresolved.

A safe next engineering step is to propose (not apply) a narrowly scoped append-only history/provenance schema and collector change. That requires separate explicit approval before any D1 migration or Worker deployment. Until then, the current database can support read-only inventory, coverage and forecast-frequency diagnostics, but not a fully defensible multi-day execution replay.

## 8. Evidence limits

- No mark-price candle history is persisted by the active collector path.
- One sampled Bid/Ask observation per minute is not a tick stream or executable fill proof.
- A clean synthetic fixture test proves deterministic code behavior only, not historical strategy performance.
- Do not claim profitability from this dataset without a chronological out-of-sample evaluation and realistic cost/slippage sensitivity.
