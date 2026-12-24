import sqlite3
from pathlib import Path

root = Path(__file__).parent
db = sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys = ON')
for name in ('0001_init.sql', '0002_quotes.sql'):
    db.executescript((root / 'migrations' / name).read_text())

# Mirror the user-observed remote schema before migration 0003.
before = {row[1] for row in db.execute('PRAGMA table_info(collection_runs)')}
assert {'run_id', 'started_at', 'completed_at', 'status', 'candles_seen', 'error', 'quotes_seen'} <= before
assert 'contract_specs_seen' not in before
assert 'contract_specs_history_seen' not in before
assert 'decision_at' not in before

# Existing error-path insert remains valid before and after the migration.
db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen, error) VALUES ('pre-migration-error', 1, 2, 'error', 0, 0, 'fixture')")

for name in ('0003_paper_ledger.sql', '0004_history_export_indexes.sql', '0005_collection_decision_time.sql'):
    db.executescript((root / 'migrations' / name).read_text())

after = {row[1] for row in db.execute('PRAGMA table_info(collection_runs)')}
assert {'contract_specs_seen', 'contract_specs_history_seen', 'decision_at'} <= after

# Successful collector insert now accepts both metadata counters.
db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen, contract_specs_seen, contract_specs_history_seen, error) VALUES ('post-migration-success', 10, 20, 'success', 56, 1, 1, 1, NULL)")

# Error-path insert intentionally omits the new counters and relies on migration defaults.
db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen, error) VALUES ('post-migration-error', 30, 40, 'error', 0, 0, 'fixture')")
defaults = db.execute("SELECT contract_specs_seen, contract_specs_history_seen FROM collection_runs WHERE run_id='post-migration-error'").fetchone()
assert defaults == (0, 0), defaults

account = db.execute("SELECT initial_balance_usdt, balance_usdt, position_notional_usdt FROM paper_accounts WHERE account_id='gold-scalper-default'").fetchone()
assert account == (100.0, 100.0, 10.0), account

for index, expected in (
    ('idx_gold_quotes_collected', ['symbol', 'collected_at', 'observed_at']),
    ('idx_collection_runs_started_id', ['started_at', 'run_id']),
    ('idx_collection_runs_decision_run_id', ['decision_at', 'run_id']),
):
    actual = [row[2] for row in db.execute(f'PRAGMA index_info({index})')]
    assert actual == expected, (index, actual)

assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
print('D1 upgrade preflight passed: observed 0001+0002 schema upgraded through 0003–0005; collector success/error inserts and default-off paper seed validated locally.')