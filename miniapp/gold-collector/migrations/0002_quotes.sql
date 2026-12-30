ALTER TABLE collection_runs ADD COLUMN quotes_seen INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS gold_quotes (
  symbol TEXT NOT NULL,
  observed_at INTEGER NOT NULL,
  bid REAL NOT NULL CHECK (bid > 0),
  ask REAL NOT NULL CHECK (ask >= bid),
  bid_qty REAL NOT NULL CHECK (bid_qty > 0),
  ask_qty REAL NOT NULL CHECK (ask_qty > 0),
  collected_at INTEGER NOT NULL,
  PRIMARY KEY (symbol, observed_at)
);
CREATE INDEX IF NOT EXISTS idx_gold_quotes_time ON gold_quotes(observed_at DESC);
