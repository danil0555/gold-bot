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


## Current deployed schema and verified readiness snapshot (2026-12-25 14:37 UTC)

This section supersedes the older schema/lineage description above. The deployed database has migrations **0001–0006**. The latest immutable export was produced by read-only workflow [#51800821143](https://github.com/danil0555/gold-bot/actions/runs/51800821143), artifact `17853199828`, SHA-256 `4c0a8822f89c4e878d4c2a200e93f8475ecafc85d218489eb5fdce92f3d2bbc4`. It includes both the raw export and `gold-market-regime-readiness.json`.

### Current schema additions

- `gold_capture_provenance`: capture ID, collection run ID, dataset, source, endpoint, symbol, price basis, actual capture/receipt timestamp, collector version and event range.
- `gold_candle_capture_rows`: explicit mapping from capture ID to symbol, interval and candle open time.
- `gold_quote_capture_rows`: explicit mapping from capture ID to quote observation time.
- `gold_contract_specs_history`: timestamped historical contract snapshots.
- Migration 0006 adds forecast evaluation time/run, source capture references and outcome lineage to `gold_forecasts`.

**Important availability-time correction:** the base candle row's `collected_at` is bound to the collection cycle's initial timestamp. The collector fetches and validates the closed candle later in the cycle. Therefore `collected_at` alone is not a sufficiently precise point-in-time availability timestamp. For ML/replay eligibility, use `gold_candle_capture_rows` joined to `gold_capture_provenance.captured_at`, and require the capture time to be at or after the candle close and no later than the evaluation time. Rows without that mapping are excluded from training/readiness even if the base candle row exists.

The exporter performs separate SELECT calls rather than a single transactional snapshot. Its current query order reads row-to-capture mappings before capture headers and base market rows last. This avoids orphan mapping rows caused by a collector cycle committing between export queries; new base rows without a mapping remain excluded by the readiness audit. The export is still not an atomic database snapshot.

### Latest read-only inventory

At export time:
- M1 base candles: 2,238 rows.
- M5 base candles: 478 rows.
- Bid/Ask snapshots: 1,821 rows.
- Forecasts: 198 rows (174 SIGNAL, 24 OBSERVATION).
- Collection runs: 2,950.
- Capture provenance headers: 556.
- Candle capture mappings: 278.
- Quote capture mappings: 139.
- Historical contract snapshots: 139.
- M1 capture mappings with valid header and base row: **139**, all consecutive from 2026-12-25 12:17 to 14:35 UTC. Their median capture time was about 47.9 seconds after the M1 candle close. The exporter/readiness audit found zero invalid mappings after the query-order correction.
- The other 2,099 M1 base rows are not point-in-time eligible for ML because they lack a verified capture mapping.

### Actual H1/M15 readiness

The offline readiness report uses only M1 rows with verified capture mappings and actual post-close capture timestamps. It derived:
- H1: 1 complete candle in the latest contiguous segment; the classifier requires 220.
- M15: 8 complete candles in the latest contiguous segment; the classifier requires 120.
- Regime result: `UNCERTAIN`, reason `H1_HISTORY_INCOMPLETE_OR_GAPPED`.
- `tradingEligible=false`; no regime output is wired into the Worker or signal path.

At one verified M1 capture per minute, the 220-H1 warm-up requires roughly nine days of uninterrupted capture from this point. M15 also needs substantially more verified history. This is a data-readiness estimate, not a promise of availability or a signal-frequency target. Do not lower the warm-up threshold merely to make the classifier return a label.

### Forecast outcomes are not realized trading returns

Current forecast labels:
- SIGNAL: 43 TP_HIT, 51 SL_HIT, 61 AMBIGUOUS, 18 EXPIRED, 1 PENDING.
- OBSERVATION: 8 TP_HIT, 8 SL_HIT, 7 AMBIGUOUS, 1 EXPIRED.

The SIGNAL TP share among the 94 unambiguous TP/SL barrier classifications is 43/94 = 45.7%. This is **not** a realized win rate, not net profitability and not proof of fills. It excludes ambiguous/expired/pending outcomes and does not deduct trading costs. Only 19 of 198 forecasts currently have the complete new evaluation/source capture lineage fields; older forecasts must not be retroactively assigned guessed capture times.

### Research eligibility rule

For the first ML training dataset:
1. Use only M1 candles with explicit capture-row mapping and capture header.
2. Use `captured_at` as feature availability time, never base `collected_at` alone.
3. Derive H1/M15 only from complete closed M1 buckets; preserve source capture IDs and maximum source availability time.
4. Exclude incomplete buckets, gaps, ambiguous labels, incomplete cost inputs and missing source provenance from supervised training. Retain them in diagnostic counts.
5. Keep all raw rows unchanged. No interpolation, backfill, inferred fills, synthetic mark prices or guessed contract metadata.
