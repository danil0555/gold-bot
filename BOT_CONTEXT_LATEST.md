# Trading Bot — latest verified context supplement

> Updated: 2026-12-01  
> Canonical background: see `BOT_CONTEXT.md`. This supplement supersedes its older GitHub/PR checkpoint where the two conflict.

## Current repository
- Repository: https://github.com/danil0555/gold-bot
- Current `main`: `cba6d0e472bf73170d841b36d0d6c44a22b23667`.
- PR #87 merged: Strategy B boundary tests; exact-head CI `46509486505` passed on `49a4c3e9f511b7152b19d00c0252926345d28ca7`.
- PR #88 merged: documentation archive; exact-head CI `46514325272` passed on `a46aea337b8896c1176c4d116e306279f25661e2`.
- PR #89 merged: scan-cap finalization and cancellation-before-lock regression tests; exact-head CI `46518260224` passed on `ce7687fe98a712f8a66a6ea004a8ff9766b10d09`. Only `tests/test_scan_diagnostics.py` changed in PR #89.
- PR #90 merged: documentation archive; exact-head CI run `46518582391` passed on `fc86ca6cd2ff5805169e04bde479a233b776f3f9`; merge SHA `b3b17f1928b637d2683e9d97b6ba3b43ee113940`.
- PR #91 merged: preserve WebSocket trade frames arriving during subscription ACK wait; exact-head CI run `46528409814` passed on `570f92479a7683a3a467468264dc237055f75e04`; merge SHA `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`.
- PR #92 merged: documentation archive and delivery reliability audit; exact-head CI run `46528741618` passed on `2f3f58cfb98a922a83eb30dff5f000a3399c5f87`; merge SHA `cba6d0e472bf73170d841b36d0d6c44a22b23667`.
- Latest session archives: `chat_history/2026-12-01-scan-lifecycle-audit.md` and `chat_history/2026-12-01-ws-handshake-and-delivery-audit.md`.

## Delivery audit details
- `broadcast_signal()` currently selects every `users.is_active=1` user and does not consult `user_settings.notifications`, despite that preference column existing and defaulting to 1. The manual scan handler sends directly to the requesting user and bypasses the broadcast function. Confirm intended notification-preference semantics before implementing a unified outbox.
- `scan_market()` is called by both background scanning and manual scanning. An outbox must preserve the audience distinction: background scan snapshots eligible active subscribers; manual scan snapshots only the initiating user. Enqueue each `(signal_id, user_id)` atomically with the signal row and `created` audit event. Do not enqueue to all users for a manual scan.

## Production constraints
- Strategy B only as production baseline; keep formulas, gates and thresholds unchanged absent evidence and explicit approval.
- Risk sizing 10% per signal; fixed leverage 5x; TP1 1.8R; TP2 3R. C/D/E remain disabled by default.
- Futures-only BingX USDT-M. Real exchange orders remain disabled.
- No FadeHost deploy/restart, DB migration/recreation, secret changes or real orders were performed.
- Last known FadeHost deployed SHA: `f07741335840ff4b22499eec4c5201290adf663b`. Current GitHub `main` is not verified deployed. User must manually choose Redeploy (pull latest), not Restart, if later authorized; preserve env vars and persistent disk/DB settings.

## Verified audit and next work
1. Read-only `scan_market()` / `background_scan()` audit found no confirmed runtime defect requiring a production change. PR #89 pins B-only signal-cap finalization and cancellation while waiting for `_scan_lock`.
2. PR #91 fixes one WebSocket startup gap: decoded trade payloads arriving while waiting for subscription ACKs are now routed into the diagnostic aggregator. Deterministic handshake regression test and exact-head CI passed. Completeness remains unresolved: reconnects do not backfill missed trades, stream_epoch is not a completeness guarantee, and minute gaps/coverage are not reconciled. WS remains diagnostic-only; REST 1m remains authoritative for Strategy B. Do not promote WS candles without a separate completeness design and evidence.
3. Delivery audit: `save_signal()` commits the signal before `broadcast_signal()` sends per-user Telegram messages. Per-user failures are logged and later users are still attempted, but there is no durable per-user delivery ledger or retry queue. A process crash between save and send can lose a notification; a blind retry after an ambiguous timeout can duplicate it. A design-only outbox specification is in `planned_tasks/signal-delivery-outbox-design.md`; no schema/code changes yet. The spec requires explicit recipient snapshots and pending/sending/sent/permanent_failure/unknown states, and a separately reviewed DB migration with production backup/integrity evidence.
4. PR #21 remains draft/held until actual production SQLite integrity/FK evidence is supplied; atomicity changes already landed in PR #53.
5. Research early-reversal evaluator remains disconnected from live signals; current 7-day results do not validate an edge.

## Continuity
This file and `chat_history/` contain structured project summaries, not full transcripts of every prior ChatGPT conversation. At each new project session, read this supplement, `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the newest session summary and relevant `planned_tasks/` files, then verify GitHub/CI/deployment state.
