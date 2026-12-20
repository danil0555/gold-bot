#!/usr/bin/env python3
"""Merge the latest public BingX execution-data capture into a rolling archive.

Research-only. Current capture rows take precedence over overlapping archive rows.
The archive is bounded by a configurable retention window and records gaps rather
than fabricating missing candles.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
from datetime import datetime, timezone
from pathlib import Path

MINUTE_MS = 60_000
DATASETS = {
    "mark_price_1m.csv.gz": ("symbol", "time"),
    "contract_price_1m.csv.gz": ("symbol", "time"),
    "funding_history.csv.gz": ("symbol", "funding_time"),
}
ARCHIVE_MANIFEST = "cumulative_execution_data_manifest.json"


def _read_csv(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with gzip.open(path, "rt", encoding="utf-8", newline="") as stream:
        reader = csv.DictReader(stream)
        if not reader.fieldnames:
            raise ValueError(f"{path.name}: missing CSV header")
        rows = list(reader)
        if any(None in row for row in rows):
            raise ValueError(f"{path.name}: malformed CSV row")
        return rows


def _merge_rows(previous: list[dict[str, str]], current: list[dict[str, str]],
                key_fields: tuple[str, ...]) -> tuple[list[dict[str, str]], dict]:
    merged: dict[tuple[str, ...], dict[str, str]] = {}
    overlap = 0
    changed = 0
    for source_name, rows in (("previous", previous), ("current", current)):
        seen: set[tuple[str, ...]] = set()
        for row in rows:
            if any(field not in row or row[field] in (None, "") for field in key_fields):
                raise ValueError(f"{source_name}: missing key field in {key_fields}")
            key = tuple(str(row[field]) for field in key_fields)
            if key in seen:
                raise ValueError(f"{source_name}: duplicate key {key}")
            seen.add(key)
            if key in merged:
                overlap += 1
                if merged[key] != row:
                    changed += 1
            merged[key] = row
    result = list(merged.values())
    result.sort(key=lambda row: tuple(
        int(row[field]) if field in ("time", "funding_time") else str(row[field])
        for field in key_fields
    ))
    return result, {"overlap_rows": overlap, "overlap_values_changed": changed}


def _write_csv(path: Path, rows: list[dict[str, str]], fields: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as raw:
        with gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as compressed:
            with io.TextIOWrapper(compressed, encoding="utf-8", newline="") as stream:
                writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="raise")
                writer.writeheader()
                writer.writerows(rows)


def _trim_rows(rows: list[dict[str, str]], time_field: str, cutoff_ms: int) -> list[dict[str, str]]:
    return [row for row in rows if int(row[time_field]) >= cutoff_ms]


def _coverage(rows: list[dict[str, str]], time_field: str) -> dict:
    by_symbol: dict[str, list[int]] = {}
    for row in rows:
        by_symbol.setdefault(row["symbol"], []).append(int(row[time_field]))
    result = {}
    for symbol, stamps in sorted(by_symbol.items()):
        unique = sorted(set(stamps))
        first, last = unique[0], unique[-1]
        expected = ((last - first) // MINUTE_MS) + 1
        gaps = max(0, expected - len(unique))
        result[symbol] = {
            "rows": len(stamps),
            "first_time_ms": first,
            "last_time_ms": last,
            "expected_1m_bars_between_first_and_last": expected,
            "missing_1m_bars_between_first_and_last": gaps,
            "coverage_pct_between_first_and_last": round(100.0 * len(unique) / expected, 6),
        }
    return result


def merge_execution_data(current_dir: Path, output_dir: Path,
                         previous_dir: Path | None = None,
                         retention_days: int = 90) -> dict:
    if retention_days < 1 or retention_days > 90:
        raise ValueError("retention_days must be between 1 and 90")
    current_manifest_path = current_dir / "execution_data_manifest.json"
    if not current_manifest_path.exists():
        raise FileNotFoundError("current execution_data_manifest.json is required")
    current_manifest = json.loads(current_manifest_path.read_text(encoding="utf-8"))
    current_end = int(current_manifest["end_time_ms_exclusive"])
    cutoff_ms = current_end - retention_days * 86_400_000

    previous_manifest = {}
    if previous_dir:
        manifest_path = previous_dir / ARCHIVE_MANIFEST
        if manifest_path.exists():
            previous_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    output_dir.mkdir(parents=True, exist_ok=True)
    merge_stats = {}
    final_rows = {}
    for filename, key_fields in DATASETS.items():
        current_rows = _read_csv(current_dir / filename)
        previous_rows = _read_csv(previous_dir / filename) if previous_dir else []
        merged, stats = _merge_rows(previous_rows, current_rows, key_fields)
        time_field = key_fields[-1]
        merged = _trim_rows(merged, time_field, cutoff_ms)
        final_rows[filename] = merged
        fields = list(current_rows[0].keys()) if current_rows else (
            list(previous_rows[0].keys()) if previous_rows else list(key_fields)
        )
        _write_csv(output_dir / filename, merged, fields)
        merge_stats[filename] = {
            **stats,
            "previous_rows": len(previous_rows),
            "current_rows": len(current_rows),
            "merged_rows_after_retention": len(merged),
            "retention_cutoff_ms": cutoff_ms,
        }

    mark_coverage = _coverage(final_rows["mark_price_1m.csv.gz"], "time")
    contract_coverage = _coverage(final_rows["contract_price_1m.csv.gz"], "time")
    funding_rows = final_rows["funding_history.csv.gz"]
    manifest = {
        "source": "BingX public market data; rolling archive",
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "retention_days": retention_days,
        "retention_cutoff_ms": cutoff_ms,
        "current_capture_created_utc": current_manifest.get("created_utc"),
        "current_capture_start_time_ms": current_manifest.get("start_time_ms"),
        "current_capture_end_time_ms_exclusive": current_manifest.get("end_time_ms_exclusive"),
        "previous_archive_created_utc": previous_manifest.get("created_utc"),
        "mark_rows": len(final_rows["mark_price_1m.csv.gz"]),
        "contract_rows": len(final_rows["contract_price_1m.csv.gz"]),
        "funding_rows": len(funding_rows),
        "mark_coverage_by_symbol": mark_coverage,
        "contract_coverage_by_symbol": contract_coverage,
        "merge_stats": merge_stats,
        "limitations": [
            "Rolling archive is built from independent daily OHLC snapshots; it is not tick data.",
            "Overlapping timestamps are replaced by the newest capture.",
            "Historical gaps are reported, never interpolated or fabricated.",
            "Contract OHLCV is not a fill, spread, queue-position or slippage record.",
            "Funding records are settled historical rates; account-specific funding payments are not inferred.",
        ],
    }
    (output_dir / ARCHIVE_MANIFEST).write_text(
        json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--current-dir", type=Path, required=True)
    parser.add_argument("--previous-dir", type=Path)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--retention-days", type=int, default=90)
    args = parser.parse_args()
    report = merge_execution_data(
        current_dir=args.current_dir,
        previous_dir=args.previous_dir,
        output_dir=args.output_dir,
        retention_days=args.retention_days,
    )
    print(json.dumps({
        "mark_rows": report["mark_rows"],
        "contract_rows": report["contract_rows"],
        "funding_rows": report["funding_rows"],
        "symbols": len(report["mark_coverage_by_symbol"]),
        "retention_days": report["retention_days"],
    }, sort_keys=True))


if __name__ == "__main__":
    main()
