-- Persist the actual timestamp at which the shadow engine begins its decision.
-- The field is written after the source batch commits and immediately before replay-equivalent evaluation.
ALTER TABLE collection_runs ADD COLUMN decision_at INTEGER;
CREATE INDEX IF NOT EXISTS idx_collection_runs_decision_run_id
  ON collection_runs(decision_at, run_id);
