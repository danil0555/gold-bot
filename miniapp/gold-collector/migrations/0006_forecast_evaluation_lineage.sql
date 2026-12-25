-- Explicit wall-clock forecast evaluation and exact source capture lineage.
-- Approved by the user for GOLD research D1 on 2026-12-26; this migration is intentionally one-shot.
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

-- Outcome evaluation is separate from the optional Paper Engine. It records
-- conservative OHLC classifications only; it does not simulate exchange fills.
ALTER TABLE gold_forecasts ADD COLUMN outcome_status TEXT NOT NULL DEFAULT 'PENDING'
  CHECK (outcome_status IN ('PENDING','TP_HIT','SL_HIT','NOT_TRIGGERED','EXPIRED','AMBIGUOUS','DATA_GAP'));
ALTER TABLE gold_forecasts ADD COLUMN outcome_at INTEGER;
ALTER TABLE gold_forecasts ADD COLUMN outcome_price REAL;
ALTER TABLE gold_forecasts ADD COLUMN outcome_candle_open_time INTEGER;
ALTER TABLE gold_forecasts ADD COLUMN outcome_reason TEXT;
ALTER TABLE gold_forecasts ADD COLUMN outcome_capture_id TEXT REFERENCES gold_capture_provenance(capture_id);
CREATE INDEX IF NOT EXISTS idx_gold_forecasts_outcome
  ON gold_forecasts(outcome_status, expires_at);
