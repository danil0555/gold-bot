import sqlite3

from scripts.book_ticker_markout_from_sqlite import evaluate_sqlite_signal_markout


def make_db(path):
    connection = sqlite3.connect(path)
    connection.execute("""
        CREATE TABLE book_ticker_quotes (
            symbol TEXT NOT NULL, bucket_ts_ms INTEGER NOT NULL,
            exchange_ts_ms INTEGER NOT NULL, received_ts_ms INTEGER NOT NULL,
            bid_price REAL NOT NULL, bid_qty REAL NOT NULL,
            ask_price REAL NOT NULL, ask_qty REAL NOT NULL,
            spread_bps REAL NOT NULL, feed_latency_ms INTEGER NOT NULL,
            PRIMARY KEY(symbol, bucket_ts_ms)
        )
    """)
    connection.executemany(
        "INSERT INTO book_ticker_quotes VALUES (?,?,?,?,?,?,?,?,?,?)",
        [
            ("BTC-USDT", 1000, 1000, 1001, 100.0, 1, 100.1, 1, 10, 1),
            ("BTC-USDT", 61000, 61000, 61001, 101.0, 1, 101.1, 1, 10, 1),
            ("BTC-USDT", 121000, 121000, 121001, 102.0, 1, 102.1, 1, 10, 1),
            ("ETH-USDT", 1000, 1000, 1001, 200.0, 1, 200.1, 1, 5, 1),
        ],
    )
    connection.commit()
    connection.close()


def test_sqlite_signal_markout_uses_executable_sides_and_explicit_costs(tmp_path):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    result = evaluate_sqlite_signal_markout(
        str(path), symbol="btc-usdt", side="LONG", decision_time_ms=1000,
        round_trip_fee_bps=10, round_trip_slippage_bps=2,
        horizons_ms=(60_000,),
    )
    assert result["status"] == "scored"
    assert result["symbol"] == "BTC-USDT"
    assert result["quote_rows_loaded"] == 2
    horizon = result["horizons"][0]
    assert horizon["entry_price_basis"] == "ask"
    assert horizon["exit_price_basis"] == "bid"
    assert horizon["net_return_bps"] < horizon["gross_return_bps"]
    assert horizon["measurement_type"] == "hypothetical_executable_side_markout_not_execution"


def test_missing_horizon_quote_remains_unresolved(tmp_path):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    result = evaluate_sqlite_signal_markout(
        str(path), symbol="BTC-USDT", side="SHORT", decision_time_ms=1000,
        round_trip_fee_bps=10, round_trip_slippage_bps=2,
        horizons_ms=(180_000,),
    )
    assert result["horizons"][0]["status"] == "unresolved"
    assert result["horizons"][0]["reason"] == "no_fresh_quote_at_or_after_horizon"


def test_sqlite_markout_does_not_modify_database(tmp_path):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    before = path.stat().st_size
    evaluate_sqlite_signal_markout(
        str(path), symbol="BTC-USDT", side="LONG", decision_time_ms=1000,
        round_trip_fee_bps=10, round_trip_slippage_bps=2,
        horizons_ms=(60_000,),
    )
    assert path.stat().st_size == before
