"""Regression tests for the source database preflight before migration backups."""

import os
import sqlite3
from contextlib import contextmanager

import pytest

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")
os.environ.setdefault("DB_PATH", "/tmp/trading_bot_db_backup_guard_test.db")
os.environ.setdefault("BACKUP_DIR", "/tmp/trading_bot_db_backup_guard_backups")

import main


def test_backup_preflight_rejects_source_foreign_key_violation(tmp_path, monkeypatch):
    db_path = tmp_path / "source.sqlite3"
    backup_dir = tmp_path / "backups"
    with sqlite3.connect(db_path) as con:
        con.execute("PRAGMA foreign_keys = OFF")
        con.execute("CREATE TABLE parent (id INTEGER PRIMARY KEY)")
        con.execute(
            "CREATE TABLE child (parent_id INTEGER REFERENCES parent(id))"
        )
        con.execute("INSERT INTO child(parent_id) VALUES (999)")

    monkeypatch.setattr(main, "DB_PATH", db_path)
    monkeypatch.setattr(main, "BACKUP_DIR", backup_dir)

    assert main.backup_and_verify_db() is None
    assert not list(backup_dir.glob("*.db")) if backup_dir.exists() else True


def test_backup_preflight_rejects_non_ok_integrity_result(tmp_path, monkeypatch):
    db_path = tmp_path / "source.sqlite3"
    db_path.write_bytes(b"placeholder")
    backup_dir = tmp_path / "backups"

    class FakeCursor:
        def fetchall(self):
            return [("database disk image is malformed",)]

    class FakeConnection:
        def execute(self, statement):
            assert statement == "PRAGMA integrity_check"
            return FakeCursor()

    @contextmanager
    def fake_db():
        yield FakeConnection()

    monkeypatch.setattr(main, "DB_PATH", db_path)
    monkeypatch.setattr(main, "BACKUP_DIR", backup_dir)
    monkeypatch.setattr(main, "db", fake_db)

    assert main.backup_and_verify_db() is None
    assert not backup_dir.exists()


def test_backup_preflight_accepts_clean_source_and_creates_verified_backup(
    tmp_path, monkeypatch
):
    db_path = tmp_path / "source.sqlite3"
    backup_dir = tmp_path / "backups"
    with sqlite3.connect(db_path) as con:
        con.execute("CREATE TABLE sample (value TEXT)")
        con.execute("INSERT INTO sample VALUES ('preserve me')")

    monkeypatch.setattr(main, "DB_PATH", db_path)
    monkeypatch.setattr(main, "BACKUP_DIR", backup_dir)
    backup_dir.mkdir(parents=True, exist_ok=True)

    backup = main.backup_and_verify_db()

    assert backup is not None
    with sqlite3.connect(backup) as con:
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert con.execute("SELECT value FROM sample").fetchone()[0] == "preserve me"
