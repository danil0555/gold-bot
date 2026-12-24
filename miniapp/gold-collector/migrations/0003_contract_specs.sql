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
