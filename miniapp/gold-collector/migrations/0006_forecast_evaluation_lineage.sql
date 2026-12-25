-- Explicit wall-clock forecast evaluation and exact source capture lineage.
-- Research-branch proposal only; do not apply remotely without separate approval.
ALTER TABLE gold_forecasts ADD COLUMN evaluated_at INTEGER;
ALTER TABLE gold_forecasts ADD COLUMN evaluation_run_id TEXT REFERENCES collection_runs(run_id);
ALTER TABLE gold_forecasts ADD COLUMN source_m1_capture_id TEXT REFERENCES gold_capture_provenance(capture_id);
ALTER TABLE gold_forecasts ADD COLUMN source_m5_capture_id TEXT REFERENCES gold_capture_provenance(capture_id);
ALTER TABLE gold_forecasts ADD COLUMN source_quote_capture_id TEXT REFERENCES gold_capture_provenance(capture_id);
ALTER TABLE gold_forecasts ADD COLUMN source_contract_capture_id TEXT REFERENCES gold_capture_provenance(capture_id);

CREATE INDEX IF NOT EXISTS idx_gold_forecasts_evaluated_at
  ON gold_forecasts(evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_gold_forecasts_evaluation_run
  ON gold_forecasts(evaluation_run_id);
