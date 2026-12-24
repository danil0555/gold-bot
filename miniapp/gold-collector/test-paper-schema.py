import sqlite3
from pathlib import Path

root = Path(__file__).parent
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for name in ("0001_init.sql", "0002_quotes.sql", "0003_paper_ledger.sql", "0004_history_export_indexes.sql", "0005_collection_decision_time.sql"):
    db.executescript((root / "migrations" / name).read_text())

# Simulate legacy rows created before exchange_size was separated from the
# quantity multiplier. Migration 0006 must preserve the raw exchange field
# and normalize the linear coin-quantity multiplier to 1.
db.execute("""INSERT INTO contract_specs
    (symbol, contract_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at)
    VALUES ('NCCOGOLD2USD-USDT', 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2, 500)""")
db.execute("""INSERT INTO contract_specs_history
    (symbol, collected_at, contract_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt)
    VALUES ('NCCOGOLD2USD-USDT', 500, 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2)""")
db.executescript((root / "migrations" / "0006_normalize_coin_quantity_contract_size.sql").read_text())

legacy = db.execute(
    "SELECT contract_size, exchange_size FROM contract_specs WHERE symbol='NCCOGOLD2USD-USDT'"
).fetchone()
assert legacy == (1.0, 0.0001), legacy
legacy_history = db.execute(
    "SELECT contract_size, exchange_size FROM contract_specs_history WHERE symbol='NCCOGOLD2USD-USDT' AND collected_at=500"
).fetchone()
assert legacy_history == (1.0, 0.0001), legacy_history

account = db.execute(
    "SELECT initial_balance_usdt, balance_usdt, position_notional_usdt "
    "FROM paper_accounts WHERE account_id = 'gold-scalper-default'"
).fetchone()
assert account == (100.0, 100.0, 10.0), account

db.execute("""INSERT INTO contract_specs
    (symbol, contract_size, exchange_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at)
    VALUES ('NCCOGOLD2USD-USDT', 1, 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2, 1000)""")
specs = db.execute(
    "SELECT contract_size, exchange_size, quantity_precision, price_precision, taker_fee_rate "
    "FROM contract_specs WHERE symbol = 'NCCOGOLD2USD-USDT'"
).fetchone()
assert specs == (1.0, 0.0001, 4, 2, 0.0005), specs

quote_index_columns = [row[2] for row in db.execute("PRAGMA index_info(idx_gold_quotes_collected)")]
assert quote_index_columns == ["symbol", "collected_at", "observed_at"], quote_index_columns
run_index_columns = [row[2] for row in db.execute("PRAGMA index_info(idx_collection_runs_started_id)")]
assert run_index_columns == ["started_at", "run_id"], run_index_columns
decision_columns = {row[1] for row in db.execute("PRAGMA table_info(collection_runs)")}
assert "decision_at" in decision_columns
decision_index_columns = [row[2] for row in db.execute("PRAGMA index_info(idx_collection_runs_decision_run_id)")]
assert decision_index_columns == ["decision_at", "run_id"], decision_index_columns
run_columns = {row[1] for row in db.execute("PRAGMA table_info(collection_runs)")}
assert {"contract_specs_seen", "contract_specs_history_seen"} <= run_columns
db.execute("""INSERT INTO collection_runs
    (run_id, started_at, completed_at, status, candles_seen, quotes_seen,
     contract_specs_seen, contract_specs_history_seen)
    VALUES ('run-1', 1000, 2000, 'success', 56, 1, 1, 1)""")
run_counts = db.execute(
    "SELECT candles_seen, quotes_seen, contract_specs_seen, contract_specs_history_seen "
    "FROM collection_runs WHERE run_id='run-1'"
).fetchone()
assert run_counts == (56, 1, 1, 1), run_counts

db.execute("""INSERT INTO contract_specs_history
    (symbol, collected_at, contract_size, exchange_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt)
    VALUES ('NCCOGOLD2USD-USDT', 1000, 1, 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2)""")
history = db.execute(
    "SELECT taker_fee_rate, exchange_size FROM contract_specs_history WHERE symbol='NCCOGOLD2USD-USDT' AND collected_at=1000"
).fetchone()
assert history == (0.0005, 0.0001), history

forecast_sql = """INSERT INTO paper_forecasts (
    forecast_id, created_at, expires_at, side, status,
    entry_min, entry_max, take_profit, stop_loss, model_version
) VALUES (?, 1000, 2000, ?, 'PENDING_ENTRY', ?, ?, ?, ?, 'test-v1')"""
trade_sql = """INSERT INTO paper_trades (
    trade_id, forecast_id, side, status, created_at, expires_at,
    position_notional_usdt, contract_size, quantity_precision, price_precision,
    maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt,
    entry_min, entry_max, take_profit, stop_loss, model_version
) VALUES (?, ?, ?, 'PENDING_ENTRY', 1000, 2000, 10, 1, 4, 2, 0.0002, 0.0005, 0.0001, 2, ?, ?, ?, ?, 'test-v1')"""

db.execute(forecast_sql, ("f1", "LONG", 2000, 2010, 2030, 1980))
db.execute(trade_sql, ("t1", "f1", "LONG", 2000, 2010, 2030, 1980))
try:
    db.execute(forecast_sql, ("f2", "SHORT", 1990, 2000, 1970, 2020))
    db.execute(trade_sql, ("t2", "f2", "SHORT", 1990, 2000, 1970, 2020))
    raise AssertionError("database allowed a second active virtual trade")
except sqlite3.IntegrityError:
    db.execute("DELETE FROM paper_forecasts WHERE forecast_id='f2'")

db.execute("UPDATE paper_trades SET status='NOT_FILLED' WHERE trade_id='t1'")
db.execute(forecast_sql, ("f2", "SHORT", 1990, 2000, 1970, 2020))
db.execute(trade_sql, ("t2", "f2", "SHORT", 1990, 2000, 1970, 2020))

db.execute("""INSERT INTO paper_events
    (event_id, event_key, event_type, occurred_at)
    VALUES ('e1', 'forecast:f2:created', 'FORECAST_CREATED', 1000)""")
try:
    db.execute("""INSERT INTO paper_events
        (event_id, event_key, event_type, occurred_at)
        VALUES ('e2', 'forecast:f2:created', 'FORECAST_CREATED', 1001)""")
    raise AssertionError("database allowed a duplicate idempotency key")
except sqlite3.IntegrityError:
    pass

assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
print("GOLD paper schema tests passed: 100/10 USDT seed, one-active-trade constraint, idempotent events, foreign keys, SQLite integrity.")
