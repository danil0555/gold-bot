"""Read-only adapter from the research collector SQLite archive to markout rows.

This module opens only the supplied research database in SQLite read-only mode.
It never creates tables, changes data, or accesses the production bot database.
"""
from __future__ import annotations

import math
import os
import sqlite3
from urllib.parse import quote


_COLUMNS = (
    "exchange_ts_ms", "received_ts_ms", "bid_price", "ask_price"
)


def load_book_ticker_quotes(
    db_path: str,
    *,
    symbol: str,
    start_ts_ms: int,
    end_ts_ms: int,
    limit: int = 250_000,
) -> list[dict[str, int | float]]:
    """Load one symbol's quotes in deterministic exchange-time order.

    The interval is inclusive. A bounded interval is mandatory so callers
    cannot accidentally load an unbounded archive into memory. Both original
    timestamps are preserved; no timestamp is synthesized from bucket_ts_ms.
    """
    normalized_symbol = str(symbol).strip().upper()
    if not normalized_symbol or len(normalized_symbol) > 40 or any(
        char.isspace() for char in normalized_symbol
    ):
        raise ValueError("symbol must be a non-empty exchange symbol")
    for name, value in (("start_ts_ms", start_ts_ms), ("end_ts_ms", end_ts_ms)):
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ValueError(f"{name} must be a positive integer timestamp")
    if end_ts_ms < start_ts_ms:
        raise ValueError("end_ts_ms must be >= start_ts_ms")
    if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 500_000:
        raise ValueError("limit must be an integer between 1 and 500000")
    if not isinstance(db_path, str) or not db_path.strip():
        raise ValueError("db_path is required")
    absolute_path = os.path.abspath(db_path)
    if not os.path.isfile(absolute_path):
        raise FileNotFoundError(absolute_path)

    # URI mode=ro prevents accidental writes; quote path while preserving slashes.
    uri = "file:" + quote(absolute_path, safe="/") + "?mode=ro"
    connection = sqlite3.connect(uri, uri=True)
    connection.row_factory = sqlite3.Row
    try:
        rows = connection.execute(
            """
            SELECT exchange_ts_ms, received_ts_ms, bid_price, ask_price
            FROM book_ticker_quotes
            WHERE symbol = ? AND exchange_ts_ms >= ? AND exchange_ts_ms <= ?
            ORDER BY exchange_ts_ms ASC, received_ts_ms ASC, bucket_ts_ms ASC
            LIMIT ?
            """,
            (normalized_symbol, start_ts_ms, end_ts_ms, limit),
        ).fetchall()
    finally:
        connection.close()

    quotes: list[dict[str, int | float]] = []
    for row in rows:
        exchange_ts = row["exchange_ts_ms"]
        received_ts = row["received_ts_ms"]
        bid = row["bid_price"]
        ask = row["ask_price"]
        if (
            isinstance(exchange_ts, bool) or not isinstance(exchange_ts, int)
            or isinstance(received_ts, bool) or not isinstance(received_ts, int)
            or exchange_ts <= 0 or received_ts <= 0
            or not isinstance(bid, (int, float)) or isinstance(bid, bool)
            or not isinstance(ask, (int, float)) or isinstance(ask, bool)
            or not math.isfinite(float(bid)) or not math.isfinite(float(ask))
            or bid <= 0 or ask < bid
        ):
            # Corrupt rows are not repaired or silently passed downstream.
            continue
        quotes.append({
            "exchange_ts_ms": exchange_ts,
            "received_ts_ms": received_ts,
            "bid_price": float(bid),
            "ask_price": float(ask),
        })
    return quotes
