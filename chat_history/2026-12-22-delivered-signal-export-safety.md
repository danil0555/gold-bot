# 2026-12-22 — recipient-scoped delivered-signal export safety audit

## Sources inspected
- `scripts/signal_api.py`, `scripts/telegram_outbox.py`, `main.py` startup gate and `tests/test_signal_api.py` on GitHub main.
- No production DB access, database copy, environment change or API enablement.

## Findings
- Mini App signal API starts only when `ENABLE_SIGNAL_API` is truthy; default is false.
- HMAC validation of Telegram initData and auth freshness, server-derived user_id, active-user check, recipient join on telegram_outbox, status sent and non-null sent_at.
- SQLite opens mode=ro with query_only. API exposes paginated active/history, detail and events; list limit max 50.
- Legacy signals.result is nulled and status NOT_TRACKED. Tests cover recipient isolation, undelivered states, missing sent_at, inactive users, HMAC, origin and no-store.
- Outbox clears payload_json after acknowledged send, so payload is not a durable copy of the exact Telegram message. Signal fields plus sent_at support a research snapshot, but do not prove a fill.

## Decision
No approved automated way to retrieve historical recipient-scoped signals while API remains off and production DB access is prohibited. Do not enable API or touch production DB in this run. Safe next route is a separately approved short-lived authenticated read-only export through the existing API or a minimal export endpoint with identical auth and delivery filters; then save a hashed, minimal research artifact and replay offline.

No return, win rate or PnL was calculated. Level-entry signals remain excluded until a deterministic confirmation event exists. Costs (fees, spread, slippage, funding exposure) must be sourced before net results.
