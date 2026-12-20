import csv
import gzip
import json
from pathlib import Path

import pytest

from scripts.merge_execution_data import (
    ARCHIVE_MANIFEST,
    merge_execution_data,
)


def write_csv(path: Path, fields: list[str], rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(path, "wt", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def make_capture(root: Path, start: int, end: int, close: str = "100") -> None:
    symbols = ["BTC-USDT"]
    rows = []
    for stamp in range(start, end, 60_000):
        rows.append({
            "symbol": "BTC-USDT", "time": str(stamp), "open": close,
            "high": close, "low": close, "close": close,
        })
    write_csv(root / "mark_price_1m.csv.gz",
              ["symbol", "time", "open", "high", "low", "close"], rows)
    contract = [{**row, "volume": "1.5"} for row in rows]
    write_csv(root / "contract_price_1m.csv.gz",
              ["symbol", "time", "open", "high", "low", "close", "volume"], contract)
    funding = [{
        "symbol": "BTC-USDT", "funding_time": str(start + 60_000),
        "funding_rate": "0.0001",
    }]
    write_csv(root / "funding_history.csv.gz",
              ["symbol", "funding_time", "funding_rate"], funding)
    (root / "execution_data_manifest.json").write_text(json.dumps({
        "created_utc": "2026-12-20T00:00:00+00:00",
        "start_time_ms": start,
        "end_time_ms_exclusive": end,
        "symbols": {"BTC-USDT": {"coverage_pct": 100.0}},
    }), encoding="utf-8")


def read_csv(path: Path) -> list[dict]:
    with gzip.open(path, "rt", encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def test_merger_prefers_current_rows_and_deduplicates_overlap(tmp_path):
    previous = tmp_path / "previous"
    current = tmp_path / "current"
    output = tmp_path / "output"
    make_capture(previous, 0, 180_000, "100")
    make_capture(current, 120_000, 300_000, "101")
    # Previous archive manifest is optional for the first implementation.
    merge_execution_data(current, output, previous_dir=previous)
    rows = read_csv(output / "mark_price_1m.csv.gz")
    assert [int(row["time"]) for row in rows] == [0, 60_000, 120_000, 180_000, 240_000]
    assert rows[2]["close"] == "101"
    assert len({(row["symbol"], row["time"]) for row in rows}) == len(rows)
    manifest = json.loads((output / ARCHIVE_MANIFEST).read_text())
    assert manifest["merge_stats"]["mark_price_1m.csv.gz"]["overlap_rows"] == 1
    assert manifest["merge_stats"]["mark_price_1m.csv.gz"]["overlap_values_changed"] == 1


def test_merger_reports_historical_gaps_without_fabricating_rows(tmp_path):
    current = tmp_path / "current"
    output = tmp_path / "output"
    make_capture(current, 0, 180_000)
    rows = read_csv(current / "mark_price_1m.csv.gz")
    rows.pop(1)
    write_csv(current / "mark_price_1m.csv.gz",
              ["symbol", "time", "open", "high", "low", "close"], rows)
    manifest = json.loads((current / "execution_data_manifest.json").read_text())
    merge_execution_data(current, output)
    archive = json.loads((output / ARCHIVE_MANIFEST).read_text())
    coverage = archive["mark_coverage_by_symbol"]["BTC-USDT"]
    assert coverage["missing_1m_bars_between_first_and_last"] == 1
    assert len(read_csv(output / "mark_price_1m.csv.gz")) == 2


def test_merger_deduplicates_funding_by_symbol_and_time(tmp_path):
    previous = tmp_path / "previous"
    current = tmp_path / "current"
    output = tmp_path / "output"
    make_capture(previous, 0, 180_000)
    make_capture(current, 120_000, 300_000)
    merge_execution_data(current, output, previous_dir=previous)
    rows = read_csv(output / "funding_history.csv.gz")
    assert len(rows) == 1


def test_merger_rejects_duplicate_keys_in_one_input(tmp_path):
    current = tmp_path / "current"
    output = tmp_path / "output"
    make_capture(current, 0, 120_000)
    rows = read_csv(current / "mark_price_1m.csv.gz")
    rows.append(rows[0])
    write_csv(current / "mark_price_1m.csv.gz",
              ["symbol", "time", "open", "high", "low", "close"], rows)
    with pytest.raises(ValueError, match="duplicate key"):
        merge_execution_data(current, output)


def test_merger_enforces_maximum_90_day_retention(tmp_path):
    current = tmp_path / "current"
    output = tmp_path / "output"
    make_capture(current, 0, 120_000)
    with pytest.raises(ValueError, match="between 1 and 90"):
        merge_execution_data(current, output, retention_days=365)
