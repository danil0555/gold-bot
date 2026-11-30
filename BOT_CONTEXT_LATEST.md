# Trading Bot — latest verified context supplement

> Updated: 2026-12-01  
> Canonical background: see `BOT_CONTEXT.md`. This supplement supersedes its older GitHub/PR checkpoint where the two conflict.

## Current repository
- Repository: https://github.com/danil0555/gold-bot
- Current `main`: `e878c09911d65b658a9b01e96f4ea6436a01022d`.
- PR #87 merged: Strategy B boundary tests; exact-head CI `46509486505` passed on `49a4c3e9f511b7152b19d00c0252926345d28ca7`.
- PR #88 merged: documentation archive; exact-head CI `46514325272` passed on `a46aea337b8896c1176c4d116e306279f25661e2`.
- PR #89 merged: scan-cap finalization and cancellation-before-lock regression tests; exact-head CI `46518260224` passed on `ce7687fe98a712f8a66a6ea004a8ff9766b10d09`.
- PR #90 merged: documentation archive; exact-head CI run `46518582391` passed on `fc86ca6cd2ff5805169e04bde479a233b776f3f9`; merge SHA `b3b17f1928b637d2683e9d97b6ba3b43ee113940`.
- PR #91 merged: preserve WebSocket trade frames arriving during subscription ACK wait; exact-head CI run `46528409814` passed on `570f92479a7683a3a467468264dc237055f75e04`; merge SHA `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`.
- PR #92 merged: documentation archive and delivery reliability audit; exact-head CI run `46528741618` passed on `2f3f58cfb98a922a83eb30dff5f000a3399c5f87`; merge SHA `cba6d0e472bf73170d841b36d0d6c44a22b23667`.
- PR #93 merged: outbox design and migration gates; exact-head CI run `46530532636` passed on `364b1eaa07b48db74e9404d740f73545ae57d82f`; merge SHA `43ccabf5312126684929e7e7fcf40fed4b43130a`. Docs-only: no production code/schema/strategy/credentials/deployment changes.
- PR #94 merged: documentation archive for the outbox design; exact-head CI run `46535320151` passed on `598f2013afe332b26cfa14e4b24f8246cbb87759`; merge SHA `e64912cb8b2adeea46d7191de08bf044f6ff5b6d`. Docs-only.
- PR #95 merged: WebSocket diagnostic buffer now contains WS-only candles and is cleared across reconnect boundaries; exact-head CI run `46535892297` passed on `dca5285234ab32bd466a27807a31e8f67437f099`; merge SHA `e878c09911d65b658a9b01e96f4ea6436a01022d`. Strategy B remains REST-authoritative; no DB, risk, order or deployment changes.
- PR #96 open: tests minimum contiguous WS minute window, missing-minute gap, stale tail and not-yet-closed tail; clarifies reconnect reset docstring. Head `3e6179d9f10ce2dc6f44b7e107473ece6ddc6301`; CI run `46536775033` is in progress. Do not merge until all mandatory checks pass on this exact head.

## Delivery audit and outbox design
- `broadcast_signal()` selects `users.is_active=1` and does not consult `user_settings.notifications`, despite that preference column existing and defaulting to 1. Manual scan sends directly to the requesting user and bypasses broadcast. Confirm intended preference semantics before implementation.
- `scan_market()` is called by background and manual flows. Preserve distinct recipient scopes: background scan snapshots eligible active subscribers; manual scan snapshots only the initiating user. Enqueue each `(signal_id,user_id)` atomically with the signal row and `created` audit event.
- Design is in `planned_tasks/signal-delivery-outbox-design.md`. Proposed states: `pending|sending|sent|permanent_failure|unknown`; unique `(signal_id,user_id)`; lease-based claims; network I/O outside DB transaction.
- Exactly-once Telegram delivery cannot be guaranteed with SQLite alone. Ambiguous timeout/reset/crash after request may have reached Telegram must not be blindly retried; conservative design records `unknown` until an explicit resend policy is approved.
- No outbox schema or worker has been implemented. Production SQLite backup, `integrity_check`, `foreign_key_check`, migration review and failure/restart tests are prerequisites.

## Production constraints
- Strategy B only as production baseline; keep formulas, gates and thresholds unchanged absent evidence and explicit approval.
- Risk sizing 10% per signal; fixed leverage 5x; TP1 1.8R; TP2 3R. C/D/E remain disabled by default.
- BingX USDT-M Futures, Telegram signal generation only; real exchange orders remain disabled.
- No FadeHost deploy/restart, DB migration/recreation, secret changes or real orders were performed.
- Last known FadeHost deployed SHA: `f07741335840ff4b22499eec4c5201290adf663b`. Current GitHub main is not verified deployed. User must manually choose Redeploy (pull latest), not Restart, if later authorized; preserve env vars and persistent disk/DB settings.

## Other verified audit results
- PR #89 pins B-only signal-cap finalization and cancellation while waiting for `_scan_lock`.
- PR #91 fixes one WebSocket startup gap: decoded trade payloads arriving while waiting for subscription ACKs are routed into the diagnostic aggregator. Reconnects still do not backfill missed trades; stream epoch is not a completeness guarantee; minute gaps/coverage are not reconciled. WS remains diagnostic-only; REST 1m remains authoritative for Strategy B.
- Signal delivery currently has no durable per-user ledger/retry queue. A crash after signal persistence but before/during broadcast can lose a notification; a blind retry after an ambiguous send can duplicate it.
- PR #21 remains held pending actual production SQLite integrity/FK evidence; atomicity changes already landed in PR #53.
- Early-reversal research remains disconnected from live signals; results do not validate a production edge.

## Continuity
This file and `chat_history/` contain structured project summaries, not full transcripts of every prior ChatGPT conversation. At each new project session, read this supplement, `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the newest session summary and relevant `planned_tasks/` files, then verify GitHub/CI/deployment state.
