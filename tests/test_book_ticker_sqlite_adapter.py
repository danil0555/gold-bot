import sqlite3

import pytest

from scripts.book_ticker_sqlite_adapter import load_book_ticker_quotes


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
        """INSERT INTO book_ticker_quotes VALUES (?,?,?,?,?,?,?,?,?,?)""",
        [
            ("BTC-USDT", 2000, 2001, 2002, 100.0, 1, 100.2, 1, 20, 1),
            ("BTC-USDT", 1000, 1000, 1001, 99.0, 1, 99.2, 1, 20, 1),
            ("ETH-USDT", 1500, 1500, 1501, 200.0, 1, 200.2, 1, 10, 1),
            ("BTC-USDT", 3000, 3000, 3001, 101.0, 1, 101.2, 1, 20, 1),
        ],
    )
    connection.commit()
    connection.close()


def test_reads_one_symbol_in_exchange_time_order_and_preserves_timestamps(tmp_path):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    rows = load_book_ticker_quotes(
        str(path), symbol="btc-usdt", start_ts_ms=1000, end_ts_ms=2500
    )
    assert [row["exchange_ts_ms"] for row in rows] == [1000, 2001]
    assert rows[0] == {
        "exchange_ts_ms": 1000, "received_ts_ms": 1001,
        "bid_price": 99.0, "ask_price": 99.2,
    }


def test_interval_is_inclusive_and_limit_is_enforced(tmp_path):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    rows = load_book_ticker_quotes(
        str(path), symbol="BTC-USDT", start_ts_ms=1000, end_ts_ms=3000, limit=1
    )
    assert len(rows) == 1
    assert rows[0]["exchange_ts_ms"] == 1000


def test_database_is_opened_read_only(tmp_path):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    before = path.stat().st_size
    load_book_ticker_quotes(
        str(path), symbol="BTC-USDT", start_ts_ms=1, end_ts_ms=5000
    )
    connection = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    count = connection.execute("SELECT COUNT(*) FROM book_ticker_quotes").fetchone()[0]
    connection.close()
    assert count == 3
    assert path.stat().st_size == before


@pytest.mark.parametrize(
    "kwargs",
    [
        {"symbol": "", "start_ts_ms": 1, "end_ts_ms": 2},
        {"symbol": "BTC-USDT", "start_ts_ms": 0, "end_ts_ms": 2},
        {"symbol": "BTC-USDT", "start_ts_ms": 3, "end_ts_ms": 2},
        {"symbol": "BTC-USDT", "start_ts_ms": 1, "end_ts_ms": 2, "limit": 0},
    ],
)
def test_invalid_arguments_fail_closed(tmp_path, kwargs):
    path = tmp_path / "research.sqlite3"
    make_db(path)
    with pytest.raises(ValueError):
        load_book_ticker_quotes(str(path), **kwargs)


def test_missing_database_is_not_created(tmp_path):
    path = tmp_path / "missing.sqlite3"
    with pytest.raises(FileNotFoundError):
        load_book_ticker_quotes(
            str(path), symbol="BTC-USDT", start_ts_ms=1, end_ts_ms=2
        )
    assert not path.exists()
