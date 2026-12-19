import pandas as pd
import pytest

from scripts.collect_execution_data import (
    FUNDING_PATH,
    MARK_PATH,
    collect_funding_history,
    collect_mark_price_history,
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
