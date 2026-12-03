#!/usr/bin/env python3
"""Offline structural validator for research-only decision-ledger JSONL exports.

This validates a proposed v1 event envelope; it does not collect production
signals, infer missing events, access exchange APIs, or modify source files.
"""
from __future__ import annotations

import argparse
import json
import math
from datetime import datetime
from pathlib import Path
from typing import Any

EVENT_TYPES = {
    "candidate_evaluated", "candidate_accepted", "candidate_rejected",
    "candidate_skipped", "candidate_error", "candidate_cancelled",
    "candidate_not_saved", "signal_persisted", "signal_delivery_result",
    "scan_finished",
}
DECISION_EVENTS = EVENT_TYPES - {"scan_finished"}
TERMINAL_EVENTS = {
    "candidate_accepted", "candidate_rejected", "candidate_skipped",
    "candidate_error", "candidate_cancelled",
}
LIFECYCLE_EVENTS = {"candidate_not_saved", "signal_persisted", "signal_delivery_result"}
REQUIRED_ENVELOPE = {
    "event_id", "schema_version", "scan_id", "event_type", "event_time_utc",
    "producer_version", "producer_code_sha", "sequence",
}


def _utc(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    raw = value.strip()
    try:
        parsed = datetime.fromisoformat(raw[:-1] + "+00:00" if raw.endswith("Z") else raw)
    except ValueError:
        return None
    if parsed.tzinfo is None or parsed.utcoffset() is None or parsed.utcoffset().total_seconds() != 0:
        return None
    return parsed


def _finite_json_scalar(value: Any) -> bool:
    if value is None or isinstance(value, (str, bool)):
        return True
    if isinstance(value, int):
        return True
    if isinstance(value, float):
        return math.isfinite(value)
    return False


def _issue(errors: list[str], line: int, message: str) -> None:
    errors.append(f"line {line}: {message}")


def validate_events(events: list[dict[str, Any]]) -> dict[str, Any]:
    """Validate event structure and lifecycle without repairing or guessing."""
    errors: list[str] = []
    if not events:
        _issue(errors, 1, "ledger must contain at least one event")
    event_ids: set[str] = set()
    decisions: dict[str, list[tuple[int, dict[str, Any]]]] = {}
    scans: set[str] = set()
    scan_finished_count = 0

    for line, event in enumerate(events, 1):
        if not isinstance(event, dict):
            _issue(errors, line, "event must be a JSON object")
            continue
        missing = sorted(REQUIRED_ENVELOPE - event.keys())
        if missing:
            _issue(errors, line, f"missing envelope fields: {', '.join(missing)}")
            continue
        event_id = event.get("event_id")
        if not isinstance(event_id, str) or not event_id.strip():
            _issue(errors, line, "event_id must be a non-empty string")
        elif event_id in event_ids:
            _issue(errors, line, f"duplicate event_id: {event_id}")
        else:
            event_ids.add(event_id)

        if isinstance(event.get("schema_version"), bool) or not isinstance(event.get("schema_version"), int) or event.get("schema_version") != 1:
            _issue(errors, line, "unsupported schema_version; expected 1")
        if not isinstance(event.get("scan_id"), str) or not event["scan_id"].strip():
            _issue(errors, line, "scan_id must be a non-empty string")
        else:
            scans.add(event["scan_id"])
        kind = event.get("event_type")
        if not isinstance(kind, str) or kind not in EVENT_TYPES:
            _issue(errors, line, f"unknown or invalid event_type: {kind}")
            continue
        if _utc(event.get("event_time_utc")) is None:
            _issue(errors, line, "event_time_utc must be ISO-8601 with explicit timezone")
        if not isinstance(event.get("producer_version"), str) or not event["producer_version"]:
            _issue(errors, line, "producer_version is required")
        code_sha = event.get("producer_code_sha")
        if not isinstance(code_sha, str) or len(code_sha) < 7:
            _issue(errors, line, "producer_code_sha must be a non-empty commit/hash identifier")
        if not isinstance(event.get("sequence"), int) or isinstance(event.get("sequence"), bool) or event["sequence"] < 0:
            _issue(errors, line, "sequence must be a non-negative integer")

        if kind == "scan_finished":
            scan_finished_count += 1
            if event.get("decision_id") is not None:
                _issue(errors, line, "scan_finished must not have a decision_id")
            continue

        decision_id = event.get("decision_id")
        if not isinstance(decision_id, str) or not decision_id.strip():
            _issue(errors, line, "decision_id is required for decision events")
            continue
        decisions.setdefault(decision_id, []).append((line, event))

        if kind == "candidate_evaluated":
            for field in ("market", "symbol", "strategy_id", "strategy_version"):
                if not isinstance(event.get(field), str) or not event[field].strip():
                    _issue(errors, line, f"candidate_evaluated requires {field}")
            decision_time = _utc(event.get("decision_time_utc"))
            if decision_time is None:
                _issue(errors, line, "decision_time_utc must include an explicit timezone")
            features = event.get("features")
            if not isinstance(features, dict):
                _issue(errors, line, "features must be an object; use explicit nulls for unavailable values")
            else:
                for name, feature in features.items():
                    if not isinstance(feature, dict):
                        _issue(errors, line, f"feature {name} must be an object")
                        continue
                    if "value" not in feature:
                        _issue(errors, line, f"feature {name} is missing value")
                        continue
                    if not _finite_json_scalar(feature["value"]):
                        _issue(errors, line, f"feature {name} value must be a finite JSON scalar or null")
                    if not isinstance(feature.get("unit"), str) or not feature["unit"]:
                        _issue(errors, line, f"feature {name} requires unit")
                    if not isinstance(feature.get("calculation_version"), str) or not feature["calculation_version"]:
                        _issue(errors, line, f"feature {name} requires calculation_version")
                    if "source_time_utc" not in feature:
                        _issue(errors, line, f"feature {name} requires source_time_utc (use null only when unavailable)")
                    source_time = feature.get("source_time_utc")
                    if feature["value"] is not None and source_time is None:
                        _issue(errors, line, f"feature {name} non-null value requires source_time_utc")
                    if source_time is not None:
                        parsed_source = _utc(source_time)
                        if parsed_source is None:
                            _issue(errors, line, f"feature {name} source_time_utc must be an explicit UTC timestamp")
                        elif decision_time and parsed_source > decision_time:
                            _issue(errors, line, f"feature {name} source timestamp is after decision time (look-ahead)")
                    if feature["value"] is None and not (
                        isinstance(feature.get("missing_reason"), str) and feature["missing_reason"].strip()
                    ):
                        _issue(errors, line, f"feature {name} null value requires missing_reason")
            candles = event.get("input_candles")
            if not isinstance(candles, list) or not candles:
                _issue(errors, line, "input_candles must be a non-empty list of point-in-time inputs")
            else:
                for index, candle in enumerate(candles):
                    if not isinstance(candle, dict):
                        _issue(errors, line, f"input_candles[{index}] must be an object")
                        continue
                    opened, closed = _utc(candle.get("open_time_utc")), _utc(candle.get("close_time_utc"))
                    if opened is None or closed is None or closed <= opened:
                        _issue(errors, line, f"input_candles[{index}] has invalid timezone-aware open/close times")
                    elif decision_time and closed > decision_time:
                        _issue(errors, line, f"input_candles[{index}] closes after decision time (look-ahead)")
                    if candle.get("is_closed") is not True:
                        _issue(errors, line, f"input_candles[{index}] must be explicitly closed")
                    source_id = candle.get("source_id")
                    source_hash = candle.get("source_hash")
                    if not ((isinstance(source_id, str) and source_id.strip()) or (isinstance(source_hash, str) and source_hash.strip())):
                        _issue(errors, line, f"input_candles[{index}] requires source_id or source_hash")

    incomplete: list[str] = []
    accepted_without_lifecycle: list[str] = []
    for decision_id, rows in decisions.items():
        sequences_in_file = [row.get("sequence") for _, row in rows]
        valid_sequences = [value for value in sequences_in_file if isinstance(value, int) and not isinstance(value, bool)]
        if len(valid_sequences) != len(sequences_in_file):
            _issue(errors, rows[0][0], f"decision {decision_id} sequence ordering is invalid")
        else:
            if len(valid_sequences) != len(set(valid_sequences)):
                _issue(errors, rows[0][0], f"decision {decision_id} has duplicate sequence numbers")
            if valid_sequences != sorted(valid_sequences):
                _issue(errors, rows[0][0], f"decision {decision_id} sequence numbers are not increasing in file order")
        ordered = rows
        kinds = [row.get("event_type") for _, row in ordered]
        scan_ids = [row.get("scan_id") for _, row in ordered]
        valid_scan_ids = [value for value in scan_ids if isinstance(value, str)]
        if len(valid_scan_ids) != len(scan_ids) or len(set(valid_scan_ids)) != 1:
            _issue(errors, rows[0][0], f"decision {decision_id} is linked to multiple or invalid scan_id values")
        if kinds.count("candidate_evaluated") != 1:
            _issue(errors, rows[0][0], f"decision {decision_id} must have exactly one candidate_evaluated event")
        elif kinds[0] != "candidate_evaluated":
            _issue(errors, rows[0][0], f"decision {decision_id} candidate_evaluated must be the first event")
        event_times = [_utc(row.get("event_time_utc")) for _, row in rows]
        if all(value is not None for value in event_times) and event_times != sorted(event_times):
            _issue(errors, rows[0][0], f"decision {decision_id} event timestamps are not increasing in file order")
        evaluated_row = next((row for _, row in rows if row.get("event_type") == "candidate_evaluated"), None)
        if evaluated_row is not None:
            decision_time = _utc(evaluated_row.get("decision_time_utc"))
            event_time = _utc(evaluated_row.get("event_time_utc"))
            if decision_time is not None and event_time is not None and event_time < decision_time:
                _issue(errors, rows[0][0], f"decision {decision_id} candidate_evaluated event predates decision_time_utc")
        terminal_count = sum(kind in TERMINAL_EVENTS for kind in kinds)
        if terminal_count == 0:
            incomplete.append(decision_id)
        elif terminal_count > 1:
            _issue(errors, rows[0][0], f"decision {decision_id} has multiple terminal evaluation outcomes")
        if "candidate_accepted" in kinds:
            accepted_pos = kinds.index("candidate_accepted")
            for lifecycle_kind in ("candidate_not_saved", "signal_persisted", "signal_delivery_result"):
                if lifecycle_kind in kinds and kinds.index(lifecycle_kind) < accepted_pos:
                    _issue(errors, rows[0][0], f"decision {decision_id} {lifecycle_kind} occurs before candidate_accepted")
        if "signal_persisted" in kinds and "signal_delivery_result" in kinds and kinds.index("signal_delivery_result") < kinds.index("signal_persisted"):
            _issue(errors, rows[0][0], f"decision {decision_id} delivery result occurs before signal_persisted")
        if "candidate_not_saved" in kinds and "candidate_accepted" not in kinds:
            _issue(errors, rows[0][0], f"decision {decision_id} candidate_not_saved without candidate_accepted")
        if "candidate_not_saved" in kinds and "signal_persisted" in kinds:
            _issue(errors, rows[0][0], f"decision {decision_id} cannot be both candidate_not_saved and signal_persisted")
        if "signal_persisted" in kinds and "candidate_accepted" not in kinds:
            _issue(errors, rows[0][0], f"decision {decision_id} signal_persisted without candidate_accepted")
        if "signal_persisted" in kinds:
            persisted = next(row for _, row in ordered if row.get("event_type") == "signal_persisted")
            signal_id = persisted.get("signal_id")
            if not ((isinstance(signal_id, str) and signal_id.strip()) or
                    (isinstance(signal_id, int) and not isinstance(signal_id, bool))):
                _issue(errors, rows[0][0], f"decision {decision_id} signal_persisted requires a non-empty signal_id")
        if "signal_delivery_result" in kinds and "signal_persisted" not in kinds:
            _issue(errors, rows[0][0], f"decision {decision_id} delivery result without persisted signal")
        if "candidate_accepted" in kinds and not ({"candidate_not_saved", "signal_persisted"} & set(kinds)):
            accepted_without_lifecycle.append(decision_id)

    incomplete_scans: list[str] = []
    for scan_id in scans:
        finish_rows = [(line, event) for line, event in enumerate(events, 1) if isinstance(event, dict) and event.get("scan_id") == scan_id and event.get("event_type") == "scan_finished"]
        if len(finish_rows) == 0:
            incomplete_scans.append(scan_id)
        elif len(finish_rows) > 1:
            _issue(errors, finish_rows[1][0], f"scan {scan_id} has multiple scan_finished events")
        else:
            finish_line, finish_event = finish_rows[0]
            later_decisions = [line for line, event in enumerate(events, 1) if isinstance(event, dict) and event.get("scan_id") == scan_id and event.get("event_type") != "scan_finished" and line > finish_line]
            if later_decisions:
                _issue(errors, later_decisions[0], f"scan {scan_id} has decision events after scan_finished")
            finish_time = _utc(finish_event.get("event_time_utc"))
            earlier_times = [_utc(event.get("event_time_utc")) for event in events
                             if isinstance(event, dict) and event.get("scan_id") == scan_id
                             and event.get("event_type") != "scan_finished"]
            if finish_time is not None and any(value is not None and value > finish_time for value in earlier_times):
                _issue(errors, finish_line, f"scan {scan_id} scan_finished timestamp predates a prior event")

    errors_count = len(errors)
    complete = bool(decisions) and not incomplete and not accepted_without_lifecycle and not incomplete_scans
    return {
        "schema_version": 1,
        "events": len(events),
        "scans": len(scans),
        "scan_finished_events": scan_finished_count,
        "incomplete_scan_ids": sorted(incomplete_scans),
        "decisions": len(decisions),
        "no_decisions": not bool(decisions),
        "incomplete_decision_ids": sorted(incomplete),
        "accepted_missing_persistence_or_not_saved_event": sorted(accepted_without_lifecycle),
        "errors": errors,
        "error_count": errors_count,
        "structurally_valid": errors_count == 0,
        "complete_for_research": errors_count == 0 and complete,
        "interpretation": "Structural validation only; this does not prove source authenticity, execution fills, strategy edge, or statistical independence.",
    }



def _reject_duplicate_json_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON object key: {key}")
        result[key] = value
    return result


def _reject_nonfinite_json_constant(value: str) -> Any:
    raise ValueError(f"non-standard non-finite JSON constant: {value}")


def validate_file(path: Path) -> dict[str, Any]:
    path = path.expanduser().resolve()
    if not path.is_file():
        raise FileNotFoundError(f"Ledger file not found: {path}")
    events: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line_number, raw in enumerate(handle, 1):
            if not raw.strip():
                continue
            try:
                value = json.loads(raw, object_pairs_hook=_reject_duplicate_json_keys,
                                   parse_constant=_reject_nonfinite_json_constant)
            except (json.JSONDecodeError, ValueError) as exc:
                raise ValueError(f"Invalid JSON on line {line_number}: {exc}") from exc
            if not isinstance(value, dict):
                events.append(value)
            else:
                events.append(value)
    return validate_events(events)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, help="Existing NDJSON event file; read-only")
    args = parser.parse_args()
    report = validate_file(Path(args.input))
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["structurally_valid"]:
        raise SystemExit(2)
    if not report["complete_for_research"]:
        raise SystemExit(3)


if __name__ == "__main__":
    main()
