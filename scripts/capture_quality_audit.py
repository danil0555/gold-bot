#!/usr/bin/env python3
"""Read-only quality gate for BingX market-data capture SQLite artifacts.

The audit keeps WebSocket and REST candles separate. It checks capture duration,
quote continuity, minute-feature coverage, closed REST candle coverage, OHLCV
validity, SQLite integrity and collector rate-limit events. It never mutates DB.
"""
from __future__ import annotations

import argparse
import json
import sqlite3
from pathlib import Path
from typing import Iterable


DEFAULT_SYMBOLS = ("BTC-USDT", "ETH-USDT", "SOL-USDT")
REQUIRED_TABLES = (
    "book_ticker_quotes", "minute_features", "rest_minute_candles",
    "minute_candles", "collector_events",
)


def _table_names(db: sqlite3.Connection) -> set[str]:
    return {row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table'"
    )}


def _safe_rows(db: sqlite3.Connection, sql: str, params: tuple = ()) -> list[tuple]:
    return list(db.execute(sql, params))


def _coverage(count: int, expected: int) -> float | None:
    if expected <= 0:
        return None
    return round(min(1.0, count / expected), 6)


def _quote_stats(db: sqlite3.Connection, symbol: str) -> dict:
    row = db.execute(
        "SELECT COUNT(*), MIN(bucket_ts_ms), MAX(bucket_ts_ms), "
        "COUNT(DISTINCT bucket_ts_ms) FROM book_ticker_quotes WHERE symbol=?",
        (symbol,),
    ).fetchone()
    count, first, last, unique = row
    if not count or first is None or last is None:
        return {"rows": int(count), "unique_buckets": int(unique), "coverage": None,
                "duration_seconds": 0, "max_interval_seconds": None}
    stamps = [r[0] for r in _safe_rows(
        db, "SELECT bucket_ts_ms FROM book_ticker_quotes WHERE symbol=? ORDER BY bucket_ts_ms",
        (symbol,),
    )]
    duration = max(1, (int(last) - int(first)) // 1000 + 1)
    max_interval = max((b-a for a, b in zip(stamps, stamps[1:])), default=0) / 1000
    return {
        "rows": int(count), "unique_buckets": int(unique),
        "coverage": _coverage(int(unique), duration),
        "duration_seconds": int(duration),
        "max_interval_seconds": round(max_interval, 3) if max_interval else None,
        "first_ts_ms": int(first), "last_ts_ms": int(last),
    }


def _minute_stats(db: sqlite3.Connection, table: str, symbol: str,
                  quote_first_ms: int | None, quote_last_ms: int | None) -> dict:
    closed_filter = " AND is_closed=1"
    row = db.execute(
        f"SELECT COUNT(*), MIN(minute_ts), MAX(minute_ts), "
        f"SUM(CASE WHEN open<=0 OR high<=0 OR low<=0 OR close<=0 OR volume<0 "
        f"OR high<MAX(open,close,low) OR low>MIN(open,close,high) THEN 1 ELSE 0 END) "
        f"FROM {table} WHERE symbol=?{closed_filter}",
        (symbol,),
    ).fetchone()
    count, first, last, invalid = row
    unclosed = db.execute(
        f"SELECT COUNT(*) FROM {table} WHERE symbol=? AND is_closed!=1", (symbol,)
    ).fetchone()[0]
    expected = 0
    if quote_first_ms is not None and quote_last_ms is not None:
        expected = max(1, (quote_last_ms // 60_000) - (quote_first_ms // 60_000) + 1)
    if not count or first is None or last is None:
        return {"closed_rows": int(count), "unclosed_rows": int(unclosed),
                "coverage": _coverage(0, expected), "invalid_rows": int(invalid or 0),
                "max_gap_minutes": None}
    stamps = [r[0] for r in _safe_rows(
        db, f"SELECT minute_ts FROM {table} WHERE symbol=? AND is_closed=1 ORDER BY minute_ts",
        (symbol,),
    )]
    max_gap = max(((b-a)//60_000 - 1 for a, b in zip(stamps, stamps[1:])), default=0)
    return {
        "closed_rows": int(count), "unclosed_rows": int(unclosed),
        "coverage": _coverage(len(set(stamps)), expected),
        "invalid_rows": int(invalid or 0),
        "max_gap_minutes": int(max_gap),
        "first_minute_ts": int(first), "last_minute_ts": int(last),
    }


def audit_capture(db_path: str | Path, expected_symbols: Iterable[str] = DEFAULT_SYMBOLS,
                  expected_duration_seconds: int = 14_400,
                  min_quote_coverage: float = 0.90,
                  min_rest_coverage: float = 0.95,
                  min_feature_coverage: float = 0.90) -> dict:
    path = Path(db_path)
    if not path.is_file():
        raise FileNotFoundError(path)
    symbols = tuple(dict.fromkeys(str(s) for s in expected_symbols))
    if not symbols:
        raise ValueError("expected_symbols cannot be empty")
    uri = path.resolve().as_uri() + "?mode=ro"
    with sqlite3.connect(uri, uri=True) as db:
        integrity = db.execute("PRAGMA integrity_check").fetchone()[0]
        tables = _table_names(db)
        missing_tables = sorted(set(REQUIRED_TABLES) - tables)
        if missing_tables:
            return {
                "schema_version": "goldbot-capture-quality-v1",
                "status": "NO-GO", "sqlite_integrity": integrity,
                "missing_tables": missing_tables, "symbols": {},
                "reasons": ["Отсутствуют обязательные таблицы: " + ", ".join(missing_tables)],
            }
        result = {}
        reasons = []
        fatal = integrity != "ok"
        limited = False
        for symbol in symbols:
            quote = _quote_stats(db, symbol)
            qfirst, qlast = quote.get("first_ts_ms"), quote.get("last_ts_ms")
            rest = _minute_stats(db, "rest_minute_candles", symbol, qfirst, qlast)
            ws = _minute_stats(db, "minute_candles", symbol, qfirst, qlast)
            feature = db.execute(
                "SELECT COUNT(*), MIN(minute_ts), MAX(minute_ts) FROM minute_features WHERE symbol=?",
                (symbol,),
            ).fetchone()
            feature_count, feature_first, feature_last = feature
            expected_minutes = (
                max(1, (qlast // 60_000) - (qfirst // 60_000) + 1)
                if qfirst is not None and qlast is not None else 0
            )
            feature_stats = {
                "rows": int(feature_count),
                "coverage": _coverage(int(feature_count), expected_minutes),
                "first_minute_ts": int(feature_first) if feature_first is not None else None,
                "last_minute_ts": int(feature_last) if feature_last is not None else None,
            }
            observed_duration = quote.get("duration_seconds", 0)
            duration_coverage = min(1.0, observed_duration / expected_duration_seconds) if expected_duration_seconds > 0 else None
            result[symbol] = {
                "book_ticker": quote,
                "minute_features": feature_stats,
                "rest_closed_candles": rest,
                "ws_closed_candles": ws,
                "capture_duration_coverage": round(duration_coverage, 6) if duration_coverage is not None else None,
            }
            if not quote["rows"]:
                fatal = True
                reasons.append(f"{symbol}: нет BookTicker")
            elif duration_coverage is not None and duration_coverage < 0.75:
                fatal = True
                reasons.append(f"{symbol}: длительность сбора меньше 75% плана")
            elif duration_coverage is not None and duration_coverage < 0.95:
                limited = True
                reasons.append(f"{symbol}: сбор короче запланированных 4 часов")
            if not rest["closed_rows"]:
                fatal = True
                reasons.append(f"{symbol}: нет закрытых REST-свечей")
            elif rest["invalid_rows"]:
                fatal = True
                reasons.append(f"{symbol}: REST-свечи содержат некорректный OHLCV")
            elif rest["coverage"] is not None and rest["coverage"] < 0.75:
                fatal = True
                reasons.append(f"{symbol}: покрытие REST-свечей меньше 75%")
            elif rest["coverage"] is not None and rest["coverage"] < min_rest_coverage:
                limited = True
                reasons.append(f"{symbol}: неполное покрытие REST-свечей")
            if quote["coverage"] is not None and quote["coverage"] < min_quote_coverage:
                limited = True
                reasons.append(f"{symbol}: пропуски в BookTicker")
            if feature_stats["coverage"] is not None and feature_stats["coverage"] < min_feature_coverage:
                limited = True
                reasons.append(f"{symbol}: неполное покрытие минутных признаков")
        events = dict(_safe_rows(
            db, "SELECT event_type, COUNT(*) FROM collector_events GROUP BY event_type"
        ))
        rate_limits = int(events.get("rest_kline_rate_limited", 0))
        if rate_limits:
            reasons.append(f"Ограничения REST-запросов BingX: {rate_limits}; проверьте восстановление покрытия")
        if integrity != "ok":
            reasons.append("SQLite integrity_check не пройден")
        status = "NO-GO" if fatal else "LIMITED" if limited else "GO"
        if not reasons:
            reasons.append("Покрытие и целостность соответствуют порогам")
        return {
            "schema_version": "goldbot-capture-quality-v1",
            "status": status,
            "sqlite_integrity": integrity,
            "expected_duration_seconds": int(expected_duration_seconds),
            "expected_symbols": list(symbols),
            "symbols": result,
            "collector_events": events,
            "rest_rate_limit_events": rate_limits,
            "reasons": reasons,
            "interpretation": "GO означает пригодность для исследовательского анализа, не доказательство прибыльности или качества торгового сигнала.",
        }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, help="Путь к SQLite-артефакту")
    parser.add_argument("--symbols", default=",".join(DEFAULT_SYMBOLS))
    parser.add_argument("--expected-duration-seconds", type=int, default=14_400)
    parser.add_argument("--output", help="Необязательный путь для JSON-отчёта")
    args = parser.parse_args()
    report = audit_capture(
        args.db, expected_symbols=[x.strip() for x in args.symbols.split(",") if x.strip()],
        expected_duration_seconds=args.expected_duration_seconds,
    )
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        Path(args.output).write_text(rendered, encoding="utf-8")
    print(rendered)


if __name__ == "__main__":
    main()
