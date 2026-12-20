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
