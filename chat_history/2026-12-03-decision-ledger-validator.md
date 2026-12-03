# 2026-12-03 — PR #134 merge and decision-ledger validator

## Verified merges
- PR #134 documentation-only continuity/archive update passed exact-head CI #47105367049 on `025891db5b63db2e9089a025ff57e0a8654113da` and merged into `main` at `8661e736591b9841bb30df762d665afc359db4e4`.
- PR #133 immutable decision-ledger design contract passed exact-head CI #46989948525 and merged into `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`.

## CI evidence
- PR #134 regression CI passed compile/import, safe defaults, deterministic addon/reliability/API/scan, signal/balance/position, persistence, Strategy B, WebSocket, historicalTrades, BCH replay and early-reversal offline tests. Optional live diagnostics/replays/backtest were skipped.
- PR #133 CI passed compile/import, safe defaults, deterministic strategy/research tests, EVAA helper tests, public BingX spot-perpetual smoke and 180d spot-perpetual backtest stage. Optional EVAA source audit, 7d/futures portfolio/cross-sectional/BingX-only/microstructure/walk-forward stages were skipped. No profitability conclusion.

## Decision Ledger next slice
- Open PR #135: https://github.com/danil0555/gold-bot/pull/135
- Head `36e0ee694565c7e330cef5db1aa6ea56dd3b8a9c`; base research branch `5f474ab301ba06183b11ea0a5e8b89521855a4fc`.
- Adds offline NDJSON event validator, fixtures, CI test integration and docs. Validates envelope/schema, unique IDs, per-decision ordering, terminal/lifecycle consistency, explicit missing reasons and no-lookahead feature/candle times.
- Exact-head workflow #47105830052 was in progress at checkpoint time. Review and exact-head validation required before merge. This is not production instrumentation or a durable event store.

## Capture
Four-hour capture #46935600634 remains one UTC date. At least three more qualifying UTC dates are required for the existing four-date gate. Capture dispatch remains manual; no new run was started.

## Safety
Production `main.py` remains blob `f7146677f4f59ef624c396e13453cca9236af3a3`. No production code, DB/schema, strategy, risk, leverage, SL/TP, secrets, private exchange endpoints, FadeHost or deployment changed.
