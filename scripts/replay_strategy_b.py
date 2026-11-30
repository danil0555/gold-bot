#!/usr/bin/env python3
"""Read-only, timestamp-aligned replay of the production Strategy B builder."""
from __future__ import annotations
import argparse, ast, hashlib, json, math, os, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo
import numpy as np
import pandas as pd

BASE = "https://open-api.bingx.com"
PATH = "/openApi/swap/v3/quote/klines"
INTERVAL_MS = {"1m": 60_000, "5m": 300_000, "15m": 900_000, "1h": 3_600_000, "4h": 14_400_000}
KLINE_LIMIT = 300
FUNCTIONS = {"safe_float", "indicators", "enrich_scalper_series", "_detect_market_regime", "_strategy_b_quality_score", "build_signal_b"}
CONSTANTS = {"STRATEGY_B", "MIN_RR", "MIN_SCALPER_RAW_SCORE", "MIN_QUALITY_SCORE", "MIN_NET_RR", "MIN_SCALPER_ADX", "MIN_VOLUME_RATIO", "MIN_ATR_PCT", "MAX_ATR_PCT", "MAX_EXTENSION_ATR", "TP1_R", "TP2_R", "MIN_CANDLE_ROWS", "KLINE_LIMIT", "TAKER_FEE_RATE", "DEFAULT_SYNTHETIC_SPREAD_PCT", "DEFAULT_SLIPPAGE_PCT"}
LAST_REQUEST = 0.0

def parse_utc(s):
    dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if dt.tzinfo is None: raise ValueError(f"Timezone required: {s}")
    return int(dt.timestamp() * 1000)

def load_builder(path="main.py"):
    source = Path(path).read_text(encoding="utf-8")
    digest = hashlib.sha256(source.encode()).hexdigest()
    tree = ast.parse(source, filename=path)
    nodes, funcs, consts = [], set(), set()
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and node.name in FUNCTIONS:
            nodes.append(node); funcs.add(node.name)
        elif isinstance(node, ast.Assign):
            names = {t.id for t in node.targets if isinstance(t, ast.Name)}
            chosen = names & CONSTANTS
            if chosen: nodes.append(node); consts |= chosen
    missing = (FUNCTIONS - funcs) | (CONSTANTS - consts)
    if missing: raise RuntimeError(f"Strategy B AST extraction incomplete: {sorted(missing)}")
    ns = {"Any": Any, "math": math, "os": os, "np": np, "pd": pd}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), path, "exec"), ns)
    if int(ns["KLINE_LIMIT"]) != KLINE_LIMIT:
        raise RuntimeError(f"Replay KLINE_LIMIT={KLINE_LIMIT} differs from production {ns['KLINE_LIMIT']}")
    return ns, digest

def parse_row(row, step):
    if isinstance(row, (list, tuple)) and len(row) >= 6:
        ot = int(float(row[0])); vals = [float(row[i]) for i in range(1, 6)]
        ct = int(float(row[6])) if len(row) > 6 and row[6] not in (None, "") else ot + step - 1
    elif isinstance(row, dict):
        ot = int(float(row.get("openTime", row.get("time", row.get("timestamp", 0)))))
        vals = [float(row[k]) for k in ("open", "high", "low", "close", "volume")]
        ct = int(float(row.get("closeTime", row.get("close_time", ot + step - 1))))
    else: raise ValueError("Unsupported candle row")
    if ot < 10_000_000_000: ot *= 1000
    if ct < 10_000_000_000: ct *= 1000
    if ot <= 0 or not all(math.isfinite(x) for x in vals): raise ValueError("Invalid candle")
    return (ot, *vals, ct)

def fetch_interval(symbol, tf, start, end):
    global LAST_REQUEST
    step = INTERVAL_MS[tf]; cursor = (start // step) * step
    end = ((end + step - 1) // step) * step
    rows = []
    while cursor < end:
        stop = min(cursor + step * 800, end)
        wait = 1.8 - (time.monotonic() - LAST_REQUEST)
        if wait > 0: time.sleep(wait)
        query = urllib.parse.urlencode({"symbol": symbol, "interval": tf, "startTime": cursor, "endTime": stop, "limit": 1000})
        req = urllib.request.Request(BASE + PATH + "?" + query, headers={"User-Agent": "gold-bot-strategy-b-replay/1.0"})
        payload = None
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req, timeout=30) as resp: payload = json.loads(resp.read().decode())
                LAST_REQUEST = time.monotonic()
            except urllib.error.HTTPError as exc:
                LAST_REQUEST = time.monotonic()
                if exc.code not in (418, 429, 500, 502, 503, 504) or attempt == 3: raise
                delay = 4 * (2 ** attempt); print(f"RETRY {tf} HTTP {exc.code} sleep={delay}s", flush=True); time.sleep(delay); continue
            code = payload.get("code", 0)
            if code in (0, "0", None): break
            if str(code) not in ("100410", "100429", "100500") or attempt == 3: raise RuntimeError(f"BingX {tf}: {payload}")
            delay = 4 * (2 ** attempt); print(f"RETRY {tf} code={code} sleep={delay}s", flush=True); time.sleep(delay)
        if payload is None or payload.get("code", 0) not in (0, "0", None): raise RuntimeError(f"Invalid BingX payload for {tf}")
        batch = payload.get("data") or []
        if isinstance(batch, dict): batch = batch.get("data", batch.get("list", batch.get("rows", [])))
        for item in batch:
            try:
                parsed = parse_row(item, step)
                if cursor <= parsed[0] < stop: rows.append(parsed)
            except (ValueError, TypeError, KeyError, OverflowError): continue
        cursor = stop
    df = pd.DataFrame(rows, columns=["open_time", "open", "high", "low", "close", "volume", "close_time"])
    if df.empty: raise RuntimeError(f"No BingX candles for {symbol} {tf}")
    df = df.drop_duplicates("open_time").sort_values("open_time").reset_index(drop=True)
    df[["open_time", "close_time"]] = df[["open_time", "close_time"]].astype("int64")
    return df

def validate_contiguous(df, tf):
    step = INTERVAL_MS[tf]; opens = df.open_time.to_numpy(dtype=np.int64)
    if len(opens) < KLINE_LIMIT: raise RuntimeError(f"{tf}: {len(opens)} rows, need {KLINE_LIMIT}")
    gaps = np.flatnonzero(np.diff(opens) != step)
    if len(gaps):
        sample = [(int(opens[i]), int(opens[i+1])) for i in gaps[:5]]
        raise RuntimeError(f"{tf}: {len(gaps)} candle gaps; sample={sample}")

def asof_closed(df, cutoff):
    closes = df.close_time.to_numpy(dtype=np.int64)
    end = int(np.searchsorted(closes, int(cutoff), side="right"))
    return df.iloc[max(0, end-KLINE_LIMIT):end].copy().reset_index(drop=True)

def metric_snapshot(ns, frames):
    e = {tf: ns["enrich_scalper_series"](df) for tf, df in frames.items()}
    m1,m5,m15,h1,h4 = (e[x].iloc[-1] for x in ("1m","5m","15m","1h","4h"))
    p15 = e["15m"].iloc[-2]; price=float(m15.close); atr=float(m15.atr)
    regime=ns["_detect_market_regime"](m15,p15,atr,price)
    h1b=h1.close>h1.ema200 and h1.ema20>h1.ema50; h1s=h1.close<h1.ema200 and h1.ema20<h1.ema50
    h4b=h4.close>h4.ema200 and h4.ema20>h4.ema50; h4s=h4.close<h4.ema200 and h4.ema20<h4.ema50
    m15b=m15.close>m15.ema20 and m15.ema20>m15.ema50; m15s=m15.close<m15.ema20 and m15.ema20<m15.ema50
    m5b=m5.close>m5.ema20>m5.ema50 and m5.macd>m5.macd_signal and 50<=m5.rsi<=72
    m5s=m5.close<m5.ema20<m5.ema50 and m5.macd<m5.macd_signal and 28<=m5.rsi<=50
    m1b=m1.close>m1.ema20 and m1.macd>m1.macd_signal; m1s=m1.close<m1.ema20 and m1.macd<m1.macd_signal
    prevsh=float(p15.get("swing_high_prev",0) or 0); prevsl=float(p15.get("swing_low_prev",0) or 0)
    rh=float(m15.get("range_high_20",0) or 0); rl=float(m15.get("range_low_20",0) or 0)
    close=float(m15.close); high=float(m15.high); low=float(m15.low); vwap=float(m15.vwap)
    return {
        "price_15m":price,"open_15m":float(m15.open),"high_15m":float(m15.high),"low_15m":float(m15.low),"close_15m":float(m15.close),
        "atr_15m":atr,"atr_pct":atr/price*100 if price else None,
        "adx_15m":float(m15.adx),"regime":regime,
        "extension_atr":abs(price-float(m15.ema20))/atr if atr else None,
        "trend":{"1h_bull":bool(h1b),"1h_bear":bool(h1s),"4h_bull":bool(h4b),"4h_bear":bool(h4s),
                 "15m_bull":bool(m15b),"15m_bear":bool(m15s),"5m_bull":bool(m5b),"5m_bear":bool(m5s),
                 "1m_bull":bool(m1b),"1m_bear":bool(m1s),"5m_rsi":float(m5.rsi),
                 "5m_macd_delta":float(m5.macd-m5.macd_signal)},
        "structure":{"prev_swing_high":prevsh,"prev_swing_low":prevsl,"range_high_20":rh,"range_low_20":rl,
                     "bos_down":bool(prevsl>0 and close<prevsl),"bos_up":bool(prevsh>0 and close>prevsh),
                     "sweep_up_reject":bool(rh>0 and high>rh and close<rh),
                     "sweep_down_reclaim":bool(rl>0 and low<rl and close>rl)},
        "vwap_15m":vwap,"close_vs_vwap_pct":(close/vwap-1)*100 if vwap else None,
        "volume_ratio_15m":float(m15.vol_ratio)}

def run(args):
    ns, source_hash = load_builder(args.main)
    start,end=parse_utc(args.start),parse_utc(args.end)
    if end<=start: raise ValueError("--end must be after --start")
    # Production get_klines uses KLINE_LIMIT=300. Fetch 300 warm-up bars plus the target window.
    frames={}
    for tf,step in INTERVAL_MS.items():
        fetch_start=start-(KLINE_LIMIT+3)*step
        fetch_end=end+3*step
        print(f"FETCH {args.symbol} {tf}",flush=True)
        df=fetch_interval(args.symbol,tf,fetch_start,fetch_end)
        validate_contiguous(df,tf); frames[tf]=df
        print(f"FETCHED {tf}: {len(df)} contiguous candles; lookback=300",flush=True)
    m1=frames["1m"]
    eval_bars=m1[(m1.close_time+2_001>=start)&(m1.close_time+2_001<=end)]
    if eval_bars.empty: raise RuntimeError("No closed 1m candles in requested interval")
    opens=eval_bars.open_time.to_numpy(dtype=np.int64)
    if len(opens)>1 and not np.all(np.diff(opens)==60_000): raise RuntimeError("Missing 1m candle in replay window")
    scans=[]
    for _,bar in eval_bars.iterrows():
        scan_ms=int(bar.close_time)+2_001
        cutoff=scan_ms-2_000  # mirrors live closed-candle cutoff
        asof={tf:asof_closed(df,cutoff) for tf,df in frames.items()}
        short={tf:len(df) for tf,df in asof.items() if len(df)<KLINE_LIMIT}
        if short: raise RuntimeError(f"Insufficient closed lookback at {scan_ms}: {short}")
        diag={}
        signal=ns["build_signal_b"]("swap",args.symbol,asof,quote=None,diagnostics=diag)
        metrics=metric_snapshot(ns,asof)
        dt=datetime.fromtimestamp(scan_ms/1000,tz=timezone.utc)
        scans.append({
            "scan_time_utc":dt.isoformat(),"scan_time_moscow":dt.astimezone(ZoneInfo("Europe/Moscow")).isoformat(),
            "first_reject_reason":diag.get("reason"),"trend_checks":diag.get("trend_checks"),
            "bar_1m":{"open_time":int(bar.open_time),"open":float(bar.open),"high":float(bar.high),
                      "low":float(bar.low),"close":float(bar.close),"close_time":int(bar.close_time)},
            "signal":({"side":signal["side"],"entry":signal["entry"],"sl":signal["sl"],
                       "tp1":signal["tp1"],"tp2":signal["tp2"],"rr":signal["rr"],
                       "net_rr":signal["net_rr"],"quality_score":signal["quality_score"],
                       "score":signal["score"],"setup_key":signal["setup_key"]} if signal else None),
            "metrics":metrics})
    counts={}
    for row in scans:
        key=row["first_reject_reason"] or "ACCEPTED"; counts[key]=counts.get(key,0)+1
    accepted=next((row for row in scans if row["signal"]),None)
    level_audit=None
    if accepted:
        sig=accepted["signal"]
        accepted_scan=parse_utc(accepted["scan_time_utc"])
        first_future_open=(accepted_scan//60_000)*60_000
        future=m1[(m1.open_time>=first_future_open)&(m1.open_time<end)]
        events=[]
        for _,candle in future.iterrows():
            hits=[]
            if sig["side"]=="BUY":
                if float(candle.high)>=sig["tp1"]: hits.append("TP1")
                if float(candle.high)>=sig["tp2"]: hits.append("TP2")
                if float(candle.low)<=sig["sl"]: hits.append("SL")
            else:
                if float(candle.low)<=sig["tp1"]: hits.append("TP1")
                if float(candle.low)<=sig["tp2"]: hits.append("TP2")
                if float(candle.high)>=sig["sl"]: hits.append("SL")
            if hits:
                events.append({"bar_open_utc":datetime.fromtimestamp(int(candle.open_time)/1000,tz=timezone.utc).isoformat(),
                               "hits":hits,"open":float(candle.open),"high":float(candle.high),
                               "low":float(candle.low),"close":float(candle.close)})
        def first_hit(name):
            return next((event for event in events if name in event["hits"]),None)
        level_audit={
            "candidate_scan_time_utc":accepted["scan_time_utc"],"side":sig["side"],
            "entry":sig["entry"],"sl":sig["sl"],"tp1":sig["tp1"],"tp2":sig["tp2"],
            "bars_checked_after_signal":len(future),
            "first_tp1_touch":first_hit("TP1"),"first_tp2_touch":first_hit("TP2"),
            "first_sl_touch":first_hit("SL"),"barrier_touch_events":events,
            "interpretation":"OHLC barrier touches only, not order fills or realized PnL. If multiple levels occur in one 1m bar, intrabar order is unknown."
        }
    report={
        "status":"completed","symbol":args.symbol,"market":"BingX USDT-M swap",
        "requested_window_utc":{"start":args.start,"end":args.end},"scan_count":len(scans),
        "level_touch_audit":level_audit,
        "scan_cadence":"one evaluation per closed 1m candle; not proof of exact production scheduler timing",
        "production_source":{"main_path":args.main,"sha256":source_hash,"KLINE_LIMIT":KLINE_LIMIT,
                             "builder":"AST-extracted verbatim build_signal_b and indicator helpers"},
        "assumptions":["latest 300 closed candles per timeframe, matching production KLINE_LIMIT",
                       "quote=None, matching production candidate builder call before live-quote validation",
                       "environment defaults for fees/spread/slippage are those loaded from main.py in this runner",
                       "candidate-gate replay only; no message-delivery, user-entry, order-fill or PnL claim"],
        "first_reject_counts":counts,"scans":scans}
    Path(args.output).parent.mkdir(parents=True,exist_ok=True)
    Path(args.output).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print("BCH_REPLAY_SUMMARY_BEGIN")
    print(json.dumps({"scan_count":len(scans),"first_reject_counts":counts,"output":args.output,
                      "source_sha256":source_hash},ensure_ascii=False,indent=2))
    print("BCH_REPLAY_SUMMARY_END")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--symbol",default="BCH-USDT")
    p.add_argument("--start",default="2026-11-29T18:30:00Z")
    p.add_argument("--end",default="2026-11-29T20:05:00Z")
    p.add_argument("--main",default="main.py")
    p.add_argument("--output",default="artifacts/bch_strategy_b_replay.json")
    args=p.parse_args()
    try: run(args)
    except Exception as exc:
        Path(args.output).parent.mkdir(parents=True,exist_ok=True)
        Path(args.output).write_text(json.dumps({"status":"blocked_or_failed","symbol":args.symbol,
            "requested_window_utc":{"start":args.start,"end":args.end},"error_type":type(exc).__name__,
            "error":str(exc)},ensure_ascii=False,indent=2),encoding="utf-8")
        raise
