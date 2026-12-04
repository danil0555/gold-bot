import sqlite3

import pytest

from scripts.microstructure_data_quality import audit_database


def make_db(path, *, gaps=False, depth=True):
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE minute_candles (
                symbol TEXT, minute_ts INTEGER, close REAL, is_closed INTEGER
            );
            CREATE TABLE minute_features (
                symbol TEXT, minute_ts INTEGER, trades_count INTEGER,
                depth_samples INTEGER, buy_quote_usdt REAL, sell_quote_usdt REAL
            );
            CREATE TABLE derivatives_snapshots (
                symbol TEXT, ts_ms INTEGER, open_interest_base REAL, funding_rate REAL
            );
            CREATE TABLE collector_events (
                id INTEGER PRIMARY KEY, ts_ms INTEGER, event_type TEXT, detail TEXT
            );
        """)
        stamps = (60_000, 180_000) if gaps else (60_000, 120_000, 180_000)
        for stamp in stamps:
            db.execute("INSERT INTO minute_candles VALUES (?,?,100,1)", ("BTC-USDT", stamp))
            db.execute(
                "INSERT INTO minute_features VALUES (?,?,10,?,500,400)",
                ("BTC-USDT", stamp, 4 if depth else 0),
            )
            db.execute(
                "INSERT INTO derivatives_snapshots VALUES (?,?,1000,0.0001)",
                ("BTC-USDT", stamp, ),
            )
        for channel in (
            "BTC-USDT@depth20@500ms", "BTC-USDT@trade", "BTC-USDT@kline_1m"
        ):
            db.execute(
                "INSERT INTO collector_events (ts_ms,event_type,detail) VALUES (1,'ws_subscription_ack',?)",
                (f"dataType={channel} code=0 msg=OK",),
            )


def test_quality_audit_reports_integrity_coverage_and_successful_subscriptions(tmp_path):
    path = tmp_path / "capture.sqlite3"
    make_db(path)
    report = audit_database(path, ["BTC-USDT"])

    assert report["read_only"] is True
    assert report["overall_status"] == "no_warnings_detected"
    assert report["totals"]["closed_candles"] == 3
    assert report["totals"]["depth_samples"] == 12
    assert report["totals"]["trades"] == 30
    assert report["websocket_subscription_ack_missing"] == []
    assert report["websocket_subscription_ack_failed"] == {}


def test_quality_audit_flags_gaps_missing_depth_and_missing_acknowledgements(tmp_path):
    path = tmp_path / "capture_gaps.sqlite3"
    make_db(path, gaps=True, depth=False)
    with sqlite3.connect(path) as db:
        db.execute(
            "DELETE FROM collector_events WHERE detail LIKE '%@trade%'"
        )
        db.execute(
            "INSERT INTO collector_events (ts_ms,event_type,detail) VALUES (2,'ws_reconnect','synthetic')"
        )
    report = audit_database(path, ["BTC-USDT"])
    codes = {item["code"] for item in report["warnings"]}

    assert report["overall_status"] == "warning"
    assert "candle_gaps_detected" in codes
    assert "no_depth_minutes" in codes
    assert "websocket_subscription_ack_missing" in codes
    assert "ws_reconnect" in codes


def test_quality_audit_flags_nonzero_subscription_ack_code(tmp_path):
    path = tmp_path / "capture_rejected.sqlite3"
    make_db(path)
    with sqlite3.connect(path) as db:
        db.execute(
            "UPDATE collector_events SET detail='dataType=BTC-USDT@trade code=100400 msg=Rejected' "
            "WHERE detail LIKE '%@trade%'"
        )
    report = audit_database(path, ["BTC-USDT"])

    # The current/latest ACK is a single state value; historical ACK codes
    # are represented separately as arrays in the report.
    assert report["websocket_subscription_ack_failed"]["BTC-USDT@trade"] == "100400"
    assert any(item["code"] == "websocket_subscription_rejected"
               for item in report["warnings"])


def test_quality_audit_opens_database_read_only(tmp_path):
    path = tmp_path / "capture_readonly.sqlite3"
    make_db(path)
    audit_database(path, ["BTC-USDT"])
    with sqlite3.connect(f"file:{path}?mode=ro", uri=True) as db:
        with pytest.raises(sqlite3.OperationalError):
            db.execute("CREATE TABLE should_not_exist (id INTEGER)")

def test_quality_audit_flags_partial_depth_trade_coverage_and_reverse_alignment(tmp_path):
    path = tmp_path / "capture_partial.sqlite3"
    make_db(path)
    with sqlite3.connect(path) as db:
        # Keep subscription ACKs successful, but remove usable samples in one
        # minute and add a feature minute with no corresponding closed candle.
        db.execute(
            "UPDATE minute_features SET depth_samples=0, trades_count=0 "
            "WHERE minute_ts=120000"
        )
        db.execute(
            "INSERT INTO minute_features VALUES ('BTC-USDT',240000,1,1,10,5)"
        )
    report = audit_database(path, ["BTC-USDT"])
    codes = {item["code"] for item in report["warnings"]}
    metrics = report["per_symbol"]["BTC-USDT"]

    assert metrics["depth_minute_coverage_pct"] == pytest.approx(75.0, abs=0.01)
    assert metrics["trade_minute_coverage_pct"] == pytest.approx(75.0, abs=0.01)
    assert metrics["feature_minutes_without_closed_candles"] == 1
    assert "partial_depth_coverage" in codes
    assert "partial_trade_coverage" in codes
    assert "feature_minutes_without_closed_candles" in codes
    assert report["overall_status"] == "warning"


def test_quality_audit_detects_duplicate_minutes_without_inflating_coverage_or_totals(tmp_path):
    path = tmp_path / "capture_duplicates.sqlite3"
    make_db(path)
    with sqlite3.connect(path) as db:
        db.execute(
            "INSERT INTO minute_candles VALUES ('BTC-USDT',120000,100,1)"
        )
        db.execute(
            "INSERT INTO minute_features VALUES ('BTC-USDT',120000,10,4,500,400)"
        )
    report = audit_database(path, ["BTC-USDT"])
    metrics = report["per_symbol"]["BTC-USDT"]
    codes = {item["code"] for item in report["warnings"]}

    assert metrics["closed_candles"] == 3
    assert metrics["duplicate_candle_rows"] == 1
    assert metrics["feature_minutes"] == 3
    assert metrics["duplicate_feature_minutes"] == 1
    # The duplicate minute is ambiguous and must not count as covered.
    assert metrics["trade_minute_coverage_pct"] == pytest.approx(66.67, abs=0.01)
    assert metrics["depth_minute_coverage_pct"] == pytest.approx(66.67, abs=0.01)
    assert metrics["trade_count"] == 20
    assert metrics["depth_samples"] == 8
    assert "duplicate_closed_candle_rows" in codes
    assert "duplicate_feature_minutes" in codes
    assert report["overall_status"] == "warning"


def test_quality_audit_preserves_repeated_ack_failures_after_later_success(tmp_path):
    path = tmp_path / "capture_repeated_ack.sqlite3"
    make_db(path)
    with sqlite3.connect(path) as db:
        db.execute(
            "INSERT INTO collector_events (ts_ms,event_type,detail) "
            "VALUES (2,'ws_subscription_ack','dataType=BTC-USDT@trade code=100400 msg=Rejected')"
        )
        db.execute(
            "INSERT INTO collector_events (ts_ms,event_type,detail) "
            "VALUES (3,'ws_subscription_ack','dataType=BTC-USDT@trade code=0 msg=OK')"
        )
    report = audit_database(path, ["BTC-USDT"])
    assert report["websocket_subscription_ack_failed"] == {}
    assert report["websocket_subscription_ack_historical_failures"]["BTC-USDT@trade"] == ["100400"]
    assert report["websocket_subscription_ack_recovered"]["BTC-USDT@trade"] == ["100400"]
    assert report["websocket_subscription_acks"]["BTC-USDT@trade"] == "0"
    assert report["websocket_subscription_ack_counts"]["BTC-USDT@trade"] == 3
    assert report["websocket_subscription_ack_repeated"]["BTC-USDT@trade"] == 3
    assert not any(item["code"] == "websocket_subscription_rejected"
                   for item in report["warnings"])
    assert not any(item["code"] == "websocket_subscription_ack_repeated"
                   for item in report["warnings"])


def test_quality_audit_orders_same_timestamp_acks_by_collector_event_id(tmp_path):
    path = tmp_path / "capture_same_timestamp_ack.sqlite3"
    make_db(path)
    with sqlite3.connect(path) as db:
        db.execute(
            "INSERT INTO collector_events (ts_ms,event_type,detail) "
            "VALUES (1,'ws_subscription_ack','dataType=BTC-USDT@trade code=100400 msg=Rejected')"
        )
        db.execute(
            "INSERT INTO collector_events (ts_ms,event_type,detail) "
            "VALUES (1,'ws_subscription_ack','dataType=BTC-USDT@trade code=0 msg=OK')"
        )
    report = audit_database(path, ["BTC-USDT"])
    assert report["websocket_subscription_acks"]["BTC-USDT@trade"] == "0"
    assert report["websocket_subscription_ack_failed"] == {}
    assert report["websocket_subscription_ack_historical_failures"]["BTC-USDT@trade"] == ["100400"]


def test_quality_audit_flags_derivatives_gaps_and_partial_snapshot_fields(tmp_path):
    path = tmp_path / "capture_derivatives_partial.sqlite3"
    make_db(path)
    with sqlite3.connect(path) as db:
        db.execute("UPDATE derivatives_snapshots SET open_interest_base=NULL, funding_rate=NULL WHERE ts_ms=120000")
        db.execute("INSERT INTO derivatives_snapshots VALUES ('BTC-USDT',360000,1000,0.0001)")
    report = audit_database(path, ["BTC-USDT"], derivatives_interval_seconds=30)
    metrics = report["per_symbol"]["BTC-USDT"]
    codes = {item["code"] for item in report["warnings"]}
    assert metrics["open_interest_coverage_pct"] == pytest.approx(75.0)
    assert metrics["funding_coverage_pct"] == pytest.approx(75.0)
    assert metrics["max_derivatives_gap_seconds"] == 180.0
    assert "partial_open_interest_coverage" in codes
    assert "partial_funding_coverage" in codes
    funding_warning = next(item for item in report["warnings"] if item["code"] == "partial_funding_coverage")
    assert funding_warning["covered_snapshots"] == 3
    assert funding_warning["total_snapshots"] == 4
    assert "derivatives_snapshot_gap" in codes


def test_quality_audit_rejects_invalid_derivatives_interval(tmp_path):
    path = tmp_path / "capture_invalid_interval.sqlite3"
    make_db(path)
    for invalid in (0, -1, True, float("nan"), float("inf")):
        with pytest.raises(ValueError, match="finite positive number"):
            audit_database(path, ["BTC-USDT"], derivatives_interval_seconds=invalid)



def test_quality_audit_reports_missing_collector_event_ordering_key(tmp_path):
    path = tmp_path / "capture_missing_event_id.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE minute_candles (
                symbol TEXT, minute_ts INTEGER, close REAL, is_closed INTEGER
            );
            CREATE TABLE minute_features (
                symbol TEXT, minute_ts INTEGER, trades_count INTEGER,
                depth_samples INTEGER, buy_quote_usdt REAL, sell_quote_usdt REAL
            );
            CREATE TABLE derivatives_snapshots (
                symbol TEXT, ts_ms INTEGER, open_interest_base REAL, funding_rate REAL
            );
            CREATE TABLE collector_events (
                ts_ms INTEGER, event_type TEXT, detail TEXT
            );
        """)

    with pytest.raises(ValueError, match=r"collector_events missing required columns: id"):
        audit_database(path, ["BTC-USDT"])
