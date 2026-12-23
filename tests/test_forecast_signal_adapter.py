from datetime import datetime, timezone

import pytest

from scripts.forecast_signal_adapter import signal_row_to_forecast


def row(**overrides):
    value = {
        "id": 17,
        "market": "USDT-M",
        "symbol": "BTC-USDT",
        "side": "BUY",
        "entry": 100.0,
        "sl": 98.0,
        "tp": 104.0,
        "spread_pct": 0.02,
        "estimated_fee_pct": 0.10,
        "estimated_slippage_pct": 0.03,
        "created_at": "2026-12-20 10:15:00",
        "expires_at": "2026-12-20 14:15:00",
        "strategy_version": "B",
        "status": "ACTIVE",
        "cancel_reason": "",
        "entry_mode": "market",
        "entry_zone_low": None,
        "entry_zone_high": None,
        "confirmation_rule": "Вход только пока 5м импульс сохраняется.",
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


def test_preserves_level_entry_metadata_for_execution_aware_scoring():
    result = signal_row_to_forecast(row(
        entry_mode="level", entry_zone_low=99.5, entry_zone_high=100.0,
        confirmation_rule="wait for 5m hold",
    ))
    assert result["entry_mode"] == "level"
    assert result["entry_zone_low"] == 99.5
    assert result["entry_zone_high"] == 100.0
    assert result["confirmation_rule"] == "wait for 5m hold"


def test_maps_sell_to_short_for_resolver():
    result = signal_row_to_forecast(row(side="SELL"))
    assert result["side"] == "SHORT"


def test_accepts_already_normalized_directions():
    assert signal_row_to_forecast(row(side="LONG"))["side"] == "LONG"
    assert signal_row_to_forecast(row(side="SHORT"))["side"] == "SHORT"


def test_preserves_persisted_round_trip_cost_components():
    result = signal_row_to_forecast(row())
    assert result["spread_pct"] == pytest.approx(0.02)
    assert result["estimated_fee_pct"] == pytest.approx(0.10)
    assert result["estimated_slippage_pct"] == pytest.approx(0.03)


def test_preserves_cancelled_signal_status_and_reason():
    result = signal_row_to_forecast(row(status="CANCELLED", cancel_reason="stale quote"))
    assert result["status"] == "CANCELLED"
    assert result["cancel_reason"] == "stale quote"



def test_adapter_does_not_infer_historical_entry_price_basis():
    result = signal_row_to_forecast(row())
    assert result["entry_price_basis"] == "unknown"


def test_adapter_preserves_explicit_price_basis_when_available():
    result = signal_row_to_forecast(row(entry_price_basis="reference_mid"))
    assert result["entry_price_basis"] == "reference_mid"
