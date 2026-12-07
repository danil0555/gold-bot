from __future__ import annotations

import hashlib
import json
import os
import sqlite3

import pytest

from scripts.decision_ledger_validate_v2 import validate_events_v2
from scripts.decision_ledger_writer_v2 import (
    DecisionLedgerV2,
    LedgerAppendConflict,
    LedgerExportError,
    LedgerSchemaError,
    LedgerValidationError,
)


def envelope(event_id, scan_id, kind, sequence, **payload):
    return {
        "event_id": event_id,
        "schema_version": 2,
        "scan_id": scan_id,
        "event_type": kind,
        "event_time_utc": "2026-12-01T12:00:00Z",
        "producer_version": "test-v2",
        "producer_code_sha": "abcdef123456",
        "sequence": sequence,
        **payload,
    }


def item(wid, symbol="BTC-USDT"):
    return {
        "work_item_id": wid,
        "market": "USDT-M",
        "symbol": symbol,
        "strategy_id": "B",
        "strategy_version": "1",
        "attempt": 1,
    }


def scan_start(scan_id="scan-1", items=None):
    items = [item("w1")] if items is None else items
    return envelope(
        f"start-{scan_id}", scan_id, "scan_started", 0,
        manifest_version=1, planned_count=len(items), planned_work_items=items,
    )


def evaluated(wid="w1", scan_id="scan-1", symbol="BTC-USDT"):
    return envelope(
        f"eval-{wid}", scan_id, "candidate_evaluated", 0,
        work_item_id=wid, decision_id=f"d-{wid}",
        market="USDT-M", symbol=symbol, strategy_id="B",
        strategy_version="1", attempt=1,
        decision_time_utc="2026-12-01T12:00:00Z",
        features={
            "rsi": {
                "value": 55.0, "unit": "index", "calculation_version": "rsi14-v1",
                "source_time_utc": "2026-12-01T11:59:00Z",
            }
        },
        input_candles=[{
            "open_time_utc": "2026-12-01T11:58:00Z",
            "close_time_utc": "2026-12-01T11:59:00Z",
            "is_closed": True, "source_id": "candle-1",
        }],
    )


def accepted(wid="w1", sequence=1):
    return envelope(
        f"accept-{wid}", "scan-1", "candidate_accepted", sequence,
        work_item_id=wid, decision_id=f"d-{wid}",
    )


def persisted(wid="w1", sequence=2):
    return envelope(
        f"persist-{wid}", "scan-1", "signal_persisted", sequence,
        work_item_id=wid, decision_id=f"d-{wid}", signal_id=f"signal-{wid}",
    )


def finished(scan_id="scan-1", sequence=1, **overrides):
    counts = {
        "planned": 1, "evaluated": 1, "accepted": 1, "rejected": 0,
        "skipped": 0, "api_errors": 0, "internal_errors": 0,
        "cancelled": 0, "missing": 0,
    }
    counts.update(overrides)
    return envelope(f"finish-{scan_id}", scan_id, "scan_finished", sequence, counts=counts)


def test_fresh_v2_database_and_full_writer_validator_round_trip(tmp_path):
    db_path = tmp_path / "ledger-v2.sqlite"
    export = tmp_path / "capture.jsonl"
    with DecisionLedgerV2.open(db_path) as ledger:
        assert ledger._db.execute("PRAGMA user_version").fetchone()[0] == 2
        assert ledger._db.execute("PRAGMA journal_mode").fetchone()[0].lower() == "wal"
        assert ledger._db.execute("PRAGMA synchronous").fetchone()[0] == 2

        # A scan-start manifest can be committed before any outcomes exist.
        ledger.append_events([scan_start()])
        assert validate_events_v2(ledger.read_events())["valid"] is True

        # Accepted decision and its persistence reconciliation are separate durable appends.
        ledger.append_events([evaluated(), accepted()])
        open_report = validate_events_v2(ledger.read_events())
        assert open_report["valid"] is True
        assert open_report["scans"][0]["complete"] is False
        assert open_report["scans"][0]["lifecycle_incomplete_work_item_ids"] == ["w1"]

        ledger.append_events([persisted()])
        ledger.append_events([
            envelope("delivery-w1", "scan-1", "signal_delivery_result", 3,
                     work_item_id="w1", decision_id="d-w1", result="sent"),
            finished(),
        ])
        result = ledger.export_jsonl(export)
        assert result["event_count"] == 6
        lines = [json.loads(line) for line in export.read_text(encoding="utf-8").splitlines()]
        assert validate_events_v2(lines)["valid"] is True
        manifest = json.loads((tmp_path / "capture.jsonl.manifest.json").read_text())
        assert manifest["schema_version"] == 2
        assert manifest["event_count"] == 6
        assert manifest["jsonl_sha256"] == hashlib.sha256(export.read_bytes()).hexdigest()
        assert ledger.verify_integrity()["ok"] is True


def test_exact_replay_is_idempotent_and_conflicting_event_id_is_rejected(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        start = scan_start()
        ledger.append_events([start])
        assert ledger.append_events([start]) == [start["event_id"]]
        conflict = dict(start, producer_version="different")
        with pytest.raises(LedgerAppendConflict):
            ledger.append_events([conflict])
        assert ledger.read_events() == [start]


@pytest.mark.parametrize("schema_version", [2.0, True])
def test_schema_version_requires_exact_integer_type(tmp_path, schema_version):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        malformed = dict(scan_start(), schema_version=schema_version)
        with pytest.raises(LedgerValidationError, match="integer 2"):
            ledger.append_events([malformed])
        assert ledger.read_events() == []


def test_exact_replay_rejects_corrupted_denormalized_index_columns(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        start = scan_start()
        ledger.append_events([start])
        # Simulate out-of-band corruption that bypasses the append-only trigger.
        ledger._db.execute("DROP TRIGGER ledger_events_no_update")
        ledger._db.execute(
            "UPDATE ledger_events SET event_type='scan_aborted' WHERE event_id=?",
            (start["event_id"],),
        )
        with pytest.raises(LedgerAppendConflict, match="indexed columns"):
            ledger.append_events([start])
        assert ledger._db.execute(
            "SELECT event_type FROM ledger_events WHERE event_id=?",
            (start["event_id"],),
        ).fetchone()[0] == "scan_aborted"


def test_invalid_multi_event_batch_rolls_back_atomically(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        start = scan_start()
        ledger.append_events([start])
        bad_eval = evaluated()
        bad_eval["features"]["rsi"]["source_time_utc"] = "2026-12-01T12:01:00Z"
        with pytest.raises(LedgerValidationError):
            ledger.append_events([bad_eval, accepted()])
        assert ledger.read_events() == [start]


def test_v1_database_is_refused_without_mutating_file(tmp_path):
    path = tmp_path / "legacy.sqlite"
    connection = sqlite3.connect(path)
    connection.execute("CREATE TABLE legacy_data(value TEXT)")
    connection.execute("PRAGMA user_version=1")
    connection.commit()
    connection.close()
    before = hashlib.sha256(path.read_bytes()).hexdigest()
    with pytest.raises(LedgerSchemaError, match="user_version=1"):
        DecisionLedgerV2.open(path)
    assert hashlib.sha256(path.read_bytes()).hexdigest() == before


def test_unknown_schema_object_is_refused(tmp_path):
    path = tmp_path / "ledger.sqlite"
    with DecisionLedgerV2.open(path) as ledger:
        ledger.close()
    connection = sqlite3.connect(path)
    connection.execute("CREATE TABLE unexpected(value TEXT)")
    connection.commit()
    connection.close()
    with pytest.raises(LedgerSchemaError, match="object set mismatch"):
        DecisionLedgerV2.open(path)


def test_append_only_triggers_reject_update_and_delete(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        ledger.append_events([scan_start()])
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            ledger._db.execute("UPDATE ledger_events SET event_type='x'")
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            ledger._db.execute("DELETE FROM ledger_events")


def test_independent_scan_and_work_item_sequence_namespaces(tmp_path):
    items = [item("a", "BTC-USDT"), item("b", "ETH-USDT")]
    start = scan_start(items=items)
    events = [
        start,
        envelope("skip-a", "scan-1", "candidate_skipped", 0,
                 work_item_id="a", decision_id="d-a", reason_code="FILTERED"),
        envelope("skip-b", "scan-1", "candidate_skipped", 0,
                 work_item_id="b", decision_id="d-b", reason_code="FILTERED"),
        envelope("finish-scan-1", "scan-1", "scan_finished", 1, counts={
            "planned": 2, "evaluated": 0, "accepted": 0, "rejected": 0,
            "skipped": 2, "api_errors": 0, "internal_errors": 0,
            "cancelled": 0, "missing": 0,
        }),
    ]
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        ledger.append_events(events)
        assert validate_events_v2(ledger.read_events())["scans"][0]["complete"] is True


def test_global_event_id_conflict_across_scans_is_rejected(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        first = scan_start("scan-a", [])
        ledger.append_events([first])
        second = envelope(
            first["event_id"], "scan-b", "scan_started", 0,
            manifest_version=1, planned_count=0, planned_work_items=[],
        )
        with pytest.raises(LedgerAppendConflict):
            ledger.append_events([second])


def test_export_never_clobbers_existing_artifact_or_manifest(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        ledger.append_events([scan_start()])
        destination = tmp_path / "existing.jsonl"
        destination.write_text("keep-me", encoding="utf-8")
        with pytest.raises(FileExistsError):
            ledger.export_jsonl(destination)
        assert destination.read_text(encoding="utf-8") == "keep-me"

        destination.unlink()
        manifest = tmp_path / "existing.jsonl.manifest.json"
        manifest.write_text("manifest-keep", encoding="utf-8")
        with pytest.raises(FileExistsError):
            ledger.export_jsonl(destination)
        assert not destination.exists()
        assert manifest.read_text(encoding="utf-8") == "manifest-keep"


def test_aborted_scan_with_missing_items_is_exportable_but_not_complete(tmp_path):
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        ledger.append_events([scan_start()])
        ledger.append_events([
            envelope("abort-scan-1", "scan-1", "scan_aborted", 1, reason_code="PROCESS_STOP")
        ])
        report = validate_events_v2(ledger.read_events())
        assert report["valid"] is True
        assert report["scans"][0]["status"] == "aborted"
        assert report["scans"][0]["complete"] is False
        output = ledger.export_jsonl(tmp_path / "aborted.jsonl")
        assert output["event_count"] == 2


def test_existing_valid_v2_database_reopens_with_exact_schema_verification(tmp_path):
    path = tmp_path / "ledger-reopen.sqlite"
    start = scan_start()
    with DecisionLedgerV2.open(path) as ledger:
        ledger.append_events([start])
    with DecisionLedgerV2.open(path) as reopened:
        assert reopened.read_events() == [start]
        assert reopened.verify_integrity()["ok"] is True


def test_precreated_empty_file_can_be_initialized_as_fresh_v2(tmp_path):
    path = tmp_path / "empty.sqlite"
    path.touch()
    with DecisionLedgerV2.open(path) as ledger:
        assert ledger._db.execute("PRAGMA user_version").fetchone()[0] == 2
        ledger.append_events([scan_start()])
        assert ledger.verify_integrity()["ok"] is True

def test_export_rolls_back_jsonl_if_manifest_publication_fails(tmp_path, monkeypatch):
    destination = tmp_path / "capture.jsonl"
    manifest = tmp_path / "capture.jsonl.manifest.json"
    with DecisionLedgerV2.open(tmp_path / "ledger.sqlite") as ledger:
        ledger.append_events([scan_start()])
        real_link = os.link
        calls = 0

        def fail_second_link(source, target):
            nonlocal calls
            calls += 1
            if calls == 2:
                raise OSError("simulated manifest publication failure")
            return real_link(source, target)

        monkeypatch.setattr("scripts.decision_ledger_writer_v2.os.link", fail_second_link)
        with pytest.raises(LedgerExportError, match="partial publication rolled back"):
            ledger.export_jsonl(destination)
        assert not destination.exists()
        assert not manifest.exists()
