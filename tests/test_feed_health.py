import pytest

from scripts.feed_health import evaluate_feed_health


NOW = 1_800_000_000_000


def healthy(**overrides):
    args = {
        "symbol": "BTC-USDT",
        "now_ms": NOW,
        "last_exchange_ts_ms": NOW - 500,
        "last_receive_ts_ms": NOW - 300,
        "stream_epoch": 3,
        "expected_epoch": 3,
    }
    args.update(overrides)
    return evaluate_feed_health(**args)


def test_recent_matching_feed_is_healthy_but_never_authorizes_trade():
    result = healthy()
    assert result["status"] == "HEALTHY"
    assert result["eligible_for_shadow_observation"] is True
    assert result["trade_authorization"] is False


def test_missing_trade_data_is_no_data():
    result = healthy(last_exchange_ts_ms=None, last_receive_ts_ms=None)
    assert result["status"] == "NO_DATA"
    assert "NO_TRADE_DATA" in result["reasons"]


def test_exchange_or_receive_staleness_is_detected():
    result = healthy(last_exchange_ts_ms=NOW - 10_000)
    assert result["status"] == "STALE"
    assert "EXCHANGE_TRADE_STALE" in result["reasons"]


def test_stream_epoch_mismatch_is_reconnecting():
    result = healthy(stream_epoch=2, expected_epoch=3)
    assert result["status"] == "RECONNECTING"
    assert "STREAM_EPOCH_MISMATCH" in result["reasons"]


def test_missing_minutes_and_queue_backlog_degrade_feed():
    result = healthy(missing_minute_count=1, queue_backlog=3)
    assert result["status"] == "DEGRADED"
    assert "MISSING_MINUTE_INTERVALS" in result["reasons"]
    assert "QUEUE_BACKLOG" in result["reasons"]


def test_low_maker_coverage_and_reconciliation_divergence_degrade_feed():
    result = healthy(maker_flag_coverage=0.5, reconciliation_status="DIVERGENT")
    assert result["status"] == "DEGRADED"
    assert "LOW_MAKER_FLAG_COVERAGE" in result["reasons"]
    assert "REST_WS_RECONCILIATION_DIVERGENT" in result["reasons"]


def test_unchecked_reconciliation_is_not_a_failure():
    assert healthy(reconciliation_status="NOT_CHECKED")["status"] == "HEALTHY"


def test_invalid_coverage_and_negative_backlog_are_rejected():
    with pytest.raises(ValueError):
        healthy(maker_flag_coverage=1.5)
    with pytest.raises(ValueError):
        healthy(queue_backlog=-1)


def test_future_timestamp_skew_is_reported_without_marking_healthy():
    result = healthy(last_receive_ts_ms=NOW + 10_000)
    assert result["status"] == "DEGRADED"
    assert "FUTURE_TIMESTAMP_OR_CLOCK_SKEW" in result["reasons"]
