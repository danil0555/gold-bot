import json
import sqlite3

from scripts.microstructure_holdout import evaluate, qualifying_utc_days


def make_panel_db(path, days=4, minutes_per_day=70):
    with sqlite3.connect(path) as db:
        db.executescript("""
        CREATE TABLE minute_candles (
          symbol TEXT, minute_ts INTEGER, close REAL, is_closed INTEGER
        );
        CREATE TABLE minute_features (
          symbol TEXT, minute_ts INTEGER, taker_imbalance REAL,
          avg_book_imbalance20 REAL, avg_microprice_offset_bps REAL,
          avg_spread_bps REAL
        );
        CREATE TABLE derivatives_snapshots (
          symbol TEXT, ts_ms INTEGER, open_interest_base REAL,
          funding_rate REAL, mark_price REAL, index_price REAL
        );
        """)
        for day in range(days):
            for minute in range(minutes_per_day):
                stamp = day * 86_400_000 + minute * 60_000
                close = 100 + day + minute * 0.001
                db.execute(
                    "INSERT INTO minute_candles VALUES (?,?,?,1)",
                    ("BTC-USDT", stamp, close),
                )
                db.execute(
                    "INSERT INTO minute_features VALUES (?,?,?,?,?,?)",
                    ("BTC-USDT", stamp, -0.5, 0.2, 0.1, 1.0),
                )


def test_holdout_requires_four_days_and_reserves_latest_day(tmp_path):
    db_path = tmp_path / "merged.sqlite"
    output = tmp_path / "holdout.json"
    make_panel_db(db_path)
    days, coverage = qualifying_utc_days(str(db_path), 60)
    assert days == [0, 1, 2, 3]
    assert coverage["BTC-USDT"]["3"] == 70

    report = evaluate(str(db_path), str(output), cost_bps=12,
                      holdout_days=1, purge_minutes=15)
    assert report["training"]["end_utc_ms_exclusive"] == 3 * 86_400_000 - 15 * 60_000
    assert report["holdout"]["utc_days"] == [3]
    assert report["holdout"]["start_utc_ms"] == 3 * 86_400_000
    assert report["holdout"]["rows"] == 70
    assert json.loads(output.read_text())["status"] == "exploratory_holdout_report"


def test_holdout_rejects_insufficient_independent_days(tmp_path):
    db_path = tmp_path / "merged.sqlite"
    make_panel_db(db_path, days=3)
    try:
        evaluate(str(db_path), str(tmp_path / "holdout.json"))
    except ValueError as exc:
        assert "need at least 4 common qualifying UTC dates" in str(exc)
    else:
        raise AssertionError("expected insufficient-day gate")
