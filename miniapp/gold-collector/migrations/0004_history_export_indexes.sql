-- Read-only historical export indexes. This migration is source-only until separately approved.
CREATE INDEX IF NOT EXISTS idx_gold_quotes_collected
  ON gold_quotes(symbol, collected_at, observed_at);
CREATE INDEX IF NOT EXISTS idx_collection_runs_started_id
  ON collection_runs(started_at, run_id);
