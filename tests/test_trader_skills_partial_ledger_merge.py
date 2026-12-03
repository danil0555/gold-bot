import json
from pathlib import Path

import pytest

from scripts.trader_skills_partial_ledger_merge import merge_artifacts


def write_jsonl(path: Path, rows):
    path.write_text("\n".join(json.dumps(row) for row in rows) + "\n", encoding="utf-8")


def test_merge_keeps_partial_streams_separate_and_records_provenance(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    write_jsonl(scan, [
        {"record_type": "metadata", "schema_version": 1, "scans_exported": 1},
        {"record_type": "scan", "scan_number": 12, "instance": 1,
         "scan_complete": False, "symbol_outcomes": {"BTC-USDT": {"event_type": "strategy_rejected"}}},
    ])
    write_jsonl(signal, [
        {"record_type": "metadata", "schema_version": 1, "signals_exported": 1},
        {"record_type": "signal", "signal_id": 42, "labels": {"5bars": {"status": "labelled"}}},
    ])
    scan_before, signal_before = scan.read_bytes(), signal.read_bytes()

    report = merge_artifacts(scan, signal, output)
    rows = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]

    assert report["records_imported"] == 2
    assert rows[1]["source_type"] == "scan_log"
    assert rows[1]["source_record_key"] == {"scan_number": 12, "instance": 1}
    assert rows[2]["source_type"] == "signal_audit"
    assert rows[2]["source_record_key"] == {"signal_id": 42}
    assert rows[1]["source_artifact_sha256"] == report["sources"]["scan_log"]["sha256"]
    assert rows[2]["source_artifact_sha256"] == report["sources"]["signal_audit"]["sha256"]
    assert "No scan-to-signal join" in rows[0]["interpretation"]
    assert scan.read_bytes() == scan_before
    assert signal.read_bytes() == signal_before


def test_merge_refuses_to_overwrite_existing_output(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    write_jsonl(scan, [{"record_type": "metadata", "schema_version": 1}])
    write_jsonl(signal, [{"record_type": "metadata", "schema_version": 1}])
    output.write_text("keep", encoding="utf-8")

    with pytest.raises(FileExistsError):
        merge_artifacts(scan, signal, output)
    assert output.read_text(encoding="utf-8") == "keep"


def test_merge_rejects_wrong_record_type(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    write_jsonl(scan, [{"record_type": "metadata", "schema_version": 1},
                       {"record_type": "signal", "signal_id": 1}])
    write_jsonl(signal, [{"record_type": "metadata", "schema_version": 1}])

    with pytest.raises(ValueError, match="expected record_type='scan'"):
        merge_artifacts(scan, signal, output)
    assert not output.exists()


def test_merge_rejects_boolean_schema_version(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    write_jsonl(scan, [{"record_type": "metadata", "schema_version": True}])
    write_jsonl(signal, [{"record_type": "metadata", "schema_version": 1}])

    with pytest.raises(ValueError, match="schema_version=1"):
        merge_artifacts(scan, signal, output)


def test_merge_rejects_duplicate_json_keys(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    scan.write_text('{"record_type":"metadata","schema_version":1,"schema_version":1}\n', encoding="utf-8")
    write_jsonl(signal, [{"record_type": "metadata", "schema_version": 1}])

    with pytest.raises(ValueError, match="duplicate JSON key"):
        merge_artifacts(scan, signal, output)


def test_merge_rejects_scan_without_stable_record_key(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    write_jsonl(scan, [{"record_type": "metadata", "schema_version": 1},
                       {"record_type": "scan", "scan_number": 12}])
    write_jsonl(signal, [{"record_type": "metadata", "schema_version": 1}])

    with pytest.raises(ValueError, match="scan_number and positive instance"):
        merge_artifacts(scan, signal, output)


def test_merge_rejects_signal_without_stable_record_key(tmp_path):
    scan = tmp_path / "scan.jsonl"
    signal = tmp_path / "signals.jsonl"
    output = tmp_path / "merged.jsonl"
    write_jsonl(scan, [{"record_type": "metadata", "schema_version": 1}])
    write_jsonl(signal, [{"record_type": "metadata", "schema_version": 1},
                         {"record_type": "signal", "labels": {}}])

    with pytest.raises(ValueError, match="non-empty signal_id"):
        merge_artifacts(scan, signal, output)
