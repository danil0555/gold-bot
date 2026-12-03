import json
from pathlib import Path

import pytest

from scripts.decision_ledger_validate import validate_events, validate_file


def envelope(event_id, kind, decision_id="d-1", sequence=0, **extra):
    row = {
        "event_id": event_id,
        "schema_version": 1,
        "scan_id": "scan-1",
        "decision_id": decision_id,
        "event_type": kind,
        "event_time_utc": "2026-12-03T10:00:00+00:00",
        "producer_version": "test",
        "producer_code_sha": "abcdef1234567",
        "sequence": sequence,
    }
    row.update(extra)
    return row


def evaluated(**overrides):
    row = envelope(
        "e-1", "candidate_evaluated",
        market="USDT-M Futures", symbol="BTC-USDT",
        strategy_id="B", strategy_version="B-frozen-v1",
        decision_time_utc="2026-12-03T10:00:00+00:00",
        features={
            "rsi14": {
                "value": 54.2, "unit": "index", "source_time_utc": "2026-12-03T09:59:00+00:00",
                "calculation_version": "rsi14-v1",
            },
            "optional_oi": {
                "value": None, "unit": "contracts", "source_time_utc": None,
                "calculation_version": "oi-v1", "missing_reason": "feed_unavailable",
            },
        },
        input_candles=[{
            "open_time_utc": "2026-12-03T09:59:00+00:00",
            "close_time_utc": "2026-12-03T10:00:00+00:00",
            "is_closed": True,
            "source_id": "BTC-1m-20261203T0959Z",
        }],
    )
    row.update(overrides)
    return row


def test_valid_accepted_and_persisted_lifecycle_is_research_complete():
    events = [
        evaluated(),
        envelope("e-2", "candidate_accepted", sequence=1),
        envelope("e-3", "signal_persisted", sequence=2, signal_id=42),
        envelope("e-4", "signal_delivery_result", sequence=3, result="delivered"),
        envelope("e-5", "scan_finished", decision_id=None, sequence=0),
    ]
    report = validate_events(events)
    assert report["structurally_valid"] is True
    assert report["complete_for_research"] is True
    assert report["decisions"] == 1
    assert report["errors"] == []


def test_rejected_candidate_is_complete_without_signal_persistence():
    events = [
        evaluated(),
        envelope("e-2", "candidate_rejected", sequence=1, reason_codes=["adx_below_minimum"]),
        envelope("e-3", "scan_finished", decision_id=None, sequence=0),
    ]
    report = validate_events(events)
    assert report["complete_for_research"] is True
    assert report["error_count"] == 0


def test_duplicate_event_id_and_multiple_terminal_outcomes_fail():
    events = [
        evaluated(),
        envelope("e-2", "candidate_accepted", sequence=1),
        envelope("e-2", "candidate_rejected", sequence=2),
        envelope("e-4", "signal_persisted", sequence=3, signal_id=42),
    ]
    report = validate_events(events)
    assert report["structurally_valid"] is False
    assert any("duplicate event_id" in item for item in report["errors"])
    assert any("multiple terminal" in item for item in report["errors"])


def test_feature_timestamp_after_decision_is_rejected_as_lookahead():
    row = evaluated()
    row["features"]["rsi14"]["source_time_utc"] = "2026-12-03T10:00:01+00:00"
    report = validate_events([row, envelope("e-2", "candidate_rejected", sequence=1)])
    assert any("look-ahead" in item for item in report["errors"])


def test_open_or_future_candle_is_rejected():
    row = evaluated()
    row["input_candles"][0]["is_closed"] = False
    report = validate_events([row, envelope("e-2", "candidate_rejected", sequence=1)])
    assert any("explicitly closed" in item for item in report["errors"])


def test_null_feature_requires_explicit_missing_reason():
    row = evaluated()
    row["features"]["optional_oi"].pop("missing_reason")
    report = validate_events([row, envelope("e-2", "candidate_rejected", sequence=1)])
    assert any("requires missing_reason" in item for item in report["errors"])


def test_accepted_candidate_without_persistence_or_suppression_is_incomplete():
    report = validate_events([evaluated(), envelope("e-2", "candidate_accepted", sequence=1)])
    assert report["structurally_valid"] is True
    assert report["complete_for_research"] is False
    assert report["accepted_missing_persistence_or_not_saved_event"] == ["d-1"]


def test_incomplete_candidate_is_not_repaired_or_promoted_to_complete():
    report = validate_events([evaluated()])
    assert report["structurally_valid"] is True
    assert report["complete_for_research"] is False
    assert report["incomplete_decision_ids"] == ["d-1"]


def test_sequence_must_be_unique_and_increasing():
    events = [
        evaluated(),
        envelope("e-2", "candidate_accepted", sequence=1),
        envelope("e-3", "signal_persisted", sequence=1, signal_id=42),
    ]
    report = validate_events(events)
    assert any("duplicate sequence" in item for item in report["errors"])


def test_file_validation_is_read_only(tmp_path):
    source = tmp_path / "events.jsonl"
    rows = [evaluated(), envelope("e-2", "candidate_rejected", sequence=1), envelope("e-3", "scan_finished", decision_id=None, sequence=0)]
    source.write_text("\n".join(json.dumps(row) for row in rows) + "\n", encoding="utf-8")
    before = source.read_bytes()
    report = validate_file(source)
    assert report["complete_for_research"] is True
    assert source.read_bytes() == before


def test_malformed_json_is_rejected_with_line_number(tmp_path):
    source = tmp_path / "events.jsonl"
    source.write_text('{"event_id":"ok"}\n{bad json}\n', encoding="utf-8")
    with pytest.raises(ValueError, match="line 2"):
        validate_file(source)

def test_sequence_must_increase_in_source_file_order():
    events = [
        evaluated(),
        envelope("e-3", "signal_persisted", sequence=2, signal_id=42),
        envelope("e-2", "candidate_accepted", sequence=1),
    ]
    report = validate_events(events)
    assert any("not increasing in file order" in item for item in report["errors"])


def test_invalid_non_string_event_type_is_reported_not_crashed():
    row = evaluated()
    row["event_type"] = ["candidate_evaluated"]
    report = validate_events([row])
    assert report["structurally_valid"] is False
    assert any("invalid event_type" in item for item in report["errors"])

def test_malformed_sequence_type_is_reported_without_crashing():
    row = evaluated()
    row["sequence"] = []
    report = validate_events([row])
    assert report["structurally_valid"] is False
    assert any("sequence ordering is invalid" in item for item in report["errors"])


def test_decision_cannot_cross_scan_ids():
    events = [evaluated(), envelope("e-2", "candidate_rejected", sequence=1)]
    events[1]["scan_id"] = "scan-other"
    report = validate_events(events)
    assert any("multiple or invalid scan_id" in item for item in report["errors"])


def test_candidate_cannot_be_both_suppressed_and_persisted():
    events = [
        evaluated(),
        envelope("e-2", "candidate_accepted", sequence=1),
        envelope("e-3", "candidate_not_saved", sequence=2),
        envelope("e-4", "signal_persisted", sequence=3, signal_id=42),
    ]
    report = validate_events(events)
    assert any("both candidate_not_saved and signal_persisted" in item for item in report["errors"])


def test_boolean_schema_version_is_rejected():
    row = evaluated()
    row["schema_version"] = True
    report = validate_events([row])
    assert any("schema_version" in item for item in report["errors"])


def test_empty_ledger_is_not_reported_complete():
    report = validate_events([])
    assert report["structurally_valid"] is False
    assert report["complete_for_research"] is False


def test_scan_without_scan_finished_is_incomplete():
    report = validate_events([evaluated(), envelope("e-2", "candidate_rejected", sequence=1)])
    assert report["structurally_valid"] is True
    assert report["complete_for_research"] is False
    assert report["incomplete_scan_ids"] == ["scan-1"]


def test_candle_requires_source_identity_or_hash():
    row = evaluated()
    row["input_candles"][0].pop("source_id")
    events = [row, envelope("e-2", "candidate_rejected", sequence=1), envelope("e-3", "scan_finished", decision_id=None, sequence=0)]
    report = validate_events(events)
    assert any("requires source_id or source_hash" in item for item in report["errors"])


def test_lifecycle_events_cannot_precede_acceptance_or_persistence():
    events = [evaluated(), envelope("e-2", "signal_persisted", sequence=1, signal_id=42), envelope("e-3", "candidate_accepted", sequence=2), envelope("e-4", "signal_delivery_result", sequence=3), envelope("e-5", "scan_finished", decision_id=None, sequence=0)]
    report = validate_events(events)
    assert any("signal_persisted occurs before candidate_accepted" in item for item in report["errors"])


def test_candidate_evaluated_must_be_first_event():
    events = [envelope("e-2", "candidate_rejected", sequence=0), evaluated(sequence=1), envelope("e-3", "scan_finished", decision_id=None, sequence=0)]
    report = validate_events(events)
    assert any("candidate_evaluated must be the first event" in item for item in report["errors"])


def test_feature_requires_explicit_source_timestamp_field():
    row = evaluated()
    row["features"]["rsi14"].pop("source_time_utc")
    report = validate_events([row, envelope("e-2", "candidate_rejected", sequence=1),
                              envelope("e-3", "scan_finished", decision_id=None, sequence=0)])
    assert any("requires source_time_utc" in item for item in report["errors"])


def test_utc_fields_reject_nonzero_timezone_offsets():
    row = evaluated()
    row["decision_time_utc"] = "2026-12-03T11:00:00+01:00"
    report = validate_events([row, envelope("e-2", "candidate_rejected", sequence=1),
                              envelope("e-3", "scan_finished", decision_id=None, sequence=0)])
    assert any("decision_time_utc" in item for item in report["errors"])


def test_malformed_scan_id_does_not_crash_validator():
    row = evaluated()
    row["scan_id"] = []
    report = validate_events([row])
    assert report["structurally_valid"] is False
    assert any("scan_id" in item for item in report["errors"])


def test_scan_finished_cannot_predate_decision_event():
    events = [evaluated(), envelope("e-2", "candidate_rejected", sequence=1),
              envelope("e-3", "scan_finished", decision_id=None, sequence=0)]
    events[-1]["event_time_utc"] = "2026-12-03T09:59:59+00:00"
    report = validate_events(events)
    assert any("scan_finished timestamp predates" in item for item in report["errors"])


def test_duplicate_json_object_keys_are_rejected(tmp_path):
    source = tmp_path / "events.jsonl"
    source.write_text('{"event_id":"a","event_id":"b"}\n', encoding="utf-8")
    with pytest.raises(ValueError, match="duplicate JSON object key"):
        validate_file(source)


def test_nonstandard_nan_json_constant_is_rejected(tmp_path):
    source = tmp_path / "events.jsonl"
    source.write_text('{"event_id":"a","value":NaN}\n', encoding="utf-8")
    with pytest.raises(ValueError, match="non-standard non-finite"):
        validate_file(source)


def test_non_null_feature_requires_source_timestamp():
    row = evaluated()
    row["features"]["rsi14"]["source_time_utc"] = None
    report = validate_events([row, envelope("e-2", "candidate_rejected", sequence=1),
                              envelope("e-3", "scan_finished", decision_id=None, sequence=0)])
    assert any("non-null value requires source_time_utc" in item for item in report["errors"])


def test_scan_without_any_decisions_is_not_research_complete():
    report = validate_events([envelope("e-1", "scan_finished", decision_id=None)])
    assert report["structurally_valid"] is True
    assert report["complete_for_research"] is False
    assert report["no_decisions"] is True
