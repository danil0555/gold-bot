ALTER TABLE collection_runs ADD COLUMN contract_specs_seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE collection_runs ADD COLUMN contract_specs_history_seen INTEGER NOT NULL DEFAULT 0;
