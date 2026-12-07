from __future__ import annotations

from copy import deepcopy

from scripts.decision_ledger_validate_v2 import validate_events_v2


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


def work_item(wid, symbol="BTC-USDT", strategy="B"):
    return {
        "work_item_id": wid,
        "market": "USDT-M",
        "symbol": symbol,
        "strategy_id": strategy,
        "strategy_version": "1",
        "attempt": 1,
    }


def start(items, scan_id="scan-1"):
    return envelope(
        "start-" + scan_id, scan_id, "scan_started", 0,
        planned_count=len(items), planned_work_items=deepcopy(items),
        manifest_version=1,
    )


def evaluated(wid, decision_id, sequence=0, **extra):
    item = next(x for x in ITEMS if x["work_item_id"] == wid)
    return envelope(
        f"eval-{wid}", "scan-1", "candidate_evaluated", sequence,
        work_item_id=wid, decision_id=decision_id,
        market=item["market"], symbol=item["symbol"],
        strategy_id=item["strategy_id"], strategy_version=item["strategy_version"],
        attempt=item["attempt"],
        decision_time_utc="2026-12-01T12:00:00Z",
        features={"rsi": {"value": 55.0, "unit": "index", "calculation_version": "rsi14-v1", "source_time_utc": "2026-12-01T11:59:00Z"}},
        input_candles=[{
            "open_time_utc": "2026-12-01T11:58:00Z",
            "close_time_utc": "2026-12-01T11:59:00Z",
            "is_closed": True,
            "source_id": "candle-1",
        }],
        **extra,
    )


ITEMS = [
    work_item("w-accept"),
    work_item("w-reject", "ETH-USDT"),
    work_item("w-skip", "SOL-USDT"),
    work_item("w-api", "XRP-USDT"),
    work_item("w-internal", "ADA-USDT"),
    work_item("w-cancel", "DOGE-USDT"),
]


def finish(counts, scan_id="scan-1"):
    return envelope("finish-" + scan_id, scan_id, "scan_finished", 1, counts=counts)


def complete_fixture():
    events = [start(ITEMS)]
    events += [
        evaluated("w-accept", "d-accept"),
        envelope("accept", "scan-1", "candidate_accepted", 1, work_item_id="w-accept", decision_id="d-accept"),
        envelope("persist", "scan-1", "signal_persisted", 2, work_item_id="w-accept", decision_id="d-accept", signal_id="signal-1"),
        envelope("delivery", "scan-1", "signal_delivery_result", 3, work_item_id="w-accept", decision_id="d-accept", result="sent"),
        evaluated("w-reject", "d-reject"),
        envelope("reject", "scan-1", "candidate_rejected", 1, work_item_id="w-reject", decision_id="d-reject", reason_code="ADX_LOW"),
        envelope("skip", "scan-1", "candidate_skipped", 0, work_item_id="w-skip", decision_id="d-skip", reason_code="UNSUPPORTED_CONTRACT"),
        envelope("api", "scan-1", "candidate_error", 0, work_item_id="w-api", decision_id="d-api", error_category="api"),
        envelope("internal", "scan-1", "candidate_error", 0, work_item_id="w-internal", decision_id="d-internal", error_category="internal"),
        envelope("cancel", "scan-1", "candidate_cancelled", 0, work_item_id="w-cancel", decision_id="d-cancel", reason_code="SHUTDOWN"),
    ]
    events.append(finish({
        "planned": 6, "evaluated": 2, "accepted": 1, "rejected": 1,
        "skipped": 1, "api_errors": 1, "internal_errors": 1,
        "cancelled": 1, "missing": 0,
    }))
    return events


def test_complete_manifest_reconciles_every_terminal_category():
    result = validate_events_v2(complete_fixture())
    assert result["valid"] is True
    assert result["scans"][0]["complete"] is True
    assert result["scans"][0]["counts"]["planned"] == 6


def test_missing_manifest_item_is_missing_not_synthesized_as_rejection():
    events = complete_fixture()
    events = [e for e in events if e.get("work_item_id") != "w-cancel"]
    events[-1]["counts"]["cancelled"] = 0
    events[-1]["counts"]["missing"] = 1
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert "w-cancel" in result["scans"][0]["missing_work_item_ids"]


def test_unplanned_work_item_is_rejected():
    events = complete_fixture()
    events.insert(-1, envelope(
        "rogue", "scan-1", "candidate_skipped", 0,
        work_item_id="not-planned", decision_id="d-rogue", reason_code="NO",
    ))
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("unplanned work_item_id" in error for error in result["errors"])


def test_duplicate_terminal_outcomes_are_rejected():
    events = complete_fixture()
    events.insert(-1, envelope(
        "second-reject", "scan-1", "candidate_rejected", 2,
        work_item_id="w-reject", decision_id="d-reject", reason_code="OTHER",
    ))
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("multiple terminal outcomes" in error for error in result["errors"])


def test_finish_count_mismatch_is_rejected():
    events = complete_fixture()
    events[-1]["counts"]["accepted"] = 2
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("counts.accepted mismatch" in error for error in result["errors"])


def test_accepted_candidate_requires_persistence_reconciliation():
    events = complete_fixture()
    events = [e for e in events if e["event_id"] != "persist"]
    events = [e for e in events if e["event_id"] != "delivery"]
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("requires exactly one persistence reconciliation" in error for error in result["errors"])


def test_delivery_without_persistence_is_rejected():
    events = complete_fixture()
    events = [e for e in events if e["event_id"] != "persist"]
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("delivery for w-accept is forbidden" in error for error in result["errors"])


def test_aborted_scan_is_never_reported_complete():
    events = complete_fixture()
    events[-1] = envelope("abort-scan", "scan-1", "scan_aborted", 1, reason_code="PROCESS_STOP")
    result = validate_events_v2(events)
    assert result["valid"] is True
    assert result["scans"][0]["status"] == "aborted"
    assert result["scans"][0]["complete"] is False


def test_lookahead_feature_is_rejected():
    events = complete_fixture()
    events[1]["features"]["rsi"]["source_time_utc"] = "2026-12-01T12:01:00Z"
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("look-ahead" in error for error in result["errors"])


def test_duplicate_work_item_in_manifest_is_rejected():
    items = [work_item("same"), work_item("same", "ETH-USDT")]
    events = [start(items)]
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("duplicate work_item_id in manifest" in error for error in result["errors"])


def test_v1_envelope_is_not_silently_accepted_as_v2():
    event = envelope("old", "scan-1", "scan_started", 0, planned_count=0, planned_work_items=[])
    event["schema_version"] = 1
    result = validate_events_v2([event])
    assert result["valid"] is False
    assert any("expected 2" in error for error in result["errors"])


def test_scan_without_start_event_is_rejected():
    event = envelope(
        "orphan-finish", "scan-1", "scan_finished", 0,
        counts={"planned": 0, "evaluated": 0, "accepted": 0, "rejected": 0,
                "skipped": 0, "api_errors": 0, "internal_errors": 0,
                "cancelled": 0, "missing": 0},
    )
    result = validate_events_v2([event])
    assert result["valid"] is False
    assert any("exactly one scan_started" in error for error in result["errors"])

def test_accepted_candidate_not_saved_is_valid_without_delivery():
    events = complete_fixture()
    events = [e for e in events if e["event_id"] not in {"persist", "delivery"}]
    accepted = next(e for e in events if e["event_id"] == "accept")
    accepted_index = events.index(accepted)
    events.insert(accepted_index + 1, envelope(
        "not-saved", "scan-1", "candidate_not_saved", 2,
        work_item_id="w-accept", decision_id="d-accept", reason_code="DUPLICATE_SETUP",
    ))
    result = validate_events_v2(events)
    assert result["valid"] is True
    assert result["scans"][0]["complete"] is True


def test_candidate_snapshot_must_precede_terminal_outcome():
    events = complete_fixture()
    accepted = next(e for e in events if e["event_id"] == "accept")
    accepted["sequence"] = 0
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("must precede terminal outcome" in error for error in result["errors"])


def test_decision_id_cannot_be_shared_by_two_work_items():
    events = complete_fixture()
    rejected_eval = next(e for e in events if e["event_id"] == "eval-w-reject")
    rejected_terminal = next(e for e in events if e["event_id"] == "reject")
    rejected_eval["decision_id"] = "d-accept"
    rejected_terminal["decision_id"] = "d-accept"
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("shared by work items" in error for error in result["errors"])



def test_multiple_scans_can_share_one_jsonl_export():
    zero = {
        "planned": 0, "evaluated": 0, "accepted": 0, "rejected": 0,
        "skipped": 0, "api_errors": 0, "internal_errors": 0,
        "cancelled": 0, "missing": 0,
    }
    events = [
        start([], "scan-a"),
        envelope("finish-scan-a", "scan-a", "scan_finished", 1, counts=deepcopy(zero)),
        start([], "scan-b"),
        envelope("finish-scan-b", "scan-b", "scan_finished", 1, counts=deepcopy(zero)),
    ]
    result = validate_events_v2(events)
    assert result["valid"] is True
    assert [scan["complete"] for scan in result["scans"]] == [True, True]


def test_duplicate_event_ids_across_scans_are_rejected():
    events = [
        start([], "scan-a"),
        envelope("shared-finish", "scan-a", "scan_finished", 1, counts={
            "planned": 0, "evaluated": 0, "accepted": 0, "rejected": 0,
            "skipped": 0, "api_errors": 0, "internal_errors": 0,
            "cancelled": 0, "missing": 0,
        }),
        start([], "scan-b"),
        envelope("shared-finish", "scan-b", "scan_finished", 1, counts={
            "planned": 0, "evaluated": 0, "accepted": 0, "rejected": 0,
            "skipped": 0, "api_errors": 0, "internal_errors": 0,
            "cancelled": 0, "missing": 0,
        }),
    ]
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("duplicate event_id" in error for error in result["errors"])


def test_event_after_scan_finish_is_rejected():
    events = complete_fixture()
    events.append(envelope(
        "late-event", "scan-1", "candidate_skipped", 0,
        work_item_id="w-skip", decision_id="d-skip", reason_code="LATE",
    ))
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("events appear after scan terminal event" in error for error in result["errors"])


def test_aborted_scan_requires_non_empty_reason_code():
    events = complete_fixture()
    events[-1] = envelope("abort-scan", "scan-1", "scan_aborted", 1, reason_code=" ")
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("non-empty reason_code" in error for error in result["errors"])


def test_malformed_non_string_event_type_is_rejected_without_crashing():
    events = complete_fixture()
    events[1]["event_type"] = []
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("unknown or invalid event_type" in error for error in result["errors"])


def test_non_integer_schema_version_is_rejected_even_when_numerically_equal():
    event = envelope("float-version", "scan-1", "scan_started", 0,
                     planned_count=0, planned_work_items=[])
    event["schema_version"] = 2.0
    result = validate_events_v2([event])
    assert result["valid"] is False
    assert any("unsupported schema_version" in error for error in result["errors"])


def test_boolean_schema_version_is_rejected():
    event = envelope("bool-version", "scan-1", "scan_started", 0,
                     planned_count=0, planned_work_items=[])
    event["schema_version"] = True
    result = validate_events_v2([event])
    assert result["valid"] is False
    assert any("unsupported schema_version" in error for error in result["errors"])



def test_non_string_decision_id_is_rejected_without_crashing():
    events = complete_fixture()
    accepted = next(e for e in events if e["event_id"] == "accept")
    accepted["decision_id"] = ["not", "a", "string"]
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("requires decision_id" in error for error in result["errors"])


def test_open_scan_allows_pending_accepted_persistence_reconciliation():
    events = complete_fixture()
    events = [e for e in events if e["event_id"] not in {"persist", "delivery", "finish-scan-1"}]
    result = validate_events_v2(events)
    assert result["valid"] is True
    assert result["scans"][0]["status"] == "open"
    assert result["scans"][0]["complete"] is False
    assert result["scans"][0]["lifecycle_incomplete_work_item_ids"] == ["w-accept"]


def test_open_scan_reports_missing_work_items_without_inventing_terminal_events():
    events = [start([work_item("w-pending")])]
    result = validate_events_v2(events)
    assert result["valid"] is True
    assert result["scans"][0]["status"] == "open"
    assert result["scans"][0]["complete"] is False
    assert result["scans"][0]["missing_work_item_ids"] == ["w-pending"]
    assert result["scans"][0]["counts"]["missing"] == 1


def test_finished_scan_still_requires_accepted_persistence_reconciliation():
    events = complete_fixture()
    events = [e for e in events if e["event_id"] not in {"persist", "delivery"}]
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any("finished scan requires exactly one persistence reconciliation" in error for error in result["errors"])


def test_scan_lifecycle_events_reject_decision_or_work_item_ids():
    fixtures = {
        "scan_started": [start([])],
        "scan_finished": complete_fixture(),
        "scan_aborted": [
            start([]),
            envelope("abort-scan-1", "scan-1", "scan_aborted", 1, reason_code="STOP"),
        ],
    }
    for event_type, events in fixtures.items():
        event = next(e for e in events if e["event_type"] == event_type)
        event["work_item_id"] = "unexpected-work-item"
        result = validate_events_v2(events)
        assert result["valid"] is False
        assert any(
            f"{event_type} must not have decision_id or work_item_id" in error
            for error in result["errors"]
        )


def test_scan_started_rejects_decision_id():
    events = [start([])]
    events[0]["decision_id"] = "unexpected-decision"
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any(
        "scan_started must not have decision_id or work_item_id" in error
        for error in result["errors"]
    )


def test_candidate_evaluated_attempt_rejects_boolean_one():
    events = complete_fixture()
    evaluated = next(e for e in events if e["event_type"] == "candidate_evaluated")
    evaluated["attempt"] = True
    result = validate_events_v2(events)
    assert result["valid"] is False
    assert any(
        "candidate_evaluated attempt must be a positive integer" in error
        for error in result["errors"]
    )
