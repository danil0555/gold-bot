# WebSocket handshake and delivery reliability audit

**Date:** 2026-12-01  
**Repository:** `danil0555/gold-bot`  
**Verified main after code merge:** `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`

## Completed

- PR #90 merged documentation archive: `b3b17f1928b637d2683e9d97b6ba3b43ee113940`; exact-head CI run `46518582391` passed on `fc86ca6cd2ff5805169e04bde479a233b776f3f9`.
- Read current `main.py`, WebSocket handshake/stream loop, `_update_ws_trade()`, `broadcast_signal()`, `save_signal()`, and existing reconnect tests.
- Found that `_await_ws_subscription_acks()` consumed socket messages while waiting for all correlated ACKs but ignored trade payloads received before the final ACK.
- PR #91 merged the isolated fix: a shared decoded-payload router is used during both ACK wait and steady-state stream processing. Early handshake trades are passed to the existing diagnostic aggregator.
- Added deterministic regression test that injects a BTC-USDT trade frame before the final subscription ACK and verifies it is aggregated.
- PR #91 exact-head CI run `46528409814` passed on `570f92479a7683a3a467468264dc237055f75e04`. All mandatory steps passed, including WebSocket reconnect lifecycle tests and offline regression suites. Optional network-dependent replay/research steps were skipped by workflow conditions.

## WebSocket limitations that remain

- Reconnects still do not backfill trades missed during disconnect.
- No per-symbol sequence-gap or minute-coverage reconciliation proves that every trade was received.
- `stream_epoch` records successful subscription acknowledgements only; it is not evidence of complete feed delivery.
- A trade-built minute may be incomplete even if it is locally marked closed after a later minute arrives.
- Therefore WebSocket remains diagnostic-only and Strategy B continues to use REST 1m candles as its authoritative source. Do not promote WS candles without backfill/reconciliation and evidence.

## Signal delivery reliability findings

- `save_signal()` commits the signal row and creation audit event before Telegram broadcast begins.
- `broadcast_signal()` attempts each active user sequentially, logs per-user failures, and continues. It does not roll back the saved signal and has no durable per-user delivery ledger or retry queue.
- A process crash after persistence but before a user's send can leave a saved signal undelivered.
- A blind retry after an ambiguous network timeout can duplicate a message if Telegram accepted it but the client did not receive confirmation.
- Next safe design task: specify a durable outbox with explicit delivery states such as pending, sent, permanent_failure and unknown; define idempotency keys and conservative handling of ambiguous outcomes. Do not implement schema changes or retries until a separate migration review and production SQLite backup/integrity evidence are available.

## Safety and deployment

- No Strategy B formulas, gates, thresholds, risk, leverage, SL/TP, database schema, credentials, or real-order behavior changed.
- No FadeHost deployment/restart, DB migration/recreation, or live exchange order was performed.
- Last known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; GitHub main deployment is unverified.
- PR #21 remains held pending actual production SQLite integrity/FK evidence.
