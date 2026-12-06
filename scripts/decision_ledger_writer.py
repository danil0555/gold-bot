#!/usr/bin/env python3
"""Research-only append-only SQLite writer for Decision Ledger event envelopes.

This module is deliberately disconnected from main.py, the production database,
exchange APIs and Telegram delivery. It stores only caller-supplied event data.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import sqlite3
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

SCHEMA_VERSION = 1
EVENT_TYPES = {
    "candidate_evaluated", "candidate_accepted", "candidate_rejected",
    "candidate_skipped", "candidate_error", "candidate_cancelled",
    "candidate_not_saved", "signal_persisted", "signal_delivery_result",
    "scan_finished",
}
REQUIRED = {
    "event_id", "schema_version", "scan_id", "event_type", "event_time_utc",
    "producer_version", "producer_code_sha", "sequence",
}


class LedgerError(Exception):
    """Base class for typed ledger failures."""


class LedgerSchemaError(LedgerError):
    """The database is malformed or has an unsupported schema."""


class LedgerValidationError(LedgerError):
    """An event batch is invalid and was not committed."""


class LedgerAppendConflict(LedgerError):
    """An append violates an immutable identity or sequence constraint."""


class LedgerExportError(LedgerError):
    """An export failed without replacing an existing artifact."""


def _utc(value: Any) -> bool:
    if not isinstance(value, str) or not value.strip():
        return False
    try:
        parsed = datetime.fromisoformat(
            value.strip()[:-1] + "+00:00" if value.strip().endswith("Z") else value.strip()
        )
    except ValueError:
        return False
    return parsed.tzinfo is not None and parsed.utcoffset() == timezone.utc.utcoffset(parsed)


def _assert_json_value(value: Any, path: str = "event") -> None:
    if value is None or isinstance(value, (str, bool, int)):
        return
    if isinstance(value, float):
        if not math.isfinite(value):
            raise LedgerValidationError(f"{path} contains a non-finite number")
        return
    if isinstance(value, list):
        for index, item in enumerate(value):
            _assert_json_value(item, f"{path}[{index}]")
        return
    if isinstance(value, dict):
        for key, item in value.items():
            if not isinstance(key, str):
                raise LedgerValidationError(f"{path} contains a non-string object key")
            _assert_json_value(item, f"{path}.{key}")
        return
    raise LedgerValidationError(f"{path} contains a non-JSON value: {type(value).__name__}")


def _canonical_json(value: dict[str, Any]) -> str:
    _assert_json_value(value)
    try:
        return json.dumps(
            value, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
            allow_nan=False,
        )
    except (TypeError, ValueError) as exc:
        raise LedgerValidationError(f"event is not finite canonical JSON: {exc}") from exc


def _validate_envelope(event: Any, index: int) -> tuple[str, str | None, int, str]:
    if not isinstance(event, dict):
        raise LedgerValidationError(f"event[{index}] must be an object")
    missing = sorted(REQUIRED - event.keys())
    if missing:
        raise LedgerValidationError(f"event[{index}] missing fields: {', '.join(missing)}")
    if not isinstance(event["event_id"], str) or not event["event_id"].strip():
        raise LedgerValidationError(f"event[{index}] event_id must be non-empty text")
    if (isinstance(event["schema_version"], bool)
            or not isinstance(event["schema_version"], int)
            or event["schema_version"] != SCHEMA_VERSION):
        raise LedgerValidationError(f"event[{index}] unsupported schema_version")
    if not isinstance(event["scan_id"], str) or not event["scan_id"].strip():
        raise LedgerValidationError(f"event[{index}] scan_id must be non-empty text")
    kind = event["event_type"]
    if not isinstance(kind, str) or kind not in EVENT_TYPES:
        raise LedgerValidationError(f"event[{index}] unknown event_type")
    if not _utc(event["event_time_utc"]):
        raise LedgerValidationError(f"event[{index}] event_time_utc must be explicit UTC")
    if not isinstance(event["producer_version"], str) or not event["producer_version"]:
        raise LedgerValidationError(f"event[{index}] producer_version is required")
    if not isinstance(event["producer_code_sha"], str) or len(event["producer_code_sha"]) < 7:
        raise LedgerValidationError(f"event[{index}] producer_code_sha is invalid")
    seq = event["sequence"]
    if isinstance(seq, bool) or not isinstance(seq, int) or seq < 0:
        raise LedgerValidationError(f"event[{index}] sequence must be a non-negative integer")
    decision = event.get("decision_id")
    if kind == "scan_finished":
        if decision is not None:
            raise LedgerValidationError(f"event[{index}] scan_finished must have null decision_id")
    elif not isinstance(decision, str) or not decision.strip():
        raise LedgerValidationError(f"event[{index}] decision_id is required")
    _canonical_json(event)
    return event["scan_id"], decision, seq, kind


class DecisionLedger:
    def __init__(self, path: Path, connection: sqlite3.Connection):
        self.path = path
        self._db = connection
        self._closed = False

    @classmethod
    def open(cls, path: str | os.PathLike[str], expected_schema_version: int = SCHEMA_VERSION) -> "DecisionLedger":
        if expected_schema_version != SCHEMA_VERSION:
            raise LedgerSchemaError(f"unsupported requested schema version: {expected_schema_version}")
        db_path = Path(path).expanduser().resolve()
        if db_path.exists() and not db_path.is_file():
            raise LedgerSchemaError("ledger path exists but is not a regular file")
        existed = db_path.exists()
        if not db_path.parent.is_dir():
            raise LedgerSchemaError("ledger parent directory must already exist")
        try:
            connection = sqlite3.connect(str(db_path), timeout=2.0, isolation_level=None)
            connection.row_factory = sqlite3.Row
            connection.execute("PRAGMA busy_timeout=2000")
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA recursive_triggers=ON")
            if connection.execute("PRAGMA recursive_triggers").fetchone()[0] != 1:
                raise LedgerSchemaError("SQLite recursive_triggers could not be enabled")
            if existed:
                # Inspect first: changing journal mode rewrites SQLite header bytes.
                # An unknown/malformed existing database must remain untouched.
                quick = connection.execute("PRAGMA quick_check").fetchone()[0]
                if quick != "ok":
                    raise LedgerSchemaError(f"existing database failed quick_check: {quick}")
                version = connection.execute("PRAGMA user_version").fetchone()[0]
                if version != SCHEMA_VERSION:
                    raise LedgerSchemaError(
                        f"existing database schema version {version}; expected {SCHEMA_VERSION}"
                    )
                cls._verify_schema(connection)
            mode = connection.execute("PRAGMA journal_mode=WAL").fetchone()[0]
            if str(mode).lower() != "wal":
                raise LedgerSchemaError("SQLite WAL mode is unavailable")
            connection.execute("PRAGMA synchronous=FULL")
            if not existed:
                cls._initialize_schema(connection)
            return cls(db_path, connection)
        except Exception:
            try:
                connection.close()
            except (UnboundLocalError, Exception):
                pass
            if not existed:
                for candidate in (db_path, Path(str(db_path) + "-wal"), Path(str(db_path) + "-shm")):
                    try:
                        candidate.unlink(missing_ok=True)
                    except OSError:
                        pass
            raise

    @staticmethod
    def _initialize_schema(db: sqlite3.Connection) -> None:
        db.execute("BEGIN IMMEDIATE")
        try:
            statements = [
                "CREATE TABLE ledger_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
                """CREATE TABLE ledger_events (
                    event_id TEXT PRIMARY KEY, scan_id TEXT NOT NULL, decision_id TEXT NULL,
                    sequence INTEGER NOT NULL CHECK(sequence >= 0), event_type TEXT NOT NULL,
                    event_time_utc TEXT NOT NULL, producer_version TEXT NOT NULL,
                    producer_code_sha TEXT NOT NULL, payload_json TEXT NOT NULL,
                    payload_sha256 TEXT NOT NULL, inserted_at_utc TEXT NOT NULL
                )""",
                "CREATE INDEX ledger_events_scan_time ON ledger_events(scan_id, event_time_utc)",
                "CREATE INDEX ledger_events_decision_sequence ON ledger_events(decision_id, sequence)",
                "CREATE INDEX ledger_events_type_time ON ledger_events(event_type, event_time_utc)",
                """CREATE UNIQUE INDEX ledger_events_decision_seq_unique
                   ON ledger_events(decision_id, sequence) WHERE decision_id IS NOT NULL""",
                """CREATE UNIQUE INDEX ledger_events_scan_seq_unique
                   ON ledger_events(scan_id, event_type, sequence) WHERE decision_id IS NULL""",
                """CREATE TRIGGER ledger_events_no_update BEFORE UPDATE ON ledger_events
                   BEGIN SELECT RAISE(ABORT, 'ledger_events is append-only'); END""",
                """CREATE TRIGGER ledger_events_no_delete BEFORE DELETE ON ledger_events
                   BEGIN SELECT RAISE(ABORT, 'ledger_events is append-only'); END""",
            ]
            for statement in statements:
                db.execute(statement)
            db.execute("INSERT INTO ledger_meta(key,value) VALUES(?,?)",
                       ("created_at_utc", datetime.now(timezone.utc).isoformat()))
            db.execute("INSERT INTO ledger_meta(key,value) VALUES(?,?)",
                       ("schema_version", str(SCHEMA_VERSION)))
            db.execute(f"PRAGMA user_version={SCHEMA_VERSION}")
            db.execute("COMMIT")
        except Exception:
            db.execute("ROLLBACK")
            raise

    @staticmethod
    def _verify_schema(db: sqlite3.Connection) -> None:
        # Names alone are not a schema contract: a malicious or accidental
        # replacement can preserve an object name while weakening its behavior.
        # Compare normalized stored DDL for every object created by v1.
        expected = {
            ("table", "ledger_meta"): (
                "CREATE TABLE ledger_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
            ),
            ("table", "ledger_events"): (
                """CREATE TABLE ledger_events (
                    event_id TEXT PRIMARY KEY, scan_id TEXT NOT NULL, decision_id TEXT NULL,
                    sequence INTEGER NOT NULL CHECK(sequence >= 0), event_type TEXT NOT NULL,
                    event_time_utc TEXT NOT NULL, producer_version TEXT NOT NULL,
                    producer_code_sha TEXT NOT NULL, payload_json TEXT NOT NULL,
                    payload_sha256 TEXT NOT NULL, inserted_at_utc TEXT NOT NULL
                )"""
            ),
            ("index", "ledger_events_scan_time"):
                "CREATE INDEX ledger_events_scan_time ON ledger_events(scan_id, event_time_utc)",
            ("index", "ledger_events_decision_sequence"):
                "CREATE INDEX ledger_events_decision_sequence ON ledger_events(decision_id, sequence)",
            ("index", "ledger_events_type_time"):
                "CREATE INDEX ledger_events_type_time ON ledger_events(event_type, event_time_utc)",
            ("index", "ledger_events_decision_seq_unique"): (
                "CREATE UNIQUE INDEX ledger_events_decision_seq_unique "
                "ON ledger_events(decision_id, sequence) WHERE decision_id IS NOT NULL"
            ),
            ("index", "ledger_events_scan_seq_unique"): (
                "CREATE UNIQUE INDEX ledger_events_scan_seq_unique "
                "ON ledger_events(scan_id, event_type, sequence) WHERE decision_id IS NULL"
            ),
            ("trigger", "ledger_events_no_update"): (
                "CREATE TRIGGER ledger_events_no_update BEFORE UPDATE ON ledger_events "
                "BEGIN SELECT RAISE(ABORT, 'ledger_events is append-only'); END"
            ),
            ("trigger", "ledger_events_no_delete"): (
                "CREATE TRIGGER ledger_events_no_delete BEFORE DELETE ON ledger_events "
                "BEGIN SELECT RAISE(ABORT, 'ledger_events is append-only'); END"
            ),
        }

        rows = db.execute(
            "SELECT type, name, sql FROM sqlite_master "
            "WHERE name NOT LIKE 'sqlite_%' AND sql IS NOT NULL"
        ).fetchall()
        actual = {(row["type"], row["name"]): row["sql"] for row in rows}
        missing = sorted(set(expected) - set(actual))
        extra = sorted(set(actual) - set(expected))
        if missing or extra:
            details = []
            if missing:
                details.append("missing: " + ", ".join(f"{kind}.{name}" for kind, name in missing))
            if extra:
                details.append("unexpected: " + ", ".join(f"{kind}.{name}" for kind, name in extra))
            raise LedgerSchemaError("existing ledger schema object set differs from v1 contract (" + "; ".join(details) + ")")

        def normalize(sql: str) -> str:
            return "".join(sql.lower().split()).rstrip(";")

        mismatched = [
            f"{kind}.{name}" for (kind, name), ddl in expected.items()
            if normalize(actual[(kind, name)]) != normalize(ddl)
        ]
        if mismatched:
            raise LedgerSchemaError(
                "existing ledger schema definitions do not match v1 contract: "
                + ", ".join(mismatched)
            )

        meta = dict(db.execute("SELECT key,value FROM ledger_meta").fetchall())
        if meta.get("schema_version") != str(SCHEMA_VERSION):
            raise LedgerSchemaError("ledger_meta schema_version is missing or inconsistent")

    def _ensure_open(self) -> None:
        if self._closed:
            raise LedgerError("ledger is closed")

    def append_events(self, events: Iterable[dict[str, Any]]) -> list[str]:
        """Append atomically; exact replays of already committed event IDs are no-ops.

        Reuse the same IDs and canonical payloads after an uncertain acknowledgment.
        An ID collision with different content is a hard conflict; rows are never
        updated or replaced. Returned IDs are all durable after this call, whether
        newly inserted or verified as already committed.
        """
        self._ensure_open()
        batch = list(events)
        if not batch:
            raise LedgerValidationError("append batch must not be empty")
        normalized = []
        seen_ids: set[str] = set()
        last_batch_sequence: dict[str, int] = {}
        batch_scan_by_decision: dict[str, str] = {}
        for index, event in enumerate(batch):
            scan_id, decision_id, sequence, kind = _validate_envelope(event, index)
            event_id = event["event_id"]
            if event_id in seen_ids:
                raise LedgerAppendConflict(f"duplicate event_id inside batch: {event_id}")
            seen_ids.add(event_id)
            if decision_id is not None:
                previous_scan = batch_scan_by_decision.setdefault(decision_id, scan_id)
                if previous_scan != scan_id:
                    raise LedgerValidationError("one decision_id cannot span multiple scan_id values")
                prior = last_batch_sequence.get(decision_id)
                if prior is not None and sequence != prior + 1:
                    raise LedgerValidationError(
                        f"decision {decision_id} sequence must increase by exactly one in batch"
                    )
                last_batch_sequence[decision_id] = sequence
            canonical = _canonical_json(event)
            normalized.append((event_id, scan_id, decision_id, sequence, kind, event,
                               canonical, hashlib.sha256(canonical.encode("utf-8")).hexdigest()))
        try:
            self._db.execute("BEGIN IMMEDIATE")
            db_last: dict[str, int] = {}
            db_scan: dict[str, str] = {}
            for event_id, scan_id, decision_id, sequence, kind, event, canonical, digest in normalized:
                existing = self._db.execute(
                    """SELECT scan_id,decision_id,sequence,event_type,event_time_utc,
                              producer_version,producer_code_sha,payload_json,payload_sha256
                       FROM ledger_events WHERE event_id=?""",
                    (event_id,),
                ).fetchone()
                if existing is not None:
                    # A lost acknowledgement can cause an exact batch replay.
                    # Treat only byte-identical canonical content and matching
                    # indexed columns as already durable; never overwrite it.
                    expected_indexed = (
                        scan_id, decision_id, sequence, kind, event["event_time_utc"],
                        event["producer_version"], event["producer_code_sha"], canonical, digest,
                    )
                    stored_indexed = tuple(existing[key] for key in (
                        "scan_id", "decision_id", "sequence", "event_type", "event_time_utc",
                        "producer_version", "producer_code_sha", "payload_json", "payload_sha256",
                    ))
                    if stored_indexed != expected_indexed:
                        raise LedgerAppendConflict(
                            f"event_id already stored with different content: {event_id}"
                        )
                    continue
                if decision_id is not None:
                    if decision_id not in db_last:
                        row = self._db.execute(
                            "SELECT scan_id, MAX(sequence) AS max_sequence FROM ledger_events WHERE decision_id=?",
                            (decision_id,),
                        ).fetchone()
                        if row and row["max_sequence"] is not None:
                            db_last[decision_id] = int(row["max_sequence"])
                            db_scan[decision_id] = row["scan_id"]
                        else:
                            db_last[decision_id] = -1
                    if decision_id in db_scan and db_scan[decision_id] != scan_id:
                        raise LedgerValidationError("decision_id is already bound to another scan_id")
                    if sequence != db_last[decision_id] + 1:
                        raise LedgerValidationError(
                            f"decision {decision_id} expected sequence {db_last[decision_id] + 1}, got {sequence}"
                        )
                    db_last[decision_id] = sequence
                inserted = datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")
                self._db.execute(
                    """INSERT INTO ledger_events
                    (event_id,scan_id,decision_id,sequence,event_type,event_time_utc,
                     producer_version,producer_code_sha,payload_json,payload_sha256,inserted_at_utc)
                    VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                    (event_id, scan_id, decision_id, sequence, kind, event["event_time_utc"],
                     event["producer_version"], event["producer_code_sha"], canonical, digest, inserted),
                )
            # Reuse the canonical contract validator on each affected scan before
            # commit. Incomplete lifecycles are allowed; structurally invalid order,
            # missing point-in-time fields, or events after scan_finished are not.
            from scripts.decision_ledger_validate import validate_events
            affected_scans = sorted({row[1] for row in normalized})
            placeholders = ",".join("?" for _ in affected_scans)
            history = [
                json.loads(row["payload_json"])
                for row in self._db.execute(
                    f"SELECT payload_json FROM ledger_events WHERE scan_id IN ({placeholders}) ORDER BY rowid",
                    affected_scans,
                )
            ]
            report = validate_events(history)
            if not report["structurally_valid"]:
                details = "; ".join(report["errors"][:5])
                raise LedgerValidationError(f"batch violates Decision Ledger contract: {details}")
            self._db.execute("COMMIT")
        except (LedgerValidationError, LedgerAppendConflict):
            if self._db.in_transaction:
                self._db.execute("ROLLBACK")
            raise
        except sqlite3.IntegrityError as exc:
            if self._db.in_transaction:
                self._db.execute("ROLLBACK")
            raise LedgerAppendConflict(str(exc)) from exc
        except sqlite3.Error as exc:
            if self._db.in_transaction:
                self._db.execute("ROLLBACK")
            raise LedgerError(f"SQLite append failed: {exc}") from exc
        return [row[0] for row in normalized]

    def verify_integrity(self) -> dict[str, Any]:
        self._ensure_open()
        integrity = [row[0] for row in self._db.execute("PRAGMA integrity_check")]
        foreign_keys = [tuple(row) for row in self._db.execute("PRAGMA foreign_key_check")]
        hash_errors = []
        for row in self._db.execute(
            """SELECT event_id,scan_id,decision_id,sequence,event_type,event_time_utc,
                      producer_version,producer_code_sha,payload_json,payload_sha256
               FROM ledger_events ORDER BY rowid"""
        ):
            actual = hashlib.sha256(row["payload_json"].encode("utf-8")).hexdigest()
            try:
                payload = json.loads(row["payload_json"])
            except (TypeError, ValueError):
                payload = None
            indexed = {
                "event_id": row["event_id"], "scan_id": row["scan_id"],
                "decision_id": row["decision_id"], "sequence": row["sequence"],
                "event_type": row["event_type"], "event_time_utc": row["event_time_utc"],
                "producer_version": row["producer_version"],
                "producer_code_sha": row["producer_code_sha"],
            }
            if actual != row["payload_sha256"] or not isinstance(payload, dict) or any(
                payload.get(key) != value for key, value in indexed.items()
            ):
                hash_errors.append(row["event_id"])
        return {
            "integrity_check": integrity,
            "foreign_key_errors": foreign_keys,
            "payload_hash_errors": hash_errors,
            "ok": integrity == ["ok"] and not foreign_keys and not hash_errors,
        }

    def export_jsonl(self, output_path: str | os.PathLike[str],
                     source_paths: Iterable[str | os.PathLike[str]] = ()) -> dict[str, Any]:
        self._ensure_open()
        destination = Path(output_path).expanduser().resolve()
        protected = {
            self.path.resolve(),
            Path(str(self.path.resolve()) + "-wal"),
            Path(str(self.path.resolve()) + "-shm"),
        }
        protected.update(Path(p).expanduser().resolve() for p in source_paths)
        if destination in protected:
            raise LedgerExportError("export destination aliases the ledger or a protected source path")
        if not destination.parent.is_dir():
            raise LedgerExportError("export destination directory does not exist")
        if destination.exists():
            raise FileExistsError(f"refusing to overwrite existing export: {destination}")
        fd = None
        temp_path = None
        published = False
        warnings: list[str] = []
        try:
            fd, raw_temp = tempfile.mkstemp(
                prefix=f".{destination.name}.", suffix=".tmp", dir=str(destination.parent)
            )
            temp_path = Path(raw_temp)
            with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
                fd = None
                for row in self._db.execute("SELECT payload_json FROM ledger_events ORDER BY rowid"):
                    handle.write(row["payload_json"])
                    handle.write("\n")
                handle.flush()
                os.fsync(handle.fileno())
            from scripts.decision_ledger_validate import validate_file
            report = validate_file(temp_path)
            if not report["structurally_valid"]:
                raise LedgerExportError(
                    f"export failed structural validation: {report['error_count']} errors"
                )
            # Hard-link publication is atomic and fails rather than clobbering.
            os.link(temp_path, destination)
            published = True
            temp_path.unlink()
            temp_path = None
            try:
                dir_fd = os.open(str(destination.parent), os.O_RDONLY)
                try:
                    os.fsync(dir_fd)
                finally:
                    os.close(dir_fd)
            except OSError as exc:
                warnings.append(f"directory fsync unavailable: {exc}")
            return {
                "path": str(destination),
                "events": report["events"],
                "structurally_valid": report["structurally_valid"],
                "complete_for_research": report["complete_for_research"],
                "warnings": warnings,
            }
        except FileExistsError:
            raise
        except Exception as exc:
            if published:
                # The final artifact is already durable enough to exist; never delete it
                # merely because cleanup or a post-publication warning failed.
                raise LedgerExportError(f"export published but post-publication cleanup failed: {exc}") from exc
            raise LedgerExportError(f"export failed; destination was not published: {exc}") from exc
        finally:
            if fd is not None:
                os.close(fd)
            if temp_path is not None:
                try:
                    temp_path.unlink(missing_ok=True)
                except OSError:
                    pass

    def close(self) -> None:
        if not self._closed:
            self._db.close()
            self._closed = True

    def __enter__(self) -> "DecisionLedger":
        self._ensure_open()
        return self

    def __exit__(self, exc_type: Any, exc: Any, traceback: Any) -> None:
        self.close()


def open_ledger(path: str | os.PathLike[str],
                expected_schema_version: int = SCHEMA_VERSION) -> DecisionLedger:
    return DecisionLedger.open(path, expected_schema_version)
