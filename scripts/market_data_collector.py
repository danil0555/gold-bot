#!/usr/bin/env python3
"""Read-only BingX USDT-M live market-data recorder.

Stores minute aggregates in a separate research SQLite database. It never
loads the production bot database, requests credentials, or places orders.
"""
from __future__ import annotations

import argparse
import asyncio
import gzip
import json
import logging
import math
import os
import re
import sqlite3
import time
import uuid
from collections import deque
from datetime import datetime, timezone

import aiohttp

BASE = "https://open-api.bingx.com"
WS_URL = "wss://open-api-swap.bingx.com/swap-market"
DEPTH_LEVEL = 20
DEPTH_INTERVAL = "500ms"
REST_PAUSE = 1.05
LOG = logging.getLogger("market_data_collector")


def decode_ws_payload(payload):
    if isinstance(payload, str):
        text = payload
    else:
        raw = bytes(payload)
        if raw.startswith(b"\x1f\x8b"):
            raw = gzip.decompress(raw)
        text = raw.decode("utf-8")
    if text.strip() in ("Ping", "Pong", ""):
        return text.strip()
    return json.loads(text)


def _levels(levels):
    result = []
    for item in levels or []:
        try:
            price, qty = float(item[0]), float(item[1])
            if price > 0 and qty > 0:
                result.append((price, qty))
        except (TypeError, ValueError, IndexError):
            continue
    return result


def depth_snapshot_features(data):
    bids = _levels(data.get("bids"))
    asks = _levels(data.get("asks"))
    if not bids or not asks:
        return None
    best_bid, best_ask = bids[0][0], asks[0][0]
    if best_bid <= 0 or best_ask <= best_bid:
        return None
    mid = (best_bid + best_ask) / 2.0
    spread_bps = (best_ask-best_bid) / mid * 10_000.0
    bid5 = sum(p*q for p, q in bids[:5])
    ask5 = sum(p*q for p, q in asks[:5])
    bid20 = sum(p*q for p, q in bids[:20])
    ask20 = sum(p*q for p, q in asks[:20])
    imbalance5 = (bid5-ask5)/(bid5+ask5) if bid5+ask5 else 0.0
    imbalance20 = (bid20-ask20)/(bid20+ask20) if bid20+ask20 else 0.0
    bid_qty, ask_qty = bids[0][1], asks[0][1]
    microprice = ((best_ask*bid_qty)+(best_bid*ask_qty))/(bid_qty+ask_qty) if bid_qty+ask_qty else mid
    return {
        "mid": mid, "spread_bps": spread_bps,
        "bid5": bid5, "ask5": ask5, "bid20": bid20, "ask20": ask20,
        "imbalance5": imbalance5, "imbalance20": imbalance20,
        "microprice_offset_bps": (microprice-mid)/mid*10_000.0,
    }


class MarketMinuteAggregator:
    def __init__(self, db_path):
        os.makedirs(os.path.dirname(db_path) or ".", exist_ok=True)
        self.db = sqlite3.connect(db_path)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=NORMAL")
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS minute_features (
            symbol TEXT NOT NULL,
            minute_ts INTEGER NOT NULL,
            trades_count INTEGER NOT NULL DEFAULT 0,
            buy_trades INTEGER NOT NULL DEFAULT 0,
            sell_trades INTEGER NOT NULL DEFAULT 0,
            buy_quote_usdt REAL NOT NULL DEFAULT 0,
            sell_quote_usdt REAL NOT NULL DEFAULT 0,
            cvd_quote_usdt REAL NOT NULL DEFAULT 0,
            taker_imbalance REAL,
            avg_spread_bps REAL,
            min_spread_bps REAL,
            max_spread_bps REAL,
            avg_bid_depth5_usdt REAL,
            avg_ask_depth5_usdt REAL,
            avg_bid_depth20_usdt REAL,
            avg_ask_depth20_usdt REAL,
            avg_book_imbalance5 REAL,
            avg_book_imbalance20 REAL,
            avg_microprice_offset_bps REAL,
            depth_samples INTEGER NOT NULL DEFAULT 0,
            last_mid REAL,
            PRIMARY KEY(symbol, minute_ts)
        );
        CREATE TABLE IF NOT EXISTS minute_candles (
            symbol TEXT NOT NULL,
            minute_ts INTEGER NOT NULL,
            close_ts INTEGER NOT NULL,
            open REAL NOT NULL,
            high REAL NOT NULL,
            low REAL NOT NULL,
            close REAL NOT NULL,
            volume REAL NOT NULL,
            is_closed INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(symbol, minute_ts)
        );
        CREATE TABLE IF NOT EXISTS derivatives_snapshots (
            symbol TEXT NOT NULL,
            ts_ms INTEGER NOT NULL,
            open_interest_base REAL,
            funding_rate REAL,
            mark_price REAL,
            index_price REAL,
            next_funding_time INTEGER,
            PRIMARY KEY(symbol, ts_ms)
        );
        CREATE TABLE IF NOT EXISTS collector_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ts_ms INTEGER NOT NULL,
            event_type TEXT NOT NULL,
            detail TEXT
        );
        """)
        self.db.commit()
        self.pending = {}
        # A flushed minute is immutable: late WS events must not recreate it
        # and replace the complete aggregate with a partial one.
        self.finalized_minutes = set()
        self.late_trade_events = 0
        self.late_depth_events = 0
        self.seen_trade_ids = set()
        self.trade_id_order = deque(maxlen=50_000)
        self.kline_diagnostics_seen = set()
        # Per-run counters expose drops hidden by first-message-only diagnostics.
        self.kline_stats = {}
        self.ws_message_total = 0
        self.ws_message_counts = {}
        self.ws_reconnect_epochs = 0
        self.pending_t_only_discarded_by_epoch = {}
        # Buffer minute-aligned T-only updates until a later minute proves closure.
        self.pending_klines = {}
        self.rest_kline_requests = 0
        self.rest_kline_rows = 0
        self.rest_kline_saved = 0
        self.rest_kline_errors = 0

    def _window(self, symbol, timestamp_ms):
        minute_ts = int(timestamp_ms // 60_000 * 60_000)
        key = (symbol, minute_ts)
        if key in self.finalized_minutes:
            return minute_ts, None
        if key not in self.pending:
            self.pending[key] = {
                "trades_count": 0, "buy_trades": 0, "sell_trades": 0,
                "buy_quote": 0.0, "sell_quote": 0.0,
                "spreads": [], "bid5": [], "ask5": [], "bid20": [], "ask20": [],
                "imb5": [], "imb20": [], "micro": [], "mids": [],
            }
        return minute_ts, self.pending[key]

    def process_trade(self, trade):
        try:
            symbol = str(trade["s"]).upper()
            trade_id = str(trade.get("t", ""))
            if trade_id:
                dedupe_key = (symbol, trade_id)
                if dedupe_key in self.seen_trade_ids:
                    return
                if len(self.trade_id_order) == self.trade_id_order.maxlen:
                    expired = self.trade_id_order.popleft()
                    self.seen_trade_ids.discard(expired)
                self.trade_id_order.append(dedupe_key)
                self.seen_trade_ids.add(dedupe_key)
            timestamp = int(trade["T"])
            price, qty = float(trade["p"]), float(trade["q"])
            if price <= 0 or qty <= 0 or timestamp <= 0:
                return
            _, window = self._window(symbol, timestamp)
            if window is None:
                self.late_trade_events += 1
                return
            quote = price*qty
            window["trades_count"] += 1
            # BingX m=true means buyer is maker, so seller was the taker.
            if bool(trade.get("m", False)):
                window["sell_trades"] += 1
                window["sell_quote"] += quote
            else:
                window["buy_trades"] += 1
                window["buy_quote"] += quote
        except (KeyError, TypeError, ValueError, OverflowError):
            return

    def process_depth(self, symbol, timestamp_ms, data):
        try:
            features = depth_snapshot_features(data)
            if not features:
                return
            _, window = self._window(str(symbol).upper(), int(timestamp_ms))
            if window is None:
                self.late_depth_events += 1
                return
            for source, target in (
                ("spread_bps", "spreads"), ("bid5", "bid5"), ("ask5", "ask5"),
                ("bid20", "bid20"), ("ask20", "ask20"),
                ("imbalance5", "imb5"), ("imbalance20", "imb20"),
                ("microprice_offset_bps", "micro"), ("mid", "mids"),
            ):
                window[target].append(features[source])
        except (TypeError, ValueError, OverflowError):
            return

    def _save(self, symbol, minute_ts, w):
        buy, sell = w["buy_quote"], w["sell_quote"]
        total = buy+sell
        spreads = w["spreads"]
        def avg(key):
            values = w[key]
            return sum(values)/len(values) if values else None
        row = (
            symbol, minute_ts, w["trades_count"], w["buy_trades"], w["sell_trades"],
            buy, sell, buy-sell, (buy-sell)/total if total else None,
            avg("spreads"), min(spreads) if spreads else None, max(spreads) if spreads else None,
            avg("bid5"), avg("ask5"), avg("bid20"), avg("ask20"),
            avg("imb5"), avg("imb20"), avg("micro"), len(spreads), w["mids"][-1] if w["mids"] else None,
        )
        self.db.execute("""
            INSERT OR REPLACE INTO minute_features (
                symbol,minute_ts,trades_count,buy_trades,sell_trades,
                buy_quote_usdt,sell_quote_usdt,cvd_quote_usdt,taker_imbalance,
                avg_spread_bps,min_spread_bps,max_spread_bps,
                avg_bid_depth5_usdt,avg_ask_depth5_usdt,
                avg_bid_depth20_usdt,avg_ask_depth20_usdt,
                avg_book_imbalance5,avg_book_imbalance20,
                avg_microprice_offset_bps,depth_samples,last_mid
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        """, row)

    def flush_before(self, timestamp_ms):
        cutoff = int(timestamp_ms // 60_000 * 60_000)
        ready = [key for key in self.pending if key[1] < cutoff]
        for symbol, minute_ts in sorted(ready, key=lambda item: item[1]):
            key = (symbol, minute_ts)
            self._save(symbol, minute_ts, self.pending.pop(key))
            self.finalized_minutes.add(key)
        if ready:
            self.db.commit()

    def flush_all(self):
        # Persist only fully elapsed minutes. The active minute may be partial
        # when the collector is stopped or restarted and must not enter research.
        current_minute = int(time.time() * 1000 // 60_000 * 60_000)
        ready = [
            (symbol, minute_ts, window)
            for (symbol, minute_ts), window in self.pending.items()
            if minute_ts < current_minute
        ]
        for symbol, minute_ts, window in sorted(ready, key=lambda item: item[1]):
            self._save(symbol, minute_ts, window)
            self.finalized_minutes.add((symbol, minute_ts))
        self.pending.clear()
        # An active T-only kline without a following minute is incomplete.
        self.pending_klines.clear()
        if ready:
            self.db.commit()

    def save_candle(self, symbol, candle):
        """Persist only closed BingX 1m klines, preserving observed timestamp semantics."""
        kline = candle.get("K", candle) if isinstance(candle, dict) else {}
        try:
            close_ts = int(kline.get("T", kline.get("closeTime", 0)))
            raw_open_ts = kline.get("t", kline.get("openTime"))
            values = [float(kline[key]) for key in ("o", "h", "l", "c", "v")]
            open_price, high, low, close_price, volume = values
            if not all(map(math.isfinite, values)):
                return False
            if min(open_price, high, low, close_price) <= 0 or volume < 0:
                return False
            if high < max(open_price, low, close_price) or low > min(open_price, close_price, high):
                return False

            symbol = str(symbol).upper()
            now_ms = int(time.time() * 1000)

            # Documented shape: t is the candle open and T is its close.
            if raw_open_ts not in (None, ""):
                minute_ts = int(raw_open_ts)
                if minute_ts <= 0 or close_ts <= minute_ts:
                    return False
                if close_ts >= now_ms - 2_000:
                    return True
                self.db.execute("""
                    INSERT OR REPLACE INTO minute_candles
                    (symbol,minute_ts,close_ts,open,high,low,close,volume,is_closed)
                    VALUES (?,?,?,?,?,?,?,?,1)
                """, (symbol, minute_ts, close_ts, open_price, high, low, close_price, volume))
                self.db.commit()
                return True

            if close_ts <= 0:
                return False

            # Observed provider variant: t is absent and T is exactly minute-
            # aligned. In captured messages T matched the CURRENT bar open time,
            # not its close. Buffer updates; a later minute proves closure.
            if close_ts % 60_000 == 0:
                minute_ts = close_ts
                previous = self.pending_klines.get(symbol)
                if previous is not None:
                    previous_ts = previous["minute_ts"]
                    if minute_ts < previous_ts:
                        return False
                    if minute_ts > previous_ts:
                        previous_close_ts = previous_ts + 59_999
                        if previous_close_ts < now_ms - 2_000:
                            p = previous["values"]
                            self.db.execute("""
                                INSERT OR REPLACE INTO minute_candles
                                (symbol,minute_ts,close_ts,open,high,low,close,volume,is_closed)
                                VALUES (?,?,?,?,?,?,?,?,1)
                            """, (symbol, previous_ts, previous_close_ts,
                                  p[0], p[1], p[2], p[3], p[4]))
                            self.db.commit()
                self.pending_klines[symbol] = {"minute_ts": minute_ts, "values": values}
                return True

            # Non-aligned T is treated as an inclusive close-time variant.
            minute_ts = close_ts // 60_000 * 60_000
            if minute_ts <= 0 or close_ts <= minute_ts:
                return False
            if close_ts >= now_ms - 2_000:
                return True
            self.db.execute("""
                INSERT OR REPLACE INTO minute_candles
                (symbol,minute_ts,close_ts,open,high,low,close,volume,is_closed)
                VALUES (?,?,?,?,?,?,?,?,1)
            """, (symbol, minute_ts, close_ts, open_price, high, low, close_price, volume))
            self.db.commit()
            return True
        except (TypeError, ValueError, KeyError, OverflowError):
            return False

    def save_derivatives(self, symbol, ts_ms, open_interest=None, funding_rate=None,
                         mark_price=None, index_price=None, next_funding_time=None):
        self.db.execute("""
            INSERT OR REPLACE INTO derivatives_snapshots
            (symbol,ts_ms,open_interest_base,funding_rate,mark_price,index_price,next_funding_time)
            VALUES (?,?,?,?,?,?,?)
        """, (symbol, int(ts_ms), open_interest, funding_rate, mark_price, index_price, next_funding_time))
        self.db.commit()

    def event(self, event_type, detail=""):
        self.db.execute(
            "INSERT INTO collector_events(ts_ms,event_type,detail) VALUES(?,?,?)",
            (int(time.time()*1000), event_type, str(detail)[:1000])
        )
        self.db.commit()

    def record_ws_message(self, data_type):
        self.ws_message_total += 1
        key = str(data_type or "n/a")
        self.ws_message_counts[key] = self.ws_message_counts.get(key, 0) + 1

    def record_kline(self, symbol, candle, accepted, source="channel"):
        symbol = str(symbol or "UNKNOWN").upper()
        stats = self.kline_stats.setdefault(symbol, {
            "messages": 0, "accepted": 0, "rejected": 0,
            "explicit_open_ts": 0, "aligned_T_only": 0,
            "nonaligned_T_only": 0, "missing_T": 0,
            "fallback_messages": 0,
        })
        stats["messages"] += 1
        stats["accepted" if accepted else "rejected"] += 1
        if source == "fallback":
            stats["fallback_messages"] += 1
        obj = candle.get("K", candle) if isinstance(candle, dict) else {}
        if not isinstance(obj, dict):
            stats["missing_T"] += 1
            return
        raw_open = obj.get("t", obj.get("openTime"))
        raw_close = obj.get("T", obj.get("closeTime"))
        if raw_open not in (None, ""):
            stats["explicit_open_ts"] += 1
        elif raw_close in (None, ""):
            stats["missing_T"] += 1
        else:
            try:
                if int(raw_close) % 60_000 == 0:
                    stats["aligned_T_only"] += 1
                else:
                    stats["nonaligned_T_only"] += 1
            except (TypeError, ValueError, OverflowError):
                stats["missing_T"] += 1

    def write_diagnostics_summary(self, symbols):
        persisted = {}
        for symbol in symbols:
            count = self.db.execute(
                "SELECT count(*) FROM minute_candles WHERE symbol=? AND is_closed=1",
                (symbol,),
            ).fetchone()[0]
            persisted[symbol] = int(count)
        summary = {
            "ws_message_total": self.ws_message_total,
            "ws_message_counts_by_data_type": self.ws_message_counts,
            "ws_reconnect_epochs": self.ws_reconnect_epochs,
            "kline_by_symbol": self.kline_stats,
            "persisted_closed_candles_by_symbol": persisted,
            "pending_t_only_symbols_at_summary": sorted(self.pending_klines),
            "pending_t_only_discarded_by_epoch": self.pending_t_only_discarded_by_epoch,
            "rest_kline_requests": self.rest_kline_requests,
            "rest_kline_rows": self.rest_kline_rows,
            "rest_kline_saved": self.rest_kline_saved,
            "rest_kline_errors": self.rest_kline_errors,
        }
        # collector_events.event() intentionally truncates routine details
        # to 1,000 chars; this per-symbol summary must remain complete.
        detail = json.dumps(summary, sort_keys=True)
        self.db.execute(
            "INSERT INTO collector_events(ts_ms,event_type,detail) VALUES(?,?,?)",
            (int(time.time() * 1000), "ws_kline_diagnostics_summary", detail),
        )
        self.db.commit()
        LOG.info("WS/KLINE DIAGNOSTICS SUMMARY: %s", detail)
        return summary

    def close(self):
        self.flush_all()
        self.db.close()


class BingXRateLimitError(RuntimeError):
    """Endpoint-level BingX cooldown; callers must stop retrying until it expires."""

    def __init__(self, message, retry_after=300.0):
        super().__init__(message)
        self.retry_after = max(1.0, float(retry_after))


def _rate_limit_retry_after(message="", header=None, now_ms=None):
    """Read Retry-After or BingX's absolute-ms / relative-seconds error hint."""
    if header not in (None, ""):
        try:
            return max(1.0, float(header))
        except (TypeError, ValueError):
            pass
    text = str(message or "")
    match = re.search(r"retry after\\s+(\\d+)(?:\\s*\\(in\\s*(\\d+(?:\\.\\d+)?)s\\))?", text, re.I)
    if match:
        if match.group(2):
            return max(1.0, float(match.group(2)))
        stamp_ms = int(match.group(1))
        current_ms = int(time.time() * 1000) if now_ms is None else int(now_ms)
        return max(1.0, (stamp_ms - current_ms) / 1000.0)
    match = re.search(r"can retry after time\\s*:\\s*(\\d+)", text, re.I)
    if match:
        current_ms = int(time.time() * 1000) if now_ms is None else int(now_ms)
        return max(1.0, (int(match.group(1)) - current_ms) / 1000.0)
    return 300.0


async def _rest_json(session, path, params=None):
    url = BASE + path
    async with session.get(url, params=params or {}, timeout=aiohttp.ClientTimeout(total=20)) as response:
        if response.status in (418, 429):
            retry_after = _rate_limit_retry_after(header=response.headers.get("Retry-After"))
            raise BingXRateLimitError(
                f"BingX HTTP {response.status} rate limit on {path}", retry_after
            )
        response.raise_for_status()
        payload = await response.json(content_type=None)
    code = payload.get("code", 0)
    if code not in (0, "0", None):
        message = payload.get("msg", "")
        if str(code) == "100410":
            raise BingXRateLimitError(
                f"BingX REST error {code} on {path}: {message}",
                _rate_limit_retry_after(message),
            )
        raise RuntimeError(f"BingX REST error {code}: {message}")
    return payload.get("data")


def normalize_rest_kline(row):
    """Normalize documented BingX swap REST kline arrays/objects to WS K shape."""
    try:
        if isinstance(row, (list, tuple)) and len(row) >= 7:
            open_ts, open_price, high, low, close_price, volume, close_ts = row[:7]
        elif isinstance(row, dict):
            open_ts = row.get("openTime", row.get("time", row.get("t")))
            close_ts = row.get("closeTime", row.get("T"))
            open_price, high, low, close_price, volume = (
                row.get("open", row.get("o")),
                row.get("high", row.get("h")),
                row.get("low", row.get("l")),
                row.get("close", row.get("c")),
                row.get("volume", row.get("v")),
            )
            if close_ts in (None, "") and open_ts not in (None, ""):
                close_ts = int(open_ts) + 59_999
        else:
            return None
        values = [float(open_price), float(high), float(low), float(close_price), float(volume)]
        open_ts, close_ts = int(open_ts), int(close_ts)
        if open_ts <= 0 or close_ts <= open_ts or not all(map(math.isfinite, values)):
            return None
        return {"t": open_ts, "T": close_ts, "o": values[0], "h": values[1],
                "l": values[2], "c": values[3], "v": values[4]}
    except (TypeError, ValueError, OverflowError):
        return None


async def rest_kline_reconciliation(session, aggregator, symbols, interval_seconds=60):
    """Backfill recently closed 1m candles from BingX REST; public read-only only."""
    cooldown_until = 0.0
    while True:
        started = time.monotonic()
        remaining = cooldown_until - time.monotonic()
        if remaining > 0:
            await asyncio.sleep(remaining)
            continue
        now_ms = int(time.time() * 1000)
        current_minute = now_ms // 60_000 * 60_000
        start_ms = max(0, current_minute - 5 * 60_000)
        for symbol in symbols:
            try:
                rows = await _rest_json(session, "/openApi/swap/v3/quote/klines", {
                    "symbol": symbol, "interval": "1m",
                    "startTime": start_ms, "endTime": current_minute, "limit": 5,
                })
                if isinstance(rows, dict):
                    rows = [rows]
                if not isinstance(rows, list):
                    rows = []
                aggregator.rest_kline_requests += 1
                for row in rows:
                    normalized = normalize_rest_kline(row)
                    if normalized is None:
                        continue
                    aggregator.rest_kline_rows += 1
                    # Never persist a forming bar, even if the exchange returns it.
                    if normalized["T"] >= now_ms - 2_000:
                        continue
                    if aggregator.save_candle(symbol, {"K": normalized}):
                        aggregator.rest_kline_saved += 1
            except asyncio.CancelledError:
                raise
            except BingXRateLimitError as exc:
                aggregator.rest_kline_errors += 1
                cooldown_until = time.monotonic() + exc.retry_after
                LOG.warning(
                    "REST kline endpoint rate-limited; pausing all symbols for %.1fs: %s",
                    exc.retry_after, exc,
                )
                aggregator.event(
                    "rest_kline_rate_limit_cooldown",
                    f"pause_seconds={exc.retry_after:.1f}; {symbol}: {exc}",
                )
                break
            except Exception as exc:
                aggregator.rest_kline_errors += 1
                LOG.warning("REST kline reconciliation failed for %s: %s", symbol, exc)
                aggregator.event("rest_kline_reconciliation_error", f"{symbol}: {exc}")
            await asyncio.sleep(REST_PAUSE)
        elapsed = time.monotonic() - started
        await asyncio.sleep(max(1.0, interval_seconds - elapsed))


async def derivatives_poll(session, aggregator, symbols, interval_seconds):
    while True:
        started = time.monotonic()
        stamp = int(time.time()*1000)
        try:
            premium = await _rest_json(session, "/openApi/swap/v2/quote/premiumIndex")
            premium_rows = premium if isinstance(premium, list) else [premium] if isinstance(premium, dict) else []
            by_symbol = {str(x.get("symbol", "")).upper(): x for x in premium_rows if isinstance(x, dict)}
            for symbol in symbols:
                try:
                    oi_data = await _rest_json(
                        session, "/openApi/swap/v2/quote/openInterest", {"symbol": symbol}
                    )
                    oi_rows = oi_data if isinstance(oi_data, list) else [oi_data] if isinstance(oi_data, dict) else []
                    oi = float(oi_rows[0].get("openInterest")) if oi_rows and oi_rows[0].get("openInterest") is not None else None
                    p = by_symbol.get(symbol, {})
                    aggregator.save_derivatives(
                        symbol, stamp, oi,
                        float(p["lastFundingRate"]) if p.get("lastFundingRate") is not None else None,
                        float(p["markPrice"]) if p.get("markPrice") is not None else None,
                        float(p["indexPrice"]) if p.get("indexPrice") is not None else None,
                        int(p["nextFundingTime"]) if p.get("nextFundingTime") is not None else None,
                    )
                except Exception as exc:
                    LOG.warning("OI poll failed for %s: %s", symbol, exc)
                await asyncio.sleep(REST_PAUSE)
        except Exception as exc:
            LOG.warning("Funding/OI poll cycle failed: %s", exc)
            aggregator.event("derivatives_poll_error", exc)
        elapsed = time.monotonic()-started
        await asyncio.sleep(max(1.0, interval_seconds-elapsed))


async def websocket_loop(session, aggregator, symbols):
    channels = []
    for symbol in symbols:
        channels.append(f"{symbol}@depth{DEPTH_LEVEL}@{DEPTH_INTERVAL}")
        channels.append(f"{symbol}@trade")
        channels.append(f"{symbol}@kline_1m")
    backoff = 1
    while True:
        try:
            async with session.ws_connect(
                WS_URL, autoping=False, receive_timeout=90,
                max_msg_size=4*1024*1024
            ) as ws:
                aggregator.ws_reconnect_epochs += 1
                aggregator.event("ws_connected", f"epoch={aggregator.ws_reconnect_epochs} symbols={len(symbols)} channels={len(channels)}")
                for channel in channels:
                    await ws.send_json({
                        "id": str(uuid.uuid4()), "reqType": "sub", "dataType": channel
                    })
                    await asyncio.sleep(0.03)
                backoff = 1
                async for message in ws:
                    if message.type == aiohttp.WSMsgType.BINARY:
                        decoded = decode_ws_payload(message.data)
                    elif message.type == aiohttp.WSMsgType.TEXT:
                        decoded = decode_ws_payload(message.data)
                    elif message.type == aiohttp.WSMsgType.PING:
                        await ws.pong(message.data)
                        continue
                    elif message.type == aiohttp.WSMsgType.PONG:
                        continue
                    elif message.type in (aiohttp.WSMsgType.CLOSED, aiohttp.WSMsgType.CLOSE):
                        raise ConnectionError("BingX websocket closed")
                    elif message.type == aiohttp.WSMsgType.ERROR:
                        raise ConnectionError(f"BingX websocket error: {ws.exception()}")
                    else:
                        continue
                    if decoded == "Ping":
                        await ws.send_str("Pong")
                        continue
                    if not isinstance(decoded, dict):
                        continue
                    data_type = str(decoded.get("dataType", ""))
                    aggregator.record_ws_message(data_type)
                    data = decoded.get("data")
                    if "code" in decoded and not data:
                        aggregator.event(
                            "ws_subscription_ack",
                            f"dataType={data_type or 'n/a'} code={decoded.get('code')} msg={decoded.get('msg', '')}",
                        )
                        continue
                    if not data:
                        # Some kline payload variants place K at the top level.
                        if "K" not in decoded:
                            continue
                        data = decoded
                    now_ms = int(time.time()*1000)
                    if data_type.endswith("@trade") and isinstance(data, list):
                        for trade in data:
                            aggregator.process_trade(trade)
                            try:
                                aggregator.flush_before(int(trade.get("T", now_ms)))
                            except (TypeError, ValueError):
                                pass
                    elif "@depth" in data_type and isinstance(data, dict):
                        symbol = data_type.split("@", 1)[0]
                        event_ts = int(decoded.get("ts") or now_ms)
                        aggregator.process_depth(symbol, event_ts, data)
                        aggregator.flush_before(event_ts)
                    elif "@kline_1m" in data_type:
                        symbol = data_type.split("@", 1)[0]
                        candles = data if isinstance(data, list) else [data]
                        for candle in candles:
                            accepted = aggregator.save_candle(symbol, candle)
                            aggregator.record_kline(symbol, candle, accepted, "channel")
                            if symbol not in aggregator.kline_diagnostics_seen:
                                aggregator.kline_diagnostics_seen.add(symbol)
                                kline_obj = candle.get("K", candle) if isinstance(candle, dict) else {}
                                aggregator.event(
                                    "kline_update_first",
                                    f"dataType={data_type} accepted={accepted} "
                                    f"has_open_ts={isinstance(kline_obj, dict) and ('t' in kline_obj or 'openTime' in kline_obj)} "
                                    f"close_ts={kline_obj.get('T', kline_obj.get('closeTime')) if isinstance(kline_obj, dict) else None} "
                                    f"keys={sorted(kline_obj.keys()) if isinstance(kline_obj, dict) else type(kline_obj).__name__}",
                                )
                    elif isinstance(data, dict) and "K" in data:
                        # Defensive fallback: retain kline-shaped messages even if
                        # BingX omits or changes dataType formatting.
                        symbol = str(data.get("s") or data.get("K", {}).get("s") or "")
                        if symbol:
                            accepted = aggregator.save_candle(symbol, data)
                            aggregator.record_kline(symbol, data, accepted, "fallback")
                            aggregator.event("kline_update_fallback", f"symbol={symbol} accepted={accepted}")
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            LOG.warning("Websocket reconnect in %ss after error: %s", backoff, exc)
            aggregator.event("ws_reconnect", f"{type(exc).__name__}: {exc}")
            await asyncio.sleep(backoff)
            backoff = min(backoff*2, 60)
        finally:
            # Never carry a partial bar across a reconnect epoch, but count
            # every discarded T-only pending bar so the final report explains
            # why a symbol may have received updates without persisting a row.
            for pending_symbol in aggregator.pending_klines:
                aggregator.pending_t_only_discarded_by_epoch[pending_symbol] = (
                    aggregator.pending_t_only_discarded_by_epoch.get(pending_symbol, 0) + 1
                )
            aggregator.pending_klines.clear()


async def run_collector(symbols, db_path, duration_hours, derivatives_interval):
    aggregator = MarketMinuteAggregator(db_path)
    timeout = aiohttp.ClientTimeout(total=None, connect=10, sock_connect=10, sock_read=None)
    try:
        async with aiohttp.ClientSession(timeout=timeout) as session:
            tasks = [
                asyncio.create_task(websocket_loop(session, aggregator, symbols)),
                asyncio.create_task(derivatives_poll(session, aggregator, symbols, derivatives_interval)),
                asyncio.create_task(rest_kline_reconciliation(session, aggregator, symbols)),
            ]
            try:
                if duration_hours > 0:
                    await asyncio.sleep(duration_hours*3600)
                else:
                    await asyncio.gather(*tasks)
            finally:
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
                aggregator.write_diagnostics_summary(symbols)
    finally:
        aggregator.close()


def parse_symbols(raw):
    return list(dict.fromkeys(
        s.strip().upper() for s in (raw or "").split(",")
        if s.strip() and s.strip().upper().endswith("-USDT")
    ))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--symbols", default="")
    parser.add_argument("--universe", type=int, default=20)
    parser.add_argument("--min-quote-volume", type=float, default=5_000_000)
    parser.add_argument("--db-path", default="research-data/market_microstructure.sqlite3")
    parser.add_argument("--duration-hours", type=float, default=0.0,
                        help="0 means run until stopped")
    parser.add_argument("--derivatives-interval", type=int, default=180)
    parser.add_argument("--log-level", default="INFO")
    args = parser.parse_args()
    logging.basicConfig(
        level=getattr(logging, args.log_level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    symbols = parse_symbols(args.symbols)
    if not symbols:
        from scripts.market_research import discover_universe
        symbols = [item["symbol"] for item in discover_universe(
            limit=args.universe, min_quote_volume=args.min_quote_volume
        )]
    if not symbols:
        raise SystemExit("No eligible USDT-M symbols discovered")
    LOG.info("Starting read-only collector for %d symbols: %s", len(symbols), ",".join(symbols))
    LOG.info("Research database: %s (separate from production trading_bot_v9.db)", args.db_path)
    asyncio.run(run_collector(symbols, args.db_path, args.duration_hours, args.derivatives_interval))


if __name__ == "__main__":
    main()
