import sqlite3

import pytest

from scripts.merge_microstructure_captures import MergeError, merge


def make_capture(path, days, *, conflict=False):
    db = sqlite3.connect(path)
    db.executescript("""
    CREATE TABLE minute_features (
      symbol TEXT NOT NULL, minute_ts INTEGER NOT NULL, trades_count INTEGER NOT NULL DEFAULT 0,
      buy_trades INTEGER NOT NULL DEFAULT 0, sell_trades INTEGER NOT NULL DEFAULT 0,
      buy_quote_usdt REAL NOT NULL DEFAULT 0, sell_quote_usdt REAL NOT NULL DEFAULT 0,
      cvd_quote_usdt REAL NOT NULL DEFAULT 0, taker_imbalance REAL,
      avg_spread_bps REAL, min_spread_bps REAL, max_spread_bps REAL,
      avg_bid_depth5_usdt REAL, avg_ask_depth5_usdt REAL,
      avg_bid_depth20_usdt REAL, avg_ask_depth20_usdt REAL,
      avg_book_imbalance5 REAL, avg_book_imbalance20 REAL,
      avg_microprice_offset_bps REAL, depth_samples INTEGER NOT NULL DEFAULT 0,
      last_mid REAL, PRIMARY KEY(symbol, minute_ts)
    );
    CREATE TABLE minute_candles (
      symbol TEXT NOT NULL, minute_ts INTEGER NOT NULL, close_ts INTEGER NOT NULL,
      open REAL NOT NULL, high REAL NOT NULL, low REAL NOT NULL, close REAL NOT NULL,
      volume REAL NOT NULL, is_closed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(symbol, minute_ts)
    );
    CREATE TABLE derivatives_snapshots (
      symbol TEXT NOT NULL, ts_ms INTEGER NOT NULL, open_interest_base REAL,
      funding_rate REAL, mark_price REAL, index_price REAL, next_funding_time INTEGER,
      PRIMARY KEY(symbol, ts_ms)
    );
    CREATE TABLE collector_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts_ms INTEGER NOT NULL,
      event_type TEXT NOT NULL, detail TEXT
    );
    """)
    for day in days:
        base = day * 86_400_000
        for minute in range(60):
            ts = base + minute * 60_000
            close = 100.0 + minute / 1000
            if conflict and day == 0 and minute == 0:
                close += 1
            db.execute(
                "INSERT INTO minute_features (symbol,minute_ts,trades_count) VALUES (?,?,?)",
                ("BTC-USDT", ts, 1),
            )
            db.execute(
                "INSERT INTO minute_candles "
                "(symbol,minute_ts,close_ts,open,high,low,close,volume,is_closed) "
                "VALUES (?,?,?,?,?,?,?,?,1)",
                ("BTC-USDT", ts, ts + 59_999, close, close, close, close, 1.0),
            )
            db.execute(
                "INSERT INTO derivatives_snapshots (symbol,ts_ms,mark_price) VALUES (?,?,?)",
                ("BTC-USDT", ts, close),
            )
    db.execute(
        "INSERT INTO collector_events (ts_ms,event_type,detail) VALUES (?,?,?)",
        (days[0] * 86_400_000, "capture_started", str(days)),
    )
    db.commit()
    db.close()


def test_merges_independent_captures_with_provenance_and_four_day_gate(tmp_path):
    a, b, out = tmp_path / "a.sqlite", tmp_path / "b.sqlite", tmp_path / "merged.sqlite"
    make_capture(a, [0, 1])
    make_capture(b, [2, 3])
    report = merge([a, b], out)
    assert report["status"] == "passed"
    assert report["source_count"] == 2
    assert report["coverage"]["BTC-USDT"]["qualifying_utc_day_clusters"] == 4
    with sqlite3.connect(out) as db:
        assert db.execute("SELECT COUNT(*) FROM minute_candles").fetchone()[0] == 240
        assert db.execute("SELECT COUNT(DISTINCT source_id) FROM source_manifest").fetchone()[0] == 2
        assert db.execute("SELECT COUNT(*) FROM row_provenance").fetchone()[0] == 720
        assert db.execute("SELECT COUNT(*) FROM collector_events").fetchone()[0] == 2
        assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


def test_identical_overlapping_rows_are_deduplicated_but_both_sources_preserved(tmp_path):
    a, b, out = tmp_path / "a.sqlite", tmp_path / "b.sqlite", tmp_path / "merged.sqlite"
    make_capture(a, [0, 1])
    make_capture(b, [1, 2, 3])
    report = merge([a, b], out)
    assert report["coverage"]["BTC-USDT"]["qualifying_utc_day_clusters"] == 4
    with sqlite3.connect(out) as db:
        assert db.execute("SELECT COUNT(*) FROM minute_candles").fetchone()[0] == 240
        # Both sessions are retained as provenance for every shared row.
        assert db.execute(
            "SELECT COUNT(*) FROM row_provenance "
            "WHERE table_name='minute_candles' AND timestamp_ms>=86400000 "
            "AND timestamp_ms<172800000"
        ).fetchone()[0] == 120


def test_conflicting_overlap_fails_closed_and_does_not_publish_output(tmp_path):
    a, b, out = tmp_path / "a.sqlite", tmp_path / "b.sqlite", tmp_path / "merged.sqlite"
    make_capture(a, [0, 1])
    make_capture(b, [0, 2, 3], conflict=True)
    with pytest.raises(MergeError, match="conflicting natural-key rows"):
        merge([a, b], out)
    assert not out.exists()


def test_refuses_to_overwrite_existing_output_and_keeps_inputs_unchanged(tmp_path):
    a, b, out = tmp_path / "a.sqlite", tmp_path / "b.sqlite", tmp_path / "merged.sqlite"
    make_capture(a, [0, 1])
    make_capture(b, [2, 3])
    before = (a.read_bytes(), b.read_bytes())
    out.write_bytes(b"do not replace")
    with pytest.raises(MergeError, match="refusing to overwrite"):
        merge([a, b], out)
    assert out.read_bytes() == b"do not replace"
    assert (a.read_bytes(), b.read_bytes()) == before


def test_requires_four_utc_day_clusters_per_symbol(tmp_path):
    a, b, out = tmp_path / "a.sqlite", tmp_path / "b.sqlite", tmp_path / "merged.sqlite"
    make_capture(a, [0])
    make_capture(b, [1, 2])
    with pytest.raises(MergeError, match="only 3 qualifying UTC-day clusters"):
        merge([a, b], out)
    assert not out.exists()


def test_rejects_duplicate_capture_file_content(tmp_path):
    a, b, out = tmp_path / "a.sqlite", tmp_path / "b.sqlite", tmp_path / "merged.sqlite"
    make_capture(a, [0, 1])
    b.write_bytes(a.read_bytes())
    with pytest.raises(MergeError, match="duplicate capture file content"):
        merge([a, b], out)
