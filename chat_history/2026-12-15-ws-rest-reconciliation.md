# 2026-12-15 — read-only WS/REST candle reconciliation merged

- PR #188 added scripts/ws_rest_reconciliation.py and tests/test_ws_rest_reconciliation.py; exact-head full Python validation #49642845906 passed; merged at f478b0cad1bc0b8fe3cdb06fac53aa536a79ad44.
- Comparator only uses closed candles after a 2s grace period. Reports overlap, missing minutes on either side, invalid/duplicate rows, OHLC price divergence in bps and volume divergence in percent.
- It does not merge REST and WS data, fill gaps, or promote WS as authoritative. Strategy B remains on the existing REST closed-candle path.
- CI verifies neither event_driven_market_core nor ws_rest_reconciliation is imported by main.py. No production runtime, DB/schema, strategy, risk, orders, dependencies, or FadeHost changes.
- Next: feed-health per symbol (freshness, exchange/receive time, epoch, gaps, coverage, queue backlog) and replayable WS/REST fixture validation; only then consider a live shadow observer.
- Synthetic event-core benchmark #49642093007 remains a GitHub runner measurement, not a FadeHost estimate.
- Next user action: after 11:00 Moscow Dec 16, manually dispatch non-overlapping 12h B-C-D-E matrix replay from the workflow on main and send the completed URL. No FadeHost action.
