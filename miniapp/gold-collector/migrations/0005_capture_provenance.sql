-- Append-only capture lineage and historical contract metadata.
-- Research-branch proposal only: do not apply remotely without explicit approval.
CREATE TABLE IF NOT EXISTS gold_capture_provenance (
  capture_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES collection_runs(run_id),
  dataset TEXT NOT NULL CHECK (dataset IN ('candlesM1','candlesM5','quotes','contractSpecs')),
  source TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  symbol TEXT NOT NULL,
  price_basis TEXT CHECK (price_basis IS NULL OR price_basis = 'LAST_PRICE'),
  captured_at INTEGER NOT NULL,
  collector_version TEXT NOT NULL,
  row_count INTEGER NOT NULL CHECK (row_count > 0),
  first_event_at INTEGER,
  last_event_at INTEGER,
  CHECK ((first_event_at IS NULL AND last_event_at IS NULL) OR
         (first_event_at IS NOT NULL AND last_event_at IS NOT NULL AND last_event_at >= first_event_at)),
  UNIQUE (run_id, dataset)
);
CREATE INDEX IF NOT EXISTS idx_gold_capture_dataset_time
  ON gold_capture_provenance(dataset, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_gold_capture_run
  ON gold_capture_provenance(run_id);

CREATE TABLE IF NOT EXISTS gold_candle_capture_rows (
  capture_id TEXT NOT NULL REFERENCES gold_capture_provenance(capture_id),
  symbol TEXT NOT NULL,
  interval TEXT NOT NULL CHECK (interval IN ('1m','5m')),
  open_time INTEGER NOT NULL,
  PRIMARY KEY (capture_id, symbol, interval, open_time),
  FOREIGN KEY (symbol, interval, open_time)
    REFERENCES gold_candles(symbol, interval, open_time)
);
CREATE INDEX IF NOT EXISTS idx_gold_candle_capture_lookup
  ON gold_candle_capture_rows(symbol, interval, open_time);

CREATE TABLE IF NOT EXISTS gold_quote_capture_rows (
  capture_id TEXT NOT NULL REFERENCES gold_capture_provenance(capture_id),
  symbol TEXT NOT NULL,
  observed_at INTEGER NOT NULL,
  PRIMARY KEY (capture_id, symbol, observed_at),
  FOREIGN KEY (symbol, observed_at)
    REFERENCES gold_quotes(symbol, observed_at)
);
CREATE INDEX IF NOT EXISTS idx_gold_quote_capture_lookup
  ON gold_quote_capture_rows(symbol, observed_at);

CREATE TABLE IF NOT EXISTS gold_contract_specs_history (
  capture_id TEXT NOT NULL REFERENCES gold_capture_provenance(capture_id),
  symbol TEXT NOT NULL,
  collected_at INTEGER NOT NULL,
  contract_size REAL NOT NULL CHECK (contract_size > 0),
  quantity_precision INTEGER NOT NULL CHECK (quantity_precision BETWEEN 0 AND 12),
  price_precision INTEGER NOT NULL CHECK (price_precision BETWEEN 0 AND 12),
  maker_fee_rate REAL CHECK (maker_fee_rate IS NULL OR maker_fee_rate >= 0),
  taker_fee_rate REAL CHECK (taker_fee_rate IS NULL OR taker_fee_rate >= 0),
  min_quantity REAL NOT NULL CHECK (min_quantity > 0),
  min_notional_usdt REAL NOT NULL CHECK (min_notional_usdt > 0),
  PRIMARY KEY (capture_id, symbol)
);
CREATE INDEX IF NOT EXISTS idx_gold_contract_specs_asof
  ON gold_contract_specs_history(symbol, collected_at DESC, capture_id);

-- Persist endpoint-specific BingX 100410 cooldowns across Cron invocations.
-- Collection intentionally fails closed for the whole market snapshot while
-- any cooldown is active; downstream forecast/notification cycles remain separate.
CREATE TABLE IF NOT EXISTS gold_endpoint_cooldowns (
  endpoint TEXT PRIMARY KEY,
  blocked_until INTEGER NOT NULL,
  error_code TEXT NOT NULL CHECK (error_code = '100410'),
  retry_after_seconds INTEGER NOT NULL CHECK (retry_after_seconds BETWEEN 1 AND 86400),
  message TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (endpoint LIKE '/%')
);
CREATE INDEX IF NOT EXISTS idx_gold_endpoint_cooldowns_blocked
  ON gold_endpoint_cooldowns(blocked_until);

-- Approval marker only: SQL schema above is unchanged by this comment.
