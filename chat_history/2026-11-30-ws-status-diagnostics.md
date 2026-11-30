## 2026-11-30 — Telegram WebSocket status diagnostics

### Completed
- PR #74 merged: https://github.com/danil0555/gold-bot/pull/74
- Merge SHA: `b22e774ab49ab7866b61a57fda78a5522a316606`.
- Telegram system status now displays acknowledged/expected WebSocket subscriptions and stream epoch.
- Status text explicitly says that a successful subscription handshake does not guarantee complete market-data delivery.
- Added two deterministic formatter tests for normal values and malformed/missing values.

### Validation
- Exact-head GitHub Actions run #46410421538 passed on PR head `975dce4913ce14745949e354e6b6f2e081259c6b`.
- Python compilation, runtime safe-default import and every deterministic test group passed, including WebSocket reconnect lifecycle tests.
- Optional historical research/backtest steps were skipped by their branch conditions.

### Safety and deployment
- Observability only; no Strategy B formula/filter, REST candle authority, database, risk, leverage, TP/SL, credentials, signal generation or order behavior changed.
- No FadeHost deployment/restart and no live orders.
- Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; PR #74 is merged in GitHub but not verified deployed.

### Next
- Continue deterministic Strategy B gate coverage for 5m RSI/MACD boundaries, BOS vs sweep, VWAP, volume, raw score and net-RR, preserving production behavior.
