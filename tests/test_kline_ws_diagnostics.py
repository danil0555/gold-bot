import json

from scripts.market_data_collector import MarketMinuteAggregator


def test_kline_diagnostics_count_timestamp_shapes_and_acceptance():
    agg = MarketMinuteAggregator(":memory:")
    try:
        aligned = {"T": 1_800_000_000_000, "o": "100", "h": "101",
                   "l": "99", "c": "100", "v": "1"}
        explicit = {"K": {"t": 1_800_000_000_000, "T": 1_800_000_059_999,
                          "o": "100", "h": "101", "l": "99", "c": "100", "v": "1"}}
        malformed = {"T": "not-a-timestamp"}
        agg.record_ws_message("BTC-USDT@kline_1m")
        agg.record_ws_message("BTC-USDT@kline_1m")
        agg.record_kline("BTC-USDT", aligned, True)
        agg.record_kline("BTC-USDT", explicit, True)
        agg.record_kline("BTC-USDT", malformed, False, "fallback")
        stats = agg.kline_stats["BTC-USDT"]
        assert stats == {
            "messages": 3, "accepted": 2, "rejected": 1,
            "explicit_open_ts": 1, "aligned_T_only": 1,
            "nonaligned_T_only": 0, "missing_T": 1,
            "fallback_messages": 1,
        }
        assert agg.ws_message_total == 2
        assert agg.ws_message_counts == {"BTC-USDT@kline_1m": 2}
    finally:
        agg.close()


def test_kline_diagnostics_summary_records_persisted_counts_and_pending_symbols():
    agg = MarketMinuteAggregator(":memory:")
    try:
        agg.pending_klines["BTC-USDT"] = {
            "minute_ts": 1_800_000_000_000,
            "values": [100.0, 101.0, 99.0, 100.0, 1.0],
        }
        agg.ws_reconnect_epochs = 2
        summary = agg.write_diagnostics_summary(["BTC-USDT", "ETH-USDT"])
        assert summary["ws_reconnect_epochs"] == 2
        assert summary["persisted_closed_candles_by_symbol"] == {
            "BTC-USDT": 0, "ETH-USDT": 0
        }
        assert summary["pending_t_only_symbols_at_shutdown"] == ["BTC-USDT"]
        detail = agg.db.execute(
            "SELECT detail FROM collector_events WHERE event_type='ws_kline_diagnostics_summary'"
        ).fetchone()[0]
        assert json.loads(detail) == summary
    finally:
        agg.close()
