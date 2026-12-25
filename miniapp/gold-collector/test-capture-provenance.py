import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MIGRATIONS = ROOT / "migrations"
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")

for name in [
    "0001_init.sql",
    "0002_quotes.sql",
    "0003_contract_specs.sql",
    "0004_telegram_alerts.sql",
    "0005_capture_provenance.sql",
]:
    db.executescript((MIGRATIONS / name).read_text())

symbol = "NCCOGOLD2USD-USDT"
run1 = "run-provenance-1"
db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen) VALUES (?,1,2,'success',1,1)", (run1,))
db.execute("INSERT INTO gold_candles VALUES (?, '1m', 60000, 4000, 4001, 3999, 4000.5, 10, 100000)", (symbol,))
db.execute("INSERT INTO gold_quotes VALUES (?, 101000, 4000, 4000.1, 5, 5, 101010)", (symbol,))

capture1 = run1 + ":candlesM1"
db.execute("""INSERT INTO gold_capture_provenance
(capture_id,run_id,dataset,source,endpoint,symbol,price_basis,captured_at,collector_version,row_count,first_event_at,last_event_at)
VALUES (?,?,'candlesM1','bingx_public_rest','/klines',?,'LAST_PRICE',100100,'test-v1',1,60000,60000)""", (capture1,run1,symbol))
db.execute("INSERT INTO gold_candle_capture_rows VALUES (?,?,'1m',60000)", (capture1,symbol))

# A later capture may observe the same deduplicated base candle; lineage must retain both observations.
run2 = "run-provenance-2"
db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen) VALUES (?,3,4,'success',1,1)", (run2,))
capture2 = run2 + ":candlesM1"
db.execute("""INSERT INTO gold_capture_provenance
(capture_id,run_id,dataset,source,endpoint,symbol,price_basis,captured_at,collector_version,row_count,first_event_at,last_event_at)
VALUES (?,?,'candlesM1','bingx_public_rest','/klines',?,'LAST_PRICE',200100,'test-v1',1,60000,60000)""", (capture2,run2,symbol))
db.execute("INSERT INTO gold_candle_capture_rows VALUES (?,?,'1m',60000)", (capture2,symbol))
assert db.execute("SELECT COUNT(*) FROM gold_candle_capture_rows WHERE symbol=?", (symbol,)).fetchone()[0] == 2

quote_capture = run1 + ":quotes"
db.execute("""INSERT INTO gold_capture_provenance
(capture_id,run_id,dataset,source,endpoint,symbol,price_basis,captured_at,collector_version,row_count,first_event_at,last_event_at)
VALUES (?,?,'quotes','bingx_public_rest','/bookTicker',?,NULL,101010,'test-v1',1,101000,101000)""", (quote_capture,run1,symbol))
db.execute("INSERT INTO gold_quote_capture_rows VALUES (?,?,101000)", (quote_capture,symbol))

# Historical contract metadata must resolve as-of a decision, never from a future snapshot.
for run_id, captured_at, fee in [(run1, 100000, 0.0004), (run2, 300000, 0.0006)]:
    capture_id = run_id + ":contractSpecs"
    db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen) VALUES (?, ?, ?, 'success', 0, 0)", (run_id + "-spec", captured_at, captured_at + 1))
    spec_run = run_id + "-spec"
    db.execute("""INSERT INTO gold_capture_provenance
    (capture_id,run_id,dataset,source,endpoint,symbol,price_basis,captured_at,collector_version,row_count,first_event_at,last_event_at)
    VALUES (?,?,'contractSpecs','bingx_public_rest','/contracts',?,NULL,?,'test-v1',1,?,?)""",
    (capture_id,spec_run,symbol,captured_at,captured_at,captured_at))
    db.execute("""INSERT INTO gold_contract_specs_history
    (capture_id,symbol,collected_at,contract_size,quantity_precision,price_precision,maker_fee_rate,taker_fee_rate,min_quantity,min_notional_usdt)
    VALUES (?,?,?,0.01,3,2,?,?,0.001,1)""", (capture_id,symbol,captured_at,fee,fee))

asof = db.execute("""SELECT taker_fee_rate FROM gold_contract_specs_history
WHERE symbol=? AND collected_at<=? ORDER BY collected_at DESC, capture_id DESC LIMIT 1""", (symbol,200000)).fetchone()
assert asof == (0.0004,), asof
assert db.execute("PRAGMA foreign_key_check").fetchall() == []

# Invalid lineage must fail closed under foreign-key enforcement.
try:
    db.execute("INSERT INTO gold_candle_capture_rows VALUES ('missing-capture',?,'1m',60000)", (symbol,))
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("missing capture provenance was accepted")

# Re-applying the additive migration is safe and does not erase existing history.
db.executescript((MIGRATIONS / "0005_capture_provenance.sql").read_text())
assert db.execute("SELECT COUNT(*) FROM gold_candle_capture_rows").fetchone()[0] == 2


# The collector's endpoint cooldown state is persistent, endpoint-specific and bounded.
db.execute("""INSERT INTO gold_endpoint_cooldowns
(endpoint, blocked_until, error_code, retry_after_seconds, message, updated_at)
VALUES ('/openApi/swap/v2/quote/contracts', 500000, '100410', 300, 'rate limit', 200000)""")
active = db.execute("""SELECT endpoint, blocked_until FROM gold_endpoint_cooldowns
WHERE blocked_until > 300000""").fetchall()
assert active == [('/openApi/swap/v2/quote/contracts', 500000)], active
expired = db.execute("""SELECT endpoint FROM gold_endpoint_cooldowns
WHERE blocked_until > 600000""").fetchall()
assert expired == []
try:
    db.execute("""INSERT INTO gold_endpoint_cooldowns
    (endpoint, blocked_until, error_code, retry_after_seconds, message, updated_at)
    VALUES ('/bad', 900000, '100500', 300, 'invalid code', 300000)""")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("non-100410 cooldown was accepted")

print("GOLD provenance/cooldown schema tests passed: append-only lineage, contract as-of, FK fail-closed, idempotent migration, endpoint cooldown expiry and validation.")
