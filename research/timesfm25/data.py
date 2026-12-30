"""Strict loader for the archived BingX GOLD 1m LAST_PRICE dataset."""
from __future__ import annotations

import hashlib
import json
import math
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

EXPECTED_SYMBOL = "NCCOGOLD2USD-USDT"
EXPECTED_ZIP_SHA256 = "77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9"
MINUTE_MS = 60_000


@dataclass(frozen=True)
class Candle:
    open_time: int
    close: float
    volume: float


@dataclass(frozen=True)
class Dataset:
    candles: list[Candle]
    symbol: str
    price_type: str
    zip_sha256: str
    segment_count: int
    longest_segment_start: int
    longest_segment_end: int


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _valid_candle(row: dict[str, Any]) -> Candle:
    ts = int(row["openTime"])
    close = float(row["close"])
    volume = float(row["volume"])
    high, low = float(row["high"]), float(row["low"])
    open_ = float(row["open"])
    values = (close, high, low, open_, volume)
    if ts < 0 or ts % MINUTE_MS or not all(math.isfinite(value) for value in values):
        raise ValueError(f"Invalid candle values at {ts}")
    if min(close, high, low, open_) <= 0 or volume < 0:
        raise ValueError(f"Invalid candle values at {ts}")
    if high < max(open_, close, low) or low > min(open_, close, high):
        raise ValueError(f"Invalid OHLC bounds at {ts}")
    return Candle(ts, close, volume)


def load_longest_segment(path: str | Path, *, verify_hash: bool = True) -> Dataset:
    path = Path(path)
    digest = sha256_file(path)
    if verify_hash and digest != EXPECTED_ZIP_SHA256:
        raise ValueError(f"Dataset SHA-256 mismatch: {digest}")
    with zipfile.ZipFile(path) as archive:
        if "history.json" not in set(archive.namelist()):
            raise ValueError("history.json missing from archive")
        raw = json.loads(archive.read("history.json"))
    if raw.get("symbol") != EXPECTED_SYMBOL or raw.get("contract", {}).get("symbol") != EXPECTED_SYMBOL:
        raise ValueError("Unexpected GOLD contract symbol")
    if raw.get("interval") != "1m" or raw.get("candlePriceType") != "LAST_PRICE":
        raise ValueError("Expected 1m LAST_PRICE candles")
    rows = raw.get("candles")
    if not isinstance(rows, list) or not rows:
        raise ValueError("No candle rows found")

    candles = [_valid_candle(row) for row in rows]
    if raw.get("validUniqueClosedRows") != len(candles):
        raise ValueError("Manifest row count does not match candle payload")
    for previous, current in zip(candles, candles[1:]):
        if current.open_time <= previous.open_time:
            raise ValueError("Duplicate or non-increasing candle timestamps")

    segments: list[list[Candle]] = []
    current_segment = [candles[0]]
    for candle in candles[1:]:
        if candle.open_time - current_segment[-1].open_time == MINUTE_MS:
            current_segment.append(candle)
        else:
            segments.append(current_segment)
            current_segment = [candle]
    segments.append(current_segment)
    if raw.get("gapCount") != len(segments) - 1:
        raise ValueError("Manifest gap count does not match candle timestamps")
    longest = max(segments, key=len)
    return Dataset(
        candles=longest,
        symbol=EXPECTED_SYMBOL,
        price_type="LAST_PRICE",
        zip_sha256=digest,
        segment_count=len(segments),
        longest_segment_start=longest[0].open_time,
        longest_segment_end=longest[-1].open_time,
    )
