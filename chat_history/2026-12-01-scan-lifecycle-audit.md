# 2026-12-01 — scan lifecycle audit and PR #89

## Verified GitHub state
- Base `main` before this documentation archive: `928bdc1c49428991fc86f216ce26011146060458`.
- PR #89: https://github.com/danil0555/gold-bot/pull/89
- Head `ce7687fe98a712f8a66a6ea004a8ff9766b10d09`; exact-head CI run `46518260224` completed successfully.
- PR #89 changed only `tests/test_scan_diagnostics.py` (+83 lines). Added:
  - B-only `MAX_SIGNALS_PER_CYCLE` early-stop test; asserts two symbols are analyzed/saved, final counts reflect 2/4, partial symbol outcomes are preserved, and the scan is finalized.
  - Cancellation while waiting for `_scan_lock`; asserts cancellation before entering the critical section leaves prior diagnostics/counters unchanged.
- PR #89 merged by squash as `928bdc1c49428991fc86f216ce26011146060458`.

## Read-only scan lifecycle findings
- `scan_market()` acquires `_scan_lock` before mutating active-scan state. Cancellation while waiting for the lock does not mark a scan active.
- Stale-signal expiry/preparation failure finalizes active diagnostics and re-raises the original exception (PR #83 regression coverage).
- Cancellation during per-symbol analysis does not count the interrupted symbol as completed (PR #82).
- Cancellation during optional C/D/E post-pass finalizes scan diagnostics and re-raises cancellation (PR #80). C/D/E remain disabled by default.
- Per-symbol API/internal errors are isolated and do not leave the whole scan active.
- B-only early exit at `MAX_SIGNALS_PER_CYCLE` reaches the common finalization block; PR #89 now pins this behavior.
- `background_scan()` re-raises cancellation and sleeps between cycles after normal/error completion.
- No confirmed runtime defect requiring a production code change was found in the reviewed paths. No production code was changed.

## WebSocket completeness observation
- `_await_ws_subscription_acks()` reads socket messages while waiting for all correlated subscription ACKs, but ignores non-ACK payloads. Trade messages arriving during the handshake are therefore not buffered/replayed.
- Reconnect handling clears in-flight partial minutes and does not backfill missed trade prints. This means ACK success and stream epoch are not evidence of continuous feed completeness.
- This remains acceptable only because WS is diagnostic-only and Strategy B uses REST 1m candles as authoritative input. Do not promote WS candles into Strategy B without a separate completeness design, backfill/reconciliation and evidence.

## Other operational observation
- `broadcast_signal()` logs per-user send failures and continues; saved signals are not rolled back. Retry delivery would require an idempotency design to avoid duplicates. No delivery changes made.

## Safety and deployment
- Strategy B formulas, gates, thresholds, risk, leverage, SL/TP, DB, credentials and real-order behavior were unchanged.
- No FadeHost access/redeploy/restart, DB migration/recreation, secret changes or real exchange orders.
- Last known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; current GitHub main is not verified deployed.
- PR #21 remains draft/held pending actual production SQLite integrity and foreign-key evidence.

## Next tasks
1. Continue WS completeness review; REST remains authoritative.
2. Consider delivery observability/idempotency design without enabling blind retries.
3. Keep PR #21 held pending DB evidence.
4. Keep early-reversal research disconnected from production signals.
