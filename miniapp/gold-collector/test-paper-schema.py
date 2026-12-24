import sqlite3
from pathlib import Path

root = Path(__file__).parent
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for name in ("0001_init.sql", "0002_quotes.sql", "0003_contract_specs.sql", "0004_telegram_alerts.sql"):
    db.executescript((root / "migrations" / name).read_text())

# The scheduled collector's normal migration set must not create paper-ledger
# tables or seed a virtual account. The paper ledger is an explicit opt-in.
core_tables = {row[0] for row in db.execute(
    "SELECT name FROM sqlite_master WHERE type='table'"
)}
assert not ({"paper_accounts", "paper_forecasts", "paper_trades", "paper_events"} & core_tables), core_tables
assert {"gold_forecasts", "gold_telegram_subscriptions", "gold_telegram_outbox", "contract_specs"} <= core_tables

db.executescript((root / "optional-paper-ledger" / "0001_paper_ledger.sql").read_text())

account = db.execute(
    "SELECT initial_balance_usdt, balance_usdt, position_notional_usdt "
    "FROM paper_accounts WHERE account_id = 'gold-scalper-default'"
).fetchone()
assert account == (100.0, 100.0, 10.0), account

db.execute("""INSERT INTO contract_specs
    (symbol, contract_size, quantity_precision, price_precision,
     maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at)
    VALUES ('NCCOGOLD2USD-USDT', 1, 4, 2, 0.0002, 0.0005, 0.0001, 2, 1000)""")
specs = db.execute(
    "SELECT contract_size, quantity_precision, price_precision, taker_fee_rate "
    "FROM contract_specs WHERE symbol = 'NCCOGOLD2USD-USDT'"
).fetchone()
assert specs == (1.0, 4, 2, 0.0005), specs
trade_columns = {row[1] for row in db.execute("PRAGMA table_info(paper_trades)")}
assert "entry_observed_at" in trade_columns, trade_columns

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
