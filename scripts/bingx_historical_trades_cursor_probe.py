#!/usr/bin/env python3
"""Bounded, public-only probe of BingX Swap historicalTrades cursor semantics.

This tool is research-only. It captures a short public WS trade sample, makes at
most three REST requests, and never writes to the production bot/database.
"""
from __future__ import annotations

import argparse
import asyncio
import gzip
import json
import time
import uuid
from collections.abc import Mapping
from typing import Any

import aiohttp

REST_URL = "https://open-api.bingx.com/openApi/swap/v1/market/historicalTrades"
WS_URL = "wss://open-api-swap.bingx.com/swap-market"
MAX_REST_REQUESTS = 3


def _trade_id(value: Any) -> str | None:
    if value is None:
        return None
    result = str(value).strip()
    if not result or not result.isdigit():
        return None
    return result


def extract_trade_rows(payload: Any) -> list[dict[str, Any]]:
    """Extract documented trade rows without coercing IDs to numeric types."""
    if not isinstance(payload, Mapping):
        raise ValueError("REST response must be a JSON object")
    code = payload.get("code")
    if code not in (0, "0", None):
        raise ValueError(f"BingX returned code={code!r}: {payload.get('msg', '')}")
    rows = payload.get("data")
    if isinstance(rows, Mapping):
        rows = rows.get("data", rows.get("trades"))
    if rows is None:
        return []
    if not isinstance(rows, list):
        raise ValueError("REST data field is not a list")
    result: list[dict[str, Any]] = []
    for row in rows:
        if isinstance(row, Mapping):
            item = dict(row)
            item["id"] = _trade_id(item.get("id"))
            if item["id"] is not None:
                result.append(item)
    return result


def classify_id_order(ids: list[str]) -> str:
    """Describe observed ordering only; never imply IDs are a guaranteed sequence."""
    values = [int(value) for value in ids]
    if len(values) < 2:
        return "insufficient_rows"
    if all(a < b for a, b in zip(values, values[1:])):
        return "strictly_increasing"
    if all(a > b for a, b in zip(values, values[1:])):
        return "strictly_decreasing"
    if all(a <= b for a, b in zip(values, values[1:])):
        return "nondecreasing_with_duplicates"
    if all(a >= b for a, b in zip(values, values[1:])):
        return "nonincreasing_with_duplicates"
    return "mixed"


def decode_ws_message(data: bytes | str) -> str:
    if isinstance(data, str):
        return data
    try:
        return gzip.decompress(data).decode("utf-8")
    except (OSError, UnicodeDecodeError):
        return data.decode("utf-8")


async def capture_ws_trades(
    session: aiohttp.ClientSession, symbol: str, duration_seconds: float
) -> list[dict[str, Any]]:
    """Capture a bounded public WS sample; no authentication or reconnect loop."""
    request_id = str(uuid.uuid4())
    channel = f"{symbol}@trade"
    trades: list[dict[str, Any]] = []
    deadline = time.monotonic() + duration_seconds
    async with session.ws_connect(WS_URL, heartbeat=None, autoping=False, max_msg_size=2**20) as ws:
        await ws.send_json({"id": request_id, "reqType": "sub", "dataType": channel})
        while time.monotonic() < deadline:
            timeout = max(0.1, min(2.0, deadline - time.monotonic()))
            try:
                message = await asyncio.wait_for(ws.receive(), timeout=timeout)
            except asyncio.TimeoutError:
                continue
            if message.type == aiohttp.WSMsgType.TEXT:
                raw = message.data
            elif message.type == aiohttp.WSMsgType.BINARY:
                raw = decode_ws_message(message.data)
            elif message.type in (aiohttp.WSMsgType.CLOSED, aiohttp.WSMsgType.CLOSE, aiohttp.WSMsgType.ERROR):
                break
            else:
                continue
            if raw == "Ping":
                await ws.send_str("Pong")
                continue
            try:
                payload = json.loads(raw)
            except (TypeError, json.JSONDecodeError):
                continue
            if not isinstance(payload, Mapping) or payload.get("dataType") != channel:
                continue
            rows = payload.get("data")
            if isinstance(rows, Mapping):
                rows = [rows]
            if not isinstance(rows, list):
                continue
            for row in rows:
                if not isinstance(row, Mapping):
                    continue
                tid = _trade_id(row.get("t"))
                if tid is not None:
                    trades.append({"t": tid, "T": row.get("T")})
    return trades


async def fetch_rest_page(
    session: aiohttp.ClientSession, symbol: str, limit: int, from_id: str | None
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {
        "symbol": symbol,
        "limit": limit,
        "timestamp": int(time.time() * 1000),
    }
    if from_id is not None:
        params["fromId"] = from_id
    async with session.get(REST_URL, params=params, timeout=aiohttp.ClientTimeout(total=12)) as response:
        response.raise_for_status()
        return extract_trade_rows(await response.json(content_type=None))


async def run_probe(symbol: str, ws_seconds: float, limit: int) -> dict[str, Any]:
    timeout = aiohttp.ClientTimeout(total=max(30, ws_seconds + 20))
    headers = {\n        "User-Agent": "gold-bot-readonly-cursor-probe/1.0",\n        "X-SOURCE-KEY": "BX-AI-SKILL",\n    }
    async with aiohttp.ClientSession(timeout=timeout, headers=headers) as session:
        ws_trades = await capture_ws_trades(session, symbol, ws_seconds)
        # Three requests maximum, with >1 second between requests to respect
        # the documented 1 request/second/IP endpoint limit.
        latest = await fetch_rest_page(session, symbol, limit, None)
        await asyncio.sleep(1.1)
        ws_cursor = ws_trades[-1]["t"] if ws_trades else None
        first_cursor = latest[0]["id"] if latest else None
        last_cursor = latest[-1]["id"] if latest else None
        second_cursor = ws_cursor or first_cursor
        second = await fetch_rest_page(session, symbol, limit, second_cursor) if second_cursor else []
        await asyncio.sleep(1.1)
        # When WS IDs exist, spend the third request on REST's first ID so
        # inclusivity is still measured independently of the WS namespace.
        third_cursor = first_cursor if ws_cursor else last_cursor
        third = await fetch_rest_page(session, symbol, limit, third_cursor) if third_cursor else []

    rest_ids = {row["id"] for row in latest}
    ws_ids = {row["t"] for row in ws_trades}
    second_ids = {row["id"] for row in second}
    third_ids = {row["id"] for row in third}
    return {
        "symbol": symbol,
        "research_only": True,
        "authenticated": False,
        "rest_request_count": 1 + bool(second_cursor) + bool(third_cursor),
        "rest_request_cap": MAX_REST_REQUESTS,
        "ws_capture_seconds": ws_seconds,
        "ws_trade_count": len(ws_trades),
        "ws_trade_ids": [row["t"] for row in ws_trades],
        "rest_latest_count": len(latest),
        "rest_latest_ids": [row["id"] for row in latest],
        "rest_latest_id_order": classify_id_order([row["id"] for row in latest]),
        "ws_rest_exact_id_overlap": sorted(ws_ids & rest_ids, key=int),
        "ws_last_id_used_as_fromId": ws_cursor,
        "ws_cursor_exact_id_returned": bool(ws_cursor and ws_cursor in second_ids),
        "first_rest_id_used_as_fromId": first_cursor,
        "first_rest_cursor_inclusive_observed": bool(
            first_cursor and first_cursor in (third_ids if ws_cursor else second_ids)
        ),
        "last_rest_id_used_as_fromId": third_cursor if not ws_cursor else None,
        "last_rest_cursor_inclusive_observed": bool(
            not ws_cursor and third_cursor and third_cursor in third_ids
        ),
        "rest_from_ws_cursor_ids": [row["id"] for row in second] if ws_cursor else None,
        "rest_from_first_cursor_ids": [row["id"] for row in (third if ws_cursor else second)],
        "rest_from_last_cursor_ids": [row["id"] for row in third] if not ws_cursor else None,
        "interpretation": (
            "One bounded observation only. Exact ID overlap supports a shared observed "
            "identifier value, but no overlap does not prove different namespaces. "
            "Cursor inclusion/order observed here is not a provider guarantee."
        ),
        "captured_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--symbol", default="BTC-USDT")
    parser.add_argument("--ws-seconds", type=float, default=12.0)
    parser.add_argument("--limit", type=int, default=10)
    parser.add_argument("--output", default="historical_trades_cursor_probe.json")
    args = parser.parse_args()
    if not args.symbol.endswith("-USDT") or args.symbol != args.symbol.upper():
        parser.error("--symbol must be an uppercase USDT-M symbol such as BTC-USDT")
    if not 5 <= args.ws_seconds <= 30:
        parser.error("--ws-seconds must be between 5 and 30")
    if not 1 <= args.limit <= 20:
        parser.error("--limit must be between 1 and 20")
    report = asyncio.run(run_probe(args.symbol, args.ws_seconds, args.limit))
    with open(args.output, "w", encoding="utf-8") as handle:
        json.dump(report, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
