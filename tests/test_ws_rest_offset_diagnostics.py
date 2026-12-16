from scripts.ws_rest_offset_diagnostics import diagnose_timestamp_offsets


NOW = 1_800_000_000_000


def candle(ts, close=101, volume=10):
    return {
        "open_time": ts, "close_time": ts + 60_000,
        "open": 100, "high": 102, "low": 99,
        "close": close, "volume": volume,
    }


def test_offset_diagnostic_identifies_one_minute_shift_without_mutating_sources():
    ws = [
        candle(NOW - 240_000, close=100),
        candle(NOW - 180_000, close=101),
        candle(NOW - 120_000, close=102),
    ]
    rest = [
        candle(NOW - 180_000, close=100),
        candle(NOW - 120_000, close=101),
        candle(NOW - 60_000, close=102),
    ]
    before_ws = [dict(row) for row in ws]
    before_rest = [dict(row) for row in rest]
    result = diagnose_timestamp_offsets(rest, ws, now_ms=NOW + 120_000)
    offsets = result["offsets"]
    assert offsets["60000"]["overlap_count"] == 3
    assert offsets["60000"]["price_mismatch_candles"] == 0
    assert offsets["0"]["price_mismatch_candles"] == 2
    assert ws == before_ws
    assert rest == before_rest


def test_offset_diagnostic_is_bounded_and_reports_raw_ohlcv_samples():
    ws = [candle(NOW - (i + 2) * 60_000, close=102) for i in range(8)]
    rest = [candle(NOW - (i + 2) * 60_000) for i in range(8)]
    result = diagnose_timestamp_offsets(rest, ws, now_ms=NOW + 120_000)
    samples = result["offsets"]["0"]["samples"]
    assert len(samples) == 5
    assert samples[0]["ws_ohlcv"]["close"] == 102
    assert samples[0]["rest_ohlcv"]["close"] == 101
