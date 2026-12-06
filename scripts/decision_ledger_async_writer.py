#!/usr/bin/env python3
"""Research-only bounded queue and single-thread SQLite writer adapter.

This adapter is deliberately disconnected from main.py, the production DB,
exchange APIs and Telegram delivery. Enqueue is not a durability acknowledgment:
a ticket completes only after the underlying SQLite transaction commits.
"""
from __future__ import annotations

import asyncio
import copy
import math
import queue
import threading
import time
import uuid
from concurrent.futures import Future
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable

from scripts.decision_ledger_writer import (
    LedgerError,
    _canonical_json,
    open_ledger,
)


class LedgerQueueFull(LedgerError):
    """The bounded queue or outstanding-byte budget is exhausted."""


class LedgerWorkerClosed(LedgerError):
    """The worker is closed, closing, or failed and cannot accept work."""


class LedgerWorkerStartupError(LedgerError):
    """The worker could not open and validate its research sidecar."""


class LedgerWorkerFailed(LedgerError):
    """The worker thread terminated unexpectedly."""


class LedgerBatchTooLarge(LedgerError):
    """A submitted batch exceeds configured event or byte limits."""


@dataclass(frozen=True)
class LedgerTicket:
    """A durable-acknowledgment handle for one queued append request."""

    request_id: str
    event_ids: tuple[str, ...]
    _future: Future = field(repr=False, compare=False)

    def wait(self, timeout: float | None = None) -> list[str]:
        """Wait synchronously for commit acknowledgment."""
        return self._future.result(timeout=timeout)

    async def wait_async(self) -> list[str]:
        """Wait without blocking the event loop.

        Cancellation of the awaiting coroutine does not cancel the queued write.
        The same ticket can be awaited again to discover its final outcome.
        """
        wrapped = asyncio.wrap_future(self._future)
        return await asyncio.shield(wrapped)

    @property
    def done(self) -> bool:
        return self._future.done()


@dataclass(frozen=True)
class _AppendRequest:
    ticket: LedgerTicket
    events: tuple[dict[str, Any], ...]
    byte_size: int


_SENTINEL = object()


class AsyncDecisionLedgerWriter:
    """Bounded producer queue backed by one SQLite-owning worker thread.

    Queue capacity limits waiting requests. One additional request may be in
    flight. max_outstanding_bytes bounds queued plus in-flight payload memory.
    SQLite is opened, used and closed exclusively on the worker thread.
    """

    def __init__(
        self,
        path: str | Path,
        *,
        max_queue_size: int = 64,
        max_batch_events: int = 256,
        max_batch_bytes: int = 1_000_000,
        max_outstanding_bytes: int = 8_000_000,
        startup_timeout: float = 10.0,
    ) -> None:
        limits = {
            "max_queue_size": max_queue_size,
            "max_batch_events": max_batch_events,
            "max_batch_bytes": max_batch_bytes,
            "max_outstanding_bytes": max_outstanding_bytes,
        }
        if any(isinstance(v, bool) or not isinstance(v, int) or v <= 0 for v in limits.values()):
            raise ValueError("queue and batch limits must be positive integers")
        if (isinstance(startup_timeout, bool)
                or not isinstance(startup_timeout, (int, float))
                or not math.isfinite(startup_timeout)
                or startup_timeout <= 0):
            raise ValueError("startup_timeout must be a finite positive number")
        self.path = Path(path)
        self.max_batch_events = max_batch_events
        self.max_batch_bytes = max_batch_bytes
        self.max_outstanding_bytes = max_outstanding_bytes
        self._queue: queue.Queue = queue.Queue(maxsize=max_queue_size)
        self._state_lock = threading.Lock()
        self._close_lock = threading.Lock()
        self._ready = threading.Event()
        self._accepting = True
        self._closed = False
        self._sentinel_sent = False
        self._startup_error: BaseException | None = None
        self._worker_error: BaseException | None = None
        self._close_error: BaseException | None = None
        self._pending: dict[str, float] = {}
        self._latency_samples: list[float] = []
        self._pending_bytes = 0
        self._stats = {
            "submitted": 0,
            "committed": 0,
            "append_failed": 0,
            "worker_failed_requests": 0,
            "queue_full": 0,
            "oversize_rejected": 0,
        }
        self._thread = threading.Thread(
            target=self._run,
            name="decision-ledger-writer",
            daemon=True,
        )
        self._thread.start()
        if not self._ready.wait(timeout=startup_timeout):
            with self._state_lock:
                self._accepting = False
            # If open_ledger is still initializing, let the worker consume a
            # shutdown marker immediately after it becomes ready.
            try:
                self._queue.put_nowait(_SENTINEL)
            except queue.Full:
                pass
            self._thread.join(timeout=1.0)
            raise LedgerWorkerStartupError("timed out opening the research ledger")
        if self._startup_error is not None:
            self._thread.join(timeout=1.0)
            raise LedgerWorkerStartupError(
                f"could not open research ledger: {self._startup_error}"
            ) from self._startup_error

    def _run(self) -> None:
        ledger = None
        try:
            ledger = open_ledger(self.path)
        except BaseException as exc:
            self._startup_error = exc
            self._ready.set()
            return
        self._ready.set()
        current_item: _AppendRequest | None = None
        try:
            while True:
                item = self._queue.get()
                try:
                    if item is _SENTINEL:
                        return
                    current_item = item
                    try:
                        committed_ids = ledger.append_events(item.events)
                    except Exception as exc:
                        with self._state_lock:
                            self._stats["append_failed"] += 1
                            self._record_latency(item)
                            self._finish_pending(item)
                        if not item.ticket._future.done():
                            item.ticket._future.set_exception(exc)
                    else:
                        with self._state_lock:
                            self._stats["committed"] += 1
                            self._record_latency(item)
                            self._finish_pending(item)
                        if not item.ticket._future.done():
                            item.ticket._future.set_result(committed_ids)
                    current_item = None
                finally:
                    self._queue.task_done()
        except BaseException as exc:
            with self._state_lock:
                self._worker_error = exc
                self._accepting = False
            if current_item is not None:
                failure = LedgerWorkerFailed(f"writer worker stopped unexpectedly: {exc}")
                with self._state_lock:
                    self._stats["worker_failed_requests"] += 1
                    self._record_latency(current_item)
                    self._finish_pending(current_item)
                if not current_item.ticket._future.done():
                    current_item.ticket._future.set_exception(failure)
            self._fail_waiting_requests(exc)
        finally:
            try:
                ledger.close()
            except BaseException as exc:
                self._close_error = exc

    def _record_latency(self, item: _AppendRequest) -> None:
        submitted_at = self._pending.get(item.ticket.request_id)
        if submitted_at is not None:
            self._latency_samples.append(max(0.0, time.monotonic() - submitted_at))
            if len(self._latency_samples) > 512:
                del self._latency_samples[:-512]

    def _finish_pending(self, item: _AppendRequest) -> None:
        # Idempotent so an exceptional exit while resolving a ticket cannot
        # subtract the same request's byte budget twice.
        submitted_at = self._pending.pop(item.ticket.request_id, None)
        if submitted_at is not None:
            self._pending_bytes = max(0, self._pending_bytes - item.byte_size)

    def _fail_waiting_requests(self, cause: BaseException) -> None:
        failure = LedgerWorkerFailed(f"writer worker stopped unexpectedly: {cause}")
        while True:
            try:
                item = self._queue.get_nowait()
            except queue.Empty:
                break
            try:
                if item is not _SENTINEL:
                    with self._state_lock:
                        self._stats["worker_failed_requests"] += 1
                        self._record_latency(item)
                        self._finish_pending(item)
                    if not item.ticket._future.done():
                        item.ticket._future.set_exception(failure)
            finally:
                self._queue.task_done()

    def submit(self, events: Iterable[dict[str, Any]]) -> LedgerTicket:
        """Snapshot and enqueue a batch without waiting for disk I/O or queue space."""
        batch = list(events)
        if not batch:
            raise LedgerError("append batch must not be empty")
        if len(batch) > self.max_batch_events:
            with self._state_lock:
                self._stats["oversize_rejected"] += 1
            raise LedgerBatchTooLarge(
                f"batch has {len(batch)} events; limit is {self.max_batch_events}"
            )

        snapshot: list[dict[str, Any]] = []
        byte_size = 0
        for index, event in enumerate(batch):
            if not isinstance(event, dict):
                raise LedgerError(f"event[{index}] must be an object")
            frozen = copy.deepcopy(event)
            canonical = _canonical_json(frozen)
            byte_size += len(canonical.encode("utf-8")) + 1
            snapshot.append(frozen)
        if byte_size > self.max_batch_bytes:
            with self._state_lock:
                self._stats["oversize_rejected"] += 1
            raise LedgerBatchTooLarge(
                f"batch is {byte_size} bytes; limit is {self.max_batch_bytes}"
            )
        event_ids = tuple(
            event.get("event_id", "") if isinstance(event.get("event_id"), str) else ""
            for event in snapshot
        )
        ticket = LedgerTicket(uuid.uuid4().hex, event_ids, Future())
        request = _AppendRequest(ticket, tuple(snapshot), byte_size)

        with self._state_lock:
            if not self._accepting or self._closed or self._worker_error is not None:
                raise LedgerWorkerClosed("writer is not accepting submissions")
            if self._pending_bytes + byte_size > self.max_outstanding_bytes:
                self._stats["queue_full"] += 1
                raise LedgerQueueFull("outstanding payload byte budget is exhausted")
            self._pending[ticket.request_id] = time.monotonic()
            self._pending_bytes += byte_size
            try:
                self._queue.put_nowait(request)
            except queue.Full as exc:
                self._finish_pending(request)
                self._stats["queue_full"] += 1
                raise LedgerQueueFull("writer request queue is full") from exc
            self._stats["submitted"] += 1
        return ticket

    def metrics(self) -> dict[str, Any]:
        """Return bounded-queue and acknowledgment telemetry."""
        now = time.monotonic()
        with self._state_lock:
            ages = [max(0.0, now - created) for created in self._pending.values()]
            latency = sorted(self._latency_samples)
            def percentile(fraction: float) -> float | None:
                if not latency:
                    return None
                index = min(len(latency) - 1, max(0, math.ceil(fraction * len(latency)) - 1))
                return round(latency[index], 6)
            return {
                **self._stats,
                "enqueue_to_resolution_samples_retained": len(latency),
                "enqueue_to_resolution_seconds_p50": percentile(0.50),
                "enqueue_to_resolution_seconds_p95": percentile(0.95),
                "enqueue_to_resolution_seconds_p99": percentile(0.99),
                "queue_depth": self._queue.qsize(),
                "pending_tickets": len(self._pending),
                "pending_bytes": self._pending_bytes,
                "oldest_pending_age_seconds": max(ages, default=0.0),
                "accepting": self._accepting,
                "worker_alive": self._thread.is_alive(),
                "worker_failed": self._worker_error is not None,
            }

    def close(self, timeout: float | None = None) -> None:
        """Stop accepting, drain accepted requests, then close SQLite on its owner thread."""
        deadline = None if timeout is None else time.monotonic() + timeout
        with self._close_lock:
            with self._state_lock:
                self._accepting = False
                worker_failed = self._worker_error is not None
            if self._thread.is_alive() and not worker_failed and not self._sentinel_sent:
                remaining = None if deadline is None else max(0.0, deadline - time.monotonic())
                try:
                    self._queue.put(_SENTINEL, timeout=remaining)
                except queue.Full as exc:
                    raise TimeoutError("timed out waiting to enqueue writer shutdown marker") from exc
                self._sentinel_sent = True
            remaining = None if deadline is None else max(0.0, deadline - time.monotonic())
            self._thread.join(timeout=remaining)
            if self._thread.is_alive():
                raise TimeoutError("writer did not drain and stop before shutdown timeout")
            with self._state_lock:
                self._closed = True
            if self._worker_error is not None:
                raise LedgerWorkerFailed(
                    f"writer worker failed: {self._worker_error}"
                ) from self._worker_error
            if self._close_error is not None:
                raise LedgerError(
                    f"SQLite close failed: {self._close_error}"
                ) from self._close_error

    def __enter__(self) -> "AsyncDecisionLedgerWriter":
        return self

    def __exit__(self, exc_type: Any, exc: Any, traceback: Any) -> None:
        self.close()
