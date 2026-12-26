import numpy as np
import pandas as pd
import pytest

from scripts.session_open_event_study import (
    INTERVAL,
    INTERVAL_MS,
    HORIZONS,
    _clustered_summary,
    _return_at,
    _summarize,
    session_opens,
)


def make_frame(start_ms=0, count=20, price_step=0.001):
    rows = []
    for i in range(count):
        opened = 100.0 * (1 + price_step * i)
        rows.append((start_ms + i * INTERVAL_MS, opened, opened * (1 + price_step)))
    frame = pd.DataFrame(rows, columns=["time", "open", "close"])
    return frame.set_index("time", drop=False)


def test_return_at_uses_open_of_event_bar_and_closed_horizon_bar():
    frame = make_frame()
    result = _return_at(frame, 0, 2)
    assert result == pytest.approx((100.1 * 1.001) / 100.0 - 1)


def test_return_at_fails_closed_when_target_candle_is_missing():
    frame = make_frame().drop(index=INTERVAL_MS)
    assert _return_at(frame, 0, 2) is None


def test_clustered_summary_reports_date_clusters_not_asset_rows():
    result = _clustered_summary(
        np.array([0.001, 0.003, -0.001, 0.002, 0.004, 0.0]),
        np.array(["d1", "d1", "d2", "d3", "d4", "d5"]),
    )
    assert result["cluster_count"] == 5
    assert result["clustered_se_bps"] is not None
    assert result["ci95_bps"][0] < result["ci95_bps"][1]


def test_summary_deducts_round_trip_cost_once():
    result = _summarize([0.002, -0.001], ["d1", "d2"], 12.0)
    assert result["mean_gross_bps"] == pytest.approx(5.0)
    assert result["mean_net_bps"] == pytest.approx(-7.0)


def test_exchange_calendars_handle_tokyo_shanghai_and_us_winter_open():
    pytest.importorskip("exchange_calendars")
    opens = session_opens(
        pd.Timestamp("2026-12-21T00:00:00Z"),
        pd.Timestamp("2026-12-22T00:00:00Z"),
    )
    assert any(x.strftime("%H:%M") == "00:00" for x in opens["tokyo"])
    assert any(x.strftime("%H:%M") == "01:30" for x in opens["shanghai"])
    assert any(x.strftime("%H:%M") == "14:30" for x in opens["us"])


def test_summary_reports_long_short_and_fee_sensitivity_separately():
    result = _summarize([0.002, -0.001], ["d1", "d2"], 12.0)
    assert result["mean_net_bps"] == pytest.approx(-7.0)
    assert result["short_mean_net_bps"] == pytest.approx(-17.0)
    assert result["cost_sensitivity"]["20"]["long_mean_net_bps"] == pytest.approx(-15.0)
    assert result["cost_sensitivity"]["30"]["short_mean_net_bps"] == pytest.approx(-35.0)


def test_year_study_uses_bingx_supported_30m_interval():
    assert INTERVAL == "30m"
    assert HORIZONS == (1, 2, 4, 8)


def test_checkpoint_writer_atomically_persists_partial_diagnostics(tmp_path):
    import json
    from scripts.session_open_event_study import _write_checkpoint

    output = tmp_path / "partial.json"
    _write_checkpoint(output, {"status": "running", "symbols_fetched": ["BTC-USDT"]})
    assert json.loads(output.read_text()) == {
        "status": "running", "symbols_fetched": ["BTC-USDT"]
    }
    assert not (tmp_path / "partial.json.tmp").exists()
