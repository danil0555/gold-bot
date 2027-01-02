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
    "0006_forecast_evaluation_lineage.sql",
    "0007_order_book_depth_history.sql",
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


# Forecasts persist the wall-clock evaluation time, the scheduler run, and the
# exact capture manifests used by their source rows. All lineage references are nullable
# for legacy rows, but invalid non-null references must fail closed.
db.execute("""INSERT INTO gold_candles
(symbol, interval, open_time, open, high, low, close, volume, collected_at)
VALUES (?, '5m', 300000, 4000, 4001, 3999, 4000.5, 10, 300100)""", (symbol,))
m5_capture = run1 + ":candlesM5"
db.execute("""INSERT INTO gold_capture_provenance
(capture_id,run_id,dataset,source,endpoint,symbol,price_basis,captured_at,collector_version,row_count,first_event_at,last_event_at)
VALUES (?,?,'candlesM5','bingx_public_rest','/klines',?,'LAST_PRICE',300100,'test-v1',1,300000,300000)""",
(m5_capture, run1, symbol))
db.execute("INSERT INTO gold_candle_capture_rows VALUES (?,?,'5m',300000)", (m5_capture, symbol))

db.execute("""INSERT INTO gold_forecasts
(forecast_id,created_at,evaluated_at,evaluation_run_id,expires_at,side,status,
 entry_min,entry_max,take_profit,stop_loss,model_version,score,
 source_m1_open_time,source_m1_capture_id,source_m5_open_time,source_m5_capture_id,
 source_quote_observed_at,source_quote_capture_id,source_contract_capture_id,payload_json)
VALUES ('forecast-lineage-test',300000,347500,? ,600000,'LONG','SIGNAL',
 4000,4001,4010,3990,'test-v1',0.5,60000,?,300000,?,101000,?,?, '{}')""",
(run1, capture1, m5_capture, quote_capture, run1 + ":contractSpecs"))
lineage = db.execute("""SELECT evaluated_at,evaluation_run_id,source_m1_capture_id,
source_m5_capture_id,source_quote_capture_id,source_contract_capture_id
FROM gold_forecasts WHERE forecast_id='forecast-lineage-test'""").fetchone()
assert lineage == (347500, run1, capture1, m5_capture, quote_capture, run1 + ":contractSpecs"), lineage
outcome = db.execute("SELECT outcome_status,outcome_at,outcome_price,outcome_candle_open_time,outcome_reason,outcome_capture_id FROM gold_forecasts WHERE forecast_id='forecast-lineage-test'").fetchone()
assert outcome == ("PENDING", None, None, None, None, None), outcome
try:
    db.execute("UPDATE gold_forecasts SET outcome_status='WIN' WHERE forecast_id='forecast-lineage-test'")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("unsupported forecast outcome status was accepted")
assert db.execute("PRAGMA foreign_key_check").fetchall() == []
try:
    db.execute("""INSERT INTO gold_forecasts
    (forecast_id,created_at,evaluated_at,evaluation_run_id,expires_at,side,status,
     entry_min,entry_max,take_profit,stop_loss,model_version,payload_json)
    VALUES ('invalid-lineage',1,2,'missing-run',3,'LONG','SIGNAL',1,1,2,0.5,'test','{}')""")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("forecast with missing evaluation run was accepted")

# Re-applying 0006 is intentionally not idempotent because SQLite ADD COLUMN
# cannot be safely repeated; only the original additive provenance migration is replayed above.

print("GOLD provenance/cooldown/forecast-lineage schema tests passed: append-only lineage, as-of contract metadata, evaluation timestamp/run, source-capture FKs, pending outcome defaults and constrained terminal states, fail-closed constraints, idempotent 0005 and cooldown validation.")

# Depth history is append-only, tied to the exact collector run, and retains
# exchange event time separately from local request/response timestamps.
depth_run = "run-depth-1"
db.execute("INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen) VALUES (?,1,2,'success',0,1)", (depth_run,))
bids = "[[4000,5],[3999.9,7]]"
asks = "[[4000.1,6],[4000.2,8]]"
db.execute("""INSERT INTO gold_depth_snapshots
(snapshot_id,run_id,symbol,endpoint,exchange_time,captured_at,request_started_at,response_received_at,level_count,bids_json,asks_json,payload_sha256,collector_version)
VALUES (?, ?, ?, '/openApi/swap/v2/quote/depth', 1000, 1010, 1005, 1010, 2, ?, ?, ?, 'test-v1')""",
("depth-1", depth_run, symbol, bids, asks, "a" * 64))
snapshot = db.execute("SELECT exchange_time,captured_at,level_count,bids_json,asks_json FROM gold_depth_snapshots WHERE snapshot_id='depth-1'").fetchone()
assert snapshot == (1000, 1010, 2, bids, asks), snapshot
assert db.execute("PRAGMA foreign_key_check").fetchall() == []
try:
    db.execute("""INSERT INTO gold_depth_snapshots
    (snapshot_id,run_id,symbol,endpoint,exchange_time,captured_at,request_started_at,response_received_at,level_count,bids_json,asks_json,payload_sha256,collector_version)
    VALUES ('bad-depth', ?, ?, '/depth', 1000, 1000, 1001, 1000, 2, ?, ?, ?, 'test-v1')""",
    (depth_run, symbol, bids, asks, "b" * 64))
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("non-monotonic request/response timestamps were accepted")
