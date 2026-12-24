#!/usr/bin/env python3
"""Read-only schema inventory for the dedicated GOLD research D1 database.

Uses only the D1 /query endpoint with a fixed SELECT against sqlite_master.
Never calls the export, import, raw, migration, or database-management APIs.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

DATABASE_ID = "8f2c116c-6342-4e90-b34f-70d162207d00"
SQL = (
    "SELECT name, type, sql FROM sqlite_master "
    "WHERE type='table' AND name NOT LIKE 'sqlite_%' "
    "ORDER BY name"
)


def run_audit(account_id: str, database_id: str, token: str) -> dict:
    if not re.fullmatch(r"[0-9a-fA-F]{32}", account_id):
        raise ValueError("invalid Cloudflare account ID")
    if not re.fullmatch(r"[0-9a-fA-F-]{36}", database_id):
        raise ValueError("invalid D1 database ID")
    if not token:
        raise ValueError("missing D1 read token")

    url = (
        "https://api.cloudflare.com/client/v4/accounts/"
        f"{account_id}/d1/database/{database_id}/query"
    )
    body = json.dumps({"sql": SQL}).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        # Do not print request headers or token-bearing objects.
        detail = "Cloudflare D1 query rejected"
        try:
            error_payload = json.loads(exc.read().decode("utf-8"))
            messages = [str(x.get("message", "")) for x in error_payload.get("errors", [])]
            if messages:
                detail += ": " + "; ".join(messages)[:500]
        except Exception:
            pass
        raise RuntimeError(f"{detail} (HTTP {exc.code})") from None

    if payload.get("success") is not True:
        raise RuntimeError("Cloudflare D1 query returned success=false")
    results = payload.get("result")
    if not isinstance(results, list) or len(results) != 1:
        raise RuntimeError("unexpected D1 query response shape")
    result = results[0]
    if result.get("success") is not True:
        raise RuntimeError("D1 SQL query did not succeed")
    meta = result.get("meta") or {}
    rows_written = int(meta.get("rows_written") or 0)
    if rows_written != 0:
        raise RuntimeError("read-only schema audit unexpectedly reports written rows")

    rows = result.get("results")
    if not isinstance(rows, list):
        raise RuntimeError("D1 schema result rows are missing")
    tables = []
    for row in rows:
        name = str(row.get("name", ""))
        if not name or not re.fullmatch(r"[A-Za-z0-9_]+", name):
            raise RuntimeError("unexpected table identifier in schema response")
        tables.append({
            "name": name,
            "type": str(row.get("type", "")),
            "sql": str(row.get("sql") or "")[:12000],
        })
    return {
        "status": "success",
        "database_id": database_id,
        "query_kind": "fixed_select_sqlite_master",
        "sql": SQL,
        "meta": {
            "rows_read": int(meta.get("rows_read") or 0),
            "rows_written": rows_written,
            "duration_ms": meta.get("duration"),
            "served_by_region": meta.get("served_by_region"),
        },
        "table_count": len(tables),
        "tables": tables,
        "safety": {
            "only_fixed_select": True,
            "write_permission_requested": False,
            "remote_migrations_applied": False,
            "production_or_worker_deploy": False,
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
    Path(args.output).write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
