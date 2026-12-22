import asyncio
import hashlib
import hmac
import json
import sqlite3
import time
from urllib.parse import urlencode

from aiohttp.test_utils import TestClient, TestServer

from scripts.signal_api import create_app, validate_init_data, AuthError

BOT_TOKEN = "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi"
ORIGIN = "https://danil0555.github.io"


def signed_init_data(user_id=20, *, auth_date=None):
    values = {
        "auth_date": str(int(time.time()) if auth_date is None else int(auth_date)),
        "user": json.dumps({"id": user_id, "first_name": "Test"}, separators=(",", ":")),
        "query_id": "AAE-test",
    }
    check = "\n".join(f"{k}={v}" for k, v in sorted(values.items()))
    secret = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    values["hash"] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    return urlencode(values)


def make_db(path):
    conn = sqlite3.connect(path)
    conn.executescript("""
        CREATE TABLE users(user_id INTEGER PRIMARY KEY, is_active INTEGER DEFAULT 1);
        CREATE TABLE signals(
            id INTEGER PRIMARY KEY, created_at TEXT, updated_at TEXT, market TEXT,
            symbol TEXT, side TEXT, entry REAL, sl REAL, tp REAL, rr REAL, score INTEGER,
            reasons TEXT, status TEXT, result TEXT, strategy_version TEXT, live_price REAL,
            spread_pct REAL, price_updated_at TEXT, expires_at TEXT, entry_mode TEXT,
            entry_zone_low REAL, entry_zone_high REAL, confirmation_rule TEXT,
            quality_score REAL, market_regime TEXT, estimated_fee_pct REAL,
            estimated_slippage_pct REAL, net_rr REAL, cancel_reason TEXT
        );
        CREATE TABLE telegram_outbox(
            id INTEGER PRIMARY KEY, signal_id INTEGER, user_id INTEGER,
            status TEXT NOT NULL DEFAULT 'sent', sent_at REAL,
            UNIQUE(signal_id, user_id)
        );
        CREATE TABLE signal_events(
            id INTEGER PRIMARY KEY, signal_id INTEGER, event_type TEXT,
            old_status TEXT, new_status TEXT, price REAL, reason TEXT, created_at TEXT
        );
        INSERT INTO users(user_id,is_active) VALUES (20,1),(21,1),(22,0);
        INSERT INTO signals(id,created_at,symbol,side,entry,sl,tp,status,result,reasons,entry_mode,confirmation_rule)
          VALUES (100,'2026-12-22 10:00:00','BTC-USDT','BUY',100,98,104,'ACTIVE','TP_HIT','[\"test\"]','market',NULL),
                 (101,'2026-12-22 11:00:00','ETH-USDT','SELL',50,52,46,'CANCELLED','SL_HIT','[]','level','Вход после подтверждения продавцов на 5м.');
        INSERT INTO signals(id,created_at,symbol,side,entry,sl,tp,status,result,reasons,entry_mode,confirmation_rule)
          VALUES (102,'2026-12-22 12:00:00','SOL-USDT','BUY',100,98,104,'NEW','WIN','reason one; reason two','level','Вход после удержания зоны покупателями на 5м.'),
                 (103,'2026-12-22 12:30:00','ADA-USDT','SELL',50,52,46,'ACTIVE','WIN','pending delivery','market',NULL),
                 (104,'2026-12-22 12:40:00','DOT-USDT','BUY',10,9,12,'ACTIVE','WIN','failed delivery','market',NULL),
                 (105,'2026-12-22 12:50:00','LTC-USDT','SELL',80,82,76,'ACTIVE','WIN','inflight delivery','market',NULL),
                 (106,'2026-12-22 13:00:00','XRP-USDT','BUY',1,0.9,1.2,'ACTIVE','WIN','sent without timestamp','market',NULL);
        INSERT INTO telegram_outbox(signal_id,user_id,status,sent_at)
          VALUES (100,20,'sent',1766400000),(101,20,'sent',1766400000),
                 (100,21,'sent',1766400000),(102,20,'sent',1766400000),
                 (103,20,'pending',NULL),(104,20,'failed',NULL),
                 (105,20,'inflight',NULL),(106,20,'sent',NULL);
        INSERT INTO signal_events(signal_id,event_type,new_status,created_at)
          VALUES (100,'created','ACTIVE','2026-12-22 10:00:00');
    """)
    conn.commit()
    conn.close()


def test_init_data_hmac_and_freshness():
    signed = signed_init_data(20)
    assert validate_init_data(signed, BOT_TOKEN)["user_id"] == 20
    try:
        validate_init_data(signed.replace("first_name", "last_name"), BOT_TOKEN)
    except AuthError:
        pass
    else:
        raise AssertionError("tampered initData was accepted")
    stale = signed_init_data(20, auth_date=time.time() - 7200)
    try:
        validate_init_data(stale, BOT_TOKEN)
    except AuthError:
        pass
    else:
        raise AssertionError("stale initData was accepted")


def test_api_is_recipient_scoped_and_never_reports_legacy_result(tmp_path):
    path = tmp_path / "signals.sqlite"
    make_db(path)

    async def run():
        client = TestClient(TestServer(create_app(path, BOT_TOKEN)))
        await client.start_server()
        try:
            headers = {"Origin": ORIGIN, "X-Telegram-Init-Data": signed_init_data(20)}
            response = await client.get("/api/v1/me/signals/active", headers=headers)
            assert response.status == 200
            body = await response.json()
            assert [x["id"] for x in body["items"]] == [102, 100]
            assert body["items"][0]["reasons"] == ["reason one", "reason two"]
            # The Mini App's futures card depends on the raw side and entry-confirmation contract.
            assert body["items"][0]["side"] == "BUY"
            assert body["items"][0]["entry_mode"] == "level"
            assert body["items"][0]["confirmation_rule"] == "Вход после удержания зоны покупателями на 5м."
            assert body["items"][1]["side"] == "BUY"
            assert body["items"][1]["entry_mode"] == "market"
            assert body["items"][0]["outcome_status"] == "NOT_TRACKED"
            assert body["items"][0]["result"] is None
            assert body["items"][0]["delivered_at"] == 1766400000

            response = await client.get("/api/v1/me/signals/history", headers=headers)
            history = await response.json()
            assert [x["id"] for x in history["items"]] == [101]
            assert history["items"][0]["side"] == "SELL"
            assert history["items"][0]["entry_mode"] == "level"
            assert history["items"][0]["confirmation_rule"] == "Вход после подтверждения продавцов на 5м."

            response = await client.get("/api/v1/me/signals/101", headers=headers)
            assert response.status == 200
            assert (await response.json())["delivered_at"] == 1766400000

            # An outbox row is not a delivered signal until Telegram send is acknowledged.
            response = await client.get("/api/v1/me/signals/103", headers=headers)
            assert response.status == 404
            response = await client.get("/api/v1/me/signals/103/events", headers=headers)
            assert response.status == 404
            for undelivered_id in (104, 105, 106):
                response = await client.get(f"/api/v1/me/signals/{undelivered_id}", headers=headers)
                assert response.status == 404
            response = await client.get("/api/v1/me/signals/103/events", headers=headers)
            assert response.status == 404

            # Recipient 21 has signal 100 only; cannot enumerate recipient 20's history.
            other = {"Origin": ORIGIN, "X-Telegram-Init-Data": signed_init_data(21)}
            response = await client.get("/api/v1/me/signals/101", headers=other)
            assert response.status == 404

            response = await client.get("/api/v1/me/signals/active", headers={
                "Origin": ORIGIN, "X-Telegram-Init-Data": signed_init_data(22)
            })
            assert response.status == 403

            response = await client.get("/api/v1/me/signals/active", headers={
                "Origin": ORIGIN, "X-Telegram-Init-Data": "auth_date=1"
            })
            assert response.status == 401
        finally:
            await client.close()

    asyncio.run(run())


def test_api_rejects_foreign_origin_and_sets_no_store(tmp_path):
    path = tmp_path / "signals.sqlite"
    make_db(path)

    async def run():
        client = TestClient(TestServer(create_app(path, BOT_TOKEN)))
        await client.start_server()
        try:
            response = await client.get("/health", headers={"Origin": "https://evil.example"})
            assert response.status == 403
            response = await client.get("/health", headers={"Origin": ORIGIN})
            assert response.status == 200
            assert response.headers["Cache-Control"] == "no-store, private"
            response = await client.options("/api/v1/me/signals/active", headers={"Origin": ORIGIN})
            assert response.status == 204
        finally:
            await client.close()

    asyncio.run(run())
