-- Persistent, isolated virtual ledger for GOLD SCALPER. No exchange orders.
-- Persist per-run metadata counts so incomplete D1 history cannot look like a full collection.
ALTER TABLE collection_runs ADD COLUMN contract_specs_seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE collection_runs ADD COLUMN contract_specs_history_seen INTEGER NOT NULL DEFAULT 0;

-- One active virtual trade is enforced at the database layer, not just in UI code.
CREATE TABLE IF NOT EXISTS paper_accounts (
  account_id TEXT PRIMARY KEY,
  initial_balance_usdt REAL NOT NULL CHECK (initial_balance_usdt > 0),
  balance_usdt REAL NOT NULL CHECK (balance_usdt >= 0),
  position_notional_usdt REAL NOT NULL CHECK (
    position_notional_usdt > 0
    AND position_notional_usdt <= initial_balance_usdt
  ),
  active_trade_id TEXT,
  state_version INTEGER NOT NULL DEFAULT 0 CHECK (state_version >= 0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO paper_accounts (
  account_id, initial_balance_usdt, balance_usdt,
  position_notional_usdt, active_trade_id, state_version,
  created_at, updated_at
) VALUES (
  'gold-scalper-default', 100.0, 100.0,
  10.0, NULL, 0, 0, 0
);

CREATE TABLE IF NOT EXISTS paper_forecasts (
  forecast_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  status TEXT NOT NULL CHECK (
    status IN ('PENDING_ENTRY', 'OBSERVATION_ONLY', 'NO_TRADE', 'NOT_FILLED', 'OPEN', 'CLOSED')
  ),
  status_reason TEXT,
  entry_min REAL NOT NULL CHECK (entry_min > 0),
  entry_max REAL NOT NULL CHECK (entry_max >= entry_min),
  take_profit REAL NOT NULL CHECK (take_profit > 0),
  stop_loss REAL NOT NULL CHECK (stop_loss > 0),
  model_version TEXT NOT NULL,
  score REAL,
  source_m1_open_time INTEGER,
  source_m5_open_time INTEGER,
  source_quote_observed_at INTEGER,
  payload_json TEXT NOT NULL DEFAULT '{}',
  CHECK (
    (side = 'LONG' AND stop_loss < entry_min AND take_profit > entry_max)
    OR
    (side = 'SHORT' AND take_profit < entry_min AND stop_loss > entry_max)
  )
);

CREATE INDEX IF NOT EXISTS idx_paper_forecasts_created
  ON paper_forecasts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_paper_forecasts_status
  ON paper_forecasts(status, created_at DESC);

CREATE TABLE IF NOT EXISTS paper_trades (
  trade_id TEXT PRIMARY KEY,
  forecast_id TEXT NOT NULL UNIQUE REFERENCES paper_forecasts(forecast_id),
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  status TEXT NOT NULL CHECK (status IN ('PENDING_ENTRY', 'OPEN', 'CLOSED', 'NOT_FILLED', 'CANCELLED')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  position_notional_usdt REAL NOT NULL CHECK (position_notional_usdt > 0),
  quantity REAL CHECK (quantity IS NULL OR quantity > 0),
  contract_size REAL NOT NULL CHECK (contract_size > 0),
  quantity_precision INTEGER NOT NULL CHECK (quantity_precision BETWEEN 0 AND 12),
  price_precision INTEGER NOT NULL CHECK (price_precision BETWEEN 0 AND 12),
  maker_fee_rate REAL CHECK (maker_fee_rate IS NULL OR maker_fee_rate >= 0),
  taker_fee_rate REAL NOT NULL CHECK (taker_fee_rate >= 0),
  min_quantity REAL NOT NULL CHECK (min_quantity > 0),
  min_notional_usdt REAL NOT NULL CHECK (min_notional_usdt > 0),
  entry_min REAL NOT NULL CHECK (entry_min > 0),
  entry_max REAL NOT NULL CHECK (entry_max >= entry_min),
  take_profit REAL NOT NULL CHECK (take_profit > 0),
  stop_loss REAL NOT NULL CHECK (stop_loss > 0),
  filled_at INTEGER,
  timeout_at INTEGER,
  entry_price REAL CHECK (entry_price IS NULL OR entry_price > 0),
  entry_execution_side TEXT CHECK (entry_execution_side IN ('ASK', 'BID')),
  closed_at INTEGER,
  exit_price REAL CHECK (exit_price IS NULL OR exit_price > 0),
  exit_execution_side TEXT CHECK (exit_execution_side IN ('BID', 'ASK')),
  gross_pnl_usdt REAL NOT NULL DEFAULT 0,
  fees_usdt REAL NOT NULL DEFAULT 0 CHECK (fees_usdt >= 0),
  slippage_usdt REAL NOT NULL DEFAULT 0 CHECK (slippage_usdt >= 0),
  costs_usdt REAL NOT NULL DEFAULT 0 CHECK (costs_usdt >= 0),
  net_pnl_usdt REAL NOT NULL DEFAULT 0,
  close_reason TEXT,
  status_reason TEXT,
  model_version TEXT NOT NULL,
  CHECK (
    (side = 'LONG' AND stop_loss < entry_min AND take_profit > entry_max)
    OR
    (side = 'SHORT' AND take_profit < entry_min AND stop_loss > entry_max)
  ),
  CHECK (
    (status IN ('OPEN', 'CLOSED') AND filled_at IS NOT NULL AND entry_price IS NOT NULL)
    OR status NOT IN ('OPEN', 'CLOSED')
  ),
  CHECK (
    (status = 'CLOSED' AND closed_at IS NOT NULL AND exit_price IS NOT NULL)
    OR status != 'CLOSED'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_paper_one_active_trade
  ON paper_trades((1))
  WHERE status IN ('PENDING_ENTRY', 'OPEN');

CREATE INDEX IF NOT EXISTS idx_paper_trades_created
  ON paper_trades(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_paper_trades_status
  ON paper_trades(status, created_at DESC);

CREATE TABLE IF NOT EXISTS paper_events (
  event_id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  forecast_id TEXT REFERENCES paper_forecasts(forecast_id),
  trade_id TEXT REFERENCES paper_trades(trade_id),
  occurred_at INTEGER NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_paper_events_trade
  ON paper_events(trade_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_paper_events_time
  ON paper_events(occurred_at DESC);


-- Public BingX contract metadata required to size virtual positions and model fees.
-- Nullable fee fields deliberately fail closed for paper execution if the exchange omits them.
CREATE TABLE IF NOT EXISTS contract_specs (
  symbol TEXT PRIMARY KEY,
  contract_size REAL NOT NULL CHECK (contract_size > 0),
  quantity_precision INTEGER NOT NULL CHECK (quantity_precision BETWEEN 0 AND 12),
  price_precision INTEGER NOT NULL CHECK (price_precision BETWEEN 0 AND 12),
  maker_fee_rate REAL CHECK (maker_fee_rate IS NULL OR maker_fee_rate >= 0),
  taker_fee_rate REAL CHECK (taker_fee_rate IS NULL OR taker_fee_rate >= 0),
  min_quantity REAL NOT NULL CHECK (min_quantity > 0),
  min_notional_usdt REAL NOT NULL CHECK (min_notional_usdt > 0),
  collected_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contract_specs_collected
  ON contract_specs(collected_at DESC);


-- Auditable minute-by-minute shadow-engine decisions.
CREATE TABLE IF NOT EXISTS paper_engine_runs (
  run_id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok', 'skipped', 'error')),
  trade_action TEXT,
  forecast_action TEXT,
  data_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_paper_engine_runs_started
  ON paper_engine_runs(started_at DESC);


-- Time-series contract rules for reproducible historical paper replay.
CREATE TABLE IF NOT EXISTS contract_specs_history (
  symbol TEXT NOT NULL,
  collected_at INTEGER NOT NULL,
  contract_size REAL NOT NULL CHECK (contract_size > 0),
  quantity_precision INTEGER NOT NULL CHECK (quantity_precision BETWEEN 0 AND 12),
  price_precision INTEGER NOT NULL CHECK (price_precision BETWEEN 0 AND 12),
  maker_fee_rate REAL CHECK (maker_fee_rate IS NULL OR maker_fee_rate >= 0),
  taker_fee_rate REAL CHECK (taker_fee_rate IS NULL OR taker_fee_rate >= 0),
  min_quantity REAL NOT NULL CHECK (min_quantity > 0),
  min_notional_usdt REAL NOT NULL CHECK (min_notional_usdt > 0),
  PRIMARY KEY (symbol, collected_at)
);
CREATE INDEX IF NOT EXISTS idx_contract_specs_history_time
  ON contract_specs_history(symbol, collected_at DESC);
