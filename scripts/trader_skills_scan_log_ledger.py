#!/usr/bin/env python3
"""Read-only parser for gold-bot scan logs; exports a research candidate ledger.

The parser does not infer a timezone. Supply --timezone explicitly if local
log timestamps should be normalized to UTC. It never changes the source log.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

LINE_RE = re.compile(
    r"^(?P<timestamp>\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:[.,]\d{1,6})?(?:Z|[+-]\d{2}:\d{2})?)"
    r"\s*\|\s*(?P<level>[A-Z]+)\s*\|\s*(?P<message>.*)$"
)
START_RE = re.compile(
    r"^SCAN #(?P<scan>\d+) START market=(?P<market>.+?) "
    r"planned=(?P<planned>\d+) strategies=(?P<strategies>\S+)$"
)
FINISH_RE = re.compile(
    r"^SCAN #(?P<scan>\d+) FINISH started=(?P<started>\S+) "
    r"finished=(?P<finished>\S+) (?P<summary>.*)$"
)
SYMBOL_PATTERNS = (
    ("analysis_started", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) ANALYSIS_START progress=(?P<progress>\d+/\d+)$"
    )),
    ("strategy_rejected", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) B_REJECT stage=(?P<stage>\S+) reason=(?P<reason>.*)$"
    )),
    ("strategy_accepted", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) B_ACCEPT side=(?P<side>\S+) quality=(?P<quality>[-+\d.eE]+) net_rr=(?P<net_rr>[-+\d.eE]+)$"
    )),
    ("candidate_not_saved", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) B_NOT_SAVED: (?P<reason>.*)$"
    )),
    ("symbol_skipped", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) SKIP: (?P<reason>.*)$"
    )),
    ("api_error", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) API_ERROR: (?P<reason>.*)$"
    )),
    ("internal_error", re.compile(
        r"^SCAN #(?P<scan>\d+) (?P<symbol>\S+) INTERNAL_ERROR(?: (?P<reason>.*))?$"
    )),
    ("scan_cancelled", re.compile(
        r"^SCAN #(?P<scan>\d+) CANCELLED (?:while analyzing |during addon post-pass for )(?P<symbol>\S+)$"
    )),
)
SCAN_TERMINAL_EVENTS = {
    "strategy_rejected", "strategy_accepted", "candidate_not_saved",
    "symbol_skipped", "api_error", "internal_error", "scan_cancelled",
}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def normalize_log_timestamp(raw: str, zone: ZoneInfo | None) -> tuple[str | None, str]:
    normalized = raw.replace(",", ".").replace("T", " ")
    try:
        naive = datetime.fromisoformat(normalized)
    except ValueError:
        return None, "invalid_timestamp"
    if naive.tzinfo is not None:
        return naive.astimezone(timezone.utc).isoformat(), "source_timestamp_has_offset"
    if zone is None:
        return None, "timezone_not_supplied"

    first = naive.replace(tzinfo=zone, fold=0)
    second = naive.replace(tzinfo=zone, fold=1)
    first_valid = first.astimezone(timezone.utc).astimezone(zone).replace(tzinfo=None) == naive
    second_valid = second.astimezone(timezone.utc).astimezone(zone).replace(tzinfo=None) == naive
    if not first_valid and not second_valid:
        return None, "nonexistent_local_time"
    if first_valid and second_valid and first.utcoffset() != second.utcoffset():
        return None, "ambiguous_local_time"
    chosen = first if first_valid else second
    return chosen.astimezone(timezone.utc).isoformat(), "normalized_from_explicit_timezone"


def _number(value: str | None) -> float | None:
    if value is None:
        return None
    try:
        result = float(value)
    except ValueError:
        return None
    return result if result == result and abs(result) != float("inf") else None


def parse_log(source_path: Path, output_path: Path, timezone_name: str | None = None) -> dict[str, Any]:
    source_path = source_path.expanduser().resolve()
    output_path = output_path.expanduser().resolve()
    if not source_path.is_file():
        raise FileNotFoundError(f"Source log not found: {source_path}")
    if source_path == output_path:
        raise ValueError("Output path must differ from the source log")

    zone = None
    if timezone_name:
        try:
            zone = ZoneInfo(timezone_name)
        except ZoneInfoNotFoundError as exc:
            raise ValueError(f"Unknown IANA timezone: {timezone_name}") from exc

    source_hash_before = sha256_file(source_path)
    scans: list[dict[str, Any]] = []
    current_by_number: dict[str, dict[str, Any]] = {}
    instances: dict[str, int] = {}
    recognized_lines = 0

    def get_scan(number: str, raw_timestamp: str) -> dict[str, Any]:
        current = current_by_number.get(number)
        if current is None or current.get("finished_at_utc"):
            instances[number] = instances.get(number, 0) + 1
            current = {
                "scan_number": int(number),
                "instance": instances[number],
                "started_at_raw": None,
                "started_at_utc": None,
                "finished_at_utc": None,
                "market": None,
                "planned_symbols": None,
                "strategies": None,
                "finish_summary": None,
                "events": [],
                "symbol_outcomes": {},
            }
            scans.append(current)
            current_by_number[number] = current
        return current

    with source_path.open("r", encoding="utf-8", errors="replace") as handle:
        for line_number, line in enumerate(handle, 1):
            line = line.rstrip("\r\n")
            match = LINE_RE.match(line)
            if not match:
                continue
            raw_timestamp = match.group("timestamp")
            message = match.group("message")
            event_utc, timestamp_status = normalize_log_timestamp(raw_timestamp, zone)

            start = START_RE.match(message)
            if start:
                number = start.group("scan")
                current = get_scan(number, raw_timestamp)
                current["started_at_raw"] = raw_timestamp
                current["started_at_utc"] = event_utc
                current["market"] = start.group("market")
                current["planned_symbols"] = int(start.group("planned"))
                current["strategies"] = start.group("strategies")
                recognized_lines += 1
                continue

            finish = FINISH_RE.match(message)
            if finish:
                number = finish.group("scan")
                current = get_scan(number, raw_timestamp)
                current["finished_at_utc"] = finish.group("finished")
                current["finish_started_at_utc"] = finish.group("started")
                current["finish_summary"] = finish.group("summary")
                current["finish_log_timestamp_raw"] = raw_timestamp
                recognized_lines += 1
                continue

            if "PREPARATION_FAILED" in message:
                match_pre = re.match(r"^SCAN #(?P<scan>\d+) PREPARATION_FAILED(?: (?P<reason>.*))?$", message)
                if match_pre:
                    current = get_scan(match_pre.group("scan"), raw_timestamp)
                    current["events"].append({
                        "line_number": line_number, "timestamp_raw": raw_timestamp,
                        "timestamp_utc": event_utc, "timestamp_status": timestamp_status,
                        "event_type": "preparation_failed", "reason": match_pre.group("reason"),
                        "raw_message": message,
                    })
                    recognized_lines += 1
                continue

            for event_type, pattern in SYMBOL_PATTERNS:
                found = pattern.match(message)
                if not found:
                    continue
                values = found.groupdict()
                current = get_scan(values["scan"], raw_timestamp)
                symbol = values.get("symbol")
                event = {
                    "line_number": line_number,
                    "timestamp_raw": raw_timestamp,
                    "timestamp_utc": event_utc,
                    "timestamp_status": timestamp_status,
                    "event_type": event_type,
                    "symbol": symbol,
                    "raw_message": message,
                }
                for field in ("stage", "reason", "progress", "side"):
                    if values.get(field) is not None:
                        event[field] = values[field]
                if values.get("quality") is not None:
                    event["quality_score"] = _number(values["quality"])
                if values.get("net_rr") is not None:
                    event["net_rr"] = _number(values["net_rr"])
                current["events"].append(event)
                if symbol and event_type in SCAN_TERMINAL_EVENTS:
                    current["symbol_outcomes"][symbol] = {
                        "event_type": event_type,
                        "timestamp_raw": raw_timestamp,
                        "timestamp_utc": event_utc,
                        "reason": event.get("reason"),
                        "stage": event.get("stage"),
                        "side": event.get("side"),
                        "quality_score": event.get("quality_score"),
                        "net_rr": event.get("net_rr"),
                    }
                recognized_lines += 1
                break

    source_hash_after = sha256_file(source_path)
    if source_hash_before != source_hash_after:
        raise RuntimeError("Source log changed during parsing; output refused")

    for scan in scans:
        counts: dict[str, int] = {}
        for event in scan["events"]:
            name = event["event_type"]
            counts[name] = counts.get(name, 0) + 1
        scan["event_counts"] = counts
        scan["scan_complete"] = bool(scan.get("finished_at_utc"))
        scan["symbol_event_count"] = len(scan["symbol_outcomes"])

    output_path.parent.mkdir(parents=True, exist_ok=True)
    metadata = {
        "record_type": "metadata",
        "schema_version": 1,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_log_sha256": source_hash_before,
        "source_log_size_bytes": source_path.stat().st_size,
        "timezone_interpretation": timezone_name or "not supplied; timestamps remain raw",
        "scans_exported": len(scans),
        "recognized_log_lines": recognized_lines,
        "symbol_outcomes_exported": sum(len(scan["symbol_outcomes"]) for scan in scans),
        "interpretation": (
            "Log-derived candidate/rejection journal only. It is not a complete decision ledger: "
            "logs may be truncated, do not contain full decision-time feature vectors, and do not "
            "prove fills. No outcomes are inferred and no missing events are synthesized."
        ),
    }
    try:
        with output_path.open("x", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(metadata, ensure_ascii=False, sort_keys=True) + "\n")
            for scan in scans:
                handle.write(json.dumps({"record_type": "scan", **scan},
                                        ensure_ascii=False, sort_keys=True) + "\n")
    except FileExistsError:
        raise FileExistsError(f"Refusing to overwrite existing research artifact: {output_path}")
    except Exception:
        output_path.unlink(missing_ok=True)
        raise
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--log", required=True, help="Explicit path to a copied bot log")
    parser.add_argument("--output", required=True, help="New JSONL path; existing files are never overwritten")
    parser.add_argument("--timezone", default=None, help="Explicit IANA timezone of log prefixes, e.g. UTC or Europe/Berlin")
    args = parser.parse_args()
    print(json.dumps(parse_log(Path(args.log), Path(args.output), args.timezone),
                     ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
