# Telegram outbox prototype — research note (2026-12-20)

## Verified production behavior
- main.py persists a signal and its created audit event in one SQLite transaction.
- scan_market() returns accepted signal objects; background_scan() then invokes broadcast_signal().
- broadcast_signal() sends to active users sequentially. Exceptions are logged, but no durable per-recipient queue or retry mechanism exists.
- Strategy B uses REST candle frames as authoritative. Existing regression test checks that WS 1m data does not replace REST input.
- This note and prototype do not alter production behavior.

## Prototype scope
- Research-only primitives in scripts/telegram_outbox.py; not imported by main.py.
- A unique (signal_id, user_id) row stores a stable JSON message payload and expiry.
- SQLite foreign keys reference existing signals and users tables.
- claim_next() uses BEGIN IMMEDIATE and a lease token; stale leases can be reclaimed after worker crash, with a hard attempt ceiling so repeated worker crashes cannot create infinite retries; a second connection cannot claim an unexpired lease.
- Retry logic supports Telegram retry_after, bounded exponential backoff, max attempts, terminal failure, and expiry before signal TTL.
- Exception text is scrubbed for bot-token-shaped strings before persistence.
- Terminal rows clear their stored message payload; schema creation uses transaction-preserving execute() calls rather than executescript().
- Message payload JSON is cleared after sent or terminal outcomes to reduce retention of user-specific message content.
- Schema initialization uses individual execute() calls, preserving the caller's SQLite transaction; a regression test verifies DDL rollback.
- Local isolated test result: 10 passed.

## Known design limits before integration
- This is not a Telegram dispatcher and does not send messages.
- claim_next() requires a dedicated connection with no active transaction. Caller commits status changes from mark_sent()/schedule_retry().
- A network send can outlive a lease unless the dispatcher chooses a lease longer than its Telegram request timeout and/or renews it.
- Exactly-once delivery is impossible across Telegram and SQLite: a crash after Telegram accepts the message but before mark_sent() commits can lead to a duplicate. The honest target is at-least-once.
- Before any production migration: test real SQLite transaction integration, recipient snapshot semantics, retry classification, TTL behavior, worker cancellation/shutdown, and backup/restore. Do not change FadeHost DB or production main.py without explicit approval.


## Integration boundary review against current main (2026-12-20)

The current call graph was checked directly in `main.py`:

- `background_scan()` calls `scan_market(strategy_version=STRATEGY_B)`, then broadcasts each returned signal.
- The manual `scan_market_callback()` also calls `scan_market()`, but sends returned signals only to the requesting user. It does not call `broadcast_signal()`.
- Both paths currently persist signals through the same `save_signal(sig)` function.
- `broadcast_signal()` snapshots active users and their balances, renders each message with `signal_text(signal, balance)`, then sends sequentially.
- `signal_text()` is a pure formatter with respect to the database; it can be used to create per-recipient message snapshots at enqueue time.

Therefore, the safe integration seam is explicit background-delivery intent passed from `background_scan()` through `scan_market()` to `save_signal()`. Only that path may enqueue recipients, inside the same SQLite transaction as signal + audit-event persistence. The manual path must remain non-broadcasting and must never create outbox rows for all subscribers.

### Additional pre-integration issue discovered

The `users` table has a `notifications` preference (default 1), but the current `broadcast_signal()` recipient query filters only `u.is_active=1` and does not consult notification preference. Before introducing the outbox, define and test the intended meaning of this setting. Recommended behavior is to respect explicit notification opt-out when selecting recipients; do not silently change existing production behavior as part of this research-only PR.

### Required integration design gates

1. Decide and test the authoritative subscription/notification predicate; snapshot eligible recipients and their balance at enqueue time.
2. Before sending, re-check that the user is still active and has not opted out, so queued messages do not bypass a later opt-out.
3. Keep the enqueue insert in the exact transaction that writes the signal and its created audit event; rollback must remove all three together.
4. Use a single lightweight dispatcher for the 256 MB runtime; set lease duration above the Telegram request timeout or implement lease renewal.
5. Classify Telegram failures: honor `retry_after` for rate limits, retry transient network/server failures, and mark permanent recipient/chat errors terminally.
6. On cancellation/shutdown, do not mark a message sent unless Telegram accepted it; retain the documented at-least-once duplicate window.
7. Test restart recovery, unsubscribe while queued, concurrent claimers, expired signals, DB backup/restore, and bounded memory before any production migration.
8. Keep manual scans, real-order settings, strategy logic, and production deployment untouched until separately reviewed and approved.

No production code or database was changed by this review.
