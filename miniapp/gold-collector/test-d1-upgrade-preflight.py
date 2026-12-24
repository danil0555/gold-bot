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

# Simulate pre-0006 contract metadata where the old code incorrectly stored
# BingX's raw size as a PnL multiplier.
db.execute("""INSERT INTO contract_specs
    (symbol, contract_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at)
    VALUES ('NCCOGOLD2USD-USDT', 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2, 50)""")
db.execute("""INSERT INTO contract_specs_history
    (symbol, collected_at, contract_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt)
    VALUES ('NCCOGOLD2USD-USDT', 50, 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2)""")
db.executescript((root / 'migrations' / '0006_normalize_coin_quantity_contract_size.sql').read_text())

after = {row[1] for row in db.execute('PRAGMA table_info(collection_runs)')}
assert {'contract_specs_seen', 'contract_specs_history_seen', 'decision_at'} <= after
contract_columns = {row[1] for row in db.execute('PRAGMA table_info(contract_specs)')}
history_columns = {row[1] for row in db.execute('PRAGMA table_info(contract_specs_history)')}
assert 'exchange_size' in contract_columns and 'exchange_size' in history_columns
assert db.execute("SELECT contract_size, exchange_size FROM contract_specs WHERE symbol='NCCOGOLD2USD-USDT'").fetchone() == (1.0, 0.0001)
assert db.execute("SELECT contract_size, exchange_size FROM contract_specs_history WHERE symbol='NCCOGOLD2USD-USDT' AND collected_at=50").fetchone() == (1.0, 0.0001)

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
print('D1 upgrade preflight passed: observed 0001+0002 schema upgraded through 0003–0006; collector success/error inserts and default-off paper seed validated locally.')