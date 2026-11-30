"""WebSocket reconnect boundaries must discard unclosed trade-built minutes."""

import asyncio
import json
import os
from types import SimpleNamespace

import aiohttp

import pandas as pd

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")

import main


def test_disconnect_discards_inflight_minute_but_keeps_closed_diagnostic_frames(monkeypatch):
    closed = pd.DataFrame([{
        "open_time": 60_000,
        "close_time": 119_999,
        "open": 100.0,
        "high": 101.0,
        "low": 99.0,
        "close": 100.5,
        "volume": 12.0,
    }])
    partial = {
        "open_time": 120_000,
        "open": 100.5,
        "high": 102.0,
        "low": 100.5,
        "close": 101.5,
        "volume": 3.0,
    }
    monkeypatch.setattr(main, "ws_1m_frames", {"BTC-USDT": closed})
    monkeypatch.setattr(main, "ws_current_minute", {"BTC-USDT": partial.copy()})

    discarded = main._reset_ws_connection_state()

    assert discarded == 1
    assert main.ws_current_minute == {}
    assert main.ws_1m_frames["BTC-USDT"].equals(closed)


def test_reconnected_stream_starts_with_new_partial_minute(monkeypatch):
    monkeypatch.setattr(main, "ws_current_minute", {
        "BTC-USDT": {
            "open_time": 120_000,
            "open": 100.0,
            "high": 100.0,
            "low": 100.0,
            "close": 100.0,
            "volume": 1.0,
        }
    })
    monkeypatch.setattr(main, "ws_seen_trade_ids", {"BTC-USDT": (main.deque(["old"]), {"old"})})

    main._reset_ws_connection_state()
    main._update_ws_trade("BTC-USDT", {"t": "new", "T": 180_001, "p": "101", "q": "2"})

    assert main.ws_current_minute["BTC-USDT"]["open_time"] == 180_000
    assert main.ws_current_minute["BTC-USDT"]["volume"] == 2.0
    assert "old" in main.ws_seen_trade_ids["BTC-USDT"][1]


def test_late_trade_after_newer_minute_does_not_rewrite_current_minute(monkeypatch):
    monkeypatch.setattr(main, "ws_current_minute", {
        "BTC-USDT": {
            "open_time": 180_000,
            "open": 101.0,
            "high": 101.0,
            "low": 101.0,
            "close": 101.0,
            "volume": 2.0,
        }
    })
    monkeypatch.setattr(main, "now_ms", lambda: 240_001)

    main._update_ws_trade("BTC-USDT", {"t": "late", "T": 179_999, "p": "99", "q": "4"})

    assert main.ws_current_minute["BTC-USDT"]["open_time"] == 180_000
    assert main.ws_current_minute["BTC-USDT"]["close"] == 101.0
    assert main.ws_current_minute["BTC-USDT"]["volume"] == 2.0


def test_subscription_ack_requires_matching_request_id_and_success_code():
    pending = {"req-1": "BTC-USDT@trade"}

    assert main._consume_ws_subscription_ack(
        {"id": "other", "code": 0}, pending
    ) is False
    assert pending == {"req-1": "BTC-USDT@trade"}

    assert main._consume_ws_subscription_ack(
        {"id": "req-1", "code": 0, "dataType": "BTC-USDT@trade", "msg": ""}, pending
    ) is True
    assert pending == {}


def test_subscription_ack_rejects_nonzero_code_and_wrong_channel():
    pending = {"req-1": "BTC-USDT@trade"}

    try:
        main._consume_ws_subscription_ack(
            {"id": "req-1", "code": 100400, "msg": "ILLEGAL_ARGUMENT"}, pending
        )
    except ConnectionError as exc:
        assert "100400" in str(exc)
    else:
        raise AssertionError("nonzero subscription code must fail")

    try:
        main._consume_ws_subscription_ack(
            {"id": "req-1", "code": 0, "dataType": "ETH-USDT@trade"}, pending
        )
    except ConnectionError as exc:
        assert "ETH-USDT@trade" in str(exc)
    else:
        raise AssertionError("mismatched subscription channel must fail")


class _FakeWs:
    def __init__(self, messages):
        self.messages = list(messages)
        self.sent_json = []
        self.sent_text = []

    async def send_json(self, payload):
        self.sent_json.append(payload)

    async def send_str(self, payload):
        self.sent_text.append(payload)

    async def receive(self):
        if not self.messages:
            await asyncio.sleep(1)
        return self.messages.pop(0)


def test_subscription_handshake_requires_ack_for_every_symbol():
    messages = [
        SimpleNamespace(
            type=aiohttp.WSMsgType.TEXT,
            data=json.dumps({"id": "req-btc", "code": 0, "msg": ""}),
        ),
        SimpleNamespace(
            type=aiohttp.WSMsgType.TEXT,
            data=json.dumps({"id": "req-eth", "code": 0, "msg": ""}),
        ),
    ]

    class _DeterministicWs(_FakeWs):
        async def send_json(self, payload):
            self.sent_json.append(payload)
            self.sent_json[-1]["id"] = "req-btc" if payload["dataType"].startswith("BTC") else "req-eth"

    ws = _DeterministicWs(messages)
    acknowledged = asyncio.run(
        main._await_ws_subscription_acks(ws, ["BTC-USDT", "ETH-USDT"], timeout_sec=1)
    )

    assert acknowledged == 2
    assert len(ws.sent_json) == 2


def test_subscription_handshake_fails_closed_when_one_ack_is_missing():
    ws = _FakeWs([
        SimpleNamespace(
            type=aiohttp.WSMsgType.TEXT,
            data=json.dumps({"id": "req-btc", "code": 0}),
        ),
    ])

    async def run():
        # Bind the generated request ids to deterministic test ids.
        original_send = ws.send_json

        async def send_json(payload):
            await original_send(payload)
            payload["id"] = "req-btc" if payload["dataType"].startswith("BTC") else "req-eth"
        ws.send_json = send_json
        await main._await_ws_subscription_acks(
            ws, ["BTC-USDT", "ETH-USDT"], timeout_sec=0.01
        )

    try:
        asyncio.run(run())
    except TimeoutError as exc:
        assert "ETH-USDT@trade" in str(exc)
    else:
        raise AssertionError("missing subscription acknowledgement must fail closed")
