from datetime import datetime, timezone

import pytest

from scripts.forecast_signal_adapter import signal_row_to_forecast


def row(**overrides):
    value = {
        "id": 17,
        "market": "USDT-M",
        "symbol": "BTC-USDT",
        "side": "LONG",
        "entry": 100.0,
        "sl": 98.0,
        "tp": 104.0,
        "created_at": "2026-12-20 10:15:00",
        "expires_at": "2026-12-20 14:15:00",
        "strategy_version": "B",
    }
    value.update(overrides)
    return value


def test_maps_existing_signal_schema_to_resolver_contract():
    result = signal_row_to_forecast(row())
    assert result["signal_id"] == 17
    assert result["symbol"] == "BTC-USDT"
    assert result["side"] == "LONG"
    assert result["entry"] == 100
    assert result["stop"] == 98
    assert result["target"] == 104
    assert result["generated_at_ms"] == int(
        datetime(2026, 12, 20, 10, 15, tzinfo=timezone.utc).timestamp() * 1000
    )


def test_timezone_aware_timestamp_is_normalized_to_utc():
    result = signal_row_to_forecast(row(
        created_at="2026-12-20T12:15:00+02:00",
        expires_at="2026-12-20T16:15:00+02:00",
    ))
    assert result["generated_at_ms"] == int(
        datetime(2026, 12, 20, 10, 15, tzinfo=timezone.utc).timestamp() * 1000
    )


@pytest.mark.parametrize("field,value", [
    ("id", 0), ("side", "FLAT"), ("entry", 0), ("sl", None),
    ("tp", float("nan")), ("created_at", "not-a-date"),
])
def test_rejects_invalid_persisted_signal_rows(field, value):
    with pytest.raises((TypeError, ValueError)):
        signal_row_to_forecast(row(**{field: value}))


def test_rejects_expiry_before_signal_creation():
    with pytest.raises(ValueError, match="expires_at"):
        signal_row_to_forecast(row(
            created_at="2026-12-20 14:15:00",
            expires_at="2026-12-20 10:15:00",
        ))
