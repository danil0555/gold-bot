import asyncio
import threading

import pytest

from scripts.decision_ledger_async_writer import (
    AsyncDecisionLedgerWriter,
    LedgerBatchTooLarge,
    LedgerQueueFull,
    LedgerWorkerFailed,
    LedgerWorkerStartupError,
    LedgerWorkerClosed,
)
from scripts.decision_ledger_writer import DecisionLedger, LedgerError, open_ledger


def scan_batch(suffix="1"):
    scan_id = f"scan-{suffix}"
    decision_id = f"decision-{suffix}"
    return [
        {
            "event_id": f"eval-{suffix}",
            "schema_version": 1,
            "scan_id": scan_id,
            "decision_id": decision_id,
            "event_type": "candidate_evaluated",
            "event_time_utc": "2026-12-05T00:00:00Z",
            "producer_version": "worker-test-v1",
            "producer_code_sha": "abcdef1234567",
            "sequence": 0,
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
                "source_id": f"BTC-1m-{suffix}",
            }],
        },
        {
            "event_id": f"reject-{suffix}",
            "schema_version": 1,
            "scan_id": scan_id,
            "decision_id": decision_id,
            "event_type": "candidate_rejected",
            "event_time_utc": "2026-12-05T00:00:01Z",
            "producer_version": "worker-test-v1",
            "producer_code_sha": "abcdef1234567",
            "sequence": 1,
            "reason_codes": ["test_reason"],
        },
        {
            "event_id": f"finish-{suffix}",
            "schema_version": 1,
            "scan_id": scan_id,
            "decision_id": None,
            "event_type": "scan_finished",
            "event_time_utc": "2026-12-05T00:00:02Z",
            "producer_version": "worker-test-v1",
            "producer_code_sha": "abcdef1234567",
            "sequence": 0,
        },
    ]


def test_worker_acknowledges_only_after_sqlite_commit(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    entered = threading.Event()
    release = threading.Event()
    original = DecisionLedger.append_events

    def delayed_append(self, events):
        entered.set()
        assert release.wait(timeout=5)
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", delayed_append)
    worker = AsyncDecisionLedgerWriter(path)
    try:
        ticket = worker.submit(scan_batch())
        assert entered.wait(timeout=5)
        assert ticket.done is False
        release.set()
        assert ticket.wait(timeout=5) == ["eval-1", "reject-1", "finish-1"]
        assert ticket.done is True
    finally:
        release.set()
        worker.close(timeout=5)

    with open_ledger(path) as ledger:
        assert ledger.verify_integrity()["ok"] is True


def test_bounded_queue_rejects_without_silent_drop(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    entered = threading.Event()
    release = threading.Event()
    original = DecisionLedger.append_events

    def delayed_append(self, events):
        if events[0]["scan_id"] == "scan-1":
            entered.set()
            assert release.wait(timeout=5)
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", delayed_append)
    worker = AsyncDecisionLedgerWriter(path, max_queue_size=1)
    try:
        first = worker.submit(scan_batch("1"))
        assert entered.wait(timeout=5)
        second = worker.submit(scan_batch("2"))
        with pytest.raises(LedgerQueueFull, match="queue is full"):
            worker.submit(scan_batch("3"))
        metrics = worker.metrics()
        assert metrics["queue_full"] == 1
        assert metrics["pending_tickets"] == 2
        release.set()
        assert first.wait(timeout=5) == ["eval-1", "reject-1", "finish-1"]
        assert second.wait(timeout=5) == ["eval-2", "reject-2", "finish-2"]
    finally:
        release.set()
        worker.close(timeout=5)


def test_close_drains_all_accepted_batches_before_return(tmp_path):
    path = tmp_path / "ledger.sqlite3"
    worker = AsyncDecisionLedgerWriter(path, max_queue_size=8)
    tickets = [worker.submit(scan_batch(str(i))) for i in range(5)]
    worker.close(timeout=10)
    assert all(ticket.done for ticket in tickets)
    assert [ticket.wait(timeout=1)[0] for ticket in tickets] == [
        f"eval-{i}" for i in range(5)
    ]
    with open_ledger(path) as ledger:
        assert ledger.verify_integrity()["ok"] is True
        assert ledger._db.execute("SELECT COUNT(*) FROM ledger_events").fetchone()[0] == 15


def test_append_error_is_reported_to_ticket_and_worker_remains_explicit(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    original = DecisionLedger.append_events
    calls = {"count": 0}

    def fail_once(self, events):
        calls["count"] += 1
        if calls["count"] == 1:
            raise LedgerError("simulated disk I/O failure")
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", fail_once)
    worker = AsyncDecisionLedgerWriter(path)
    try:
        failed = worker.submit(scan_batch("1"))
        succeeded = worker.submit(scan_batch("2"))
        with pytest.raises(LedgerError, match="simulated disk I/O failure"):
            failed.wait(timeout=5)
        assert succeeded.wait(timeout=5) == ["eval-2", "reject-2", "finish-2"]
        metrics = worker.metrics()
        assert metrics["append_failed"] == 1
        assert metrics["committed"] == 1
    finally:
        worker.close(timeout=5)


def test_cancelled_async_wait_does_not_cancel_queued_write(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    entered = threading.Event()
    release = threading.Event()
    original = DecisionLedger.append_events

    def delayed_append(self, events):
        entered.set()
        assert release.wait(timeout=5)
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", delayed_append)
    worker = AsyncDecisionLedgerWriter(path)
    ticket = worker.submit(scan_batch())

    async def scenario():
        waiter = asyncio.create_task(ticket.wait_async())
        assert await asyncio.to_thread(entered.wait, 5)
        waiter.cancel()
        with pytest.raises(asyncio.CancelledError):
            await waiter
        release.set()
        return await ticket.wait_async()

    try:
        result = asyncio.run(scenario())
        assert result == ["eval-1", "reject-1", "finish-1"]
    finally:
        release.set()
        worker.close(timeout=5)


def test_batch_event_and_byte_limits_are_enforced(tmp_path):
    worker = AsyncDecisionLedgerWriter(
        tmp_path / "ledger.sqlite3",
        max_batch_events=2,
    )
    try:
        with pytest.raises(LedgerBatchTooLarge, match="events"):
            worker.submit(scan_batch())
    finally:
        worker.close(timeout=5)

    worker = AsyncDecisionLedgerWriter(
        tmp_path / "ledger-bytes.sqlite3",
        max_batch_bytes=64,
    )
    try:
        with pytest.raises(LedgerBatchTooLarge, match="bytes"):
            worker.submit(scan_batch("large"))
    finally:
        worker.close(timeout=5)


def test_close_timeout_can_be_retried_after_queue_drains(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    entered = threading.Event()
    release = threading.Event()
    original = DecisionLedger.append_events

    def delayed_append(self, events):
        if events[0]["scan_id"] == "scan-1":
            entered.set()
            assert release.wait(timeout=5)
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", delayed_append)
    worker = AsyncDecisionLedgerWriter(path, max_queue_size=1)
    first = worker.submit(scan_batch("1"))
    assert entered.wait(timeout=5)
    second = worker.submit(scan_batch("2"))
    with pytest.raises(TimeoutError):
        worker.close(timeout=0.01)
    release.set()
    worker.close(timeout=5)
    assert first.wait(timeout=1)[0] == "eval-1"
    assert second.wait(timeout=1)[0] == "eval-2"
    with pytest.raises(LedgerWorkerClosed):
        worker.submit(scan_batch("3"))


def test_startup_refuses_malformed_existing_database(tmp_path):
    path = tmp_path / "malformed.sqlite3"
    path.write_text("not a sqlite database", encoding="utf-8")
    with pytest.raises(LedgerWorkerStartupError, match="could not open"):
        AsyncDecisionLedgerWriter(path)



def test_submit_freezes_nested_event_snapshot_before_return(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    entered = threading.Event()
    release = threading.Event()
    original = DecisionLedger.append_events

    def delayed_append(self, events):
        entered.set()
        assert release.wait(timeout=5)
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", delayed_append)
    worker = AsyncDecisionLedgerWriter(path)
    batch = scan_batch()
    try:
        ticket = worker.submit(batch)
        assert entered.wait(timeout=5)
        batch[0]["symbol"] = "ETH-USDT"
        batch[0]["features"]["rsi14"]["value"] = 1.0
        release.set()
        assert ticket.wait(timeout=5) == ["eval-1", "reject-1", "finish-1"]
    finally:
        release.set()
        worker.close(timeout=5)

    with open_ledger(path) as ledger:
        stored = ledger._db.execute(
            "SELECT payload_json FROM ledger_events WHERE event_id='eval-1'"
        ).fetchone()[0]
        import json
        payload = json.loads(stored)
        assert payload["symbol"] == "BTC-USDT"
        assert payload["features"]["rsi14"]["value"] == 54.2


def test_outstanding_byte_budget_rejects_without_enqueuing(tmp_path):
    worker = AsyncDecisionLedgerWriter(
        tmp_path / "ledger.sqlite3",
        max_outstanding_bytes=1,
    )
    try:
        with pytest.raises(LedgerQueueFull, match="byte budget"):
            worker.submit(scan_batch())
        metrics = worker.metrics()
        assert metrics["queue_full"] == 1
        assert metrics["pending_tickets"] == 0
        assert metrics["pending_bytes"] == 0
    finally:
        worker.close(timeout=5)



def test_startup_timeout_sends_shutdown_marker_to_late_worker(tmp_path, monkeypatch):
    import scripts.decision_ledger_async_writer as worker_module

    started = threading.Event()
    release = threading.Event()
    closed = threading.Event()

    class FakeLedger:
        def close(self):
            closed.set()

    def delayed_open(_path):
        started.set()
        assert release.wait(timeout=5)
        return FakeLedger()

    monkeypatch.setattr(worker_module, "open_ledger", delayed_open)
    try:
        with pytest.raises(LedgerWorkerStartupError, match="timed out"):
            AsyncDecisionLedgerWriter(
                tmp_path / "ledger.sqlite3",
                startup_timeout=0.01,
            )
        assert started.is_set()
    finally:
        release.set()
    assert closed.wait(timeout=3)



def test_metrics_report_bounded_enqueue_to_ack_latency(tmp_path, monkeypatch):
    import time

    path = tmp_path / "ledger.sqlite3"
    original = DecisionLedger.append_events

    def delayed_append(self, events):
        time.sleep(0.03)
        return original(self, events)

    monkeypatch.setattr(DecisionLedger, "append_events", delayed_append)
    worker = AsyncDecisionLedgerWriter(path)
    try:
        ticket = worker.submit(scan_batch("latency"))
        assert ticket.wait(timeout=5) == ["eval-latency", "reject-latency", "finish-latency"]
        metrics = worker.metrics()
        assert metrics["enqueue_to_resolution_samples_retained"] == 1
        assert metrics["enqueue_to_resolution_seconds_p50"] >= 0.02
        assert metrics["enqueue_to_resolution_seconds_p95"] >= metrics["enqueue_to_resolution_seconds_p50"]
        assert metrics["enqueue_to_resolution_seconds_p99"] >= metrics["enqueue_to_resolution_seconds_p95"]
    finally:
        worker.close(timeout=5)


@pytest.mark.parametrize("timeout", [True, 0, -1, float("nan"), float("inf")])
def test_startup_timeout_rejects_non_finite_or_non_positive_values(tmp_path, timeout):
    with pytest.raises(ValueError, match="finite positive"):
        AsyncDecisionLedgerWriter(tmp_path / "ledger.sqlite3", startup_timeout=timeout)



def test_fatal_worker_error_resolves_inflight_and_queued_tickets(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    entered = threading.Event()
    release = threading.Event()

    def fatal_append(self, events):
        entered.set()
        assert release.wait(timeout=5)
        raise SystemExit("simulated fatal worker exit")

    monkeypatch.setattr(DecisionLedger, "append_events", fatal_append)
    worker = AsyncDecisionLedgerWriter(path)
    first = worker.submit(scan_batch("fatal-1"))
    assert entered.wait(timeout=5)
    second = worker.submit(scan_batch("fatal-2"))
    release.set()
    try:
        for ticket in (first, second):
            with pytest.raises(LedgerWorkerFailed, match="simulated fatal worker exit"):
                ticket.wait(timeout=5)
        metrics = worker.metrics()
        assert metrics["worker_failed"] is True
        assert metrics["worker_failed_requests"] == 2
        assert metrics["pending_tickets"] == 0
        assert metrics["pending_bytes"] == 0
        with pytest.raises(LedgerWorkerFailed):
            worker.close(timeout=5)
    finally:
        release.set()
        if worker._thread.is_alive():
            worker._thread.join(timeout=5)

def test_retry_resolves_lost_ack_after_commit_without_duplicate_rows(tmp_path, monkeypatch):
    path = tmp_path / "ledger.sqlite3"
    original = DecisionLedger.append_events
    calls = {"count": 0}

    def commit_then_die_once(self, events):
        calls["count"] += 1
        result = original(self, events)
        if calls["count"] == 1:
            # Simulate the worker dying after COMMIT but before ticket success.
            raise SystemExit("simulated post-commit acknowledgement loss")
        return result

    monkeypatch.setattr(DecisionLedger, "append_events", commit_then_die_once)
    first_worker = AsyncDecisionLedgerWriter(path)
    first_ticket = first_worker.submit(scan_batch("lost-ack"))
    with pytest.raises(LedgerWorkerFailed, match="post-commit acknowledgement loss"):
        first_ticket.wait(timeout=5)
    with pytest.raises(LedgerWorkerFailed):
        first_worker.close(timeout=5)

    # Re-submit the exact same immutable batch with the same event IDs.
    second_worker = AsyncDecisionLedgerWriter(path)
    try:
        retry_ticket = second_worker.submit(scan_batch("lost-ack"))
        assert retry_ticket.wait(timeout=5) == [
            "eval-lost-ack", "reject-lost-ack", "finish-lost-ack"
        ]
        metrics = second_worker.metrics()
        assert metrics["committed"] == 1
        with open_ledger(path) as ledger:
            assert ledger.verify_integrity()["ok"] is True
            assert ledger._db.execute(
                "SELECT COUNT(*) FROM ledger_events"
            ).fetchone()[0] == 3
    finally:
        second_worker.close(timeout=5)
