from dataclasses import FrozenInstanceError

import pytest

from scripts.event_driven_market_core import (
    DirtySymbolQueue,
    RollingTradeFeatures,
    SingleFlightSymbolScheduler,
    TradeEvent,
    TradeEventNormalizer,
)


def payload(t="1", T=60_001, p="100.0", q="2.0", **extra):
    return {"t": t, "T": T, "p": p, "q": q, **extra}


def normalized(normalizer, symbol="BTC-USDT", **kwargs):
    result = normalizer.normalize(
        symbol, payload(**kwargs), received_ts_ms=kwargs.get("T", 60_001) + 10
    )
    assert result.reason == "accepted"
    return result.event


def test_normalizer_accepts_bingx_trade_and_keeps_maker_flag_without_side_guess():
    n = TradeEventNormalizer()
    result = n.normalize("btc-usdt", payload(m=True), 60_010, stream_epoch=2)
    assert result.reason == "accepted"
    assert result.event.symbol == "BTC-USDT"
    assert result.event.buyer_is_maker is True
    assert result.event.stream_epoch == 2
    assert result.event.minute_open_ms == 60_000
    assert RollingTradeFeatures("BTC-USDT").snapshot(60_010)["signed_taker_flow"] is None


@pytest.mark.parametrize(
    "raw,received,reason",
    [
        (payload(t=""), 60_010, "missing_trade_id"),
        (payload(T=0), 60_010, "invalid_timestamp"),
        (payload(p="nan"), 60_010, "invalid_price_or_quantity"),
        (payload(q="-1"), 60_010, "invalid_price_or_quantity"),
        (payload(p="inf"), 60_010, "invalid_price_or_quantity"),
        (payload(), 0, "invalid_timestamp"),
    ],
)
def test_normalizer_rejects_malformed_trade(raw, received, reason):
    assert TradeEventNormalizer().normalize("BTC-USDT", raw, received).reason == reason


def test_deduplication_is_per_symbol_and_bounded():
    n = TradeEventNormalizer(max_seen_per_symbol=2)
    assert n.normalize("BTC-USDT", payload(t="a"), 60_010).reason == "accepted"
    assert n.normalize("BTC-USDT", payload(t="a"), 60_011).reason == "duplicate"
    assert n.normalize("ETH-USDT", payload(t="a"), 60_011).reason == "accepted"
    n.normalize("BTC-USDT", payload(t="b"), 60_012)
    n.normalize("BTC-USDT", payload(t="c"), 60_013)
    assert n.normalize("BTC-USDT", payload(t="a"), 60_014).reason == "accepted"


def test_event_is_immutable():
    event = normalized(TradeEventNormalizer())
    with pytest.raises(FrozenInstanceError):
        event.price = 1.0


def test_minute_ohlcv_uses_exchange_time_not_arrival_order():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    late_arrival = n.normalize("BTC-USDT", payload(t="2", T=60_030, p=105), 60_090).event
    earlier_event = n.normalize("BTC-USDT", payload(t="1", T=60_020, p=99), 60_100).event
    assert core.add(late_arrival) == "accepted"
    assert core.add(earlier_event) == "accepted"
    next_minute = n.normalize("BTC-USDT", payload(t="3", T=120_001, p=101), 120_010).event
    assert core.add(next_minute) == "accepted"
    bar = core.closed_bars[-1]
    assert (bar.open, bar.high, bar.low, bar.close) == (99, 105, 99, 105)
    assert bar.volume == 4
    assert bar.trade_count == 2


def test_missing_minutes_are_counted_not_synthesized():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    core.add(normalized(n, t="1", T=60_001))
    core.add(normalized(n, t="2", T=240_001))
    assert len(core.closed_bars) == 1
    assert core.missing_minute_intervals == 2
    assert core.closed_bars[0].minute_open_ms == 60_000


def test_late_previous_minute_is_rejected_after_finalize():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    core.add(normalized(n, t="1", T=60_001))
    core.add(normalized(n, t="2", T=120_001))
    late = normalized(n, t="3", T=60_050)
    assert core.add(late) == "late_after_finalize"
    assert core.late_events == 1


def test_finalize_due_obeys_lateness_and_never_closes_partial_minute_early():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    core.add(normalized(n, t="1", T=60_001))
    assert core.finalize_due(121_999, allowed_lateness_ms=2_000) is None
    assert core.finalize_due(122_000, allowed_lateness_ms=2_000) is not None


def test_reconnect_epoch_discards_inflight_minute_and_old_epoch_event():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    first = n.normalize("BTC-USDT", payload(t="1", T=60_001), 60_010, 1).event
    core.add(first)
    second = n.normalize("BTC-USDT", payload(t="2", T=120_001), 120_010, 2).event
    assert core.add(second) == "accepted"
    assert core.epoch_resets == 1
    assert not core.closed_bars
    assert core.snapshot(120_010)["trade_count"] == 1


def test_rolling_window_is_bounded_by_time_and_event_count():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT", window_ms=30_000, max_events=2)
    for i, ts in enumerate((60_001, 70_001, 80_001), 1):
        event = n.normalize("BTC-USDT", payload(t=str(i), T=ts), ts + 1).event
        core.add(event)
    snap = core.snapshot(80_001)
    assert snap["trade_count"] == 2
    assert snap["volume"] == 4


def test_dirty_queue_coalesces_and_bounds_unique_symbols():
    queue = DirtySymbolQueue(max_symbols=2)
    assert queue.mark_dirty("btc-usdt") == "queued"
    assert queue.mark_dirty("BTC-USDT") == "coalesced"
    assert queue.mark_dirty("ETH-USDT") == "queued"
    assert queue.mark_dirty("SOL-USDT") == "queue_full"
    assert len(queue) == 2
    assert queue.pop_next() == "BTC-USDT"
    assert queue.mark_dirty("SOL-USDT") == "queued"
    assert queue.pop_next() == "ETH-USDT"
    assert queue.pop_next() == "SOL-USDT"
    assert queue.pop_next() is None
    assert queue.coalesced == 1
    assert queue.overflow_drops == 1


def test_normalizer_handles_non_mapping_payload():
    assert TradeEventNormalizer().normalize("BTC-USDT", None, 60_010).reason == "invalid_payload"


def test_reconnect_allows_same_minute_in_new_epoch_without_carrying_old_bar():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    old = n.normalize("BTC-USDT", payload(t="old", T=60_001), 60_010, 1).event
    core.add(old)
    core.finalize_due(122_000, allowed_lateness_ms=2_000)
    new = n.normalize("BTC-USDT", payload(t="new", T=60_020), 60_030, 2).event
    assert core.add(new) == "accepted"
    assert core.epoch_resets == 1
    assert len(core.closed_bars) == 1
    assert core.snapshot(60_030)["trade_count"] == 1


def test_pruning_removes_old_out_of_order_event_not_only_deque_head():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT", window_ms=30_000)
    for trade_id, ts in (("a", 100_001), ("b", 85_001), ("c", 120_001)):
        event = n.normalize("BTC-USDT", payload(t=trade_id, T=ts), ts + 1).event
        core.add(event)
    snapshot = core.snapshot(120_001)
    assert snapshot["trade_count"] == 2
    assert snapshot["volume"] == 4


def test_gap_after_explicit_finalize_is_counted():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    first = n.normalize("BTC-USDT", payload(t="a", T=60_001), 60_010).event
    core.add(first)
    assert core.finalize_due(122_000, allowed_lateness_ms=2_000) is not None
    later = n.normalize("BTC-USDT", payload(t="b", T=240_001), 240_010).event
    core.add(later)
    assert core.missing_minute_intervals == 2


def test_singleflight_scheduler_coalesces_events_while_symbol_is_running():
    scheduler = SingleFlightSymbolScheduler(max_symbols=2)
    assert scheduler.mark_dirty("btc-usdt") == "queued"
    assert scheduler.start_next() == "BTC-USDT"
    assert scheduler.is_running("BTC-USDT")
    assert scheduler.mark_dirty("BTC-USDT") == "coalesced_running"
    assert scheduler.mark_dirty("BTC-USDT") == "coalesced_running"
    assert scheduler.mark_dirty("ETH-USDT") == "queued"
    assert scheduler.mark_dirty("SOL-USDT") == "queue_full"
    assert scheduler.running_count == 1
    assert scheduler.complete("BTC-USDT") == "requeued_dirty"
    assert scheduler.start_next() == "ETH-USDT"
    assert scheduler.start_next() == "BTC-USDT"
    assert scheduler.running_count == 2
    assert scheduler.complete("BTC-USDT") == "completed"
    assert scheduler.complete("ETH-USDT") == "completed"
    assert scheduler.complete("BTC-USDT") == "not_running"
    assert scheduler.start_next() is None


def test_singleflight_scheduler_never_queues_duplicate_pending_symbol():
    scheduler = SingleFlightSymbolScheduler(max_symbols=3)
    assert scheduler.mark_dirty("BTC-USDT") == "queued"
    assert scheduler.mark_dirty("BTC-USDT") == "coalesced_pending"
    assert len(scheduler) == 1
    assert scheduler.start_next() == "BTC-USDT"
    assert scheduler.complete("BTC-USDT") == "completed"
    assert len(scheduler) == 0


def test_bingx_maker_flag_produces_signed_aggressor_flow_with_coverage():
    n = TradeEventNormalizer()
    core = RollingTradeFeatures("BTC-USDT")
    sell = n.normalize(
        "BTC-USDT", payload(t="sell", T=60_001, q="2", m=True), 60_010
    ).event
    buy = n.normalize(
        "BTC-USDT", payload(t="buy", T=60_002, q="3", m=False), 60_011
    ).event
    unknown = n.normalize(
        "BTC-USDT", payload(t="unknown", T=60_003, q="4"), 60_012
    ).event
    assert core.add(sell) == "accepted"
    assert core.add(buy) == "accepted"
    assert core.add(unknown) == "accepted"
    snapshot = core.snapshot(60_012)
    assert snapshot["aggressive_sell_volume"] == 2
    assert snapshot["aggressive_buy_volume"] == 3
    assert snapshot["signed_taker_flow"] == 1
    assert snapshot["known_aggressor_volume"] == 5
    assert snapshot["maker_flag_coverage"] == pytest.approx(5 / 9)
    assert snapshot["taker_imbalance"] == pytest.approx(1 / 5)
