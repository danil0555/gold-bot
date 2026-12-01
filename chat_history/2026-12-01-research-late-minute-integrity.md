# 2026-12-01 — Research collector late-minute integrity

## Verified repository checkpoints
- PR #110 merged to `main` as `896acce31e043e22794453e61113ae2610efa409` after exact-head Python validation run `46642714143` (run #848) passed on `97ed9097a25d4d80fd87f9cc4ac92a1ac4fbdb8a`.
- `main` still has the same production `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3`; no production source change or FadeHost deployment occurred.

## Research collector defect and fix
- On `research/market-walkforward-regimes`, `MarketMinuteAggregator.flush_before()` persisted elapsed minute features but did not remember that `(symbol, minute_ts)` had been finalized.
- A late trade/depth event could recreate the old pending window. Its next flush used `INSERT OR REPLACE`, overwriting the previously complete minute with a partial late fragment.
- PR #111 added a finalized-minute set, rejected late trades/depth snapshots for finalized windows, and counters `late_trade_events` / `late_depth_events`.
- `flush_all()` also marks elapsed minutes finalized. Tests cover late trade and depth events after `flush_before()` and late trades after `flush_all()`.
- Exact push validation run #849 `46650355005` passed on `9b90fe965756f185ba18551d263d57ea39908637`: compileall, research branch safe-default runtime import, and all deterministic strategy/research tests.
- PR #111 merged to `research/market-walkforward-regimes` as `d049007f9f729b154a5ed677f894bc9dc8ab91f8`.

## Scope and limitation
- PR #111 is research-branch-only. `main` remains `896acce31e043e22794453e61113ae2610efa409`; production `main.py`, Strategy B, 10% risk setting, 5x leverage, TP/SL, DB, credentials, real-order behavior and FadeHost deployment were not changed.
- Finalized-minute keys are currently in memory for one collector process. The current Actions capture uses a fresh temporary SQLite DB for each run. Before supporting process restarts with a reused DB, initialize the finalized set from existing `minute_features` keys and add a reopen/recovery test.

## Next steps
1. Review the merged research collector guard and consider the SQLite-reopen limitation before any resumable capture workflow is introduced.
2. Obtain a second bounded historicalTrades probe (prefer ETH-USDT or another time window); user may need to manually dispatch the workflow from GitHub Actions. The assistant can retrieve the artifact directly after completion; no ZIP upload is needed.
3. Run a bounded closed-minute WS/REST/@kline_1m reconciliation sample; do not promote WS candles or implement reconnect backfill from the one BTC cursor sample.
4. Keep production Strategy B REST-authoritative and do not deploy research branch changes to FadeHost.
