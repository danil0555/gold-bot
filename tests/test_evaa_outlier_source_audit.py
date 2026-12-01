from __future__ import annotations

import pandas as pd

from scripts.evaa_outlier_source_audit import (
    audit_target,
    detect_price_discontinuities,
    parse_mark_klines,
    OUTLIER_TIMES,
)
from scripts.market_research import INTERVAL_MS


def _frame(start, count=26):
    rows = []
    for i in range(count):
        stamp = start + i * INTERVAL_MS
        rows.append({
            "time": stamp, "open": 1.0 + i * 0.01,
            "high": 1.02 + i * 0.01, "low": 0.99 + i * 0.01,
            "close": 1.01 + i * 0.01, "volume": 100.0,
        })
    return pd.DataFrame(rows)


def test_parse_mark_klines_accepts_documented_dict_shape():
    payload = {"code": 0, "data": [
        {"time": "1794009600000", "open": "1.0", "high": "1.2",
         "low": "0.9", "close": "1.1"},
    ]}
    frame = parse_mark_klines(payload)
    assert len(frame) == 1
    assert frame.iloc[0].to_dict() == {
        "time": 1794009600000, "open": 1.0, "high": 1.2,
        "low": 0.9, "close": 1.1,
    }


def test_audit_target_reconstructs_next_open_to_24h_close():
    start = 1_794_009_600_000
    frame = _frame(start, 26)
    result = audit_target(frame, start, horizon=24)
    assert result["required_hourly_bars"] == 24
    assert result["missing_holding_bars"] == 0
    assert result["entry_open"] == frame.iloc[1]["open"]
    assert result["exit_close"] == frame.iloc[24]["close"]
    assert result["forward_return_pct"] is not None


def test_audit_target_refuses_to_bridge_missing_internal_bar():
    start = 1_794_009_600_000
    frame = _frame(start, 26)
    frame = frame.loc[frame.time != start + 12 * INTERVAL_MS]
    result = audit_target(frame, start, horizon=24)
    assert result["missing_holding_bars"] == 1
    assert result["forward_return_pct"] is None


def test_detect_price_discontinuities_reports_jump_and_wide_range():
    start = 1_794_009_600_000
    frame = _frame(start, 4)
    frame.loc[2, ["open", "high", "low", "close"]] = [2.0, 2.2, 1.9, 2.1]
    frame.loc[3, ["open", "high", "low", "close"]] = [2.0, 5.0, 1.0, 2.2]
    hits = detect_price_discontinuities(frame, jump_pct=50, range_pct=100)
    assert len(hits) == 2
    assert hits[0]["close_change_pct"] > 50
    assert hits[1]["intrabar_range_pct"] > 100


def test_outlier_anchor_list_covers_all_run867_evaa_rows():
    assert len(OUTLIER_TIMES) == 40
    assert "2026-11-16T04:00:00Z" in OUTLIER_TIMES
