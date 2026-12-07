#!/usr/bin/env python3
"""Offline structural validator for research-only Decision Ledger v2 JSONL.

V2 adds an immutable scan-start work manifest and explicit completeness
reconciliation. It never repairs missing events or rewrites v1 records.
"""
from __future__ import annotations

import argparse
import json
import math
from datetime import datetime
from pathlib import Path
from typing import Any

SCAN_EVENTS = {"scan_started", "scan_finished", "scan_aborted"}
TERMINAL_EVENTS = {
    "candidate_accepted", "candidate_rejected", "candidate_skipped",
    "candidate_error", "candidate_cancelled",
}
EVALUATED_TERMINALS = {"candidate_accepted", "candidate_rejected"}
PRE_EVALUATION_TERMINALS = {
    "candidate_skipped", "candidate_error", "candidate_cancelled",
}
LIFECYCLE_EVENTS = {
    "candidate_not_saved", "signal_persisted", "signal_delivery_result",
}
DECISION_EVENTS = {"candidate_evaluated"} | TERMINAL_EVENTS | LIFECYCLE_EVENTS
EVENT_TYPES = SCAN_EVENTS | DECISION_EVENTS
ENVELOPE = {
    "event_id", "schema_version", "scan_id", "event_type", "event_time_utc",
    "producer_version", "producer_code_sha", "sequence",
}
MANIFEST_FIELDS = {
    "work_item_id", "market", "symbol", "strategy_id", "strategy_version", "attempt",
}
COUNT_FIELDS = {
    "planned", "evaluated", "accepted", "rejected", "skipped",
    "api_errors", "internal_errors", "cancelled", "missing",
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


def _issue(errors: list[str], line: int, message: str) -> None:
    errors.append(f"line {line}: {message}")


def _nonempty(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def validate_events_v2(events: list[dict[str, Any]]) -> dict[str, Any]:
    """Validate v2 scan manifests, work-item outcomes and accepted lifecycles."""
    errors: list[str] = []
    if not events:
        return {"valid": False, "errors": ["line 1: ledger must contain at least one event"], "scans": []}

    event_ids: set[str] = set()
    scans: dict[str, list[tuple[int, dict[str, Any]]]] = {}
    for line, event in enumerate(events, 1):
        if not isinstance(event, dict):
            _issue(errors, line, "event must be a JSON object")
            continue
        missing = sorted(ENVELOPE - event.keys())
        if missing:
            _issue(errors, line, f"missing envelope fields: {', '.join(missing)}")
            continue
        event_id = event.get("event_id")
        if not _nonempty(event_id):
            _issue(errors, line, "event_id must be a non-empty string")
        elif event_id in event_ids:
            _issue(errors, line, f"duplicate event_id: {event_id}")
        else:
            event_ids.add(event_id)
        if type(event.get("schema_version")) is not int or event.get("schema_version") != 2:
            _issue(errors, line, "unsupported schema_version; expected 2")
        scan_id = event.get("scan_id")
        if not _nonempty(scan_id):
            _issue(errors, line, "scan_id must be a non-empty string")
            continue
        kind = event.get("event_type")
        if not _nonempty(kind) or kind not in EVENT_TYPES:
            _issue(errors, line, f"unknown or invalid event_type: {kind}")
            continue
        if _utc(event.get("event_time_utc")) is None:
            _issue(errors, line, "event_time_utc must be ISO-8601 UTC with explicit offset")
        if not _nonempty(event.get("producer_version")):
            _issue(errors, line, "producer_version is required")
        if not _nonempty(event.get("producer_code_sha")):
            _issue(errors, line, "producer_code_sha is required")
        seq = event.get("sequence")
        if isinstance(seq, bool) or not isinstance(seq, int) or seq < 0:
            _issue(errors, line, "sequence must be a non-negative integer")
        scans.setdefault(scan_id, []).append((line, event))

    reports: list[dict[str, Any]] = []
    for scan_id, rows in scans.items():
        starts = [(ln, ev) for ln, ev in rows if ev.get("event_type") == "scan_started"]
        finishes = [(ln, ev) for ln, ev in rows if ev.get("event_type") == "scan_finished"]
        aborts = [(ln, ev) for ln, ev in rows if ev.get("event_type") == "scan_aborted"]
        if len(starts) != 1:
            _issue(errors, rows[0][0], f"scan {scan_id} requires exactly one scan_started event")
            reports.append({"scan_id": scan_id, "status": "invalid_start", "complete": False})
            continue
        start_line, start = starts[0]
        if len(finishes) + len(aborts) > 1:
            _issue(errors, rows[0][0], f"scan {scan_id} has multiple terminal scan events")
        terminal_scan = (finishes + aborts)
        terminal_line = terminal_scan[0][0] if terminal_scan else None
        if start_line != min(ln for ln, _ in rows):
            _issue(errors, start_line, "scan_started must be the first event for its scan")
        if terminal_line is not None and any(ln > terminal_line for ln, _ in rows):
            _issue(errors, terminal_line, "events appear after scan terminal event")

        manifest = start.get("planned_work_items")
        declared = start.get("planned_count")
        manifest_by_id: dict[str, dict[str, Any]] = {}
        if not isinstance(manifest, list):
            _issue(errors, start_line, "scan_started requires planned_work_items list")
            manifest = []
        for index, item in enumerate(manifest):
            if not isinstance(item, dict):
                _issue(errors, start_line, f"planned_work_items[{index}] must be an object")
                continue
            missing_fields = sorted(MANIFEST_FIELDS - item.keys())
            if missing_fields:
                _issue(errors, start_line, f"planned_work_items[{index}] missing fields: {', '.join(missing_fields)}")
                continue
            wid = item.get("work_item_id")
            if not _nonempty(wid):
                _issue(errors, start_line, f"planned_work_items[{index}] work_item_id is required")
                continue
            if wid in manifest_by_id:
                _issue(errors, start_line, f"duplicate work_item_id in manifest: {wid}")
                continue
            if any(not _nonempty(item.get(field)) for field in ("market", "symbol", "strategy_id", "strategy_version")):
                _issue(errors, start_line, f"planned work item {wid} has empty identity fields")
            attempt = item.get("attempt")
            if isinstance(attempt, bool) or not isinstance(attempt, int) or attempt < 1:
                _issue(errors, start_line, f"planned work item {wid} attempt must be a positive integer")
            manifest_by_id[wid] = item
        if isinstance(declared, bool) or not isinstance(declared, int) or declared != len(manifest_by_id):
            _issue(errors, start_line, "planned_count must equal the number of unique valid manifest items")

        work_rows: dict[str, list[tuple[int, dict[str, Any]]]] = {}
        decision_to_work: dict[str, str] = {}
        scan_sequences: list[tuple[int, int]] = []
        for line, event in rows:
            kind = event.get("event_type")
            seq = event.get("sequence")
            if kind in SCAN_EVENTS:
                if isinstance(seq, int) and not isinstance(seq, bool):
                    scan_sequences.append((line, seq))
                if event.get("decision_id") is not None or event.get("work_item_id") is not None:
                    _issue(errors, line, f"{kind} must not have decision_id or work_item_id")
                continue
            wid = event.get("work_item_id")
            if not _nonempty(wid):
                _issue(errors, line, f"{kind} requires work_item_id")
                continue
            if wid not in manifest_by_id:
                _issue(errors, line, f"unplanned work_item_id: {wid}")
            if not _nonempty(event.get("decision_id")):
                _issue(errors, line, f"{kind} requires decision_id")
            work_rows.setdefault(wid, []).append((line, event))
            decision_id = event.get("decision_id")
            if _nonempty(decision_id):
                previous_work = decision_to_work.setdefault(decision_id, wid)
                if previous_work != wid:
                    _issue(errors, line, f"decision_id {decision_id} is shared by work items {previous_work} and {wid}")
            if wid in manifest_by_id and kind == "candidate_evaluated":
                item = manifest_by_id[wid]
                for field in ("market", "symbol", "strategy_id", "strategy_version"):
                    if event.get(field) != item.get(field):
                        _issue(errors, line, f"candidate_evaluated {field} does not match manifest for {wid}")
                attempt = event.get("attempt")
                if isinstance(attempt, bool) or not isinstance(attempt, int) or attempt < 1:
                    _issue(errors, line, f"candidate_evaluated attempt must be a positive integer for {wid}")
                elif attempt != item.get("attempt"):
                    _issue(errors, line, f"candidate_evaluated attempt does not match manifest for {wid}")
                decision_time = _utc(event.get("decision_time_utc"))
                if decision_time is None:
                    _issue(errors, line, "candidate_evaluated requires UTC decision_time_utc")
                else:
                    event_time = _utc(event.get("event_time_utc"))
                    if event_time is not None and decision_time > event_time:
                        _issue(errors, line, "decision_time_utc is after event_time_utc")
                features = event.get("features")
                if not isinstance(features, dict):
                    _issue(errors, line, "candidate_evaluated requires features object")
                else:
                    for name, feature in features.items():
                        if not isinstance(feature, dict) or "value" not in feature:
                            _issue(errors, line, f"feature {name} must be an object containing value")
                            continue
                        value = feature["value"]
                        if value is not None and not (
                            isinstance(value, (str, bool, int, float))
                            and not (isinstance(value, float) and not math.isfinite(value))
                        ):
                            _issue(errors, line, f"feature {name} value must be a finite JSON scalar or null")
                        if not _nonempty(feature.get("unit")):
                            _issue(errors, line, f"feature {name} requires unit")
                        if not _nonempty(feature.get("calculation_version")):
                            _issue(errors, line, f"feature {name} requires calculation_version")
                        if value is None and not _nonempty(feature.get("missing_reason")):
                            _issue(errors, line, f"feature {name} null value requires missing_reason")
                        source_time = feature.get("source_time_utc")
                        if value is not None and source_time is None:
                            _issue(errors, line, f"feature {name} non-null value requires source_time_utc")
                        if source_time is not None:
                            parsed = _utc(source_time)
                            if parsed is None:
                                _issue(errors, line, f"feature {name} source_time_utc must be UTC")
                            elif decision_time and parsed > decision_time:
                                _issue(errors, line, f"feature {name} source time is after decision time (look-ahead)")
                candles = event.get("input_candles")
                if not isinstance(candles, list) or not candles:
                    _issue(errors, line, "candidate_evaluated requires non-empty input_candles")
                else:
                    for cidx, candle in enumerate(candles):
                        if not isinstance(candle, dict):
                            _issue(errors, line, f"input_candles[{cidx}] must be an object")
                            continue
                        opened, closed = _utc(candle.get("open_time_utc")), _utc(candle.get("close_time_utc"))
                        if opened is None or closed is None or closed <= opened:
                            _issue(errors, line, f"input_candles[{cidx}] has invalid UTC open/close times")
                        elif decision_time and closed > decision_time:
                            _issue(errors, line, f"input_candles[{cidx}] closes after decision time (look-ahead)")
                        if candle.get("is_closed") is not True:
                            _issue(errors, line, f"input_candles[{cidx}] must be explicitly closed")
                        if not (_nonempty(candle.get("source_id")) or _nonempty(candle.get("source_hash"))):
                            _issue(errors, line, f"input_candles[{cidx}] requires source_id or source_hash")

        # Scan-level event ordering is independent of per-work-item sequences.
        if len(scan_sequences) != len([1 for _, ev in rows if ev.get("event_type") in SCAN_EVENTS]):
            _issue(errors, start_line, "scan event sequence contains invalid values")
        elif [seq for _, seq in scan_sequences] != sorted(seq for _, seq in scan_sequences) or len({seq for _, seq in scan_sequences}) != len(scan_sequences):
            _issue(errors, start_line, "scan-level sequence values must increase strictly in file order")

        counts = {
            "planned": len(manifest_by_id), "evaluated": 0, "accepted": 0,
            "rejected": 0, "skipped": 0, "api_errors": 0,
            "internal_errors": 0, "cancelled": 0, "missing": 0,
        }
        missing_items: list[str] = []
        lifecycle_incomplete: list[str] = []
        for wid, item_rows in work_rows.items():
            ordered = [ev for _, ev in item_rows]
            lines = [ln for ln, _ in item_rows]
            seqs = [ev.get("sequence") for ev in ordered]
            if any(isinstance(v, bool) or not isinstance(v, int) or v < 0 for v in seqs):
                _issue(errors, lines[0], f"work item {wid} has invalid sequence values")
            elif seqs != sorted(seqs) or len(seqs) != len(set(seqs)):
                _issue(errors, lines[0], f"work item {wid} sequence must increase strictly in file order")
            # Invalid non-string decision IDs are already reported above. Do not
            # insert arbitrary JSON values (e.g. lists/dicts) into a set here:
            # malformed input must produce a validation report, never a TypeError.
            decision_ids = {
                ev.get("decision_id") for ev in ordered
                if _nonempty(ev.get("decision_id"))
            }
            if len(decision_ids) != 1:
                _issue(errors, lines[0], f"work item {wid} has conflicting decision_id values")
            evaluated = [ev for ev in ordered if ev.get("event_type") == "candidate_evaluated"]
            terminals = [ev for ev in ordered if ev.get("event_type") in TERMINAL_EVENTS]
            if len(evaluated) > 1:
                _issue(errors, lines[0], f"work item {wid} has multiple candidate_evaluated snapshots")
            if len(terminals) > 1:
                _issue(errors, lines[0], f"work item {wid} has multiple terminal outcomes")
            if not terminals:
                missing_items.append(wid)
                continue
            terminal = terminals[0]
            kind = terminal.get("event_type")
            if kind in EVALUATED_TERMINALS:
                counts["evaluated"] += 1
                if len(evaluated) != 1:
                    _issue(errors, lines[0], f"evaluated work item {wid} requires exactly one candidate_evaluated")
                elif evaluated[0].get("sequence", -1) >= terminal.get("sequence", -1):
                    _issue(errors, lines[0], f"candidate_evaluated must precede terminal outcome for {wid}")
                if kind == "candidate_rejected" and not _nonempty(terminal.get("reason_code")):
                    _issue(errors, lines[0], f"rejected work item {wid} requires reason_code")
            else:
                if evaluated:
                    _issue(errors, lines[0], f"pre-evaluation terminal work item {wid} must not have candidate_evaluated")
                if kind == "candidate_skipped":
                    counts["skipped"] += 1
                    if not _nonempty(terminal.get("reason_code")):
                        _issue(errors, lines[0], f"skipped work item {wid} requires reason_code")
                elif kind == "candidate_cancelled":
                    counts["cancelled"] += 1
                    if not _nonempty(terminal.get("reason_code")):
                        _issue(errors, lines[0], f"cancelled work item {wid} requires reason_code")
                elif kind == "candidate_error":
                    category = terminal.get("error_category")
                    if category == "api":
                        counts["api_errors"] += 1
                    elif category == "internal":
                        counts["internal_errors"] += 1
                    else:
                        _issue(errors, lines[0], f"error work item {wid} error_category must be api or internal")
            if kind == "candidate_accepted":
                counts["accepted"] += 1
                lifecycle = [ev for ev in ordered if ev.get("event_type") in {"candidate_not_saved", "signal_persisted"}]
                if len(lifecycle) != 1:
                    lifecycle_incomplete.append(wid)
                    if len(lifecycle) > 1:
                        _issue(errors, lines[0], f"accepted work item {wid} has multiple persistence reconciliation events")
                    elif finishes:
                        _issue(errors, lines[0], f"finished scan requires exactly one persistence reconciliation for accepted work item {wid}")
                    # In open or aborted scans, a missing persistence result is
                    # pending evidence, not a malformed event. Never synthesize it.
                elif lifecycle[0].get("sequence", -1) <= terminal.get("sequence", -1):
                    _issue(errors, lines[0], f"persistence reconciliation must follow acceptance for {wid}")
                elif lifecycle[0].get("event_type") == "signal_persisted":
                    if not _nonempty(lifecycle[0].get("signal_id")):
                        _issue(errors, lines[0], f"signal_persisted for {wid} requires signal_id")
                    persisted_seq = lifecycle[0].get("sequence")
                    for delivery in (ev for ev in ordered if ev.get("event_type") == "signal_delivery_result"):
                        if not isinstance(persisted_seq, int) or delivery.get("sequence", -1) <= persisted_seq:
                            _issue(errors, lines[0], f"delivery for {wid} must follow signal_persisted")
                else:
                    if not _nonempty(lifecycle[0].get("reason_code")):
                        _issue(errors, lines[0], f"candidate_not_saved for {wid} requires reason_code")
                    if any(ev.get("event_type") == "signal_delivery_result" for ev in ordered):
                        _issue(errors, lines[0], f"delivery for {wid} is forbidden without signal_persisted")
                if any(ev.get("event_type") == "signal_delivery_result" for ev in ordered) and not any(
                    ev.get("event_type") == "signal_persisted" for ev in ordered
                ):
                    _issue(errors, lines[0], f"delivery for {wid} is forbidden without signal_persisted")
            else:
                if any(ev.get("event_type") in LIFECYCLE_EVENTS for ev in ordered):
                    _issue(errors, lines[0], f"non-accepted work item {wid} cannot have persistence/delivery events")
            if kind == "candidate_rejected":
                counts["rejected"] += 1

        counts["missing"] = len(manifest_by_id.keys() - work_rows.keys()) + len(missing_items)
        missing_items.extend(sorted(manifest_by_id.keys() - work_rows.keys()))
        status = "open" if not terminal_scan else ("aborted" if aborts else "finished")
        if finishes:
            summary = finishes[0][1].get("counts")
            if not isinstance(summary, dict):
                _issue(errors, finishes[0][0], "scan_finished requires counts object")
            else:
                for field in COUNT_FIELDS:
                    if isinstance(summary.get(field), bool) or not isinstance(summary.get(field), int):
                        _issue(errors, finishes[0][0], f"scan_finished counts.{field} must be an integer")
                    elif summary[field] != counts[field]:
                        _issue(errors, finishes[0][0], f"scan_finished counts.{field} mismatch: expected {counts[field]}, got {summary[field]}")
        if finishes and counts["missing"] != 0:
            _issue(errors, finishes[0][0], "scan_finished is invalid while planned work items are missing")
        if aborts and not _nonempty(aborts[0][1].get("reason_code")):
            _issue(errors, aborts[0][0], "scan_aborted requires non-empty reason_code")
        complete = bool(finishes) and counts["missing"] == 0 and not lifecycle_incomplete
        reports.append({
            "scan_id": scan_id, "status": status, "complete": complete,
            "counts": counts, "missing_work_item_ids": sorted(set(missing_items)),
            "lifecycle_incomplete_work_item_ids": sorted(lifecycle_incomplete),
            "unplanned_work_item_count": sum(
                1 for wid in work_rows if wid not in manifest_by_id
            ),
        })

    return {"valid": not errors, "errors": errors, "scans": reports}


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line_no, raw in enumerate(handle, 1):
            if not raw.strip():
                continue
            try:
                value = json.loads(raw)
            except json.JSONDecodeError as exc:
                raise ValueError(f"line {line_no}: invalid JSON: {exc}") from exc
            if not isinstance(value, dict):
                raise ValueError(f"line {line_no}: event must be a JSON object")
            events.append(value)
    return events


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="v2 JSONL event file")
    parser.add_argument("--output", type=Path, help="optional JSON report path")
    args = parser.parse_args()
    try:
        result = validate_events_v2(read_jsonl(args.input))
    except (OSError, ValueError) as exc:
        print(json.dumps({"valid": False, "errors": [str(exc)], "scans": []}, indent=2))
        return 2
    rendered = json.dumps(result, indent=2, sort_keys=True)
    print(rendered)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(rendered + "\\n", encoding="utf-8")
    return 0 if result["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
