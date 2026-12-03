#!/usr/bin/env python3
"""Merge partial read-only bot audit artifacts without inventing cross-source joins.

Inputs are JSONL outputs from trader_skills_scan_log_ledger and
trader_skills_signal_audit. Output is a provenance-preserving bundle, not a
complete decision ledger: scan logs and persisted signals have different
coverage and no trustworthy shared decision key.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def _reject_constant(value: str) -> Any:
    raise ValueError(f"non-standard JSON constant: {value}")


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _read_jsonl(path: Path, expected_record_type: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    if not path.is_file():
        raise FileNotFoundError(f"Input artifact not found: {path}")
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line_number, raw in enumerate(handle, 1):
            if not raw.strip():
                continue
            try:
                value = json.loads(raw, object_pairs_hook=_reject_duplicate_keys,
                                   parse_constant=_reject_constant)
            except (json.JSONDecodeError, ValueError) as exc:
                raise ValueError(f"{path.name}: invalid JSON on line {line_number}: {exc}") from exc
            if not isinstance(value, dict):
                raise ValueError(f"{path.name}: line {line_number} must be a JSON object")
            rows.append(value)
    if not rows:
        raise ValueError(f"{path.name}: empty artifact")
    metadata = rows[0]
    if (metadata.get("record_type") != "metadata" or
            isinstance(metadata.get("schema_version"), bool) or
            not isinstance(metadata.get("schema_version"), int) or
            metadata.get("schema_version") != 1):
        raise ValueError(f"{path.name}: first row must be metadata schema_version=1")
    records = rows[1:]
    for index, row in enumerate(records, 2):
        if row.get("record_type") != expected_record_type:
            raise ValueError(
                f"{path.name}: line {index} expected record_type={expected_record_type!r}"
            )
        if expected_record_type == "scan":
            scan_number, instance = row.get("scan_number"), row.get("instance")
            if not (isinstance(scan_number, int) and not isinstance(scan_number, bool) and
                    isinstance(instance, int) and not isinstance(instance, bool) and instance > 0):
                raise ValueError(f"{path.name}: line {index} requires integer scan_number and positive instance")
        if expected_record_type == "signal":
            signal_id = row.get("signal_id")
            if not ((isinstance(signal_id, int) and not isinstance(signal_id, bool)) or
                    (isinstance(signal_id, str) and signal_id.strip())):
                raise ValueError(f"{path.name}: line {index} requires a non-empty signal_id")
    return metadata, records


def merge_artifacts(scan_path: Path, signal_path: Path, output_path: Path) -> dict[str, Any]:
    scan_path = scan_path.expanduser().resolve()
    signal_path = signal_path.expanduser().resolve()
    output_path = output_path.expanduser().resolve()
    if scan_path == signal_path or output_path in {scan_path, signal_path}:
        raise ValueError("Input and output paths must all be distinct")
    scan_before = {"sha256": _sha256(scan_path), "size_bytes": scan_path.stat().st_size}
    signal_before = {"sha256": _sha256(signal_path), "size_bytes": signal_path.stat().st_size}

    scan_meta, scans = _read_jsonl(scan_path, "scan")
    signal_meta, signals = _read_jsonl(signal_path, "signal")

    scan_after = {"sha256": _sha256(scan_path), "size_bytes": scan_path.stat().st_size}
    signal_after = {"sha256": _sha256(signal_path), "size_bytes": signal_path.stat().st_size}
    if scan_before != scan_after or signal_before != signal_after:
        raise RuntimeError("An input artifact changed during import; output refused")

    metadata = {
        "record_type": "metadata",
        "schema_version": 1,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "artifact_type": "partial_research_ledger_bundle",
        "sources": {
            "scan_log": {
                "file_name": scan_path.name,
                **scan_before,
                "source_metadata": scan_meta,
                "records_imported": len(scans),
            },
            "signal_audit": {
                "file_name": signal_path.name,
                **signal_before,
                "source_metadata": signal_meta,
                "records_imported": len(signals),
            },
        },
        "records_imported": len(scans) + len(signals),
        "interpretation": (
            "Two partial evidence streams retained separately. Scan logs include some rejected/"
            "skipped candidates but may be truncated and lack feature snapshots. Signal audit "
            "covers persisted signals with hypothetical future markouts, not confirmed fills. "
            "No scan-to-signal join, missing event, feature, fill or trade outcome is inferred. "
            "This bundle is not a complete immutable decision ledger and is not strategy-edge evidence."
        ),
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with output_path.open("x", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(metadata, ensure_ascii=False, sort_keys=True, allow_nan=False) + "\n")
            for index, row in enumerate(scans, 1):
                envelope = {
                    "record_type": "partial_record",
                    "source_type": "scan_log",
                    "source_artifact_sha256": scan_before["sha256"],
                    "source_record_index": index,
                    "source_record_key": {
                        "scan_number": row.get("scan_number"),
                        "instance": row.get("instance"),
                    },
                    "payload": row,
                }
                handle.write(json.dumps(envelope, ensure_ascii=False, sort_keys=True, allow_nan=False) + "\n")
            for index, row in enumerate(signals, 1):
                envelope = {
                    "record_type": "partial_record",
                    "source_type": "signal_audit",
                    "source_artifact_sha256": signal_before["sha256"],
                    "source_record_index": index,
                    "source_record_key": {"signal_id": row.get("signal_id")},
                    "payload": row,
                }
                handle.write(json.dumps(envelope, ensure_ascii=False, sort_keys=True, allow_nan=False) + "\n")
    except FileExistsError:
        raise FileExistsError(f"Refusing to overwrite existing output: {output_path}")
    except Exception:
        output_path.unlink(missing_ok=True)
        raise
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scan-ledger", required=True, help="JSONL output from trader_skills_scan_log_ledger")
    parser.add_argument("--signal-audit", required=True, help="JSONL output from trader_skills_signal_audit")
    parser.add_argument("--output", required=True, help="New output JSONL path; existing files are never overwritten")
    args = parser.parse_args()
    print(json.dumps(merge_artifacts(Path(args.scan_ledger), Path(args.signal_audit),
                                     Path(args.output)), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
