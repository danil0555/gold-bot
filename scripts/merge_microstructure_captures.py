#!/usr/bin/env python3
"""Fail-closed, provenance-preserving merger for legacy microstructure captures.

Inputs are read-only. Output is atomically published and never overwritten.
Conflicting observations for the same natural key stop the merge.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sqlite3
import sys
import tempfile
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote

TABLES = {
    "minute_features": ("symbol", "minute_ts"),
    "minute_candles": ("symbol", "minute_ts"),
    "derivatives_snapshots": ("symbol", "ts_ms"),
}
EXPECTED_COLUMNS = {
    "minute_features": (
        "symbol", "minute_ts", "trades_count", "buy_trades", "sell_trades",
        "buy_quote_usdt", "sell_quote_usdt", "cvd_quote_usdt", "taker_imbalance",
        "avg_spread_bps", "min_spread_bps", "max_spread_bps",
        "avg_bid_depth5_usdt", "avg_ask_depth5_usdt", "avg_bid_depth20_usdt",
        "avg_ask_depth20_usdt", "avg_book_imbalance5", "avg_book_imbalance20",
        "avg_microprice_offset_bps", "depth_samples", "last_mid",
    ),
    "minute_candles": (
        "symbol", "minute_ts", "close_ts", "open", "high", "low", "close",
        "volume", "is_closed",
    ),
    "derivatives_snapshots": (
        "symbol", "ts_ms", "open_interest_base", "funding_rate", "mark_price",
        "index_price", "next_funding_time",
    ),
}
EVENT_COLUMNS = ("id", "ts_ms", "event_type", "detail")


class MergeError(RuntimeError):
    pass


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def row_hash(row: tuple) -> str:
    raw = json.dumps(row, ensure_ascii=False, separators=(",", ":"), default=str)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def connect_readonly(path: Path) -> sqlite3.Connection:
    # Do not use immutable=1: SQLite must still honor a source WAL if one exists.
    uri = "file:" + quote(str(path.resolve())) + "?mode=ro"
    db = sqlite3.connect(uri, uri=True)
    db.row_factory = sqlite3.Row
    return db


def validate_source(path: Path) -> dict:
    if not path.is_file() or path.stat().st_size == 0:
        raise MergeError(f"missing or empty input: {path}")
    db = connect_readonly(path)
    try:
        integrity = db.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise MergeError(f"{path}: integrity_check={integrity}")
        fk = db.execute("PRAGMA foreign_key_check").fetchall()
        if fk:
            raise MergeError(f"{path}: foreign_key_check found {len(fk)} violations")
        tables = {r[0] for r in db.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        )}
        for table, expected in EXPECTED_COLUMNS.items():
            if table not in tables:
                raise MergeError(f"{path}: missing required table {table}")
            actual = tuple(r[1] for r in db.execute(f'PRAGMA table_info("{table}")'))
            if actual != expected:
                raise MergeError(
                    f"{path}: incompatible {table} columns; expected {expected}, got {actual}"
                )
        for table, key_cols in TABLES.items():
            pk = tuple(r[1] for r in sorted(
                (r for r in db.execute(f'PRAGMA table_info("{table}")') if r[5]),
                key=lambda r: r[5],
            ))
            if pk != key_cols:
                raise MergeError(f"{path}: unexpected primary key for {table}: {pk}")
        bounds = {}
        for table, stamp in (("minute_candles", "minute_ts"),
                             ("minute_features", "minute_ts"),
                             ("derivatives_snapshots", "ts_ms")):
            row = db.execute(
                f'SELECT MIN("{stamp}"), MAX("{stamp}"), COUNT(*) FROM "{table}"'
            ).fetchone()
            bounds[table] = {"min_ts": row[0], "max_ts": row[1], "rows": row[2]}
        return {
            "path": str(path.resolve()),
            "sha256": sha256_file(path),
            "size_bytes": path.stat().st_size,
            "bounds": bounds,
        }
    finally:
        db.close()


def create_output(db: sqlite3.Connection) -> None:
    db.executescript("""
    PRAGMA foreign_keys=ON;
    CREATE TABLE source_manifest (
      source_id TEXT PRIMARY KEY, source_path TEXT NOT NULL, sha256 TEXT NOT NULL,
      size_bytes INTEGER NOT NULL, bounds_json TEXT NOT NULL
    );
    CREATE TABLE minute_features (
      symbol TEXT NOT NULL, minute_ts INTEGER NOT NULL, trades_count INTEGER NOT NULL,
      buy_trades INTEGER NOT NULL, sell_trades INTEGER NOT NULL,
      buy_quote_usdt REAL NOT NULL, sell_quote_usdt REAL NOT NULL,
      cvd_quote_usdt REAL NOT NULL, taker_imbalance REAL, avg_spread_bps REAL,
      min_spread_bps REAL, max_spread_bps REAL, avg_bid_depth5_usdt REAL,
      avg_ask_depth5_usdt REAL, avg_bid_depth20_usdt REAL, avg_ask_depth20_usdt REAL,
      avg_book_imbalance5 REAL, avg_book_imbalance20 REAL,
      avg_microprice_offset_bps REAL, depth_samples INTEGER NOT NULL, last_mid REAL,
      PRIMARY KEY(symbol, minute_ts)
    );
    CREATE TABLE minute_candles (
      symbol TEXT NOT NULL, minute_ts INTEGER NOT NULL, close_ts INTEGER NOT NULL,
      open REAL NOT NULL, high REAL NOT NULL, low REAL NOT NULL, close REAL NOT NULL,
      volume REAL NOT NULL, is_closed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(symbol, minute_ts)
    );
    CREATE TABLE derivatives_snapshots (
      symbol TEXT NOT NULL, ts_ms INTEGER NOT NULL, open_interest_base REAL,
      funding_rate REAL, mark_price REAL, index_price REAL, next_funding_time INTEGER,
      PRIMARY KEY(symbol, ts_ms)
    );
    CREATE TABLE collector_events (
      merged_id INTEGER PRIMARY KEY AUTOINCREMENT, source_id TEXT NOT NULL,
      source_event_id INTEGER, ts_ms INTEGER NOT NULL, event_type TEXT NOT NULL, detail TEXT,
      FOREIGN KEY(source_id) REFERENCES source_manifest(source_id)
    );
    CREATE TABLE row_provenance (
      table_name TEXT NOT NULL, symbol TEXT NOT NULL, timestamp_ms INTEGER NOT NULL,
      source_id TEXT NOT NULL, row_sha256 TEXT NOT NULL,
      PRIMARY KEY(table_name, symbol, timestamp_ms, source_id),
      FOREIGN KEY(source_id) REFERENCES source_manifest(source_id)
    );
    CREATE INDEX idx_candles_time ON minute_candles(minute_ts);
    CREATE INDEX idx_features_time ON minute_features(minute_ts);
    CREATE INDEX idx_derivatives_time ON derivatives_snapshots(ts_ms);
    """)


def merge(inputs: list[Path], output: Path, require_clusters: int = 4,
          min_minutes_per_day: int = 60) -> dict:
    if require_clusters < 4 or min_minutes_per_day < 60:
        raise MergeError("coverage minimum cannot be lower than 4 UTC days and 60 paired minutes/day")
    if len(inputs) < 2:
        raise MergeError("provide at least two independent capture databases")
    resolved = [p.resolve() for p in inputs]
    if len(set(resolved)) != len(resolved):
        raise MergeError("the same input path was supplied more than once")
    if output.exists():
        raise MergeError(f"refusing to overwrite existing output: {output}")
    if output.resolve() in resolved:
        raise MergeError("output path must differ from every input")
    sources = []
    hashes = set()
    for path in resolved:
        meta = validate_source(path)
        if meta["sha256"] in hashes:
            raise MergeError(f"duplicate capture file content: {path}")
        hashes.add(meta["sha256"])
        sources.append(meta)

    output.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=output.name + ".", suffix=".tmp",
                                     dir=str(output.parent))
    os.close(fd)
    temp = Path(temp_name)
    counts = defaultdict(int)
    conflicts = []
    try:
        dst = sqlite3.connect(temp)
        try:
            create_output(dst)
            for meta in sources:
                source_id = meta["sha256"]
                dst.execute(
                    "INSERT INTO source_manifest VALUES (?,?,?,?,?)",
                    (source_id, meta["path"], source_id, meta["size_bytes"],
                     json.dumps(meta["bounds"], sort_keys=True)),
                )
                src = connect_readonly(Path(meta["path"]))
                try:
                    for table, key_cols in TABLES.items():
                        cols = EXPECTED_COLUMNS[table]
                        quoted_cols = ",".join(f'"{c}"' for c in cols)
                        order_cols = ",".join(f'"{c}"' for c in key_cols)
                        for record in src.execute(
                            f'SELECT {quoted_cols} FROM "{table}" ORDER BY {order_cols}'
                        ):
                            row = tuple(record)
                            symbol = str(record["symbol"])
                            stamp = int(record[key_cols[1]])
                            digest = row_hash(row)
                            existing = dst.execute(
                                f'SELECT {quoted_cols} FROM "{table}" '
                                f'WHERE "{key_cols[0]}"=? AND "{key_cols[1]}"=?',
                                (symbol, stamp),
                            ).fetchone()
                            if existing is not None and row_hash(tuple(existing)) != digest:
                                conflicts.append((table, symbol, stamp))
                                continue
                            if existing is None:
                                marks = ",".join("?" for _ in cols)
                                dst.execute(
                                    f'INSERT INTO "{table}" ({quoted_cols}) VALUES ({marks})',
                                    row,
                                )
                                counts[table] += 1
                            dst.execute(
                                "INSERT OR IGNORE INTO row_provenance VALUES (?,?,?,?,?)",
                                (table, symbol, stamp, source_id, digest),
                            )
                    if "collector_events" in {
                        r[0] for r in src.execute(
                            "SELECT name FROM sqlite_master WHERE type='table'"
                        )
                    }:
                        actual = tuple(r[1] for r in src.execute(
                            'PRAGMA table_info("collector_events")'
                        ))
                        if actual != EVENT_COLUMNS:
                            raise MergeError(
                                f'{meta["path"]}: incompatible collector_events columns {actual}'
                            )
                        for event in src.execute(
                            "SELECT id,ts_ms,event_type,detail FROM collector_events ORDER BY id"
                        ):
                            dst.execute(
                                "INSERT INTO collector_events "
                                "(source_id,source_event_id,ts_ms,event_type,detail) VALUES (?,?,?,?,?)",
                                (source_id, event["id"], event["ts_ms"],
                                 event["event_type"], event["detail"]),
                            )
                finally:
                    src.close()
            if conflicts:
                preview = conflicts[:10]
                raise MergeError(
                    f"{len(conflicts)} conflicting natural-key rows; examples={preview}; "
                    "no merged database published"
                )
            coverage = {}
            symbols = [r[0] for r in dst.execute(
                "SELECT DISTINCT symbol FROM minute_candles WHERE is_closed=1 ORDER BY symbol"
            )]
            if not symbols:
                raise MergeError("no closed candles in merged inputs")
            for symbol in symbols:
                days = defaultdict(set)
                rows = dst.execute("""
                  SELECT c.minute_ts FROM minute_candles c
                  JOIN minute_features f USING(symbol,minute_ts)
                  WHERE c.symbol=? AND c.is_closed=1 ORDER BY c.minute_ts
                """, (symbol,))
                total = 0
                for (stamp,) in rows:
                    stamp = int(stamp)
                    if stamp % 60_000:
                        raise MergeError(f"{symbol}: off-grid minute timestamp {stamp}")
                    days[stamp // 86_400_000].add(stamp)
                    total += 1
                qualifying = {
                    day: len(stamps) for day, stamps in days.items()
                    if len(stamps) >= min_minutes_per_day
                }
                coverage[symbol] = {
                    "paired_closed_minutes": total,
                    "utc_days_observed": len(days),
                    "qualifying_utc_day_clusters": len(qualifying),
                    "qualifying_days": {
                        str(day): count for day, count in sorted(qualifying.items())
                    },
                }
                if len(qualifying) < require_clusters:
                    raise MergeError(
                        f"{symbol}: only {len(qualifying)} qualifying UTC-day clusters; "
                        f"need {require_clusters} (at least {min_minutes_per_day} paired "
                        "closed minutes per day)"
                    )
            gap_summary = {}
            for symbol in symbols:
                stamps = [r[0] for r in dst.execute(
                    "SELECT minute_ts FROM minute_candles WHERE symbol=? AND is_closed=1 "
                    "ORDER BY minute_ts", (symbol,)
                )]
                gaps = [b-a for a,b in zip(stamps, stamps[1:]) if b-a > 60_000]
                gap_summary[symbol] = {
                    "gap_count": len(gaps),
                    "largest_gap_minutes": max((g // 60_000 - 1 for g in gaps), default=0),
                }
            dst.execute("ANALYZE")
            dst.commit()
            if dst.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise MergeError("merged integrity_check failed")
            if dst.execute("PRAGMA foreign_key_check").fetchall():
                raise MergeError("merged foreign_key_check failed")
            report = {
                "status": "passed",
                "output": str(output.resolve()),
                "source_count": len(sources),
                "sources": sources,
                "inserted_rows": dict(counts),
                "coverage": coverage,
                "gaps": gap_summary,
                "requirements": {
                    "minimum_qualifying_utc_day_clusters_per_symbol": require_clusters,
                    "minimum_paired_closed_minutes_per_utc_day": min_minutes_per_day,
                    "conflicting_duplicate_policy": "fail_closed",
                    "input_policy": "read_only",
                    "output_policy": "atomic_create_only_no_overwrite",
                },
                "warning": "Coverage gate only; not evidence of predictive edge or profitability.",
            }
        finally:
            dst.close()
        with temp.open("rb") as stream:
            os.fsync(stream.fileno())
        # Hard-link publication is atomic and fails if output already exists.
        os.link(temp, output)
        temp.unlink()
        dir_fd = os.open(output.parent, os.O_RDONLY)
        try:
            os.fsync(dir_fd)
        finally:
            os.close(dir_fd)
        return report
    except Exception:
        temp.unlink(missing_ok=True)
        raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inputs", nargs="+", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--require-clusters", type=int, default=4)
    parser.add_argument("--min-minutes-per-day", type=int, default=60)
    args = parser.parse_args()
    if args.require_clusters < 4 or args.min_minutes_per_day < 60:
        parser.error("minimums cannot be lower than 4 UTC days and 60 paired minutes/day")
    try:
        report = merge([Path(p) for p in args.inputs], Path(args.output),
                       args.require_clusters, args.min_minutes_per_day)
    except (MergeError, sqlite3.Error, OSError, ValueError) as exc:
        print(json.dumps({"status": "failed", "error": str(exc)}, indent=2), file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
