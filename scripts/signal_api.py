"""Read-only, recipient-scoped Telegram Mini App API.

No signal writes, outcome inference, or strategy decisions are performed here.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, quote

from aiohttp import web

log = logging.getLogger("TradingBot.SignalAPI")
DEFAULT_ORIGIN = "https://danil0555.github.io"
ACTIVE_STATES = ("ACTIVE", "WAITING_LEVEL", "NEW")
SIGNAL_COLUMNS = (
    "id", "created_at", "updated_at", "market", "symbol", "side",
    "entry", "sl", "tp", "rr", "score", "reasons", "status", "result",
    "strategy_version", "live_price", "spread_pct", "price_updated_at",
    "expires_at", "entry_mode", "entry_zone_low", "entry_zone_high",
    "confirmation_rule", "quality_score", "market_regime",
    "estimated_fee_pct", "estimated_slippage_pct", "net_rr", "cancel_reason",
)


class AuthError(ValueError):
    pass


def validate_init_data(
    init_data: str, bot_token: str, *, now: float | None = None,
    max_age_seconds: int = 3600, future_skew_seconds: int = 60,
) -> dict[str, Any]:
    if not init_data or not bot_token:
        raise AuthError("missing_init_data")
    pairs = parse_qsl(init_data, keep_blank_values=True, strict_parsing=True)
    values: dict[str, str] = {}
    for key, value in pairs:
        if key in values:
            raise AuthError("duplicate_parameter")
        values[key] = value
    supplied_hash = values.pop("hash", "")
    if len(supplied_hash) != 64:
        raise AuthError("invalid_hash")
    check = "\n".join(f"{k}={v}" for k, v in sorted(values.items()))
    secret = hmac.new(b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256).digest()
    expected = hmac.new(secret, check.encode("utf-8"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, supplied_hash):
        raise AuthError("invalid_hash")
    try:
        auth_date = int(values["auth_date"])
        user = json.loads(values["user"])
        user_id = int(user["id"])
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        raise AuthError("invalid_user_data") from None
    current = time.time() if now is None else float(now)
    age = current - auth_date
    if age < -future_skew_seconds or age > max_age_seconds:
        raise AuthError("stale_auth_date")
    if user_id <= 0:
        raise AuthError("invalid_user_id")
    return {"user_id": user_id, "auth_date": auth_date, "user": user}


def _connect_readonly(db_path: str | Path) -> sqlite3.Connection:
    uri = "file:" + quote(str(Path(db_path).resolve()), safe="/") + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True, timeout=5)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA query_only=ON")
    conn.execute("PRAGMA busy_timeout=5000")
    return conn


def _signal_dict(row: sqlite3.Row) -> dict[str, Any]:
    item = dict(row)
    if item.get("reasons"):
        try:
            parsed = json.loads(item["reasons"])
            item["reasons"] = parsed if isinstance(parsed, list) else [str(parsed)]
        except (TypeError, ValueError):
            item["reasons"] = [part.strip() for part in str(item["reasons"]).split(";") if part.strip()]
    else:
        item["reasons"] = []
    # A legacy result string is not trusted as a verified TP/SL outcome.
    item["result"] = None
    item["outcome_status"] = "NOT_TRACKED"
    item["outcome_label"] = "Не отслеживается"
    return item


def create_app(
    db_path: str | Path, bot_token: str, *,
    allowed_origin: str = DEFAULT_ORIGIN, max_auth_age: int = 3600,
) -> web.Application:
    if not bot_token:
        raise ValueError("BOT_TOKEN is required for the Mini App API")
    if not allowed_origin.startswith("https://"):
        raise ValueError("allowed_origin must use HTTPS")

    @web.middleware
    async def security_headers(request: web.Request, handler):
        origin = request.headers.get("Origin", "")
        if request.method == "OPTIONS":
            if origin != allowed_origin:
                raise web.HTTPForbidden(text="origin_not_allowed")
            response = web.Response(status=204)
        else:
            if origin and origin != allowed_origin:
                raise web.HTTPForbidden(text="origin_not_allowed")
            response = await handler(request)
        if origin == allowed_origin:
            response.headers["Access-Control-Allow-Origin"] = allowed_origin
            response.headers["Vary"] = "Origin"
            response.headers["Access-Control-Allow-Methods"] = "GET, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Authorization, X-Telegram-Init-Data, Content-Type"
            response.headers["Access-Control-Max-Age"] = "300"
        response.headers["Cache-Control"] = "no-store, private"
        response.headers["Pragma"] = "no-cache"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    app = web.Application(middlewares=[security_headers], client_max_size=16 * 1024)

    def authenticated_user(request: web.Request) -> int:
        raw = request.headers.get("X-Telegram-Init-Data", "")
        auth = request.headers.get("Authorization", "")
        if not raw and auth.startswith("tma "):
            raw = auth[4:]
        try:
            identity = validate_init_data(
                raw, bot_token, max_age_seconds=max_auth_age,
            )
        except (AuthError, ValueError):
            raise web.HTTPUnauthorized(text="invalid_or_expired_init_data") from None
        with closing(_connect_readonly(db_path)) as conn:
            row = conn.execute(
                "SELECT is_active FROM users WHERE user_id=?", (identity["user_id"],)
            ).fetchone()
        if row is None or int(row["is_active"] or 0) != 1:
            raise web.HTTPForbidden(text="user_inactive_or_unknown")
        return identity["user_id"]

    async def health(_request: web.Request):
        return web.json_response({"ok": True, "service": "signal-api", "mode": "read-only"})

    async def list_signals(request: web.Request):
        user_id = authenticated_user(request)
        state = request.match_info.get("state", "active")
        if state not in {"active", "history"}:
            raise web.HTTPBadRequest(text="invalid_state")
        try:
            limit = min(50, max(1, int(request.query.get("limit", "20"))))
            before_id = int(request.query["before_id"]) if "before_id" in request.query else None
            if before_id is not None and before_id <= 0:
                raise ValueError
        except ValueError:
            raise web.HTTPBadRequest(text="invalid_pagination") from None
        if state == "active":
            where = "UPPER(COALESCE(s.status, '')) IN (?, ?, ?)"
        else:
            where = "UPPER(COALESCE(s.status, '')) NOT IN (?, ?, ?)"
        params: list[Any] = [user_id, *ACTIVE_STATES]
        if before_id is not None:
            where += " AND s.id < ?"
            params.append(before_id)
        params.append(limit + 1)
        cols = ", ".join(f"s.{name}" for name in SIGNAL_COLUMNS) + ", o.sent_at AS delivered_at"
        sql = f"""
            SELECT {cols}
            FROM signals AS s
            INNER JOIN telegram_outbox AS o
              ON o.signal_id=s.id AND o.user_id=?
                      AND o.status='sent' AND o.sent_at IS NOT NULL
            WHERE {where}
            ORDER BY s.id DESC LIMIT ?
        """
        with closing(_connect_readonly(db_path)) as conn:
            rows = conn.execute(sql, params).fetchall()
        has_more = len(rows) > limit
        rows = rows[:limit]
        items = [_signal_dict(row) for row in rows]
        return web.json_response({
            "items": items, "has_more": has_more,
            "next_before_id": items[-1]["id"] if has_more and items else None,
            "outcome_tracking": "not_implemented",
        })

    async def signal_detail(request: web.Request):
        user_id = authenticated_user(request)
        try:
            signal_id = int(request.match_info["signal_id"])
        except ValueError:
            raise web.HTTPBadRequest(text="invalid_signal_id") from None
        cols = ", ".join(f"s.{name}" for name in SIGNAL_COLUMNS) + ", o.sent_at AS delivered_at"
        with closing(_connect_readonly(db_path)) as conn:
            row = conn.execute(
                f"""SELECT {cols} FROM signals AS s
                    INNER JOIN telegram_outbox AS o
                      ON o.signal_id=s.id AND o.user_id=?
                      AND o.status='sent' AND o.sent_at IS NOT NULL
                    WHERE s.id=? LIMIT 1""",
                (user_id, signal_id),
            ).fetchone()
        if row is None:
            raise web.HTTPNotFound(text="signal_not_found")
        return web.json_response(_signal_dict(row))

    async def signal_events(request: web.Request):
        user_id = authenticated_user(request)
        try:
            signal_id = int(request.match_info["signal_id"])
        except ValueError:
            raise web.HTTPBadRequest(text="invalid_signal_id") from None
        with closing(_connect_readonly(db_path)) as conn:
            owned = conn.execute(
                """SELECT 1 FROM telegram_outbox
                   WHERE signal_id=? AND user_id=?
                     AND status='sent' AND sent_at IS NOT NULL LIMIT 1""",
                (signal_id, user_id),
            ).fetchone()
            if owned is None:
                raise web.HTTPNotFound(text="signal_not_found")
            rows = conn.execute(
                """SELECT event_type, old_status, new_status, price, reason, created_at
                   FROM signal_events WHERE signal_id=? ORDER BY id ASC LIMIT 200""",
                (signal_id,),
            ).fetchall()
        return web.json_response({"items": [dict(row) for row in rows]})

    async def options_handler(_request: web.Request):
        return web.Response(status=204)

    app.router.add_get("/health", health)
    app.router.add_route("OPTIONS", "/{tail:.*}", options_handler)
    app.router.add_get("/api/v1/me/signals/{state:active|history}", list_signals)
    app.router.add_get("/api/v1/me/signals/{signal_id:\\d+}", signal_detail)
    app.router.add_get("/api/v1/me/signals/{signal_id:\\d+}/events", signal_events)
    return app


async def start_signal_api(
    db_path: str | Path, bot_token: str, *, host: str = "0.0.0.0",
    port: int | None = None, allowed_origin: str = DEFAULT_ORIGIN,
) -> web.AppRunner:
    selected_port = port if port is not None else int(os.getenv("PORT", "8080"))
    app = create_app(db_path, bot_token, allowed_origin=allowed_origin)
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, host, selected_port)
    try:
        await site.start()
    except Exception:
        await runner.cleanup()
        raise
    log.info("Read-only Mini App API listening on %s:%s", host, selected_port)
    return runner
