import os
import sqlite3

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")
import main

from scripts.telegram_outbox import (
    claim_next,
    enqueue_delivery,
    initialize_outbox,
    mark_permanent_failure,
    mark_sent,
    schedule_retry,
    enqueue_signal_deliveries,
)


def db():
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("CREATE TABLE signals (id INTEGER PRIMARY KEY)")
    conn.execute("CREATE TABLE users (user_id INTEGER PRIMARY KEY, is_active INTEGER DEFAULT 1)")
    conn.execute("CREATE TABLE user_settings (user_id INTEGER PRIMARY KEY, notifications INTEGER DEFAULT 1)")
    conn.execute("CREATE TABLE user_risk_profiles (user_id INTEGER PRIMARY KEY, balance_usdt REAL)")
    conn.execute("INSERT INTO signals(id) VALUES (10)")
    conn.execute("INSERT INTO users(user_id) VALUES (20)")
    conn.execute("INSERT INTO user_settings(user_id, notifications) VALUES (20, 1)")
    conn.execute("INSERT INTO user_risk_profiles(user_id, balance_usdt) VALUES (20, 250.0)")
    conn.commit()
    initialize_outbox(conn)
    return conn


def add(conn, *, expires_at=1000):
    inserted = enqueue_delivery(
        conn, signal_id=10, user_id=20,
        payload={"text": "stable message", "balance": 100.0},
        created_at=100, expires_at=expires_at,
    )
    conn.commit()
    return inserted


def test_enqueue_is_idempotent_and_payload_is_snapshotted():
    conn = db()
    assert add(conn) is True
    assert add(conn) is False
    row = conn.execute("SELECT payload_json FROM telegram_outbox").fetchone()
    assert '"balance":100.0' in row[0]


def test_claim_and_mark_sent_requires_current_lease_token():
    conn = db()
    add(conn)
    item = claim_next(conn, now=101, lease_seconds=20)
    assert item["attempts"] == 1
    assert item["payload"]["text"] == "stable message"
    assert mark_sent(conn, outbox_id=item["id"], lease_token="wrong", sent_at=102) is False
    assert mark_sent(conn, outbox_id=item["id"], lease_token=item["lease_token"], sent_at=102) is True
    assert conn.execute("SELECT status FROM telegram_outbox").fetchone()[0] == "sent"
    assert conn.execute("SELECT payload_json FROM telegram_outbox").fetchone()[0] == "{}"


def test_expired_signal_is_never_claimed():
    conn = db()
    add(conn, expires_at=105)
    assert claim_next(conn, now=106) is None
    assert conn.execute("SELECT status FROM telegram_outbox").fetchone()[0] == "expired"


def test_retry_after_is_respected_and_expired_retry_is_not_requeued():
    conn = db()
    add(conn, expires_at=500)
    item = claim_next(conn, now=101)
    assert schedule_retry(conn, outbox_id=item["id"], lease_token=item["lease_token"],
                          error="429", now=102, retry_after=17)
    conn.commit()
    row = conn.execute("SELECT status, next_attempt_at FROM telegram_outbox").fetchone()
    assert row["status"] == "pending"
    assert row["next_attempt_at"] == 119
    assert claim_next(conn, now=118) is None
    assert claim_next(conn, now=119) is not None


def test_retry_becomes_terminal_when_backoff_would_outlive_signal_ttl():
    conn = db()
    add(conn, expires_at=105)
    item = claim_next(conn, now=101)
    assert schedule_retry(conn, outbox_id=item["id"], lease_token=item["lease_token"],
                          error="temporary", now=102, retry_after=10)
    conn.commit()
    assert conn.execute("SELECT status FROM telegram_outbox").fetchone()[0] == "expired"


def test_expired_lease_can_be_reclaimed_after_worker_crash():
    conn = db()
    add(conn)
    first = claim_next(conn, now=101, lease_seconds=5)
    second = claim_next(conn, now=107, lease_seconds=5)
    assert second["id"] == first["id"]
    assert second["lease_token"] != first["lease_token"]
    assert mark_sent(conn, outbox_id=first["id"], lease_token=first["lease_token"], sent_at=108) is False


def test_permanent_failure_is_terminal():
    conn = db()
    add(conn)
    item = claim_next(conn, now=101)
    assert mark_permanent_failure(conn, outbox_id=item["id"], lease_token=item["lease_token"], error="blocked")
    assert conn.execute("SELECT status FROM telegram_outbox").fetchone()[0] == "failed"
    assert conn.execute("SELECT payload_json FROM telegram_outbox").fetchone()[0] == "{}"


def test_outbox_insert_rolls_back_with_signal_transaction():
    conn = db()
    conn.execute("BEGIN")
    conn.execute("INSERT INTO signals(id) VALUES (11)")
    conn.execute("INSERT INTO users(user_id) VALUES (21)")
    assert enqueue_delivery(
        conn, signal_id=11, user_id=21, payload={"text": "atomic"},
        created_at=100, expires_at=200,
    )
    conn.execute("CREATE TABLE signal_events (id INTEGER PRIMARY KEY, signal_id INTEGER)")
    conn.execute("""CREATE TRIGGER reject_event BEFORE INSERT ON signal_events
                   BEGIN SELECT RAISE(ABORT, 'injected audit failure'); END""")
    try:
        conn.execute("INSERT INTO signal_events(signal_id) VALUES (11)")
    except sqlite3.IntegrityError:
        conn.rollback()
    assert conn.execute("SELECT COUNT(*) FROM signals WHERE id=11").fetchone()[0] == 0
    assert conn.execute("SELECT COUNT(*) FROM telegram_outbox WHERE signal_id=11").fetchone()[0] == 0


def test_error_text_redacts_bot_token_shape():
    conn = db()
    add(conn)
    item = claim_next(conn, now=101)
    token_like = "bot123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi"
    assert mark_permanent_failure(
        conn, outbox_id=item["id"], lease_token=item["lease_token"], error=token_like
    )
    stored = conn.execute("SELECT last_error FROM telegram_outbox").fetchone()[0]
    assert token_like not in stored
    assert "REDACTED_BOT_TOKEN" in stored


def test_schema_creation_respects_callers_transaction():
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE signals (id INTEGER PRIMARY KEY)")
    conn.execute("CREATE TABLE users (user_id INTEGER PRIMARY KEY)")
    conn.commit()
    conn.execute("BEGIN")
    initialize_outbox(conn)
    conn.rollback()
    table = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='telegram_outbox'"
    ).fetchone()
    assert table is None


def test_crashed_worker_cannot_exceed_max_attempts_forever():
    conn = db()
    add(conn)
    first = claim_next(conn, now=101, lease_seconds=5, max_attempts=1)
    assert first["attempts"] == 1
    assert claim_next(conn, now=107, lease_seconds=5, max_attempts=1) is None
    row = conn.execute("SELECT status, payload_json FROM telegram_outbox").fetchone()
    assert row["status"] == "failed"
    assert row["payload_json"] == "{}"


def test_non_finite_timestamps_and_leases_are_rejected():
    import math
    import pytest

    conn = db()
    with pytest.raises(ValueError):
        enqueue_delivery(conn, signal_id=10, user_id=20, payload={},
                         created_at=100, expires_at=math.inf)
    with pytest.raises(ValueError):
        claim_next(conn, now=101, lease_seconds=math.inf)
    with pytest.raises(ValueError):
        claim_next(conn, now=math.nan)


def test_two_connections_cannot_claim_the_same_live_lease(tmp_path):
    path = tmp_path / "outbox.sqlite3"
    setup = sqlite3.connect(path)
    setup.row_factory = sqlite3.Row
    setup.execute("PRAGMA foreign_keys=ON")
    setup.execute("CREATE TABLE signals (id INTEGER PRIMARY KEY)")
    setup.execute("CREATE TABLE users (user_id INTEGER PRIMARY KEY)")
    setup.execute("INSERT INTO signals(id) VALUES (10)")
    setup.execute("INSERT INTO users(user_id) VALUES (20)")
    setup.commit()
    initialize_outbox(setup)
    enqueue_delivery(setup, signal_id=10, user_id=20, payload={"text": "one"},
                     created_at=100, expires_at=500)
    setup.commit()
    first_conn = sqlite3.connect(path, timeout=2)
    first_conn.row_factory = sqlite3.Row
    second_conn = sqlite3.connect(path, timeout=2)
    second_conn.row_factory = sqlite3.Row
    first = claim_next(first_conn, now=101, lease_seconds=30)
    second = claim_next(second_conn, now=102, lease_seconds=30)
    assert first is not None
    assert second is None
    first_conn.close()
    second_conn.close()
    setup.close()



def test_signal_enqueue_respects_active_and_notification_preferences_and_snapshots_balance():
    conn = db()
    conn.execute("INSERT INTO users(user_id, is_active) VALUES (21, 1)")
    conn.execute("INSERT INTO user_settings(user_id, notifications) VALUES (21, 0)")
    conn.execute("INSERT INTO user_risk_profiles(user_id, balance_usdt) VALUES (21, 900.0)")
    conn.execute("INSERT INTO users(user_id, is_active) VALUES (22, 0)")
    conn.execute("INSERT INTO user_settings(user_id, notifications) VALUES (22, 1)")
    conn.commit()

    queued = enqueue_signal_deliveries(
        conn,
        signal_id=10,
        signal={"symbol": "BTC-USDT"},
        created_at=100,
        expires_at=200,
        formatter=lambda signal, balance: f"{signal['symbol']} / {balance}",
    )
    conn.commit()

    rows = conn.execute(
        "SELECT user_id, payload_json FROM telegram_outbox ORDER BY user_id"
    ).fetchall()
    assert queued == 1
    assert len(rows) == 1
    assert rows[0]["user_id"] == 20
    assert "250.0" in rows[0]["payload_json"]



def _prepare_main_db(tmp_path, monkeypatch, *, notifications=1):
    db_path = tmp_path / "main-outbox.sqlite3"
    backup_dir = tmp_path / "backups"
    backup_dir.mkdir(exist_ok=True)
    monkeypatch.setattr(main, "DB_PATH", db_path)
    monkeypatch.setattr(main, "BACKUP_DIR", backup_dir)
    main.init_db()
    with main.db() as conn:
        conn.execute(
            "INSERT INTO users(user_id, username, created_at, is_active) VALUES (20, 'test', ?, 1)",
            (main.utc_text(),),
        )
        conn.execute(
            "INSERT INTO user_settings(user_id, notifications, strategy_version) VALUES (20, ?, 'B')",
            (notifications,),
        )
        conn.execute(
            "INSERT INTO user_risk_profiles(user_id, balance_usdt, updated_at) VALUES (20, 250.0, ?)",
            (main.utc_text(),),
        )
    return db_path


def _main_signal(setup_key):
    return {
        "market": "swap",
        "symbol": "BTC-USDT",
        "side": "BUY",
        "entry": 100.0,
        "sl": 98.0,
        "tp2": 106.0,
        "rr": 3.0,
        "score": 90,
        "reasons": ["outbox integration test"],
        "setup_key": setup_key,
        "status": "ACTIVE",
        "strategy_version": main.STRATEGY_B,
        "live_price": 100.0,
        "expires_at": main.utc_text(main.utc_now() + main.timedelta(minutes=8)),
    }


def test_main_save_signal_enqueues_enabled_recipient_in_same_transaction(tmp_path, monkeypatch):
    _prepare_main_db(tmp_path, monkeypatch, notifications=1)
    signal = _main_signal("outbox-integration-enabled")
    signal_id = main.save_signal(signal, enqueue_broadcast=True)
    assert signal_id is not None

    with main.db() as conn:
        row = conn.execute(
            "SELECT signal_id, user_id, status, payload_json FROM telegram_outbox"
        ).fetchone()
        assert row["signal_id"] == signal_id
        assert row["user_id"] == 20
        assert row["status"] == "pending"
        assert "BTC-USDT" in row["payload_json"]
        assert conn.execute(
            "SELECT COUNT(*) FROM signal_events WHERE signal_id=? AND event_type='created'",
            (signal_id,),
        ).fetchone()[0] == 1


def test_main_save_signal_does_not_enqueue_opted_out_or_manual_signals(tmp_path, monkeypatch):
    _prepare_main_db(tmp_path, monkeypatch, notifications=0)
    signal_id = main.save_signal(_main_signal("outbox-integration-optout"), enqueue_broadcast=True)
    assert signal_id is not None
    with main.db() as conn:
        assert conn.execute("SELECT COUNT(*) FROM telegram_outbox").fetchone()[0] == 0

    # A default/manual save must never create broadcast deliveries.
    with main.db() as conn:
        conn.execute("UPDATE user_settings SET notifications=1 WHERE user_id=20")
    manual_signal = _main_signal("outbox-integration-manual")
    manual_signal["symbol"] = "ETH-USDT"
    manual_signal_id = main.save_signal(manual_signal)
    assert manual_signal_id is not None
    with main.db() as conn:
        assert conn.execute(
            "SELECT COUNT(*) FROM telegram_outbox WHERE signal_id=?",
            (manual_signal_id,),
        ).fetchone()[0] == 0


def test_main_save_signal_rolls_back_outbox_when_audit_insert_fails(tmp_path, monkeypatch):
    _prepare_main_db(tmp_path, monkeypatch, notifications=1)
    with main.db() as conn:
        conn.execute("""
            CREATE TRIGGER reject_outbox_audit
            BEFORE INSERT ON signal_events
            WHEN NEW.event_type='created'
            BEGIN SELECT RAISE(ABORT, 'audit blocked'); END
        """)
    try:
        main.save_signal(_main_signal("outbox-integration-rollback"), enqueue_broadcast=True)
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("Expected audit failure")
    with main.db() as conn:
        assert conn.execute("SELECT COUNT(*) FROM signals").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM telegram_outbox").fetchone()[0] == 0
