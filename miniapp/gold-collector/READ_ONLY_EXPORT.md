# Read-only GOLD research D1 export

This is a manual, read-only export recipe for the already-created research database `gold-scalper-research`. Every statement below is a `SELECT`; it does not create, alter, delete, or update anything.

## Important schema boundary

The currently approved remote schema is migrations `0001_init.sql` and `0002_quotes.sql` only. Migration `0003_paper_ledger.sql` is prepared in the repository but has **not** been applied remotely. Therefore do not expect `contract_specs`, `paper_accounts`, `paper_forecasts`, `paper_trades`, or `paper_events` to exist in the remote database.

The collector Worker has not been confirmed deployed. Source code and a configured D1 binding are not evidence that collection has started. First export the run summary and counts; if there are no rows, there is no historical fixture to replay.

## Where to run

Open the Cloudflare dashboard for D1 database `gold-scalper-research`, use its SQL/console query interface, and run each statement separately. Export each result set as CSV if the interface offers CSV export. Do not run any migration or write statement as part of this procedure.

## 1. Collection run audit

```sql
SELECT
  run_id,
  started_at,
  completed_at,
  status,
  candles_seen,
  quotes_seen,
  error,
  completed_at - started_at AS duration_ms
FROM collection_runs
ORDER BY started_at ASC
LIMIT 20000;
```

This table records run IDs and aggregate counts, but the current candle and quote tables do not carry `run_id`. Do not attach individual rows to a collection run by guessing from nearest timestamps.

## 2. Dataset inventory

```sql
SELECT
  interval,
  COUNT(*) AS row_count,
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

## 3. M1 candles

```sql
SELECT
  symbol, interval, open_time, open, high, low, close, volume, collected_at
FROM gold_candles
WHERE interval = '1m'
ORDER BY open_time ASC
LIMIT 12000;
```

## 4. M5 candles

```sql
SELECT
  symbol, interval, open_time, open, high, low, close, volume, collected_at
FROM gold_candles
WHERE interval = '5m'
ORDER BY open_time ASC
LIMIT 2500;
```

## 5. Bid/Ask snapshots

```sql
SELECT
  symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at
FROM gold_quotes
ORDER BY observed_at ASC
LIMIT 12000;
```

## 6. What this export can and cannot prove

- `open_time` / `observed_at` and `collected_at` are Unix epoch milliseconds in the current collector implementation.
- Candle rows do not store the BingX endpoint, price basis label, collector version, capture ID, or collection `run_id`.
- Quote rows do not store endpoint, collector version, capture ID, or collection `run_id`.
- `collection_runs` contains run IDs and counts but has no foreign-key relationship to individual candle/quote rows.
- Public contract metadata is not part of the currently applied 0001/0002 schema. Do not use the un-applied 0003 table definition as evidence of remotely stored metadata.
- The collector source obtains candles from BingX swap klines and quotes from the public bookTicker endpoint, but source code alone cannot prove that a particular existing database row came from that endpoint.
- No mark-price candle history is stored by this schema. Last-price candles must not be used as mark-price liquidation evidence.
- A one-snapshot-per-minute quote series is sampled top-of-book data, not tick history or executable fill proof.

If the tables are empty, report that no collected history is available. If rows exist, preserve the CSV files unchanged and record the export time separately before transforming them into a replay fixture. Missing provenance must remain explicitly unknown; do not fabricate provenance fields to satisfy the diagnostic report.
