import json
import sqlite3
from pathlib import Path

import pytest

from scripts.decision_ledger_writer import (
    LedgerAppendConflict,
    LedgerError,
    LedgerExportError,
    LedgerSchemaError,
    LedgerValidationError,
    open_ledger,
)


def evaluated(decision_id="d-1", scan_id="s-1", sequence=0, event_id="e-1"):
    return {
        "event_id": event_id,
        "schema_version": 1,
        "scan_id": scan_id,
        "decision_id": decision_id,
        "event_type": "candidate_evaluated",
        "event_time_utc": "2026-12-05T00:00:00Z",
        "producer_version": "test-v1",
        "producer_code_sha": "abcdef1234567",
        "sequence": sequence,
        "market": "USDT-M Futures",
        "symbol": "BTC-USDT",
        "strategy_id": "B",
        "strategy_version": "frozen-test",
        "decision_time_utc": "2026-12-05T00:00:00Z",
        "features": {
            "rsi14": {
                "value": 54.2,
                "unit": "index",
                "source_time_utc": "2026-12-04T23:59:00Z",
                "calculation_version": "rsi-v1",
            }
        },
        "input_candles": [{
            "open_time_utc": "2026-12-04T23:59:00Z",
            "close_time_utc": "2026-12-05T00:00:00Z",
            "is_closed": True,
            "source_id": "BTC-1m-20261204T2359Z",
        }],
    }


def terminal(kind="candidate_rejected", decision_id="d-1", scan_id="s-1",
             sequence=1, event_id="e-2"):
    return {
        "event_id": event_id,
        "schema_version": 1,
        "scan_id": scan_id,
        "decision_id": decision_id,
        "event_type": kind,
        "event_time_utc": "2026-12-05T00:00:01Z",
        "producer_version": "test-v1",
        "producer_code_sha": "abcdef1234567",
        "sequence": sequence,
        "reason_codes": ["test_reason"],
    }


def finished(scan_id="s-1", event_id="e-3"):
    return {
        "event_id": event_id,
        "schema_version": 1,
        "scan_id": scan_id,
        "decision_id": None,
        "event_type": "scan_finished",
        "event_time_utc": "2026-12-05T00:00:02Z",
        "producer_version": "test-v1",
        "producer_code_sha": "abcdef1234567",
        "sequence": 0,
    }


def test_create_append_integrity_and_reopen(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ids = ledger.append_events([evaluated(), terminal(), finished()])
        assert ids == ["e-1", "e-2", "e-3"]
        assert ledger.verify_integrity()["ok"] is True
    with open_ledger(path) as reopened:
        assert reopened.verify_integrity()["ok"] is True
        assert reopened._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 3


def test_reject_unknown_schema_version_without_recreating(tmp_path):
    path = tmp_path / "future.sqlite3"
    db = sqlite3.connect(path)
    db.execute("PRAGMA user_version=99")
    db.commit()
    db.close()
    before = path.read_bytes()
    with pytest.raises(LedgerSchemaError, match="schema version"):
        open_ledger(path)
    assert path.read_bytes() == before


def test_reject_empty_existing_file_instead_of_initializing_it(tmp_path):
    path = tmp_path / "empty.sqlite3"
    path.touch()
    with pytest.raises(LedgerSchemaError):
        open_ledger(path)


def test_reject_malformed_existing_database(tmp_path):
    path = tmp_path / "not-sqlite.db"
    path.write_text("not a sqlite database", encoding="utf-8")
    with pytest.raises((LedgerSchemaError, sqlite3.DatabaseError)):
        open_ledger(path)


def test_batch_validation_happens_before_any_write(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        bad = terminal(sequence=2)
        with pytest.raises(LedgerValidationError):
            ledger.append_events([evaluated(), bad])
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 0


def test_duplicate_event_id_is_rejected_without_overwrite(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        changed = evaluated()
        changed["symbol"] = "ETH-USDT"
        with pytest.raises(LedgerAppendConflict):
            ledger.append_events([changed])
        stored = json.loads(ledger._db.execute(
            "SELECT payload_json FROM ledger_events WHERE event_id='e-1'"
        ).fetchone()[0])
        assert stored["symbol"] == "BTC-USDT"


def test_duplicate_sequence_and_nonconsecutive_sequence_fail(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        with pytest.raises(LedgerValidationError, match="expected sequence 1"):
            ledger.append_events([terminal(sequence=2)])
        with pytest.raises(LedgerValidationError, match="expected sequence 1"):
            ledger.append_events([terminal(sequence=0, event_id="e-other")])


def test_decision_cannot_change_scan_id(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        with pytest.raises(LedgerValidationError, match="another scan_id"):
            ledger.append_events([terminal(scan_id="s-other")])


@pytest.mark.parametrize("mutator", [
    lambda row: row.update(sequence=True),
    lambda row: row.update(schema_version=True),
    lambda row: row.update(event_time_utc="2026-12-05T03:00:00+03:00"),
    lambda row: row.update(producer_code_sha="abc"),
    lambda row: row.update(event_type="not_a_real_event"),
])
def test_invalid_envelopes_fail_closed(tmp_path, mutator):
    path = tmp_path / "ledger.sqlite3"
    row = evaluated()
    mutator(row)
    with open_ledger(path) as ledger:
        with pytest.raises(LedgerValidationError):
            ledger.append_events([row])
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 0


def test_nan_and_non_json_values_are_rejected(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    row = evaluated()
    row["features"]["bad"] = float("nan")
    with open_ledger(path) as ledger:
        with pytest.raises(LedgerValidationError):
            ledger.append_events([row])


def test_scan_level_duplicate_identity_is_rejected(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([finished()])
        duplicate = finished(event_id="e-new")
        with pytest.raises(LedgerAppendConflict):
            ledger.append_events([duplicate])


def test_update_and_delete_triggers_enforce_append_only(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            ledger._db.execute("UPDATE ledger_events SET event_type='candidate_error'")
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            ledger._db.execute("DELETE FROM ledger_events")


def test_recursive_triggers_block_replace_semantics(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
    raw = sqlite3.connect(path)
    try:
        raw.execute("PRAGMA recursive_triggers=ON")
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            raw.execute(
                "INSERT OR REPLACE INTO ledger_events "
                "SELECT event_id,scan_id,decision_id,sequence,event_type,event_time_utc,"
                "producer_version,producer_code_sha,payload_json,payload_sha256,inserted_at_utc "
                "FROM ledger_events WHERE event_id='e-1'"
            )
    finally:
        raw.close()


def test_payload_tampering_is_detected(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        # Simulate privileged tampering by dropping the guard and changing bytes.
        ledger._db.execute("DROP TRIGGER ledger_events_no_update")
        ledger._db.execute("UPDATE ledger_events SET payload_json='{}'")
        report = ledger.verify_integrity()
        assert report["ok"] is False
        assert report["payload_hash_errors"] == ["e-1"]


def test_export_round_trips_through_existing_validator_and_never_overwrites(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    output = tmp_path / "events.jsonl"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated(), terminal(), finished()])
        report = ledger.export_jsonl(output)
        assert report["structurally_valid"] is True
        assert report["complete_for_research"] is True
        assert report["events"] == 3
        before = output.read_bytes()
        with pytest.raises(FileExistsError):
            ledger.export_jsonl(output)
        assert output.read_bytes() == before


def test_export_refuses_database_and_source_aliases(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    source = tmp_path / "source.jsonl"
    source.write_text("immutable", encoding="utf-8")
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        with pytest.raises(LedgerExportError, match="aliases"):
            ledger.export_jsonl(path)
        with pytest.raises(LedgerExportError, match="aliases"):
            ledger.export_jsonl(source, source_paths=[source])
        assert source.read_text(encoding="utf-8") == "immutable"


def test_export_failure_leaves_no_destination_or_temp_file(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    output = tmp_path / "events.jsonl"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        import scripts.decision_ledger_validate as validator
        monkeypatch.setattr(validator, "validate_file", lambda _: {
            "structurally_valid": False, "error_count": 1
        })
        with pytest.raises(LedgerExportError, match="structural validation"):
            ledger.export_jsonl(output)
        assert not output.exists()
        assert list(tmp_path.glob(".events.jsonl.*.tmp")) == []


def test_closed_writer_rejects_operations(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    ledger = open_ledger(path)
    ledger.close()
    with pytest.raises(Exception, match="closed"):
        ledger.verify_integrity()


def test_database_conflict_on_final_batch_row_rolls_back_earlier_rows(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([finished(scan_id="another-scan", event_id="e-3")])
        with pytest.raises(LedgerAppendConflict, match="already stored with different content"):
            ledger.append_events([
                evaluated(),
                terminal(),
                finished(scan_id="s-1", event_id="e-3"),
            ])
        assert ledger._db.execute(
            "SELECT COUNT(*) FROM ledger_events WHERE scan_id='s-1'"
        ).fetchone()[0] == 0
        assert ledger._db.execute(
            "SELECT COUNT(*) FROM ledger_events"
        ).fetchone()[0] == 1


def test_integrity_detects_indexed_column_tampering(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        ledger._db.execute("DROP TRIGGER ledger_events_no_update")
        ledger._db.execute("UPDATE ledger_events SET scan_id='forged-scan'")
        report = ledger.verify_integrity()
        assert report["ok"] is False
        assert report["payload_hash_errors"] == ["e-1"]


def test_non_string_json_object_keys_and_tuples_are_rejected(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    row = evaluated()
    row["extra"] = {1: "not a JSON object key"}
    with open_ledger(path) as ledger:
        with pytest.raises(LedgerValidationError, match="non-string object key"):
            ledger.append_events([row])
        row["extra"] = ("tuple",)
        with pytest.raises(LedgerValidationError, match="non-JSON value"):
            ledger.append_events([row])


def test_terminal_event_cannot_be_written_before_candidate_evaluated(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        with pytest.raises(LedgerValidationError, match="candidate_evaluated"):
            ledger.append_events([terminal(sequence=0)])
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 0


def test_scan_finished_is_terminal_for_later_appends(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated(), terminal(), finished()])
        next_decision = evaluated(
            decision_id="d-2", sequence=0, event_id="e-next"
        )
        with pytest.raises(LedgerValidationError, match="after scan_finished"):
            ledger.append_events([next_decision])
        assert ledger._db.execute(
            "SELECT COUNT(*) FROM ledger_events WHERE event_id='e-next'"
        ).fetchone()[0] == 0


def test_invalid_point_in_time_snapshot_rolls_back(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    row = evaluated()
    row["features"] = {"rsi14": {"value": float("inf")}}
    with open_ledger(path) as ledger:
        # The strict JSON-value guard rejects infinity before contract validation.
        with pytest.raises(LedgerValidationError, match="non-finite number"):
            ledger.append_events([row])
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 0


@pytest.mark.parametrize("tamper_sql", [
    "DROP TRIGGER ledger_events_no_update; "
    "CREATE TRIGGER ledger_events_no_update BEFORE UPDATE ON ledger_events "
    "BEGIN SELECT 1; END",
    "DROP INDEX ledger_events_decision_seq_unique; "
    "CREATE UNIQUE INDEX ledger_events_decision_seq_unique "
    "ON ledger_events(event_type, sequence)",
    "ALTER TABLE ledger_events ADD COLUMN injected TEXT",
])
def test_open_rejects_schema_objects_with_modified_definitions(tmp_path, tamper_sql):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path):
        pass
    raw = sqlite3.connect(path)
    try:
        raw.executescript(tamper_sql)
        raw.commit()
    finally:
        raw.close()

    with pytest.raises(LedgerSchemaError, match="definitions do not match"):
        open_ledger(path)


def test_open_rejects_unexpected_schema_objects(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path):
        pass
    raw = sqlite3.connect(path)
    try:
        raw.execute("CREATE TABLE shadow_events (id INTEGER PRIMARY KEY)")
        raw.commit()
    finally:
        raw.close()
    with pytest.raises(LedgerSchemaError, match="unexpected"):
        open_ledger(path)



def test_two_connections_cannot_commit_the_same_decision_sequence_concurrently(tmp_path):
    import threading

    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])

    barrier = threading.Barrier(2)
    outcomes = []
    outcome_lock = threading.Lock()

    def contender(event_id):
        result = "unexpected"
        try:
            with open_ledger(path) as ledger:
                barrier.wait(timeout=5)
                ledger.append_events([
                    terminal(sequence=1, event_id=event_id)
                ])
            result = "committed"
        except LedgerValidationError:
            result = "rejected_stale_sequence"
        except Exception as exc:  # surfaced in the assertion below
            result = f"unexpected_error:{type(exc).__name__}:{exc}"
        with outcome_lock:
            outcomes.append(result)

    threads = [
        threading.Thread(target=contender, args=("e-race-a",)),
        threading.Thread(target=contender, args=("e-race-b",)),
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=10)

    assert all(not thread.is_alive() for thread in threads)
    assert sorted(outcomes) == ["committed", "rejected_stale_sequence"]
    with open_ledger(path) as ledger:
        assert ledger.verify_integrity()["ok"] is True
        rows = ledger._db.execute(
            "SELECT event_id, sequence FROM ledger_events "
            "WHERE decision_id='d-1' ORDER BY sequence"
        ).fetchall()
        assert len(rows) == 2
        assert [row["sequence"] for row in rows] == [0, 1]
        assert rows[0]["event_id"] == "e-1"
        assert rows[1]["event_id"] in {"e-race-a", "e-race-b"}



def test_sqlite_busy_lock_fails_append_without_partial_commit(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        blocker = sqlite3.connect(path, timeout=0.1, isolation_level=None)
        try:
            blocker.execute("BEGIN IMMEDIATE")
            with pytest.raises(LedgerError, match="database is locked"):
                ledger.append_events([evaluated()])
            assert ledger._db.execute(
                "SELECT COUNT(*) FROM ledger_events"
            ).fetchone()[0] == 0
            blocker.execute("ROLLBACK")
        finally:
            blocker.close()
        assert ledger.append_events([evaluated()]) == ["e-1"]


def test_export_fsync_failure_does_not_publish_or_leave_temp_file(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    output = tmp_path / "events.jsonl"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        import scripts.decision_ledger_writer as writer

        def fail_fsync(_fd):
            raise OSError("simulated disk-full durability failure")

        monkeypatch.setattr(writer.os, "fsync", fail_fsync)
        with pytest.raises(LedgerExportError, match="export failed"):
            ledger.export_jsonl(output)
        assert not output.exists()
        assert list(tmp_path.glob(".events.jsonl.*.tmp")) == []


def test_export_atomic_publication_failure_does_not_leave_temp_file(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    output = tmp_path / "events.jsonl"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        import scripts.decision_ledger_writer as writer

        def fail_link(_source, _destination):
            raise OSError("simulated atomic publication failure")

        monkeypatch.setattr(writer.os, "link", fail_link)
        with pytest.raises(LedgerExportError, match="export failed"):
            ledger.export_jsonl(output)
        assert not output.exists()
        assert list(tmp_path.glob(".events.jsonl.*.tmp")) == []

def test_exact_batch_replay_after_lost_ack_is_idempotent(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    batch = [evaluated(), terminal(), finished()]
    with open_ledger(path) as ledger:
        first = ledger.append_events(batch)
        before = ledger._db.execute(
            "SELECT event_id, inserted_at_utc FROM ledger_events ORDER BY rowid"
        ).fetchall()
        replay = ledger.append_events(batch)
        after = ledger._db.execute(
            "SELECT event_id, inserted_at_utc FROM ledger_events ORDER BY rowid"
        ).fetchall()
        assert replay == first == ["e-1", "e-2", "e-3"]
        assert [tuple(row) for row in after] == [tuple(row) for row in before]
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 3
        assert ledger.verify_integrity()["ok"] is True


def test_exact_replay_can_be_extended_with_new_events(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    first_two = [evaluated(), terminal()]
    with open_ledger(path) as ledger:
        ledger.append_events(first_two)
        result = ledger.append_events([evaluated(), terminal(), finished()])
        assert result == ["e-1", "e-2", "e-3"]
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 3
        assert ledger.verify_integrity()["ok"] is True


def test_replay_same_event_id_with_changed_payload_is_hard_conflict(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    original = evaluated()
    changed = evaluated()
    changed["symbol"] = "ETH-USDT"
    with open_ledger(path) as ledger:
        ledger.append_events([original])
        with pytest.raises(LedgerAppendConflict, match="different content"):
            ledger.append_events([changed, terminal(), finished()])
        rows = ledger._db.execute(
            "SELECT event_id, payload_json FROM ledger_events ORDER BY rowid"
        ).fetchall()
        assert len(rows) == 1
        assert rows[0]["event_id"] == "e-1"
        assert '"symbol":"BTC-USDT"' in rows[0]["payload_json"]
        assert ledger.verify_integrity()["ok"] is True


def test_mixed_exact_replay_and_new_event_preserves_atomicity(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    with open_ledger(path) as ledger:
        ledger.append_events([evaluated()])
        # A conflicting terminal event must roll back the new row while
        # leaving the exact replayed evaluation untouched.
        conflicting_terminal = terminal()
        conflicting_terminal["event_id"] = "e-other"
        conflicting_terminal["sequence"] = 2
        with pytest.raises(LedgerValidationError, match="sequence must increase by exactly one"):
            ledger.append_events([evaluated(), conflicting_terminal])
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 1
        assert ledger._db.execute(
            "SELECT event_id FROM ledger_events ORDER BY rowid"
        ).fetchall()[0]["event_id"] == "e-1"

