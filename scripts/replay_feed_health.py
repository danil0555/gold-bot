"""Deterministic offline replay for per-symbol feed-health snapshots.

Input is JSONL snapshots, not raw market data. This tool is diagnostic-only:
it performs no network, database, strategy, Telegram, or order operations.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any, Iterable

from scripts.feed_health import evaluate_feed_health

MAX_INPUT_BYTES = 32 * 1024 * 1024
MAX_RECORDS = 100_000
REQUIRED = {
    "symbol", "now_ms", "last_exchange_ts_ms", "last_receive_ts_ms",
    "stream_epoch", "expected_epoch",
}


def replay_feed_health(records: Iterable[dict[str, Any]]) -> dict[str, Any]:
    counts: Counter[str] = Counter()
    transitions: Counter[str] = Counter()
    per_symbol: dict[str, dict[str, Any]] = {}
    total = 0
    for index, record in enumerate(records, start=1):
        if index > MAX_RECORDS:
            raise ValueError(f"record limit exceeded ({MAX_RECORDS})")
        if not isinstance(record, dict):
            raise ValueError(f"record {index}: expected JSON object")
        missing = REQUIRED - record.keys()
        if missing:
            raise ValueError(f"record {index}: missing fields {sorted(missing)}")
        result = evaluate_feed_health(**record)
        symbol = result["symbol"]
        snapshot_time_ms = record["now_ms"]
        previous = per_symbol.get(symbol)
        if previous is not None:
            if snapshot_time_ms < previous["now_ms"]:
                raise ValueError(f"record {index}: time moved backwards for {symbol}")
            transitions[f'{previous["status"]}->{result["status"]}'] += 1
        counts[result["status"]] += 1
        per_symbol[symbol] = {
            "status": result["status"],
            "now_ms": snapshot_time_ms,
            "eligible_for_shadow_observation": result["eligible_for_shadow_observation"],
            "trade_authorization": False,
        }
        total += 1
    return {
        "records": total,
        "status_counts": dict(sorted(counts.items())),
        "transitions": dict(sorted(transitions.items())),
        "symbols": dict(sorted(per_symbol.items())),
        "policy": "offline diagnostic replay only; trade_authorization is always false",
    }


def _load_jsonl(path: Path) -> list[dict[str, Any]]:
    if path.stat().st_size > MAX_INPUT_BYTES:
        raise ValueError(f"input exceeds {MAX_INPUT_BYTES} bytes")
    records = []
    with path.open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                value = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"line {line_number}: invalid JSON: {exc.msg}") from exc
            records.append(value)
            if len(records) > MAX_RECORDS:
                raise ValueError(f"record limit exceeded ({MAX_RECORDS})")
    return records


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="JSONL feed-health snapshots")
    parser.add_argument("--output", required=True, type=Path, help="new JSON report path")
    args = parser.parse_args()
    source = args.input.resolve()
    target = args.output.resolve()
    if source == target:
        parser.error("input and output paths must differ")
    if target.exists():
        parser.error("output already exists; refusing to overwrite")
    report = replay_feed_health(_load_jsonl(source))
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"records": report["records"], "output": str(target)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
