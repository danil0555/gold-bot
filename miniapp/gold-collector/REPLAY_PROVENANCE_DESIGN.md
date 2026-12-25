# GOLD SCALPER replay provenance, historical contract metadata and forecast evaluation lineage

Status (2026-12-25): migration 0005 and its collector capture code are applied/deployed on the isolated GOLD research Worker. Migration 0006 and forecast evaluation/source-capture references are a research-branch-only draft; they have NOT been applied to remote D1 and the Worker has NOT been deployed with this newer forecast code. Separate manual migration and deployment gates remain in place.

## Why this is needed

The current collector stores market rows without a capture/run relationship. `gold_candles.collected_at` is set only when a new primary-key row is inserted; later Cron cycles use `INSERT OR IGNORE`, so it is not a complete record of every capture that observed that candle. Quotes are keyed by exchange `observed_at`. The current `contract_specs` table is overwritten by symbol and retains only the latest snapshot.

A trustworthy historical replay needs to know which collector version and endpoint observed each market row, and which contract metadata was known at each decision boundary. Inferring those facts from nearby timestamps or today's metadata would introduce survivorship/look-ahead assumptions.

## Design goals

1. Preserve existing production tables and endpoints; add append-only research lineage.
2. Keep the one-minute collector read-only with respect to the exchange: public market-data GETs only, no order endpoints.
3. Link every observed candle/quote row to the capture that returned it, including rows already present in the deduplicated base tables.
4. Retain every contract metadata snapshot instead of only the latest.
5. Keep source, endpoint, collector version, capture ID, event-time range and receipt time explicit.
6. Fail closed if lineage is missing or conflicting. Never synthesize provenance in the replay fixture.
7. Do not activate Paper Engine or real trading.

## Implemented append-only capture tables (migration 0005; applied remotely 2026-12-25)

```sql
CREATE TABLE IF NOT EXISTS gold_capture_provenance (
  capture_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES collection_runs(run_id),
  dataset TEXT NOT NULL CHECK (dataset IN ('candlesM1','candlesM5','quotes','contractSpecs')),
  source TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  symbol TEXT NOT NULL,
  price_basis TEXT CHECK (price_basis IS NULL OR price_basis IN ('LAST_PRICE','MARK_PRICE')),
  captured_at INTEGER NOT NULL,
  collector_version TEXT NOT NULL,
  row_count INTEGER NOT NULL CHECK (row_count >= 0),
  first_event_at INTEGER,
  last_event_at INTEGER,
  UNIQUE (run_id, dataset)
);

CREATE INDEX IF NOT EXISTS idx_gold_capture_dataset_time
  ON gold_capture_provenance(dataset, captured_at);

CREATE TABLE IF NOT EXISTS gold_candle_capture_rows (
  capture_id TEXT NOT NULL REFERENCES gold_capture_provenance(capture_id),
  symbol TEXT NOT NULL,
  interval TEXT NOT NULL CHECK (interval IN ('1m','5m')),
  open_time INTEGER NOT NULL,
  PRIMARY KEY (capture_id, symbol, interval, open_time),
  FOREIGN KEY (symbol, interval, open_time)
    REFERENCES gold_candles(symbol, interval, open_time)
);

CREATE TABLE IF NOT EXISTS gold_quote_capture_rows (
  capture_id TEXT NOT NULL REFERENCES gold_capture_provenance(capture_id),
  symbol TEXT NOT NULL,
  observed_at INTEGER NOT NULL,
  PRIMARY KEY (capture_id, symbol, observed_at),
  FOREIGN KEY (symbol, observed_at)
    REFERENCES gold_quotes(symbol, observed_at)
);

CREATE TABLE IF NOT EXISTS gold_contract_specs_history (
  symbol TEXT NOT NULL,
  collected_at INTEGER NOT NULL,
  contract_size REAL NOT NULL CHECK (contract_size > 0),
  quantity_precision INTEGER NOT NULL CHECK (quantity_precision BETWEEN 0 AND 12),
  price_precision INTEGER NOT NULL CHECK (price_precision BETWEEN 0 AND 12),
  maker_fee_rate REAL,
  taker_fee_rate REAL,
  min_quantity REAL NOT NULL CHECK (min_quantity > 0),
  min_notional_usdt REAL NOT NULL CHECK (min_notional_usdt > 0),
  PRIMARY KEY (symbol, collected_at)
);
```

Migration 0005 is additive and has been applied remotely after explicit approval. It preserves the existing base tables and adds capture manifests, mapping tables, historical contract snapshots and persistent endpoint cooldown state.

## Collector capture implementation (migration 0005)

- Generate one `run_id` at the start of each scheduled cycle and reuse it for success/failure logging and all capture records.
- Assign an immutable capture ID per dataset, e.g. `<run_id>:candlesM1`, `<run_id>:candlesM5`, `<run_id>:quotes`, `<run_id>:contractSpecs`.
- Record exact source/endpoint constants and a source-controlled collector version. Do not put credentials or signed URLs in provenance.
- Record `captured_at` after the corresponding response is received; retain exchange `open_time` / `observed_at` separately from receipt time.
- For each candle/quote row returned in a capture, insert a mapping row even if the deduplicated base row already existed. This is the essential fix for `INSERT OR IGNORE` lineage loss.
- Append every valid contract response to `gold_contract_specs_history`; continue updating `contract_specs` only as the latest-value compatibility table.
- Mark persisted K-lines as `LAST_PRICE`. Do not label them `MARK_PRICE`; active collection does not currently persist mark-price candles.
- Batch writes atomically where practical; if a capture fails, record a failed run and do not leave provenance claiming a complete dataset when its row mappings were not committed.

## Replay fixture v2

- Replace the single `contractSpecs` snapshot with chronological `contractSpecsHistory` entries.
- At each forecast boundary, select the latest metadata snapshot with `collected_at <= boundary`; if none exists, skip and count the boundary as unresolved.
- Resolve candle/quote provenance through capture mapping tables. If a replay window spans multiple collector versions/endpoints, report the split and either segment the replay or mark the fixture conflicted.
- Require explicit `LAST_PRICE` basis for the current signal/entry/exit replay. State clearly that this does not model mark-price liquidation.
- Keep exchange event time and collector receipt time distinct. Never backfill a missing timestamp or quote.
- Report capture coverage, duplicate observations, gaps, stale quotes, contract-spec age at each decision, unresolved entries/exits, and all fee/slippage scenarios.
- Preserve the one-active-position rule and conservative SL-first handling for same-candle TP/SL ambiguity.

## Validation before any migration/deploy

1. Unit-test capture mapping for both newly inserted and already-existing candles.
2. Test duplicate Cron invocation and idempotent capture IDs.
3. Test a contract-spec change mid-history and prove replay selects only metadata available at each boundary.
4. Test mixed collector versions and missing capture mappings fail closed.
5. Test a missing quote or data gap remains unresolved rather than receiving a synthetic fill.
6. Run existing Mini App and Collector validation suites.
7. Review migration SQL and D1 write volume/retention. The mapping tables grow with repeated observations and need a bounded retention/export policy.
8. Obtain separate explicit user approval before applying any D1 migration or deploying Worker changes.

## Non-goals

- No real exchange orders.
- No Paper Engine activation.
- No production threshold/weight tuning.
- No FadeHost/main bot changes.
- No Telegram alert-policy changes.
- No Pages publication.


## Research-branch implementation checkpoint — 2026-12-25

Implemented in the isolated branch:

- `migrations/0005_capture_provenance.sql`: append-only capture manifest, candle and quote observation mappings, and historical contract-spec snapshots. Composite foreign keys require every mapping to point to a real base row; every capture requires a recorded collection run.
- `src/index.js`: each scheduled cycle now allocates one run ID and passes it through the success/error path. Successful market-data writes insert the run row first in the same D1 batch, then base rows, latest compatibility contract row, capture manifests, row mappings, and immutable contract snapshots. Candle provenance explicitly records `LAST_PRICE`; no mark-price claim is made.
- `test-capture-provenance.py`: SQLite tests cover repeated observations of an existing deduplicated candle, quote mapping, as-of contract fee selection, foreign-key fail-closed behavior, and idempotent re-execution of the additive migration.
- Collector CI and the manual deployment preflight now include the provenance schema test.

Important: the change is not yet a production data source. Existing historical rows have no backfilled capture lineage or historical contract snapshots. Only captures made after a separately approved migration + Worker deployment can populate the new tables. No historical backfill is permitted from approximate timestamps or the latest contract snapshot.

Before deployment approval:
1. Review the exact migration and worker diff.
2. Confirm D1 foreign-key constraints and batch statement limits against the actual remote D1 configuration.
3. Validate run-level failure handling and ensure failed batches do not leave partial capture manifests.
4. After a separately approved rollout, verify multiple consecutive Cron captures via read-only audit before using any new data in replay.


## Forecast evaluation lineage draft — migration 0006 (not applied)

The 2026-12-25 export showed that `gold_forecasts.created_at` is the logical five-minute slot boundary, not the wall-clock evaluation time. The selected quote is received later in the same scheduled cycle. To make this distinction auditable, the research branch now contains:

- `evaluated_at`: wall-clock timestamp captured immediately before the forecast row is persisted;
- `evaluation_run_id`: the scheduler's collection-run ID, passed from `runScheduledCycle` into the forecast cycle;
- `source_m1_capture_id`, `source_m5_capture_id`, `source_quote_capture_id`, `source_contract_capture_id`: nullable foreign keys to the exact capture manifests resolved from the source-row mapping tables/history;
- exporter compatibility: new forecast columns are selected only when the `evaluated_at` column exists, so the existing remote 0001–0005 schema can still be exported read-only;
- tests cover persisted wall-clock evaluation time, run ID propagation, exact source capture references, SQLite foreign-key enforcement and schema migration.

Migration file: `migrations/0006_forecast_evaluation_lineage.sql`. It is additive but not idempotent under repeated raw SQL execution (SQLite `ALTER TABLE ADD COLUMN`); apply only through Wrangler migration tracking after checking remote state. A separate workflow and Wrangler config are gated by `confirm_gold_forecast_lineage_migration=true` or the explicit commit marker `[apply-approved-gold-forecast-lineage]`. Neither has been approved or run. The Worker deployment preflight now requires all six columns and a clean FK check, so the new Worker code cannot be deployed against the current 0005 schema by mistake.

Legacy forecasts remain NULL in the new fields; no retroactive values are fabricated. The exporter retains the old schema query until migration 0006 is present. No migration, D1 write, Worker deployment or Pages publication occurred during this implementation.


## Conservative forecast outcome evaluation draft (migration 0006; not applied)

The user-facing GOLD history must distinguish delivery from outcome. The research branch now drafts a server-side evaluator, independent of Paper Engine:
- Only fully closed M1 LAST_PRICE OHLC candles are evaluated, beginning at the forecast slot and ending at its expiry.
- Entry zone must be touched before a TP/SL outcome can be scored.
- If entry and a barrier are touched in the same OHLC candle, or both TP and SL are touched in one candle, classify `AMBIGUOUS`; OHLC cannot establish intrabar order.
- Terminal states: `TP_HIT`, `SL_HIT`, `NOT_TRIGGERED`, `EXPIRED`, `AMBIGUOUS`, `DATA_GAP`. In-progress forecasts remain `PENDING`.
- Missing/invalid M1 intervals fail closed as `DATA_GAP`; no interpolation. Ambiguous/data-gap cases are not counted as wins or losses.
- `EXPIRED` means entry was reached but neither barrier was hit by the expiry; it is not counted as a TP or SL.
- Outcome capture link is stored when a matching provenance mapping exists; otherwise NULL.
- The API exposes aggregate outcome counts; the UI shows TP, SL, untriggered, pending and excluded ambiguous/data-gap totals.

This is a research classification of price-path outcomes, not a fill simulator. It does not account for actual execution, slippage, fees, funding or exchange mark-price triggers. Do not label TP_HIT as a realized profitable trade. Fee-aware net PnL must remain unavailable unless the necessary historical contract/fee data and execution assumptions are defensible.

The outcome columns are appended to draft migration 0006. It is still unapplied; the Worker deployment preflight requires all 12 new forecast columns and clean FK integrity. Paper Engine and real orders remain disabled.
