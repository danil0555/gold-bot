import json
import sqlite3
from pathlib import Path

import pytest

from scripts.trader_skills_signal_audit import export_ledger


def make_db(path: Path, *, gap_at=None, both_hit=False):
    con = sqlite3.connect(path)
    con.executescript("""
    CREATE TABLE signals (
        id INTEGER PRIMARY KEY, created_at TEXT, market TEXT, symbol TEXT, side TEXT,
        entry REAL, sl REAL, tp REAL, strategy_version TEXT, quality_score REAL,
        market_regime TEXT, status TEXT, result TEXT
    );
    CREATE TABLE signal_events (
        id INTEGER PRIMARY KEY, signal_id INTEGER, event_type TEXT, old_status TEXT,
        new_status TEXT, price REAL, reason TEXT, created_at TEXT
    );
    CREATE TABLE market_candles (
        market TEXT, symbol TEXT, interval TEXT, open_time INTEGER, open REAL,
        high REAL, low REAL, close REAL, volume REAL
    );
    INSERT INTO signals VALUES
      (1, '2026-12-01T12:00:15+00:00', 'swap', 'BTC-USDT', 'LONG',
       100.0, 98.0, 103.0, 'B', 90.0, 'trend', 'EXPIRED', NULL);
    INSERT INTO signal_events VALUES
      (1, 1, 'created', NULL, 'ACTIVE', 100.0, 'Strategy B', '2026-12-01T12:00:15+00:00');
    """)
    for minute in range(1, 242):
        if minute == gap_at:
            continue
        # 2026-12-01 12:00:00 UTC in milliseconds.
        stamp = 1796126400000 + minute * 60_000
        open_price = 100.0
        high = 104.0 if both_hit and minute == 1 else 101.0
        low = 97.0 if both_hit and minute == 1 else 99.0
        close = 101.0 if minute >= 5 else 100.5
        con.execute(
            "INSERT INTO market_candles VALUES (?, ?, '1m', ?, ?, ?, ?, ?, ?)",
            ('swap', 'BTC-USDT', stamp, open_price, high, low, close, 10.0),
        )
    con.commit()
    con.close()


def test_exports_read_only_hypothetical_labels_and_event_history(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    before = db.read_bytes()
    meta = export_ledger(db, output)
    records = [json.loads(line) for line in output.read_text().splitlines()]
    assert meta["signals_exported"] == 1
    assert records[0]["record_type"] == "metadata"
    row = records[1]
    assert row["label_type"].startswith("hypothetical_")
    assert row["labels"]["5bars"]["status"] == "labelled"
    assert row["labels"]["5bars"]["close_markout_bps"] == 100.0
    assert row["labels"]["5bars"]["elapsed_seconds_from_decision"] == 345
    assert row["labels"]["5bars"]["costs_applied"] is False
    assert row["signal_events"][0]["event_type"] == "created"
    assert db.read_bytes() == before


def test_missing_minute_is_not_interpolated(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db, gap_at=3)
    export_ledger(db, output)
    row = json.loads(output.read_text().splitlines()[1])
    assert row["labels"]["5bars"]["status"] == "unavailable"
    assert row["labels"]["5bars"]["reason"] == "missing_or_duplicate_1m_candles"


def test_same_candle_stop_and_target_touch_is_ambiguous(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db, both_hit=True)
    export_ledger(db, output)
    row = json.loads(output.read_text().splitlines()[1])
    assert row["labels"]["1bar"]["first_level_touch"] == "ambiguous_same_candle"


def test_existing_output_is_never_overwritten(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    output.write_text("keep me")
    with pytest.raises(FileExistsError):
        export_ledger(db, output)
    assert output.read_text() == "keep me"


def test_exact_decision_minute_is_excluded_from_forward_labels(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    con = sqlite3.connect(db)
    con.execute(
        "UPDATE signals SET created_at=? WHERE id=1",
        ("2026-12-01T12:01:00+00:00",),
    )
    con.commit()
    con.close()
    export_ledger(db, output)
    row = json.loads(output.read_text().splitlines()[1])
    assert row["labels"]["1bar"]["first_candle_open_time_ms"] == 1796126400000 + 2 * 60_000
    assert row["labels"]["1bar"]["elapsed_seconds_from_decision"] == 120


def test_short_markout_and_excursions_are_directional(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    con = sqlite3.connect(db)
    con.execute(
        "UPDATE signals SET side='SHORT', sl=102.0, tp=98.0 WHERE id=1"
    )
    con.execute(
        "UPDATE market_candles SET high=101.0, low=99.0, close=99.5 "
        "WHERE market='swap' AND symbol='BTC-USDT' AND interval='1m'"
    )
    con.commit()
    con.close()
    export_ledger(db, output)
    row = json.loads(output.read_text().splitlines()[1])
    label = row["labels"]["1bar"]
    assert label["close_markout_bps"] == 50.0
    assert label["mfe_bps"] == 100.0
    assert label["mae_bps"] == -100.0


def test_missing_event_query_column_fails_with_schema_error(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    con = sqlite3.connect(db)
    con.execute("ALTER TABLE signal_events DROP COLUMN reason")
    con.commit()
    con.close()
    with pytest.raises(ValueError, match="Required columns missing from signal_events: reason"):
        export_ledger(db, output)
    assert not output.exists()


def test_invalid_ohlc_is_not_labelled(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    con = sqlite3.connect(db)
    con.execute(
        "UPDATE market_candles SET low=105.0 "
        "WHERE market='swap' AND symbol='BTC-USDT' AND interval='1m' "
        "AND open_time=?",
        (1796126400000 + 60_000,),
    )
    con.commit()
    con.close()
    export_ledger(db, output)
    row = json.loads(output.read_text().splitlines()[1])
    assert row["labels"]["1bar"]["status"] == "unavailable"
    assert row["labels"]["1bar"]["reason"] == "invalid_ohlc_value"


def test_open_outside_ohlc_range_is_not_labelled(tmp_path):
    db = tmp_path / "source.sqlite"
    output = tmp_path / "ledger.jsonl"
    make_db(db)
    con = sqlite3.connect(db)
    con.execute(
        "UPDATE market_candles SET open=105.0 "
        "WHERE market='swap' AND symbol='BTC-USDT' AND interval='1m' "
        "AND open_time=?",
        (1796126400000 + 60_000,),
    )
    con.commit()
    con.close()
    export_ledger(db, output)
    row = json.loads(output.read_text().splitlines()[1])
    assert row["labels"]["1bar"]["status"] == "unavailable"
    assert row["labels"]["1bar"]["reason"] == "invalid_ohlc_value"
