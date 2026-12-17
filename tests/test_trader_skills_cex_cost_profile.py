import json
import sqlite3
from pathlib import Path

import pytest

from scripts.trader_skills_cex_cost_profile import build_report


def make_collector_db(path: Path):
    con = sqlite3.connect(path)
    con.executescript("""
    CREATE TABLE minute_candles (
      symbol TEXT NOT NULL, minute_ts INTEGER NOT NULL, close_ts INTEGER NOT NULL,
      close REAL NOT NULL, is_closed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(symbol, minute_ts)
    );
    CREATE TABLE minute_features (
      symbol TEXT NOT NULL, minute_ts INTEGER NOT NULL, trades_count INTEGER NOT NULL,
      avg_spread_bps REAL, avg_bid_depth5_usdt REAL, avg_ask_depth5_usdt REAL,
      avg_bid_depth20_usdt REAL, avg_ask_depth20_usdt REAL,
      avg_book_imbalance20 REAL, avg_microprice_offset_bps REAL,
      depth_samples INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(symbol, minute_ts)
    );
    """)
    base = 1796126400000
    for i, spread in enumerate((4.0, 6.0, 10.0)):
        stamp = base + i * 60_000
        con.execute("INSERT INTO minute_candles VALUES ('BTC-USDT', ?, ?, 100, 1)", (stamp, stamp + 60_000))
        con.execute(
            "INSERT INTO minute_features VALUES ('BTC-USDT', ?, 10, ?, 10000, 8000, 30000, 25000, 0.2, 0.5, 4)",
            (stamp, spread),
        )
    con.execute("INSERT INTO minute_candles VALUES ('ETH-USDT', ?, ?, 100, 1)", (base, base + 60_000))
    con.commit()
    con.close()


def test_readonly_spread_depth_cost_proxy_and_missing_feature_coverage(tmp_path):
    db = tmp_path / "collector.sqlite"
    output = tmp_path / "profile.json"
    make_collector_db(db)
    before = db.read_bytes()
    report = build_report(db, output, [1000.0], fee_bps_per_side=5.0)
    btc = report["symbols"]["BTC-USDT"]
    eth = report["symbols"]["ETH-USDT"]
    assert btc["spread_bps"]["p50"] == 6.0
    assert btc["cost_proxy"]["spread_fee_proxy_p50_bps"] == 16.0
    assert btc["notional_depth_ratios"]["1000.0"]["buy_notional_to_ask_depth5_p50"] == 0.125
    assert eth["feature_coverage_pct"] == 0.0
    assert db.read_bytes() == before
    assert json.loads(output.read_text())["global"]["symbols"] == 2


def test_no_fee_assumption_means_no_cost_proxy(tmp_path):
    db = tmp_path / "collector.sqlite"
    output = tmp_path / "profile.json"
    make_collector_db(db)
    report = build_report(db, output, [500.0])
    assert report["symbols"]["BTC-USDT"]["cost_proxy"] is None


def test_existing_output_is_never_overwritten(tmp_path):
    db = tmp_path / "collector.sqlite"
    output = tmp_path / "profile.json"
    make_collector_db(db)
    output.write_text("keep")
    with pytest.raises(FileExistsError):
        build_report(db, output, [500.0])
    assert output.read_text() == "keep"


def test_missing_required_collector_column_fails_closed(tmp_path):
    db = tmp_path / "collector.sqlite"
    output = tmp_path / "profile.json"
    make_collector_db(db)
    con = sqlite3.connect(db)
    con.execute("ALTER TABLE minute_features DROP COLUMN avg_spread_bps")
    con.commit()
    con.close()
    with pytest.raises(ValueError, match="avg_spread_bps"):
        build_report(db, output, [500.0])
    assert not output.exists()


def test_checkpointed_wal_mode_database_can_be_audited_read_only(tmp_path):
    db = tmp_path / "collector.sqlite"
    output = tmp_path / "profile.json"
    make_collector_db(db)
    con = sqlite3.connect(db)
    con.execute("PRAGMA journal_mode=WAL")
    con.close()
    assert not Path(str(db) + "-wal").exists()

    report = build_report(db, output, [500.0])

    assert report["global"]["closed_candle_rows"] == 4
    assert db.exists()
    assert not Path(str(db) + "-wal").exists()


def test_uncheckpointed_wal_is_rejected_instead_of_silently_ignored(tmp_path):
    db = tmp_path / "collector.sqlite"
    output = tmp_path / "profile.json"
    make_collector_db(db)
    writer = sqlite3.connect(db)
    writer.execute("PRAGMA journal_mode=WAL")
    writer.execute(
        "INSERT INTO minute_candles VALUES ('BTC-USDT', 1796126640000, 1796126700000, 100, 1)"
    )
    writer.commit()
    wal = Path(str(db) + "-wal")
    assert wal.exists() and wal.stat().st_size > 0

    with pytest.raises(RuntimeError, match="WAL sidecar"):
        build_report(db, output, [500.0])

    assert not output.exists()
    writer.close()
