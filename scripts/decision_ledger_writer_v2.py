#!/usr/bin/env python3
"""Research-only, append-only SQLite sidecar writer for Decision Ledger v2.

This module is intentionally disconnected from main.py, the production database,
BingX, Telegram and order execution. It accepts caller-supplied v2 event records.
"""
from __future__ import annotations

import copy
import hashlib
import json
import math
import os
import sqlite3
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

from scripts.decision_ledger_validate_v2 import validate_events_v2

SCHEMA_VERSION = 2
CONTRACT_ID = "decision-ledger-v2-embedded-manifest"
SCAN_EVENTS = {"scan_started", "scan_finished", "scan_aborted"}
REQUIRED_ENVELOPE = {
    "event_id", "schema_version", "scan_id", "event_type", "event_time_utc",
    "producer_version", "producer_code_sha", "sequence",
}


class LedgerError(Exception):
    """Base class for typed v2 ledger failures."""


class LedgerSchemaError(LedgerError):
    """The database is malformed or has an unsupported schema."""


class LedgerValidationError(LedgerError):
    """An event batch is invalid and was not committed."""


class LedgerAppendConflict(LedgerError):
    """An immutable event identity or sequence conflicts with stored data."""


class LedgerExportError(LedgerError):
    """An export failed without leaving a partial published artifact."""


def _utc(value: Any) -> bool:
    if not isinstance(value, str) or not value.strip():
        return False
    raw = value.strip()
    try:
        parsed = datetime.fromisoformat(raw[:-1] + "+00:00" if raw.endswith("Z") else raw)
    except ValueError:
        return False
    return parsed.tzinfo is not None and parsed.utcoffset() == timezone.utc.utcoffset(parsed)


def _assert_json(value: Any, path: str = "event") -> None:
    if value is None or isinstance(value, (str, bool, int)):
        return
    if isinstance(value, float):
        if not math.isfinite(value):
            raise LedgerValidationError(f"{path} contains NaN or Infinity")
        return
    if isinstance(value, list):
        for index, item in enumerate(value):
            _assert_json(item, f"{path}[{index}]")
        return
    if isinstance(value, dict):
        for key, item in value.items():
            if not isinstance(key, str):
                raise LedgerValidationError(f"{path} contains a non-string object key")
            _assert_json(item, f"{path}.{key}")
        return
    raise LedgerValidationError(f"{path} contains a non-JSON value: {type(value).__name__}")


def _canonical(event: dict[str, Any]) -> str:
    _assert_json(event)
    try:
        return json.dumps(
            event, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
            allow_nan=False,
        )
    except (TypeError, ValueError) as exc:
        raise LedgerValidationError(f"event is not canonical JSON: {exc}") from exc


def _check_envelope(event: Any, index: int) -> tuple[str, str | None, str | None, int, str]:
    if not isinstance(event, dict):
        raise LedgerValidationError(f"event[{index}] must be an object")
    missing = sorted(REQUIRED_ENVELOPE - event.keys())
    if missing:
        raise LedgerValidationError(f"event[{index}] missing envelope fields: {', '.join(missing)}")
    if not isinstance(event["event_id"], str) or not event["event_id"].strip():
        raise LedgerValidationError(f"event[{index}] event_id must be non-empty text")
    if type(event["schema_version"]) is not int or event["schema_version"] != SCHEMA_VERSION:
        raise LedgerValidationError(f"event[{index}] schema_version must be the integer 2")
    if not isinstance(event["scan_id"], str) or not event["scan_id"].strip():
        raise LedgerValidationError(f"event[{index}] scan_id must be non-empty text")
    kind = event["event_type"]
    if not isinstance(kind, str):
        raise LedgerValidationError(f"event[{index}] event_type must be text")
    if not _utc(event["event_time_utc"]):
        raise LedgerValidationError(f"event[{index}] event_time_utc must be explicit UTC")
    if not isinstance(event["producer_version"], str) or not event["producer_version"].strip():
        raise LedgerValidationError(f"event[{index}] producer_version is required")
    if not isinstance(event["producer_code_sha"], str) or not event["producer_code_sha"].strip():
        raise LedgerValidationError(f"event[{index}] producer_code_sha is required")
    sequence = event["sequence"]
    if isinstance(sequence, bool) or not isinstance(sequence, int) or sequence < 0:
        raise LedgerValidationError(f"event[{index}] sequence must be a non-negative integer")
    decision_id = event.get("decision_id")
    work_item_id = event.get("work_item_id")
    if kind in SCAN_EVENTS:
        if decision_id is not None or work_item_id is not None:
            raise LedgerValidationError(f"event[{index}] scan lifecycle event cannot have decision/work item IDs")
    else:
        if not isinstance(decision_id, str) or not decision_id.strip():
            raise LedgerValidationError(f"event[{index}] decision_id is required")
        if not isinstance(work_item_id, str) or not work_item_id.strip():
            raise LedgerValidationError(f"event[{index}] work_item_id is required")
    _canonical(event)
    return event["scan_id"], work_item_id, decision_id, sequence, kind


class DecisionLedgerV2:
    """Synchronous SQLite v2 writer. A successful append acknowledges durable commit."""

    def __init__(self, path: Path, connection: sqlite3.Connection):
        self.path = path
        self._db = connection
        self._closed = False

    @classmethod
    def open(cls, path: str | os.PathLike[str], timeout: float = 5.0) -> "DecisionLedgerV2":
        db_path = Path(path).expanduser().resolve()
        if db_path.exists() and not db_path.is_file():
            raise LedgerSchemaError("ledger path exists but is not a regular file")
        if not db_path.parent.is_dir():
            raise LedgerSchemaError("ledger parent directory must already exist")
        existed = db_path.exists()
        empty_existing = existed and db_path.stat().st_size == 0
        connection: sqlite3.Connection | None = None
        try:
            connection = sqlite3.connect(str(db_path), timeout=timeout, isolation_level=None)
            connection.row_factory = sqlite3.Row
            connection.execute(f"PRAGMA busy_timeout={max(1, int(timeout * 1000))}")
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA recursive_triggers=ON")
            if connection.execute("PRAGMA recursive_triggers").fetchone()[0] != 1:
                raise LedgerSchemaError("SQLite recursive_triggers could not be enabled")

            if existed and not empty_existing:
                # Read-only checks precede WAL or any schema/journal mutation.
                quick = connection.execute("PRAGMA quick_check").fetchone()[0]
                if quick != "ok":
                    raise LedgerSchemaError(f"existing database failed quick_check: {quick}")
                version = connection.execute("PRAGMA user_version").fetchone()[0]
                if version != SCHEMA_VERSION:
                    raise LedgerSchemaError(
                        f"existing database user_version={version}; v2 requires {SCHEMA_VERSION}"
                    )
                cls._verify_schema(connection)

            mode = connection.execute("PRAGMA journal_mode=WAL").fetchone()[0]
            if str(mode).lower() != "wal":
                raise LedgerSchemaError("SQLite WAL mode is unavailable")
            connection.execute("PRAGMA synchronous=FULL")
            if not existed or empty_existing:
                cls._initialize_schema(connection)
            return cls(db_path, connection)
        except Exception:
            if connection is not None:
                connection.close()
            if not existed:
                for candidate in (
                    db_path, Path(str(db_path) + "-wal"), Path(str(db_path) + "-shm")
                ):
                    try:
                        candidate.unlink(missing_ok=True)
                    except OSError:
                        pass
            raise

    @staticmethod
    def _schema_statements() -> list[str]:
        return [
            """CREATE TABLE ledger_meta (
                key TEXT PRIMARY KEY, value TEXT NOT NULL
            )""",
            """CREATE TABLE ledger_events (
                event_id TEXT PRIMARY KEY,
                scan_id TEXT NOT NULL,
                work_item_id TEXT NULL,
                decision_id TEXT NULL,
                sequence INTEGER NOT NULL CHECK(sequence >= 0),
                event_type TEXT NOT NULL,
                event_time_utc TEXT NOT NULL,
                producer_version TEXT NOT NULL,
                producer_code_sha TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                payload_sha256 TEXT NOT NULL,
                inserted_at_utc TEXT NOT NULL
            )""",
            """CREATE UNIQUE INDEX ledger_events_scan_sequence_unique
               ON ledger_events(scan_id, sequence) WHERE work_item_id IS NULL""",
            """CREATE UNIQUE INDEX ledger_events_work_sequence_unique
               ON ledger_events(scan_id, work_item_id, sequence) WHERE work_item_id IS NOT NULL""",
            """CREATE TRIGGER ledger_events_no_update BEFORE UPDATE ON ledger_events
               BEGIN SELECT RAISE(ABORT, 'ledger_events is append-only'); END""",
            """CREATE TRIGGER ledger_events_no_delete BEFORE DELETE ON ledger_events
               BEGIN SELECT RAISE(ABORT, 'ledger_events is append-only'); END""",
            """CREATE TRIGGER ledger_meta_no_update BEFORE UPDATE ON ledger_meta
               BEGIN SELECT RAISE(ABORT, 'ledger_meta is immutable'); END""",
            """CREATE TRIGGER ledger_meta_no_delete BEFORE DELETE ON ledger_meta
               BEGIN SELECT RAISE(ABORT, 'ledger_meta is immutable'); END""",
        ]

    @classmethod
    def _initialize_schema(cls, db: sqlite3.Connection) -> None:
        db.execute("BEGIN IMMEDIATE")
        try:
            for statement in cls._schema_statements():
                db.execute(statement)
            metadata = {
                "schema_version": str(SCHEMA_VERSION),
                "contract_id": CONTRACT_ID,
                "created_at_utc": datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z"),
                "writer_version": "v2-sync-1",
            }
            db.executemany("INSERT INTO ledger_meta(key,value) VALUES(?,?)", metadata.items())
            db.execute(f"PRAGMA user_version={SCHEMA_VERSION}")
            db.execute("COMMIT")
        except Exception:
            if db.in_transaction:
                db.execute("ROLLBACK")
            raise

    @staticmethod
    def _verify_schema(db: sqlite3.Connection) -> None:
        expected = DecisionLedgerV2._schema_statements()
        expected_by_name = {}
        for statement in expected:
            tokens = statement.split()
            if tokens[:3] == ["CREATE", "UNIQUE", "INDEX"]:
                object_type, name = "index", tokens[3]
            elif tokens[:2] == ["CREATE", "INDEX"]:
                object_type, name = "index", tokens[2]
            elif tokens[:2] == ["CREATE", "TABLE"]:
                object_type, name = "table", tokens[2]
            elif tokens[:2] == ["CREATE", "TRIGGER"]:
                object_type, name = "trigger", tokens[2]
            else:
                raise LedgerSchemaError("internal v2 schema declaration is unrecognized")
            expected_by_name[(object_type, name)] = statement
        rows = db.execute(
            "SELECT type,name,sql FROM sqlite_master "
            "WHERE name NOT LIKE 'sqlite_%' AND sql IS NOT NULL"
        ).fetchall()
        actual = {(row["type"], row["name"]): row["sql"] for row in rows}
        missing = sorted(set(expected_by_name) - set(actual))
        extra = sorted(set(actual) - set(expected_by_name))
        if missing or extra:
            raise LedgerSchemaError(
                f"v2 schema object set mismatch; missing={missing}, unexpected={extra}"
            )
        normalize = lambda sql: "".join(sql.lower().split()).rstrip(";")
        mismatched = [
            key for key, ddl in expected_by_name.items()
            if normalize(actual[key]) != normalize(ddl)
        ]
        if mismatched:
            raise LedgerSchemaError(f"v2 schema DDL mismatch: {mismatched}")
        meta = dict(db.execute("SELECT key,value FROM ledger_meta").fetchall())
        if meta.get("schema_version") != "2" or meta.get("contract_id") != CONTRACT_ID:
            raise LedgerSchemaError("v2 metadata is missing or inconsistent")
        if not meta.get("created_at_utc") or not meta.get("writer_version"):
            raise LedgerSchemaError("v2 metadata is incomplete")

    def _ensure_open(self) -> None:
        if self._closed:
            raise LedgerError("ledger is closed")

    def append_events(self, events: Iterable[dict[str, Any]]) -> list[str]:
        """Atomically append events; exact committed replays are idempotent."""
        self._ensure_open()
        batch = [copy.deepcopy(event) for event in events]
        if not batch:
            raise LedgerValidationError("append batch must not be empty")
        normalized = []
        seen: set[str] = set()
        for index, event in enumerate(batch):
            scan_id, work_item_id, decision_id, sequence, kind = _check_envelope(event, index)
            event_id = event["event_id"]
            if event_id in seen:
                raise LedgerAppendConflict(f"duplicate event_id inside append batch: {event_id}")
            seen.add(event_id)
            canonical = _canonical(event)
            normalized.append({
                "event": event, "event_id": event_id, "scan_id": scan_id,
                "work_item_id": work_item_id, "decision_id": decision_id,
                "sequence": sequence, "kind": kind, "canonical": canonical,
                "digest": hashlib.sha256(canonical.encode("utf-8")).hexdigest(),
            })

        try:
            self._db.execute("BEGIN IMMEDIATE")
            new_rows = []
            for item in normalized:
                old = self._db.execute(
                    """SELECT event_id,scan_id,work_item_id,decision_id,sequence,event_type,
                              event_time_utc,producer_version,producer_code_sha,
                              payload_json,payload_sha256
                       FROM ledger_events WHERE event_id=?""",
                    (item["event_id"],),
                ).fetchone()
                if old is not None:
                    event = item["event"]
                    expected_indexed = (
                        event["event_id"], event["scan_id"], event.get("work_item_id"),
                        event.get("decision_id"), event["sequence"], event["event_type"],
                        event["event_time_utc"], event["producer_version"],
                        event["producer_code_sha"],
                    )
                    stored_indexed = tuple(old[key] for key in (
                        "event_id", "scan_id", "work_item_id", "decision_id", "sequence",
                        "event_type", "event_time_utc", "producer_version", "producer_code_sha",
                    ))
                    if (
                        old["payload_json"] != item["canonical"]
                        or old["payload_sha256"] != item["digest"]
                        or stored_indexed != expected_indexed
                    ):
                        raise LedgerAppendConflict(
                            f"event_id already exists with conflicting payload or indexed columns: {item['event_id']}"
                        )
                    continue
                new_rows.append(item)

            affected = sorted({item["scan_id"] for item in normalized})
            for item in new_rows:
                event = item["event"]
                inserted = datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")
                self._db.execute(
                    """INSERT INTO ledger_events
                    (event_id,scan_id,work_item_id,decision_id,sequence,event_type,
                     event_time_utc,producer_version,producer_code_sha,payload_json,
                     payload_sha256,inserted_at_utc)
                    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (
                        item["event_id"], item["scan_id"], item["work_item_id"],
                        item["decision_id"], item["sequence"], item["kind"],
                        event["event_time_utc"], event["producer_version"],
                        event["producer_code_sha"], item["canonical"], item["digest"], inserted,
                    ),
                )

            # Validate the full prospective history for every affected scan,
            # preserving SQLite insertion order and independent sequence spaces.
            for scan_id in affected:
                history = [
                    json.loads(row["payload_json"])
                    for row in self._db.execute(
                        "SELECT payload_json FROM ledger_events WHERE scan_id=? ORDER BY rowid",
                        (scan_id,),
                    )
                ]
                report = validate_events_v2(history)
                if not report["valid"]:
                    detail = "; ".join(report["errors"][:8])
                    raise LedgerValidationError(f"v2 validator rejected append: {detail}")
            self._db.execute("COMMIT")
        except (LedgerValidationError, LedgerAppendConflict):
            if self._db.in_transaction:
                self._db.execute("ROLLBACK")
            raise
        except sqlite3.IntegrityError as exc:
            if self._db.in_transaction:
                self._db.execute("ROLLBACK")
            raise LedgerAppendConflict(f"SQLite uniqueness/constraint conflict: {exc}") from exc
        except sqlite3.Error as exc:
            if self._db.in_transaction:
                self._db.execute("ROLLBACK")
            raise LedgerError(f"SQLite append failed: {exc}") from exc
        return [item["event_id"] for item in normalized]

    def read_events(self) -> list[dict[str, Any]]:
        self._ensure_open()
        return [
            json.loads(row["payload_json"])
            for row in self._db.execute("SELECT payload_json FROM ledger_events ORDER BY rowid")
        ]

    def verify_integrity(self) -> dict[str, Any]:
        self._ensure_open()
        integrity = [row[0] for row in self._db.execute("PRAGMA integrity_check")]
        hashes = []
        indexed = self._db.execute(
            """SELECT event_id,scan_id,work_item_id,decision_id,sequence,event_type,
                      event_time_utc,producer_version,producer_code_sha,payload_json,payload_sha256
               FROM ledger_events ORDER BY rowid"""
        ).fetchall()
        events = []
        for row in indexed:
            try:
                payload = json.loads(row["payload_json"])
                canonical = _canonical(payload) if isinstance(payload, dict) else None
            except (TypeError, ValueError, LedgerValidationError):
                payload, canonical = None, None
            digest = hashlib.sha256(row["payload_json"].encode("utf-8")).hexdigest()
            expected = {
                "event_id": row["event_id"], "scan_id": row["scan_id"],
                "work_item_id": row["work_item_id"], "decision_id": row["decision_id"],
                "sequence": row["sequence"], "event_type": row["event_type"],
                "event_time_utc": row["event_time_utc"],
                "producer_version": row["producer_version"],
                "producer_code_sha": row["producer_code_sha"],
            }
            if canonical != row["payload_json"] or digest != row["payload_sha256"] or not isinstance(payload, dict) or any(
                payload.get(key) != value for key, value in expected.items()
            ):
                hashes.append(row["event_id"])
            if isinstance(payload, dict):
                events.append(payload)
        report = validate_events_v2(events) if events else {
            "valid": False, "errors": ["ledger contains no events"], "scans": []
        }
        return {
            "integrity_check": integrity,
            "payload_errors": hashes,
            "validation": report,
            "ok": integrity == ["ok"] and not hashes and report["valid"],
        }

    def export_jsonl(self, output_path: str | os.PathLike[str]) -> dict[str, Any]:
        """Publish JSONL first and a companion manifest commit marker last.

        Consumers must require both files and verify the manifest SHA-256 before
        treating an export as committed. The two hard links are individually
        atomic, not crash-atomic as a pair; an abrupt process death between links
        can leave an orphan JSONL. Ordinary exceptions are rolled back below.
        """
        self._ensure_open()
        destination = Path(output_path).expanduser().resolve()
        manifest_path = Path(str(destination) + ".manifest.json")
        protected = {
            self.path.resolve(), Path(str(self.path.resolve()) + "-wal"),
            Path(str(self.path.resolve()) + "-shm"),
        }
        if destination in protected or manifest_path in protected:
            raise LedgerExportError("export destination aliases the ledger database")
        if not destination.parent.is_dir():
            raise LedgerExportError("export directory must already exist")
        if destination.exists() or manifest_path.exists():
            raise FileExistsError("refusing to overwrite existing JSONL or manifest")
        events = self.read_events()
        report = validate_events_v2(events)
        if not report["valid"]:
            raise LedgerExportError("refusing to export invalid v2 event history")
        if not events:
            raise LedgerExportError("refusing to export an empty ledger")

        payload = "".join(_canonical(event) + "\n" for event in events).encode("utf-8")
        digest = hashlib.sha256(payload).hexdigest()
        meta = dict(self._db.execute("SELECT key,value FROM ledger_meta").fetchall())
        manifest = {
            "schema_version": SCHEMA_VERSION,
            "contract_id": CONTRACT_ID,
            "event_count": len(events),
            "jsonl_sha256": digest,
            "source_database": str(self.path),
            "source_database_created_at_utc": meta["created_at_utc"],
            "exported_at_utc": datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z"),
            "validation": report,
        }
        manifest_bytes = (json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")
        temp_paths: list[Path] = []
        published: list[Path] = []
        try:
            for target, data in ((destination, payload), (manifest_path, manifest_bytes)):
                fd, name = tempfile.mkstemp(prefix=f".{target.name}.", suffix=".tmp", dir=str(target.parent))
                temp = Path(name)
                temp_paths.append(temp)
                with os.fdopen(fd, "wb") as handle:
                    handle.write(data)
                    handle.flush()
                    os.fsync(handle.fileno())
            # Publish the JSONL first and the manifest last as the commit marker.
            # Consumers MUST require both files and verify the manifest hash.
            # Each hard link is atomic, but process death between links can leave
            # an orphan JSONL; the exception path below only covers normal errors.
            for temp, target in zip(temp_paths, (destination, manifest_path)):
                os.link(temp, target)
                published.append(target)
            dir_fd = os.open(str(destination.parent), os.O_RDONLY)
            try:
                os.fsync(dir_fd)
            finally:
                os.close(dir_fd)
            return {
                "path": str(destination), "manifest_path": str(manifest_path),
                "event_count": len(events), "sha256": digest, "validation": report,
            }
        except FileExistsError:
            for target in reversed(published):
                try:
                    target.unlink(missing_ok=True)
                except OSError:
                    pass
            raise
        except Exception as exc:
            for target in reversed(published):
                try:
                    target.unlink(missing_ok=True)
                except OSError:
                    pass
            raise LedgerExportError(f"export failed; partial publication rolled back: {exc}") from exc
        finally:
            for temp in temp_paths:
                try:
                    temp.unlink(missing_ok=True)
                except OSError:
                    pass

    def close(self) -> None:
        if not self._closed:
            self._db.close()
            self._closed = True

    def __enter__(self) -> "DecisionLedgerV2":
        self._ensure_open()
        return self

    def __exit__(self, exc_type: Any, exc: Any, traceback: Any) -> None:
        self.close()


def open_ledger(path: str | os.PathLike[str], timeout: float = 5.0) -> DecisionLedgerV2:
    return DecisionLedgerV2.open(path, timeout=timeout)
