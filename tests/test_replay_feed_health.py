import pytest

from scripts.replay_feed_health import replay_feed_health


NOW = 1_800_000_000_000


def snapshot(symbol, now, **overrides):
    row = {
        "symbol": symbol,
        "now_ms": now,
        "last_exchange_ts_ms": now - 100,
        "last_receive_ts_ms": now - 200,
        "stream_epoch": 1,
        "expected_epoch": 1,
    }
    row.update(overrides)
    return row


def test_replay_counts_health_states_and_per_symbol_transitions():
    rows = [
        snapshot("BTC-USDT", NOW),
        snapshot("BTC-USDT", NOW + 1_000, last_exchange_ts_ms=NOW - 20_000),
        snapshot("ETH-USDT", NOW, last_exchange_ts_ms=None, last_receive_ts_ms=None),
    ]
    report = replay_feed_health(rows)
    assert report["records"] == 3
    assert report["status_counts"] == {"HEALTHY": 1, "NO_DATA": 1, "STALE": 1}
    assert report["transitions"] == {"HEALTHY->STALE": 1}
    assert report["symbols"]["BTC-USDT"]["status"] == "STALE"
    assert report["symbols"]["BTC-USDT"]["trade_authorization"] is False
    assert report["symbols"]["ETH-USDT"]["eligible_for_shadow_observation"] is False


def test_replay_rejects_missing_fields_and_backwards_time():
    with pytest.raises(ValueError, match="missing fields"):
        replay_feed_health([{"symbol": "BTC-USDT"}])
    with pytest.raises(ValueError, match="time moved backwards"):
        replay_feed_health([snapshot("BTC-USDT", NOW), snapshot("BTC-USDT", NOW - 1)])


def test_replay_empty_input_is_well_formed_and_safe():
    report = replay_feed_health([])
    assert report["records"] == 0
    assert report["status_counts"] == {}
    assert report["symbols"] == {}
    assert "trade_authorization is always false" in report["policy"]
