"""Strict research-only parser and bounded buffer for BingX swap bookTicker.

This module does not open sockets, persist data, or interact with trading APIs.
It preserves exchange and local receive timestamps separately so downstream
research can measure feed latency and reject stale/crossed observations.
"""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass
import math
from typing import Any, Iterable


@dataclass(frozen=True, slots=True)
class BookTickerQuote:
    symbol: str
    exchange_ts_ms: int
    received_ts_ms: int
    bid_price: float
    bid_qty: float
    ask_price: float
    ask_qty: float

    @property
    def mid_price(self) -> float:
        return (self.bid_price + self.ask_price) / 2.0

    @property
    def spread_bps(self) -> float:
        return (self.ask_price - self.bid_price) / self.mid_price * 10_000.0

    @property
    def feed_latency_ms(self) -> int:
        return self.received_ts_ms - self.exchange_ts_ms


@dataclass(frozen=True, slots=True)
class QuoteNormalizeResult:
    quote: BookTickerQuote | None
    reason: str


def _positive_number(value: Any) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if math.isfinite(result) and result > 0 else None


def _positive_timestamp(value: Any) -> int | None:
    try:
        result = int(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if result > 0 else None


def normalize_book_ticker(
    payload: dict[str, Any],
    received_ts_ms: int,
    *,
    expected_symbol: str | None = None,
) -> QuoteNormalizeResult:
    """Normalize BingX swap bookTicker data (s,b,B,a,A,T).

    The caller must pass local receive time in milliseconds. Exchange event
    time is never substituted for receive time. Unknown/malformed values fail
    closed; crossed books and timestamps in the future are rejected.
    """
    if not isinstance(payload, dict):
        return QuoteNormalizeResult(None, "invalid_payload")
    data = payload.get("data", payload)
    if not isinstance(data, dict):
        return QuoteNormalizeResult(None, "invalid_data")
    symbol = str(data.get("s") or data.get("symbol") or "").strip().upper()
    if not symbol or len(symbol) > 40 or any(ch.isspace() for ch in symbol):
        return QuoteNormalizeResult(None, "invalid_symbol")
    if expected_symbol and symbol != expected_symbol.strip().upper():
        return QuoteNormalizeResult(None, "symbol_mismatch")

    exchange_ts = _positive_timestamp(data.get("T", data.get("time")))
    received_ts = _positive_timestamp(received_ts_ms)
    if exchange_ts is None or received_ts is None:
        return QuoteNormalizeResult(None, "invalid_timestamp")
    if exchange_ts > received_ts:
        return QuoteNormalizeResult(None, "exchange_timestamp_in_future")

    bid = _positive_number(data.get("b", data.get("bidPrice")))
    bid_qty = _positive_number(data.get("B", data.get("bidQty")))
    ask = _positive_number(data.get("a", data.get("askPrice")))
    ask_qty = _positive_number(data.get("A", data.get("askQty")))
    if None in (bid, bid_qty, ask, ask_qty):
        return QuoteNormalizeResult(None, "invalid_price_or_quantity")
    if ask < bid:
        return QuoteNormalizeResult(None, "crossed_book")

    return QuoteNormalizeResult(
        BookTickerQuote(
            symbol=symbol,
            exchange_ts_ms=exchange_ts,
            received_ts_ms=received_ts,
            bid_price=bid,
            bid_qty=bid_qty,
            ask_price=ask,
            ask_qty=ask_qty,
        ),
        "accepted",
    )


class BoundedQuoteBuffer:
    """Per-symbol bounded quote history with explicit gap/quality counters."""

    def __init__(self, symbol: str, max_quotes: int = 20_000) -> None:
        normalized = str(symbol).strip().upper()
        if not normalized or max_quotes < 1:
            raise ValueError("symbol and positive max_quotes are required")
        self.symbol = normalized
        self.max_quotes = int(max_quotes)
        self._quotes: deque[BookTickerQuote] = deque()
        self.accepted = 0
        self.out_of_order = 0
        self.wrong_symbol = 0
        self.overflow_drops = 0

    def add(self, quote: BookTickerQuote) -> str:
        if quote.symbol != self.symbol:
            self.wrong_symbol += 1
            return "wrong_symbol"
        if self._quotes and quote.exchange_ts_ms < self._quotes[-1].exchange_ts_ms:
            self.out_of_order += 1
            return "out_of_order"
        if self._quotes and quote.exchange_ts_ms == self._quotes[-1].exchange_ts_ms:
            # Same exchange timestamp can occur in a stream; keep both samples,
            # since receive time and values may differ and are evidence.
            pass
        self._quotes.append(quote)
        self.accepted += 1
        if len(self._quotes) > self.max_quotes:
            self._quotes.popleft()
            self.overflow_drops += 1
        return "accepted"

    def recent(self, *, since_exchange_ts_ms: int | None = None) -> tuple[BookTickerQuote, ...]:
        if since_exchange_ts_ms is None:
            return tuple(self._quotes)
        return tuple(q for q in self._quotes if q.exchange_ts_ms >= since_exchange_ts_ms)

    def latest_fresh(
        self,
        *,
        observed_at_ms: int,
        max_exchange_age_ms: int = 2_000,
        max_feed_latency_ms: int = 2_000,
    ) -> tuple[BookTickerQuote | None, str]:
        if not self._quotes:
            return None, "quote_missing"
        quote = self._quotes[-1]
        if observed_at_ms < quote.received_ts_ms:
            return None, "observation_before_receive"
        if observed_at_ms - quote.exchange_ts_ms > max_exchange_age_ms:
            return None, "stale_exchange_quote"
        if quote.feed_latency_ms > max_feed_latency_ms:
            return None, "stale_feed_delivery"
        return quote, "fresh"

    def __len__(self) -> int:
        return len(self._quotes)
