"""Offline, bounded trade-event primitives for the research event-driven scanner.

This module is intentionally not imported by main.py. Its bounded scheduler
only tracks state; it does not execute tasks. It performs no network, database,
strategy, or order operations. BingX's public @trade fields currently
used by main.py are t (trade id), T (exchange timestamp ms), p (price), q
(quantity), and s (symbol). Optional maker metadata is retained only as an
observation. BingX's official contract documentation defines true as an aggressive sell (buyer is maker) and false as an aggressive buy.
"""
from __future__ import annotations

from collections import OrderedDict, deque
from dataclasses import dataclass
from math import isfinite
from typing import Any, Iterable


@dataclass(frozen=True, slots=True)
class TradeEvent:
    symbol: str
    trade_id: str
    exchange_ts_ms: int
    received_ts_ms: int
    price: float
    quantity: float
    buyer_is_maker: bool | None = None
    stream_epoch: int = 0

    @property
    def minute_open_ms(self) -> int:
        return (self.exchange_ts_ms // 60_000) * 60_000


@dataclass(frozen=True, slots=True)
class NormalizeResult:
    event: TradeEvent | None
    reason: str


class TradeEventNormalizer:
    """Strict parser plus bounded per-symbol trade-ID deduplication."""

    def __init__(self, max_seen_per_symbol: int = 5_000) -> None:
        if max_seen_per_symbol < 1:
            raise ValueError("max_seen_per_symbol must be >= 1")
        self.max_seen_per_symbol = int(max_seen_per_symbol)
        self._seen: dict[str, OrderedDict[str, None]] = {}

    @staticmethod
    def _positive_int(value: Any) -> int | None:
        try:
            result = int(value)
        except (TypeError, ValueError, OverflowError):
            return None
        return result if result > 0 else None

    @staticmethod
    def _positive_float(value: Any) -> float | None:
        try:
            result = float(value)
        except (TypeError, ValueError, OverflowError):
            return None
        return result if isfinite(result) and result > 0 else None

    def normalize(
        self,
        symbol: str,
        payload: dict[str, Any],
        received_ts_ms: int,
        stream_epoch: int = 0,
    ) -> NormalizeResult:
        if not isinstance(payload, dict):
            return NormalizeResult(None, "invalid_payload")
        normalized_symbol = str(symbol or payload.get("s") or "").strip().upper()
        if not normalized_symbol or len(normalized_symbol) > 40 or any(
            ch.isspace() for ch in normalized_symbol
        ):
            return NormalizeResult(None, "invalid_symbol")

        trade_id = str(payload.get("t") or "").strip()
        exchange_ts = self._positive_int(payload.get("T"))
        received_ts = self._positive_int(received_ts_ms)
        price = self._positive_float(payload.get("p"))
        quantity = self._positive_float(payload.get("q"))
        epoch = self._positive_int(stream_epoch) or 0
        if not trade_id:
            return NormalizeResult(None, "missing_trade_id")
        if exchange_ts is None or received_ts is None:
            return NormalizeResult(None, "invalid_timestamp")
        if price is None or quantity is None:
            return NormalizeResult(None, "invalid_price_or_quantity")

        # Keep the optional flag only when it is a real boolean. No side inference.
        maker = payload.get("m")
        buyer_is_maker = maker if isinstance(maker, bool) else None

        seen = self._seen.setdefault(normalized_symbol, OrderedDict())
        if trade_id in seen:
            return NormalizeResult(None, "duplicate")
        seen[trade_id] = None
        if len(seen) > self.max_seen_per_symbol:
            seen.popitem(last=False)

        return NormalizeResult(
            TradeEvent(
                symbol=normalized_symbol,
                trade_id=trade_id,
                exchange_ts_ms=exchange_ts,
                received_ts_ms=received_ts,
                price=price,
                quantity=quantity,
                buyer_is_maker=buyer_is_maker,
                stream_epoch=epoch,
            ),
            "accepted",
        )


@dataclass(frozen=True, slots=True)
class MinuteBar:
    symbol: str
    minute_open_ms: int
    open: float
    high: float
    low: float
    close: float
    volume: float
    trade_count: int
    stream_epoch: int


@dataclass(slots=True)
class _Minute:
    minute_open_ms: int
    first_key: tuple[int, int, str]
    last_key: tuple[int, int, str]
    open: float
    high: float
    low: float
    close: float
    volume: float
    trade_count: int
    stream_epoch: int


class RollingTradeFeatures:
    """Bounded rolling trade features; never fabricates candles across gaps."""

    def __init__(
        self,
        symbol: str,
        window_ms: int = 60_000,
        max_events: int = 5_000,
    ) -> None:
        if window_ms < 1 or max_events < 1:
            raise ValueError("window_ms and max_events must be positive")
        self.symbol = symbol.strip().upper()
        self.window_ms = int(window_ms)
        self.max_events = int(max_events)
        self._events: deque[TradeEvent] = deque()
        self._active: _Minute | None = None
        self._last_finalized_minute: int | None = None
        self._last_epoch: int | None = None
        self._closed: deque[MinuteBar] = deque(maxlen=300)
        self.out_of_order_events = 0
        self.late_events = 0
        self.missing_minute_intervals = 0
        self.epoch_resets = 0
        self.dropped_old_events = 0

    def reset_epoch(self, new_epoch: int) -> None:
        """Drop in-flight data at a reconnect boundary; preserve closed history."""
        if self._last_epoch is not None and int(new_epoch) != self._last_epoch:
            self._active = None
            self._events.clear()
            # A new connection epoch starts a fresh continuity segment.
            self._last_finalized_minute = None
            self.epoch_resets += 1
        self._last_epoch = int(new_epoch)

    def add(self, event: TradeEvent) -> str:
        if event.symbol != self.symbol:
            return "wrong_symbol"
        if self._last_epoch is None:
            self._last_epoch = event.stream_epoch
        elif event.stream_epoch != self._last_epoch:
            self.reset_epoch(event.stream_epoch)

        minute = event.minute_open_ms
        if self._last_finalized_minute is not None and minute <= self._last_finalized_minute:
            self.late_events += 1
            return "late_after_finalize"

        if self._active is None:
            if self._last_finalized_minute is not None and minute > self._last_finalized_minute:
                gap = (minute - self._last_finalized_minute) // 60_000 - 1
                if gap > 0:
                    self.missing_minute_intervals += int(gap)
            self._active = self._new_minute(event)
        elif minute < self._active.minute_open_ms:
            self.out_of_order_events += 1
            return "out_of_order_minute"
        elif minute > self._active.minute_open_ms:
            previous = self._active.minute_open_ms
            self._finalize_active()
            gap = (minute - previous) // 60_000 - 1
            if gap > 0:
                self.missing_minute_intervals += int(gap)
            self._active = self._new_minute(event)
        else:
            self._update_active(event)

        self._events.append(event)
        while len(self._events) > self.max_events:
            self._events.popleft()
            self.dropped_old_events += 1
        self._prune(event.exchange_ts_ms)
        return "accepted"

    @staticmethod
    def _event_key(event: TradeEvent) -> tuple[int, int, str]:
        return (event.exchange_ts_ms, event.received_ts_ms, event.trade_id)

    def _new_minute(self, event: TradeEvent) -> _Minute:
        key = self._event_key(event)
        return _Minute(
            minute_open_ms=event.minute_open_ms,
            first_key=key,
            last_key=key,
            open=event.price,
            high=event.price,
            low=event.price,
            close=event.price,
            volume=event.quantity,
            trade_count=1,
            stream_epoch=event.stream_epoch,
        )

    def _update_active(self, event: TradeEvent) -> None:
        assert self._active is not None
        key = self._event_key(event)
        active = self._active
        active.high = max(active.high, event.price)
        active.low = min(active.low, event.price)
        active.volume += event.quantity
        active.trade_count += 1
        if key < active.first_key:
            active.first_key = key
            active.open = event.price
        if key >= active.last_key:
            active.last_key = key
            active.close = event.price

    def _finalize_active(self) -> MinuteBar | None:
        active = self._active
        if active is None:
            return None
        bar = MinuteBar(
            symbol=self.symbol,
            minute_open_ms=active.minute_open_ms,
            open=active.open,
            high=active.high,
            low=active.low,
            close=active.close,
            volume=active.volume,
            trade_count=active.trade_count,
            stream_epoch=active.stream_epoch,
        )
        self._closed.append(bar)
        self._last_finalized_minute = active.minute_open_ms
        self._active = None
        return bar

    def finalize_due(self, now_ms: int, allowed_lateness_ms: int = 2_000) -> MinuteBar | None:
        """Finalize only after the minute end plus explicit lateness allowance."""
        if allowed_lateness_ms < 0:
            raise ValueError("allowed_lateness_ms must be >= 0")
        if self._active is None:
            return None
        due_at = self._active.minute_open_ms + 60_000 + allowed_lateness_ms
        if int(now_ms) < due_at:
            return None
        return self._finalize_active()

    def _prune(self, latest_exchange_ts_ms: int) -> None:
        cutoff = int(latest_exchange_ts_ms) - self.window_ms
        # Arrival order can differ from exchange timestamp order; filter the
        # whole bounded deque so an old event cannot hide behind a newer head.
        if self._events:
            self._events = deque(
                event for event in self._events if event.exchange_ts_ms >= cutoff
            )

    def snapshot(self, now_ms: int) -> dict[str, float | int | None]:
        self._prune(int(now_ms))
        events = tuple(self._events)
        prices = [event.price for event in events]
        return {
            "symbol": self.symbol,
            "window_ms": self.window_ms,
            "trade_count": len(events),
            "volume": sum(event.quantity for event in events),
            "quote_turnover": sum(event.price * event.quantity for event in events),
            "high": max(prices) if prices else None,
            "low": min(prices) if prices else None,
            "buyer_is_maker_true": sum(event.buyer_is_maker is True for event in events),
            "buyer_is_maker_false": sum(event.buyer_is_maker is False for event in events),
            "aggressive_sell_volume": sum(
                event.quantity for event in events if event.buyer_is_maker is True
            ),
            "aggressive_buy_volume": sum(
                event.quantity for event in events if event.buyer_is_maker is False
            ),
            "known_aggressor_volume": sum(
                event.quantity for event in events if event.buyer_is_maker is not None
            ),
            "maker_flag_coverage": (
                sum(event.quantity for event in events if event.buyer_is_maker is not None)
                / sum(event.quantity for event in events)
                if any(event.buyer_is_maker is not None for event in events)
                and sum(event.quantity for event in events) > 0 else None
            ),
            "signed_taker_flow": (
                sum(
                    event.quantity * (1.0 if event.buyer_is_maker is False else -1.0)
                    for event in events if event.buyer_is_maker is not None
                )
                if any(event.buyer_is_maker is not None for event in events) else None
            ),
            "taker_imbalance": (
                sum(
                    event.quantity * (1.0 if event.buyer_is_maker is False else -1.0)
                    for event in events if event.buyer_is_maker is not None
                )
                / sum(event.quantity for event in events if event.buyer_is_maker is not None)
                if any(event.buyer_is_maker is not None for event in events) else None
            ),
        }

    @property
    def closed_bars(self) -> tuple[MinuteBar, ...]:
        return tuple(self._closed)


class DirtySymbolQueue:
    """Bounded coalescing scheduler: at most one pending entry per symbol."""

    def __init__(self, max_symbols: int = 14) -> None:
        if max_symbols < 1:
            raise ValueError("max_symbols must be >= 1")
        self.max_symbols = int(max_symbols)
        self._queue: deque[str] = deque()
        self._pending: set[str] = set()
        self.coalesced = 0
        self.overflow_drops = 0

    def mark_dirty(self, symbol: str) -> str:
        key = symbol.strip().upper()
        if not key:
            return "invalid_symbol"
        if key in self._pending:
            self.coalesced += 1
            return "coalesced"
        if len(self._queue) >= self.max_symbols:
            self.overflow_drops += 1
            return "queue_full"
        self._queue.append(key)
        self._pending.add(key)
        return "queued"

    def pop_next(self) -> str | None:
        if not self._queue:
            return None
        symbol = self._queue.popleft()
        self._pending.discard(symbol)
        return symbol

    def __len__(self) -> int:
        return len(self._queue)


class SingleFlightSymbolScheduler:
    """Bounded per-symbol scheduler with one active evaluation per symbol.

    Events arriving while a symbol is being evaluated collapse into at most one
    follow-up evaluation. The scheduler does not execute work or create tasks.
    """

    def __init__(self, max_symbols: int = 14) -> None:
        if max_symbols < 1:
            raise ValueError("max_symbols must be >= 1")
        self.max_symbols = int(max_symbols)
        self._queue: deque[str] = deque()
        self._pending: set[str] = set()
        self._running: set[str] = set()
        self._dirty_again: set[str] = set()
        self.coalesced = 0
        self.overflow_drops = 0

    def mark_dirty(self, symbol: str) -> str:
        key = symbol.strip().upper()
        if not key:
            return "invalid_symbol"
        if key in self._running:
            self._dirty_again.add(key)
            self.coalesced += 1
            return "coalesced_running"
        if key in self._pending:
            self.coalesced += 1
            return "coalesced_pending"
        if len(self._pending) + len(self._running) >= self.max_symbols:
            self.overflow_drops += 1
            return "queue_full"
        self._queue.append(key)
        self._pending.add(key)
        return "queued"

    def start_next(self) -> str | None:
        if not self._queue:
            return None
        symbol = self._queue.popleft()
        self._pending.discard(symbol)
        # Defensive invariant: a symbol must never be active twice.
        if symbol in self._running:
            raise RuntimeError(f"duplicate in-flight symbol: {symbol}")
        self._running.add(symbol)
        return symbol

    def complete(self, symbol: str) -> str:
        key = symbol.strip().upper()
        if key not in self._running:
            return "not_running"
        self._running.remove(key)
        if key in self._dirty_again:
            self._dirty_again.remove(key)
            self._queue.append(key)
            self._pending.add(key)
            return "requeued_dirty"
        return "completed"

    def is_running(self, symbol: str) -> bool:
        return symbol.strip().upper() in self._running

    def __len__(self) -> int:
        return len(self._queue)

    @property
    def running_count(self) -> int:
        return len(self._running)
