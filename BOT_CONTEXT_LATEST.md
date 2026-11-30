# Trading Bot — latest verified context supplement

> Updated: 2026-12-01  
> Canonical background: see `BOT_CONTEXT.md`. This supplement supersedes its older GitHub/PR checkpoint where the two conflict.

## Current repository
- Repository: https://github.com/danil0555/gold-bot
- Current `main`: `fe61b2b237f2ef78cc5f92670c77bba0b1db141f`.
- PR #87 is merged. Exact head `49a4c3e9f511b7152b19d00c0252926345d28ca7`; exact-head CI run `46509486505` passed.
- PR #87 was test-only; only `tests/test_strategy_b_reversal_gates.py` changed. Details are in `chat_history/2026-12-01-strategy-b-boundary-matrix.md`.
- Open PR #21 remains draft/held; PRs #18, #17, #14, #13, #12, #11, #10 and #8 are research-lineage drafts, not production merges. Re-check current PR state at next session.

## Production constraints
- Strategy B only as production baseline; keep formulas, gates and thresholds unchanged absent evidence and explicit approval.
- Risk sizing 10% per signal; fixed leverage 5x; TP1 1.8R; TP2 3R. C/D/E remain disabled by default.
- Futures-only BingX USDT-M. Real exchange orders remain disabled.
- No FadeHost deploy/restart, DB migration/recreation, secret changes or real orders were performed.
- Last known FadeHost deployed SHA: `f07741335840ff4b22499eec4c5201290adf663b`. Current GitHub `main` is not verified deployed. User must manually choose Redeploy (pull latest), not Restart, if later authorized; preserve env vars and persistent disk/DB settings.

## Next verified work
1. Read-only scan lifecycle audit: `scan_market()` and `background_scan()`; inspect all exit/exception/cancellation paths and add deterministic tests before runtime edits.
2. WS completeness audit; subscription ACK and stream epoch are handshake diagnostics only. REST remains Strategy B source of truth.
3. PR #21 remains held until actual production SQLite integrity/FK evidence is supplied; atomicity changes already landed in PR #53.
4. Research early-reversal evaluator remains disconnected from live signals; current 7-day results do not validate an edge.

## Continuity
This file and `chat_history/` contain structured project summaries, not full transcripts of every prior ChatGPT conversation. At each new project session, read this supplement, `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the newest session summary and relevant `planned_tasks/` files, then verify GitHub/CI/deployment state.
