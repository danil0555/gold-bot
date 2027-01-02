CREATE TABLE IF NOT EXISTS gold_candles (
  symbol TEXT NOT NULL,
  interval TEXT NOT NULL CHECK (interval IN ('1m', '5m')),
  open_time INTEGER NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume REAL NOT NULL CHECK (volume >= 0),
  collected_at INTEGER NOT NULL,
  PRIMARY KEY (symbol, interval, open_time)
);
CREATE INDEX IF NOT EXISTS idx_gold_candles_time ON gold_candles(interval, open_time DESC);
CREATE TABLE IF NOT EXISTS collection_runs (
  run_id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  candles_seen INTEGER NOT NULL DEFAULT 0,
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_collection_runs_started ON collection_runs(started_at DESC);
