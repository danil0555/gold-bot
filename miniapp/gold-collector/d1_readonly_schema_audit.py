#!/usr/bin/env python3
"""Read-only inventory of the dedicated GOLD SCALPER D1 schema.

The only SQL sent is a fixed SELECT against sqlite_master. This tool does not
call D1 export/import, migrations, raw SQL, or database-management endpoints.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import sqlite3
import hashlib
import urllib.error
import urllib.request
from pathlib import Path

DATABASE_ID = "8f2c116c-6342-4e90-b34f-70d162207d00"
SQL = (
    "SELECT name, type, sql FROM sqlite_master "
    "WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
)


def compare_expected_tables(remote_tables: list[dict], migrations_dir: Path) -> dict:
    """Compare table inventory only; never execute remote DDL from the API response."""
    db = sqlite3.connect(":memory:")
    migration_files = sorted(migrations_dir.glob("[0-9][0-9][0-9][0-9]_*.sql"))
    if not migration_files:
        raise RuntimeError("local migration set is missing")
    fingerprints = []
    try:
        for path in migration_files:
            sql = path.read_text(encoding="utf-8")
            db.executescript(sql)
            fingerprints.append({
                "file": path.name,
                "sha256": hashlib.sha256(sql.encode("utf-8")).hexdigest()
            })
        expected = {
            row[0] for row in db.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            )
        }
    finally:
        db.close()
    observed = {row["name"] for row in remote_tables}
    return {
        "comparison_level": "table_inventory_only",
        "expected_table_count": len(expected),
        "observed_table_count": len(observed),
        "missing_tables": sorted(expected - observed),
        "unexpected_tables": sorted(observed - expected),
        "table_inventory_matches": expected == observed,
        "local_migrations": fingerprints,
        "limitation": "Column definitions and constraints are not compared; remote DDL is reported but never executed."
    }


def run_audit(account_id: str, database_id: str, token: str) -> dict:
    if not re.fullmatch(r"[0-9a-fA-F]{32}", account_id):
        raise ValueError("invalid Cloudflare account ID")
    if not re.fullmatch(r"[0-9a-fA-F-]{36}", database_id):
        raise ValueError("invalid D1 database ID")
    if not isinstance(token, str) or not token.strip():
        raise ValueError("missing D1 read token")

    url = (
        "https://api.cloudflare.com/client/v4/accounts/"
        f"{account_id}/d1/database/{database_id}/query"
    )
    body = json.dumps({"sql": SQL}).encode("utf-8")
    request = urllib.request.Request(
        url, data=body,
        headers={
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = "Cloudflare D1 query rejected"
        try:
            error_payload = json.loads(exc.read().decode("utf-8"))
            messages = [
                str(item.get("message", ""))
                for item in error_payload.get("errors", [])
                if isinstance(item, dict)
            ]
            if messages:
                detail += ": " + "; ".join(messages)[:400]
        except Exception:
            pass
        raise RuntimeError(f"{detail} (HTTP {exc.code})") from None
    except (TimeoutError, urllib.error.URLError) as exc:
        raise RuntimeError("Cloudflare D1 read-only query could not complete") from None
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise RuntimeError("Cloudflare D1 returned invalid JSON") from None

    if not isinstance(payload, dict) or payload.get("success") is not True:
        raise RuntimeError("Cloudflare D1 query returned success=false")
    results = payload.get("result")
    if not isinstance(results, list) or len(results) != 1 or not isinstance(results[0], dict):
        raise RuntimeError("unexpected D1 query response shape")
    result = results[0]
    if result.get("success") is not True:
        raise RuntimeError("D1 SQL query did not succeed")
    meta = result.get("meta")
    if not isinstance(meta, dict) or "rows_written" not in meta:
        raise RuntimeError("D1 omitted rows_written; read-only execution cannot be verified")
    rows_written = meta["rows_written"]
    if isinstance(rows_written, bool) or not isinstance(rows_written, (int, float)) or rows_written != 0:
        raise RuntimeError("read-only schema audit unexpectedly reports written rows")

    rows_read = meta.get("rows_read")
    if isinstance(rows_read, bool) or not isinstance(rows_read, (int, float)) or rows_read < 0:
        raise RuntimeError("D1 omitted a valid rows_read metric")
    rows = result.get("results")
    if not isinstance(rows, list):
        raise RuntimeError("D1 schema result rows are missing")

    tables = []
    seen = set()
    for row in rows:
        if not isinstance(row, dict):
            raise RuntimeError("unexpected schema row shape")
        name = row.get("name")
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_]+", name):
            raise RuntimeError("unexpected table identifier in schema response")
        if name in seen:
            raise RuntimeError("duplicate table identifier in schema response")
        seen.add(name)
        if row.get("type") != "table":
            raise RuntimeError("schema query returned a non-table object")
        ddl = row.get("sql")
        if ddl is not None and not isinstance(ddl, str):
            raise RuntimeError("unexpected table DDL type")
        tables.append({"name": name, "type": "table", "sql": (ddl or "")[:12000]})

    comparison = compare_expected_tables(
        tables, Path(__file__).resolve().parent / "migrations"
    )
    return {
        "status": "success",
        "database_id": database_id,
        "schema_comparison": comparison,
        "query_kind": "fixed_select_sqlite_master",
        "sql": SQL,
        "meta": {
            "rows_read": int(rows_read),
            "rows_written": 0,
            "duration_ms": meta.get("duration"),
            "served_by_region": meta.get("served_by_region"),
        },
        "table_count": len(tables),
        "tables": tables,
        "safety": {
            "only_fixed_select": True,
            "rows_written_verified_zero": True,
            "remote_migrations_applied": False,
            "worker_deployed": False,
            "paper_engine_activated": False,
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="d1-schema-audit.json")
    args = parser.parse_args()
    try:
        report = run_audit(
            os.environ.get("CLOUDFLARE_ACCOUNT_ID", ""),
            DATABASE_ID,
            os.environ.get("CLOUDFLARE_D1_READ_TOKEN", ""),
        )
    except Exception as exc:
        print(f"D1 read-only audit failed: {exc}", file=sys.stderr)
        return 2
    Path(args.output).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
