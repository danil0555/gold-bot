"""Research-only SQLite primitives for durable Telegram signal delivery.

This module is deliberately not wired into main.py or the production schema.
Callers must enqueue rows in the same transaction that persists a signal.
The dispatcher is expected to claim rows, send through Telegram, then mark
success or schedule a retry. Delivery is at-least-once, not exactly-once.
"""

from __future__ import annotations

import json
import math
import re
import sqlite3
import time
import uuid
from typing import Any


OUTBOX_TABLE_SCHEMA = """
CREATE TABLE IF NOT EXISTS telegram_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    signal_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'inflight', 'sent', 'failed', 'expired')),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    created_at REAL NOT NULL,
    expires_at REAL NOT NULL,
    next_attempt_at REAL NOT NULL,
    lease_until REAL,
    lease_token TEXT,
    sent_at REAL,
    last_error TEXT,
    UNIQUE (signal_id, user_id),
    FOREIGN KEY (signal_id) REFERENCES signals(id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);
"""

OUTBOX_INDEX_SCHEMA = """
CREATE INDEX IF NOT EXISTS idx_telegram_outbox_due
    ON telegram_outbox(status, next_attempt_at, expires_at);
"""


def initialize_outbox(conn: sqlite3.Connection) -> None:
    """Create the isolated prototype table/index transactionally.

    Parent tables must exist. Separate execute() calls preserve any caller's
    open transaction; sqlite3.executescript() would commit it implicitly.
    """
    conn.execute(OUTBOX_TABLE_SCHEMA)
    conn.execute(OUTBOX_INDEX_SCHEMA)


def enqueue_delivery(
    conn: sqlite3.Connection,
    *,
    signal_id: int,
    user_id: int,
    payload: dict[str, Any],
    created_at: float | None = None,
    expires_at: float,
) -> bool:
    """Insert one stable per-recipient payload; return False for a duplicate."""
    now = time.time() if created_at is None else float(created_at)
    expiry = float(expires_at)
    if int(signal_id) <= 0 or int(user_id) <= 0:
        raise ValueError("signal_id and user_id must be positive")
    if not math.isfinite(now) or not math.isfinite(expiry) or expiry <= now:
        raise ValueError("created_at and expires_at must be finite; expiry must be later")
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    cursor = conn.execute(
        """INSERT OR IGNORE INTO telegram_outbox
           (signal_id, user_id, payload_json, status, attempts,
            created_at, expires_at, next_attempt_at)
           VALUES (?, ?, ?, 'pending', 0, ?, ?, ?)""",
        (int(signal_id), int(user_id), encoded, now, expiry, now),
    )
    return cursor.rowcount == 1


def claim_next(
    conn: sqlite3.Connection,
    *,
    now: float | None = None,
    lease_seconds: float = 30.0,
    max_attempts: int = 5,
) -> dict[str, Any] | None:
    """Atomically claim one due row; expired leases are recoverable after a crash.

    This function owns its short BEGIN IMMEDIATE transaction. Do not call it
    inside another open transaction on the same connection.
    """
    current = time.time() if now is None else float(now)
    if (not math.isfinite(current) or not math.isfinite(lease_seconds)
            or lease_seconds <= 0 or max_attempts < 1):
        raise ValueError("now must be finite; lease_seconds and max_attempts must be positive")
    token = uuid.uuid4().hex
    conn.execute("BEGIN IMMEDIATE")
    try:
        conn.execute(
            """UPDATE telegram_outbox
               SET status='expired', lease_until=NULL, lease_token=NULL, payload_json='{}'
               WHERE status IN ('pending', 'inflight') AND expires_at <= ?""",
            (current,),
        )
        conn.execute(
            """UPDATE telegram_outbox
               SET status='failed', lease_until=NULL, lease_token=NULL, payload_json='{}'
               WHERE status IN ('pending', 'inflight') AND attempts >= ?
                 AND expires_at > ?
                 AND (status='pending' OR lease_until <= ?)""",
            (int(max_attempts), current, current),
        )
        row = conn.execute(
            """SELECT id FROM telegram_outbox
               WHERE expires_at > ?
                 AND attempts < ?
                 AND ((status='pending' AND next_attempt_at <= ?)
                   OR (status='inflight' AND lease_until <= ?))
               ORDER BY next_attempt_at, id LIMIT 1""",
            (current, int(max_attempts), current, current),
        ).fetchone()
        if row is None:
            conn.commit()
            return None
        row_id = int(row[0])
        conn.execute(
            """UPDATE telegram_outbox
               SET status='inflight', attempts=attempts+1,
                   lease_until=?, lease_token=?
               WHERE id=?""",
            (current + float(lease_seconds), token, row_id),
        )
        claimed = conn.execute(
            "SELECT * FROM telegram_outbox WHERE id=?", (row_id,)
        ).fetchone()
        conn.commit()
        result = dict(claimed)
        result["payload"] = json.loads(result.pop("payload_json"))
        return result
    except Exception:
        conn.rollback()
        raise


def _safe_error(value: str) -> str:
    """Avoid persisting Telegram bot-token-shaped strings from exceptions."""
    cleaned = re.sub(r"bot\d+:[A-Za-z0-9_-]{20,}", "[REDACTED_BOT_TOKEN]", str(value))
    return cleaned[:500]


def mark_sent(
    conn: sqlite3.Connection, *, outbox_id: int, lease_token: str, sent_at: float | None = None
) -> bool:
    stamp = time.time() if sent_at is None else float(sent_at)
    if not math.isfinite(stamp):
        raise ValueError("sent_at must be finite")
    cursor = conn.execute(
        """UPDATE telegram_outbox
           SET status='sent', sent_at=?, lease_until=NULL, lease_token=NULL,
               last_error=NULL, payload_json='{}'
           WHERE id=? AND status='inflight' AND lease_token=?""",
        (stamp, int(outbox_id), str(lease_token)),
    )
    return cursor.rowcount == 1


def schedule_retry(
    conn: sqlite3.Connection,
    *,
    outbox_id: int,
    lease_token: str,
    error: str,
    now: float | None = None,
    retry_after: float | None = None,
    max_attempts: int = 5,
    base_delay: float = 2.0,
    max_delay: float = 120.0,
) -> bool:
    """Release a claim with bounded exponential backoff or terminal failure."""
    current = time.time() if now is None else float(now)
    if not math.isfinite(current):
        raise ValueError("now must be finite")
    if (retry_after is not None and not math.isfinite(float(retry_after))) or not all(
        math.isfinite(value) for value in (float(base_delay), float(max_delay))
    ):
        raise ValueError("retry policy values must be finite")
    row = conn.execute(
        """SELECT attempts, expires_at FROM telegram_outbox
           WHERE id=? AND status='inflight' AND lease_token=?""",
        (int(outbox_id), str(lease_token)),
    ).fetchone()
    if row is None:
        return False
    attempts = int(row["attempts"])
    if max_attempts < 1 or base_delay < 0 or max_delay < 0:
        raise ValueError("invalid retry policy")
    if attempts >= max_attempts:
        status, next_at = "failed", current
    else:
        delay = (
            max(0.0, float(retry_after))
            if retry_after is not None
            else min(float(max_delay), float(base_delay) * (2 ** max(0, attempts - 1)))
        )
        next_at = current + delay
        status = "expired" if next_at >= float(row["expires_at"]) else "pending"
    cursor = conn.execute(
        """UPDATE telegram_outbox
           SET status=?, next_attempt_at=?, lease_until=NULL, lease_token=NULL,
               last_error=?, payload_json=CASE WHEN ? IN ('failed', 'expired') THEN '{}' ELSE payload_json END
           WHERE id=? AND status='inflight' AND lease_token=?""",
        (status, next_at, _safe_error(error), status, int(outbox_id), str(lease_token)),
    )
    return cursor.rowcount == 1


def mark_permanent_failure(
    conn: sqlite3.Connection, *, outbox_id: int, lease_token: str, error: str
) -> bool:
    cursor = conn.execute(
        """UPDATE telegram_outbox
           SET status='failed', lease_until=NULL, lease_token=NULL,
               last_error=?, payload_json='{}'
           WHERE id=? AND status='inflight' AND lease_token=?""",
        (_safe_error(error), int(outbox_id), str(lease_token)),
    )
    return cursor.rowcount == 1



def enqueue_signal_deliveries(
    conn: sqlite3.Connection,
    *,
    signal_id: int,
    signal: dict[str, Any],
    expires_at: float,
    formatter,
    created_at: float | None = None,
) -> int:
    """Snapshot one background signal for currently eligible recipients.

    Missing legacy settings default to notifications enabled. Manual scans must
    not call this helper; the caller controls that boundary explicitly.
    """
    recipients = conn.execute(
        """SELECT u.user_id, p.balance_usdt
           FROM users AS u
           LEFT JOIN user_settings AS s ON s.user_id=u.user_id
           LEFT JOIN user_risk_profiles AS p ON p.user_id=u.user_id
           WHERE u.is_active=1 AND COALESCE(s.notifications, 1)=1
           ORDER BY u.user_id"""
    ).fetchall()
    queued = 0
    for recipient in recipients:
        payload = {"text": formatter(signal, recipient["balance_usdt"])}
        if enqueue_delivery(
            conn,
            signal_id=signal_id,
            user_id=int(recipient["user_id"]),
            payload=payload,
            created_at=created_at,
            expires_at=expires_at,
        ):
            queued += 1
    return queued
