-- Append-only, point-in-time GOLD order-book snapshots for execution-cost research.
-- User authorized applying this isolated research D1 migration on 2026-12-26.
-- One top-20 snapshot per collector cycle; no historical backfill.
CREATE TABLE IF NOT EXISTS gold_depth_snapshots (
  snapshot_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES collection_runs(run_id),
  symbol TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  exchange_time INTEGER NOT NULL,
  captured_at INTEGER NOT NULL,
  request_started_at INTEGER NOT NULL,
  response_received_at INTEGER NOT NULL,
  level_count INTEGER NOT NULL CHECK (level_count BETWEEN 1 AND 20),
  bids_json TEXT NOT NULL CHECK (json_valid(bids_json)),
  asks_json TEXT NOT NULL CHECK (json_valid(asks_json)),
  payload_sha256 TEXT NOT NULL,
  collector_version TEXT NOT NULL,
  CHECK (response_received_at >= request_started_at),
  CHECK (captured_at = response_received_at)
);
CREATE INDEX IF NOT EXISTS idx_gold_depth_symbol_event
  ON gold_depth_snapshots(symbol, exchange_time DESC);
CREATE INDEX IF NOT EXISTS idx_gold_depth_capture_time
  ON gold_depth_snapshots(captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_gold_depth_run
  ON gold_depth_snapshots(run_id);
