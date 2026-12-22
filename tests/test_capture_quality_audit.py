import sqlite3

from scripts.capture_quality_audit import audit_capture


def make_capture(path, *, seconds=600, rest_gap=False, invalid=False):
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE book_ticker_quotes (
                symbol TEXT, bucket_ts_ms INTEGER, exchange_ts_ms INTEGER,
                received_ts_ms INTEGER, bid_price REAL, bid_qty REAL,
                ask_price REAL, ask_qty REAL, spread_bps REAL, feed_latency_ms INTEGER,
                PRIMARY KEY(symbol, bucket_ts_ms)
            );
            CREATE TABLE minute_features (
                symbol TEXT, minute_ts INTEGER, PRIMARY KEY(symbol, minute_ts)
            );
            CREATE TABLE rest_minute_candles (
                symbol TEXT, minute_ts INTEGER, close_ts INTEGER, open REAL,
                high REAL, low REAL, close REAL, volume REAL, is_closed INTEGER,
                PRIMARY KEY(symbol, minute_ts)
            );
            CREATE TABLE minute_candles (
                symbol TEXT, minute_ts INTEGER, close_ts INTEGER, open REAL,
                high REAL, low REAL, close REAL, volume REAL, is_closed INTEGER,
                PRIMARY KEY(symbol, minute_ts)
            );
            CREATE TABLE collector_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT, ts_ms INTEGER,
                event_type TEXT, detail TEXT
            );
        """)
        symbols = ("BTC-USDT", "ETH-USDT", "SOL-USDT")
        start = 1_800_000_000_000
        for symbol in symbols:
            db.executemany(
                "INSERT INTO book_ticker_quotes VALUES (?,?,?,?,?,?,?,?,?,?)",
                [(symbol, start+i*1000, start+i*1000, start+i*1000,
                  99.0, 1.0, 101.0, 1.0, 200.0, 5) for i in range(seconds)],
            )
            minutes = seconds // 60
            candle_rows = []
            for i in range(minutes):
                if rest_gap and i == minutes // 2:
                    continue
                low = 98.0
                high = 102.0
                if invalid and i == 0:
                    low, high = 103.0, 97.0
                candle_rows.append((symbol, start//60_000*60_000+i*60_000,
                                    start//60_000*60_000+(i+1)*60_000,
                                    100.0, high, low, 101.0, 10.0, 1))
            db.executemany(
                "INSERT INTO rest_minute_candles VALUES (?,?,?,?,?,?,?,?,?)", candle_rows
            )
            db.executemany(
                "INSERT INTO minute_features VALUES (?,?)",
                [(symbol, start//60_000*60_000+i*60_000) for i in range(minutes)],
            )
    return path


def test_complete_capture_is_go_and_ws_absence_is_reported_separately(tmp_path):
    path = make_capture(tmp_path / "capture.sqlite3")
    report = audit_capture(path, expected_duration_seconds=600)
    assert report["status"] == "GO"
    assert report["symbols"]["BTC-USDT"]["ws_closed_candles"]["closed_rows"] == 0
    assert report["symbols"]["BTC-USDT"]["rest_closed_candles"]["closed_rows"] == 10


def test_short_capture_is_no_go_even_when_its_partial_rows_are_contiguous(tmp_path):
    path = make_capture(tmp_path / "capture.sqlite3", seconds=120)
    report = audit_capture(path, expected_duration_seconds=600)
    assert report["status"] == "NO-GO"
    assert any("меньше 75%" in reason for reason in report["reasons"])


def test_rest_gap_is_limited_and_not_silently_filled(tmp_path):
    path = make_capture(tmp_path / "capture.sqlite3", rest_gap=True)
    report = audit_capture(path, expected_duration_seconds=600)
    assert report["status"] == "LIMITED"
    assert report["symbols"]["BTC-USDT"]["rest_closed_candles"]["coverage"] == 0.9


def test_invalid_ohlcv_is_no_go(tmp_path):
    path = make_capture(tmp_path / "capture.sqlite3", invalid=True)
    report = audit_capture(path, expected_duration_seconds=600)
    assert report["status"] == "NO-GO"
    assert report["symbols"]["BTC-USDT"]["rest_closed_candles"]["invalid_rows"] == 1
