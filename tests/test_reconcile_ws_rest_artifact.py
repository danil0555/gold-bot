from scripts.reconcile_ws_rest_artifact import load_ws_candles, normalize_rest_candles


def test_normalize_rest_named_fields_and_derive_one_minute_close_boundary():
    rows = normalize_rest_candles([{
        "time": 1_800_000_000_000,
        "open": "100", "high": "102", "low": "99", "close": "101",
        "volume": "12.5",
    }])
    assert rows == [{
        "open_time": 1_800_000_000_000,
        "close_time": 1_800_000_060_000,
        "open": "100", "high": "102", "low": "99", "close": "101",
        "volume": "12.5",
    }]


def test_normalize_rest_rejects_missing_time_or_non_object():
    import pytest
    with pytest.raises(ValueError, match="invalid REST candle"):
        normalize_rest_candles([{"open": "1"}])
    with pytest.raises(ValueError, match="not an object"):
        normalize_rest_candles(["bad"])


def test_load_ws_candles_reads_closed_rows_from_sqlite_read_only(tmp_path):
    import sqlite3
    db = tmp_path / "capture.sqlite3"
    con = sqlite3.connect(db)
    con.execute("""
        CREATE TABLE minute_candles (
            symbol TEXT, minute_ts INTEGER, close_ts INTEGER,
            open REAL, high REAL, low REAL, close REAL, volume REAL,
            is_closed INTEGER
        )
    """)
    con.execute(
        "INSERT INTO minute_candles VALUES (?,?,?,?,?,?,?,?,?)",
        ("BTC-USDT", 1_800_000_000_000, 1_800_000_060_000, 100, 102, 99, 101, 2, 1),
    )
    con.execute(
        "INSERT INTO minute_candles VALUES (?,?,?,?,?,?,?,?,?)",
        ("BTC-USDT", 1_800_000_060_000, 1_800_000_120_000, 101, 102, 100, 101, 3, 0),
    )
    con.commit()
    con.close()

    loaded = load_ws_candles(db)
    assert list(loaded) == ["BTC-USDT"]
    assert len(loaded["BTC-USDT"]) == 1
    assert loaded["BTC-USDT"][0]["open_time"] == 1_800_000_000_000

    con = sqlite3.connect(db)
    assert con.execute("SELECT COUNT(*) FROM minute_candles").fetchone()[0] == 2
    con.close()
