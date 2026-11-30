"""Tests for Telegram scan-silence diagnostics."""

import os

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")
os.environ.setdefault("DB_PATH", "/tmp/trading_bot_scan_diagnostics_test.db")
os.environ.setdefault("BACKUP_DIR", "/tmp/trading_bot_scan_diagnostics_backups")

from main import _finalize_cancelled_scan, format_scan_rejection_summary, format_scan_symbol_summary


def test_scan_rejection_summary_orders_by_frequency():
    result = format_scan_rejection_summary({
        "нет BOS": 2,
        "ADX ниже порога": 8,
        "нет согласования тренда": 5,
    })
    assert result.splitlines() == [
        "8× ADX ниже порога",
        "5× нет согласования тренда",
        "2× нет BOS",
    ]


def test_scan_rejection_summary_limits_output():
    result = format_scan_rejection_summary({f"reason_{i}": i for i in range(1, 8)}, limit=3)
    assert len(result.splitlines()) == 3
    assert result.splitlines()[0] == "7× reason_7"


def test_scan_rejection_summary_handles_empty_and_invalid_input():
    assert format_scan_rejection_summary(None) == "—"
    assert format_scan_rejection_summary({}) == "—"
    assert format_scan_rejection_summary({"zero": 0}) == "—"


def test_scan_symbol_summary_shows_per_symbol_outcomes():
    result = format_scan_symbol_summary({
        "BTC-USDT": "ADX ниже порога",
        "ETH-USDT": "нет согласования тренда",
    })
    assert result.splitlines() == [
        "BTC-USDT: ADX ниже порога",
        "ETH-USDT: нет согласования тренда",
    ]


def test_scan_symbol_summary_limits_output_and_escapes_html():
    result = format_scan_symbol_summary({
        "BTC-USDT": "причина <не прошла>",
        "ETH-USDT": "вторая причина",
    }, limit=1)
    assert len(result.splitlines()) == 1
    assert "&lt;не прошла&gt;" in result


def test_cancelled_scan_clears_running_state_and_preserves_partial_results(monkeypatch):
    import main

    monkeypatch.setattr(main.time, "monotonic", lambda: 125.0)
    status = {
        "last_scan_completed": 3,
        "last_scan_planned": 14,
        "last_scan_current_symbol": "ETH-USDT",
        "last_scan_started_monotonic": 100.0,
        "last_scan_finished": None,
        "last_scan_duration_sec": None,
        "last_scan_rejections": {"старый отказ": 2},
    }
    partial = {"BTC-USDT": "ADX ниже порога"}
    _finalize_cancelled_scan(status, 100.0, partial, "2026-11-27 14:10:00")

    assert status["last_scan_finished"] == "2026-11-27 14:10:00"
    assert status["last_scan_duration_sec"] == 25.0
    assert status["last_scan_current_symbol"] is None
    assert status["last_scan_started_monotonic"] is None
    assert status["last_scan_symbol_results"] == partial
    assert status["last_scan_symbol_results_live"] == partial
    assert status["last_scan_summary"] == "Сканирование отменено; обработано 3/14 пар"
    assert status["last_scan_rejections"] == {"старый отказ": 2}


def test_addon_postpass_cancellation_clears_running_state(monkeypatch):
    import asyncio
    import pytest
    import main

    async def scenario():
        entered_addon = asyncio.Event()
        status = {}

        async def fake_analyze_market_symbol(market, symbol, strategy, diagnostics=None, frames_out=None):
            frames_out.update({"1m": object()})
            diagnostics.update({"stage": "strategy_filter", "reason": "ADX below threshold"})
            return None

        async def blocked_addon_analysis(symbol, frames, stats):
            entered_addon.set()
            await asyncio.Event().wait()

        monkeypatch.setattr(main, "_scan_lock", asyncio.Lock())
        monkeypatch.setattr(main, "system_status", status)
        monkeypatch.setattr(main, "SYMBOLS", ["BTC-USDT"])
        monkeypatch.setattr(main, "ENABLE_ADDON_STRATEGIES", True)
        monkeypatch.setattr(main, "_unavailable_symbols", set())
        monkeypatch.setattr(main, "expire_stale_signals", lambda: None)
        monkeypatch.setattr(main, "analyze_market_symbol", fake_analyze_market_symbol)
        monkeypatch.setattr(main, "analyze_addon_strategies", blocked_addon_analysis)
        monkeypatch.setattr(main, "utc_text", lambda: "2026-11-30 14:00:00")

        task = asyncio.create_task(main.scan_market())
        await asyncio.wait_for(entered_addon.wait(), timeout=1.0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

        assert status["last_scan_finished"] == "2026-11-30 14:00:00"
        assert status["last_scan_started_monotonic"] is None
        assert status["last_scan_current_symbol"] is None
        assert status["last_scan_completed"] == 1
        assert status["last_scan_symbol_results"] == {"BTC-USDT": "ADX below threshold"}
        assert status["last_scan_symbol_results_live"] == {"BTC-USDT": "ADX below threshold"}
        assert status["last_scan_summary"] == "Сканирование отменено; обработано 1/1 пар"

    asyncio.run(scenario())


def test_symbol_analysis_cancellation_does_not_count_incomplete_symbol_as_completed(monkeypatch):
    import asyncio
    import pytest
    import main

    async def scenario():
        entered_analysis = asyncio.Event()
        status = {}

        async def blocked_analysis(market, symbol, strategy, diagnostics=None, frames_out=None):
            diagnostics.update({"stage": "market_data", "reason": "загрузка свечей"})
            entered_analysis.set()
            await asyncio.Event().wait()

        monkeypatch.setattr(main, "_scan_lock", asyncio.Lock())
        monkeypatch.setattr(main, "system_status", status)
        monkeypatch.setattr(main, "SYMBOLS", ["BTC-USDT"])
        monkeypatch.setattr(main, "ENABLE_ADDON_STRATEGIES", False)
        monkeypatch.setattr(main, "_unavailable_symbols", set())
        monkeypatch.setattr(main, "expire_stale_signals", lambda: None)
        monkeypatch.setattr(main, "analyze_market_symbol", blocked_analysis)
        monkeypatch.setattr(main, "utc_text", lambda: "2026-11-30 18:00:00")

        task = asyncio.create_task(main.scan_market())
        await asyncio.wait_for(entered_analysis.wait(), timeout=1.0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

        assert status["last_scan_checked"] == 1
        assert status["last_scan_completed"] == 0
        assert status["last_scan_current_symbol"] is None
        assert status["last_scan_started_monotonic"] is None
        assert status["last_scan_symbol_results"] == {
            "BTC-USDT": "анализ отменён (этап: market_data)"
        }
        assert status["last_scan_summary"] == "Сканирование отменено; обработано 0/1 пар"

    asyncio.run(scenario())



def test_stale_signal_expiry_failure_finalizes_scan_and_preserves_previous_results(monkeypatch):
    import asyncio
    import sqlite3
    import pytest
    import main

    async def scenario():
        status = {
            "last_scan_duration_sec": 42.0,
            "last_scan_symbol_results": {"ETH-USDT": "previous completed result"},
            "last_scan_rejections": {"previous rejection": 3},
            "last_scan_stages": {"previous_stage": 3},
        }

        def fail_expiry():
            raise sqlite3.OperationalError("database is locked")

        monkeypatch.setattr(main, "_scan_lock", asyncio.Lock())
        monkeypatch.setattr(main, "system_status", status)
        monkeypatch.setattr(main, "SYMBOLS", ["BTC-USDT"])
        monkeypatch.setattr(main, "ENABLE_ADDON_STRATEGIES", False)
        monkeypatch.setattr(main, "expire_stale_signals", fail_expiry)
        monkeypatch.setattr(main, "utc_text", lambda: "2026-11-30 19:00:00")

        with pytest.raises(sqlite3.OperationalError, match="database is locked"):
            await main.scan_market()

        assert status["last_scan_finished"] == "2026-11-30 19:00:00"
        assert status["last_scan_started_monotonic"] is None
        assert status["last_scan_current_symbol"] is None
        assert status["last_scan_checked"] == 0
        assert status["last_scan_completed"] == 0
        assert status["last_scan_symbol_results_live"] == {}
        assert status["last_scan_summary"] == (
            "Сканирование не начато: ошибка подготовки (OperationalError)"
        )
        assert status["last_scan_duration_sec"] >= 0
        assert status["last_scan_symbol_results"] == {
            "ETH-USDT": "previous completed result"
        }
        assert status["last_scan_rejections"] == {"previous rejection": 3}
        assert status["last_scan_stages"] == {"previous_stage": 3}

    asyncio.run(scenario())


def test_scan_stops_after_signal_cap_and_finalizes_partial_universe(monkeypatch):
    import asyncio
    import main

    async def scenario():
        status = {}
        analyzed = []
        saved = []

        async def fake_analyze(market, symbol, strategy, diagnostics=None, frames_out=None):
            analyzed.append(symbol)
            diagnostics.update({"stage": "accepted", "reason": "accepted"})
            return {
                "symbol": symbol,
                "side": "BUY",
                "quality_score": 90.0,
                "net_rr": 2.0,
            }

        def fake_save(signal):
            saved.append(signal["symbol"])
            return len(saved)

        monkeypatch.setattr(main, "_scan_lock", asyncio.Lock())
        monkeypatch.setattr(main, "system_status", status)
        monkeypatch.setattr(main, "SYMBOLS", ["BTC-USDT", "ETH-USDT", "SOL-USDT", "XRP-USDT"])
        monkeypatch.setattr(main, "MAX_SIGNALS_PER_CYCLE", 2)
        monkeypatch.setattr(main, "ENABLE_ADDON_STRATEGIES", False)
        monkeypatch.setattr(main, "_unavailable_symbols", set())
        monkeypatch.setattr(main, "expire_stale_signals", lambda: None)
        monkeypatch.setattr(main, "analyze_market_symbol", fake_analyze)
        monkeypatch.setattr(main, "save_signal", fake_save)
        monkeypatch.setattr(main, "utc_text", lambda: "2026-12-01 10:00:00")

        found = await main.scan_market()

        assert analyzed == ["BTC-USDT", "ETH-USDT"]
        assert saved == ["BTC-USDT", "ETH-USDT"]
        assert len(found) == 2
        assert status["last_scan_finished"] == "2026-12-01 10:00:00"
        assert status["last_scan_started_monotonic"] is None
        assert status["last_scan_current_symbol"] is None
        assert status["last_scan_checked"] == 2
        assert status["last_scan_completed"] == 2
        assert status["last_scan_symbol_results"] == {
            "BTC-USDT": "принят сигнал BUY",
            "ETH-USDT": "принят сигнал BUY",
        }
        assert status["last_scan_summary"].startswith(
            "checked=2/4; unavailable_skipped=0; accepted=2; duration="
        )
        assert float(status["last_scan_summary"].split("duration=", 1)[1][:-1]) >= 0.0

    asyncio.run(scenario())


def test_cancellation_while_waiting_for_scan_lock_does_not_start_scan(monkeypatch):
    import asyncio
    import pytest
    import main

    async def scenario():
        lock = asyncio.Lock()
        await lock.acquire()
        status = {"scan_count": 7, "last_scan_summary": "previous completed scan"}
        monkeypatch.setattr(main, "_scan_lock", lock)
        monkeypatch.setattr(main, "system_status", status)

        task = asyncio.create_task(main.scan_market())
        await asyncio.sleep(0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

        assert status == {
            "scan_count": 7,
            "last_scan_summary": "previous completed scan",
        }
        lock.release()

    asyncio.run(scenario())
