import json
from pathlib import Path

import pytest

from scripts.trader_skills_scan_log_ledger import parse_log


def write_log(path: Path, text: str):
    path.write_text(text, encoding="utf-8")


def test_parses_accept_reject_skip_and_scan_summary_with_explicit_utc(tmp_path):
    source = tmp_path / "bot.log"
    output = tmp_path / "ledger.jsonl"
    write_log(source, """2026-12-03 00:00:00,000 | INFO | SCAN #7 START market=USDT-M Futures planned=3 strategies=B
2026-12-03 00:00:01,000 | INFO | SCAN #7 BTC-USDT ANALYSIS_START progress=1/3
2026-12-03 00:00:03,000 | INFO | SCAN #7 BTC-USDT B_REJECT stage=strategy_filter reason=ADX ниже минимального порога
2026-12-03 00:00:04,000 | INFO | SCAN #7 ETH-USDT B_ACCEPT side=LONG quality=91.5 net_rr=1.42
2026-12-03 00:00:05,000 | INFO | SCAN #7 SOL-USDT SKIP: контракт ранее отмечен как недоступный
2026-12-03 00:00:06,000 | INFO | SCAN #7 FINISH started=2026-12-02T23:59:59+00:00 finished=2026-12-03T00:00:06+00:00 checked=2/3; unavailable_skipped=1; accepted=1; duration=7.0s
""")
    before = source.read_bytes()
    meta = parse_log(source, output, "UTC")
    rows = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
    scan = rows[1]
    assert meta["scans_exported"] == 1
    assert meta["symbol_outcomes_exported"] == 3
    assert scan["scan_complete"] is True
    assert scan["symbol_outcomes"]["BTC-USDT"]["event_type"] == "strategy_rejected"
    assert scan["symbol_outcomes"]["BTC-USDT"]["reason"] == "ADX ниже минимального порога"
    assert scan["symbol_outcomes"]["ETH-USDT"]["side"] == "LONG"
    assert scan["symbol_outcomes"]["ETH-USDT"]["quality_score"] == 91.5
    assert scan["symbol_outcomes"]["SOL-USDT"]["event_type"] == "symbol_skipped"
    assert scan["started_at_utc"] == "2026-12-03T00:00:00+00:00"
    assert scan["events"][0]["timestamp_utc"] == "2026-12-03T00:00:01+00:00"
    assert source.read_bytes() == before


def test_does_not_guess_timezone_when_not_supplied(tmp_path):
    source = tmp_path / "bot.log"
    output = tmp_path / "ledger.jsonl"
    write_log(source, "2026-12-03 00:00:03,000 | INFO | SCAN #1 BTC-USDT B_REJECT stage=strategy_filter reason=test\n")
    parse_log(source, output)
    row = json.loads(output.read_text(encoding="utf-8").splitlines()[1])
    event = row["events"][0]
    assert event["timestamp_utc"] is None
    assert event["timestamp_status"] == "timezone_not_supplied"


def test_ambiguous_dst_timestamp_is_not_normalized(tmp_path):
    source = tmp_path / "bot.log"
    output = tmp_path / "ledger.jsonl"
    write_log(source, "2026-10-25 02:30:00,000 | INFO | SCAN #2 BTC-USDT B_REJECT stage=strategy_filter reason=test\n")
    parse_log(source, output, "Europe/Berlin")
    row = json.loads(output.read_text(encoding="utf-8").splitlines()[1])
    event = row["events"][0]
    assert event["timestamp_utc"] is None
    assert event["timestamp_status"] == "ambiguous_local_time"


def test_incomplete_scan_and_no_overwrite(tmp_path):
    source = tmp_path / "bot.log"
    output = tmp_path / "ledger.jsonl"
    write_log(source, "2026-12-03 00:00:03,000 | INFO | SCAN #3 BTC-USDT B_REJECT stage=strategy_filter reason=test\n")
    parse_log(source, output, "UTC")
    row = json.loads(output.read_text(encoding="utf-8").splitlines()[1])
    assert row["scan_complete"] is False
    with pytest.raises(FileExistsError):
        parse_log(source, output, "UTC")


def test_source_timestamp_with_explicit_offset_needs_no_timezone_guess(tmp_path):
    source = tmp_path / "bot.log"
    output = tmp_path / "ledger.jsonl"
    write_log(source, "2026-12-03T00:00:03+00:00 | INFO | SCAN #4 BTC-USDT B_REJECT stage=strategy_filter reason=test\n")
    parse_log(source, output)
    row = json.loads(output.read_text(encoding="utf-8").splitlines()[1])
    event = row["events"][0]
    assert event["timestamp_utc"] == "2026-12-03T00:00:03+00:00"
    assert event["timestamp_status"] == "source_timestamp_has_offset"


def test_nonexistent_dst_timestamp_is_not_normalized(tmp_path):
    source = tmp_path / "bot.log"
    output = tmp_path / "ledger.jsonl"
    write_log(source, "2026-03-29 02:30:00,000 | INFO | SCAN #5 BTC-USDT B_REJECT stage=strategy_filter reason=test\n")
    parse_log(source, output, "Europe/Berlin")
    row = json.loads(output.read_text(encoding="utf-8").splitlines()[1])
    event = row["events"][0]
    assert event["timestamp_utc"] is None
    assert event["timestamp_status"] == "nonexistent_local_time"
