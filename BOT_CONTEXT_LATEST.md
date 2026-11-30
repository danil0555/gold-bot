# Trading Bot — latest verified context supplement

> Updated: 2026-12-01  
> Canonical background: see `BOT_CONTEXT.md`. This supplement supersedes its older GitHub/PR checkpoint where the two conflict.

## Current repository
- Repository: https://github.com/danil0555/gold-bot
- Current `main`: `928bdc1c49428991fc86f216ce26011146060458`.
- PR #87 merged: Strategy B boundary tests; exact-head CI `46509486505` passed on `49a4c3e9f511b7152b19d00c0252926345d28ca7`.
- PR #88 merged: documentation archive; exact-head CI `46514325272` passed on `a46aea337b8896c1176c4d116e306279f25661e2`.
- PR #89 merged: scan-cap finalization and cancellation-before-lock regression tests; exact-head CI `46518260224` passed on `ce7687fe98a712f8a66a6ea004a8ff9766b10d09`. Only `tests/test_scan_diagnostics.py` changed in PR #89.
- Latest session archive: `chat_history/2026-12-01-scan-lifecycle-audit.md`.

## Production constraints
- Strategy B only as production baseline; keep formulas, gates and thresholds unchanged absent evidence and explicit approval.
- Risk sizing 10% per signal; fixed leverage 5x; TP1 1.8R; TP2 3R. C/D/E remain disabled by default.
- Futures-only BingX USDT-M. Real exchange orders remain disabled.
- No FadeHost deploy/restart, DB migration/recreation, secret changes or real orders were performed.
- Last known FadeHost deployed SHA: `f07741335840ff4b22499eec4c5201290adf663b`. Current GitHub `main` is not verified deployed. User must manually choose Redeploy (pull latest), not Restart, if later authorized; preserve env vars and persistent disk/DB settings.

## Verified audit and next work
1. Read-only `scan_market()` / `background_scan()` audit found no confirmed runtime defect requiring a production change. PR #89 pins B-only signal-cap finalization and cancellation while waiting for `_scan_lock`.
2. WebSocket completeness remains unresolved: during subscription ACK wait, non-ACK messages (including trades) are ignored; reconnects do not backfill missed trades. WS remains diagnostic-only; REST 1m remains authoritative for Strategy B. Do not promote WS candles without a separate completeness design and evidence.
3. Consider broadcast delivery observability/idempotent retry design; current per-user send failures are logged and do not roll back saved signals. Do not introduce retries without idempotency.
4. PR #21 remains draft/held until actual production SQLite integrity/FK evidence is supplied; atomicity changes already landed in PR #53.
5. Research early-reversal evaluator remains disconnected from live signals; current 7-day results do not validate an edge.

## Continuity
This file and `chat_history/` contain structured project summaries, not full transcripts of every prior ChatGPT conversation. At each new project session, read this supplement, `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the newest session summary and relevant `planned_tasks/` files, then verify GitHub/CI/deployment state.
