"""Offline tests for replay candle alignment and exact Strategy B extraction."""
import importlib.util
from pathlib import Path
import pandas as pd

spec=importlib.util.spec_from_file_location("replay_strategy_b",Path(__file__).parents[1]/"scripts"/"replay_strategy_b.py")
replay=importlib.util.module_from_spec(spec)
spec.loader.exec_module(replay)

def make_frame(opens,step):
    return pd.DataFrame({"open_time":opens,"close_time":[x+step-1 for x in opens],
        "open":[1.0]*len(opens),"high":[1.0]*len(opens),"low":[1.0]*len(opens),
        "close":[1.0]*len(opens),"volume":[1.0]*len(opens)})

def test_asof_closed_uses_only_closed_bars_and_production_lookback():
    frame=make_frame([i*60_000 for i in range(400)],60_000)
    out=replay.asof_closed(frame,350*60_000+59_999)
    assert len(out)==300
    assert int(out.iloc[-1].close_time)<=350*60_000+59_999
    assert int(out.iloc[-1].open_time)==350*60_000

def test_asof_excludes_unclosed_bar():
    frame=make_frame([0,60_000,120_000],60_000)
    out=replay.asof_closed(frame,179_998)
    assert out.open_time.tolist()==[0,60_000]

def test_contiguous_validation_rejects_missing_candle():
    opens=[i*60_000 for i in range(301)]
    del opens[150]
    try:
        replay.validate_contiguous(make_frame(opens,60_000),"1m")
    except RuntimeError as exc:
        assert "candle gaps" in str(exc)
    else:
        raise AssertionError("A candle gap must be rejected")

def test_builder_is_extracted_verbatim_from_current_main():
    ns,digest=replay.load_builder()
    assert len(digest)==64
    assert ns["KLINE_LIMIT"]==replay.KLINE_LIMIT==300
    assert ns["MIN_CANDLE_ROWS"]==205
    assert ns["MAX_EXTENSION_ATR"]==2.2
    assert ns["MIN_SCALPER_ADX"]==18.0
    assert callable(ns["build_signal_b"])
