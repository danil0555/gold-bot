## 2026-11-30 — add-on post-pass cancellation fix

### Completed
- PR #80 merged: https://github.com/danil0555/gold-bot/pull/80
- Merge SHA: `e119b8a3c608694e5965ea20aedd6144b285131e`.
- Fixed cancellation cleanup when optional C/D/E analysis is interrupted: finalize scan diagnostics, preserve partial symbol results, clear active-scan/current-symbol state, log and re-raise `CancelledError`.
- Added an async regression test that cancels the add-on analyzer after Strategy B symbol processing and verifies the finalized scan state and partial diagnostics.

### Validation
- Exact-head Actions run `46434309354` passed on `24ffe8ed42c120e1238ca94061ff5c321292cfa7`.
- Compile/import/safe-default checks and every configured deterministic test group passed. Optional external research/replay/backtest steps were skipped by branch conditions.

### Safety and deployment
- C/D/E remain disabled by default.
- No Strategy B formulas/filters, risk, leverage, TP/SL, SQLite, credentials, order placement or deployment behavior changed.
- Latest GitHub `main`: `e119b8a3c608694e5965ea20aedd6144b285131e`.
- FadeHost deployment remains user-operated; latest known deployed SHA is still `f07741335840ff4b22499eec4c5201290adf663b`. PR #80 is not deployed.

### Next
- Continue audit of scan cancellation/timeout paths and Telegram diagnostics. Keep C/D/E disabled and do not alter Strategy B production gates without separate evidence and approval.
