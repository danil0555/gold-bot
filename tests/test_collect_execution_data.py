import pandas as pd
import pytest

import scripts.collect_execution_data as collector

from scripts.collect_execution_data import (
    FUNDING_PATH,
    KLINE_PATH,
    MARK_PATH,
    collect_contract_price_history,
    collect_funding_history,
    collect_mark_price_history,
    parse_contract_klines,
    validate_complete_minute_history,
)


def test_mark_price_collection_pages_forward_without_overlap():
    calls = []

    def fake_fetch(path, params):
        calls.append((path, dict(params)))
        start = params["startTime"]
        end = params["endTime"] + 1
        rows = []
        for stamp in range(start, min(end, start + 2 * 60_000), 60_000):
            rows.append({
                "openTime": stamp, "open": "100", "high": "102",
                "low": "99", "close": "101",
            })
        return {"code": 0, "data": rows}

    frame, pages = collect_mark_price_history(
        "BTC-USDT", 0, 4 * 60_000, fake_fetch, page_limit=2
    )
    assert pages == 2
    assert frame["time"].tolist() == [0, 60_000, 120_000, 180_000]
    assert [call[0] for call in calls] == [MARK_PATH, MARK_PATH]
    assert calls[1][1]["startTime"] == 120_000


def test_mark_price_collection_stops_on_empty_page_and_reports_partial_rows():
    calls = []

    def fake_fetch(path, params):
        calls.append(params)
        if len(calls) > 1:
            return {"code": 0, "data": []}
        return {"code": 0, "data": [
            {"openTime": 0, "open": "100", "high": "101", "low": "99", "close": "100"}
        ]}

    frame, pages = collect_mark_price_history(
        "ETH-USDT", 0, 4 * 60_000, fake_fetch, page_limit=2
    )
    assert pages == 1
    assert frame["time"].tolist() == [0]


def test_funding_collection_sorts_settlements_and_uses_bounded_windows(monkeypatch):
    calls = []

    def fake_fetch(path, params):
        calls.append((path, params))
        return {"code": 0, "data": [
            {"fundingTime": 8, "fundingRate": "0.0002"},
            {"fundingTime": 4, "fundingRate": "-0.0001"},
        ]}

    frame, pages = collect_funding_history("BTC-USDT", 0, 100, fake_fetch)
    assert pages == 1
    assert frame["funding_time"].tolist() == [4, 8]
    assert calls[0][0] == FUNDING_PATH
    assert calls[0][1]["limit"] == 1000

def test_contract_kline_parser_accepts_bingx_array_rows_and_sorts():
    base = 1_700_000_000_000
    frame = parse_contract_klines({"data": [
        [base + 60_000, "102", "104", "101", "103", "10"],
        [base, "100", "103", "99", "102", "12"],
    ]})
    assert frame["time"].tolist() == [base, base + 60_000]
    assert frame.iloc[0]["open"] == 100


def test_contract_price_collection_pages_forward():
    calls = []

    def fake_fetch(path, params):
        calls.append((path, dict(params)))
        start = params["startTime"]
        end = params["endTime"] + 1
        rows = []
        for stamp in range(start, min(end, start + 2 * 60_000), 60_000):
            rows.append([stamp, "100", "102", "99", "101", "50"])
        return {"code": 0, "data": rows}

    base = 1_700_000_000_000
    frame, pages = collect_contract_price_history(
        "BTC-USDT", base, base + 4 * 60_000, fake_fetch, page_limit=2
    )
    assert pages == 2
    assert frame["time"].tolist() == [base, base + 60_000, base + 120_000, base + 180_000]
    assert [call[0] for call in calls] == [KLINE_PATH, KLINE_PATH]
    assert calls[1][1]["startTime"] == base + 120_000



def test_run_collection_manifest_reports_contract_gaps_and_mark_contract_mismatch(tmp_path, monkeypatch):
    monkeypatch.setattr(collector, "DAY_MS", 2 * 60_000)
    monkeypatch.setattr(collector.time, "time", lambda: 180.0)

    def fake_fetch(path, params):
        if path == MARK_PATH:
            return {"code": 0, "data": [
                {"openTime": 60_000, "open": "100", "high": "101", "low": "99", "close": "100"},
                {"openTime": 120_000, "open": "100", "high": "101", "low": "99", "close": "100"},
            ]}
        if path == KLINE_PATH:
            rows = [] if params["startTime"] >= 120_000 else [
                [60_000, "100", "101", "99", "100", "10"],
            ]
            return {"code": 0, "data": rows}
        if path == FUNDING_PATH:
            return {"code": 0, "data": []}
        raise AssertionError(f"unexpected endpoint: {path}")

    manifest = collector.run_collection(
        ["BTC-USDT"], 1, tmp_path, fetch_json=fake_fetch
    )
    symbol = manifest["symbols"]["BTC-USDT"]
    assert symbol["missing_1m_bars"] == 0
    assert symbol["contract_missing_1m_bars"] == 1
    assert symbol["contract_missing_1m_timestamps_ms_sample"] == [120_000]
    assert symbol["mark_contract_timestamp_mismatch_count"] == 1
    assert symbol["mark_contract_timestamp_mismatch_ms_sample"] == [120_000]


def test_minute_history_validation_accepts_complete_exact_range():
    validate_complete_minute_history([0, 60_000, 120_000], 0, 180_000, "BTC-USDT", "mark")


def test_minute_history_validation_rejects_missing_or_out_of_range_bars():
    with pytest.raises(RuntimeError, match="incomplete mark history"):
        validate_complete_minute_history([0, 120_000], 0, 180_000, "BTC-USDT", "mark")
    with pytest.raises(RuntimeError, match="outside_range=1"):
        validate_complete_minute_history([0, 60_000, 180_000], 0, 180_000, "BTC-USDT", "mark")


def test_minute_history_validation_rejects_duplicates():
    with pytest.raises(RuntimeError, match="duplicate mark minute timestamps"):
        validate_complete_minute_history([0, 60_000, 60_000], 0, 120_000, "BTC-USDT", "mark")
