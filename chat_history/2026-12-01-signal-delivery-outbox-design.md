# Signal delivery outbox — design and migration gate

**Date:** 2026-12-01  
**Repository baseline:** `cba6d0e472bf73170d841b36d0d6c44a22b23667`  
**Status:** design only; no production code or database changes

## 1. Current verified flow

### Background scan
1. `background_scan()` checks whether any active users exist.
2. It calls `scan_market(strategy_version=STRATEGY_B)`.
3. `scan_market()` calls `save_signal()` for an accepted signal.
4. `save_signal()` inserts the signal and its `created` audit event in one SQLite transaction, then commits.
5. After `scan_market()` returns, `background_scan()` calls `broadcast_signal()`.
6. `broadcast_signal()` reads active users and sends sequential Telegram messages.

The signal transaction and Telegram sends are separate. A crash after step 4 but before/during step 5/6 can leave one or more users without a notification. A send exception is logged and processing continues; there is no durable retry record.

### Manual scan
- The manual scan handler calls the same `scan_market()`, then sends each returned signal directly to the initiating user via `message.answer()`.
- It does not use `broadcast_signal()`.
- A future outbox must not accidentally turn a manual scan into a broadcast to every subscriber.

### Recipient preference gap
- `user_settings.notifications` exists and is initialized to 1.
- Current `broadcast_signal()` selects `users.is_active=1` but does not join/filter `user_settings.notifications`.
- The manual handler sends directly to the requesting user and also does not inspect that preference.
- Confirm whether this preference is intended to suppress all signal messages or only background broadcasts before implementation.

## 2. Required delivery model

### Atomic enqueue
The accepted signal, its `created` event, and all delivery-intent rows must be committed in one SQLite transaction. If any enqueue insert fails, the whole transaction rolls back. Never save a signal and create delivery rows in a later independent transaction.

Introduce an explicit recipient snapshot at scan start:
- Background scan: active subscribers whose notification preference is enabled (after the product decision above).
- Manual scan: only the requesting user, subject to the confirmed preference semantics.
- Do not infer the audience inside `save_signal()`; pass an explicit delivery scope/recipient list from the scan caller.
- The scan must retain the same recipient snapshot throughout that scan even if users change settings mid-cycle. The next scan uses the new settings.

A unique constraint on `(signal_id, user_id)` prevents duplicate intents for the same signal/user. Keep a deterministic idempotency key derived from those IDs for logs and tests. A duplicate enqueue must be a no-op, not a second message.

### Suggested table (not approved for migration yet)
`signal_deliveries`:
- `id` primary key
- `signal_id` foreign key to `signals(id)`
- `user_id` foreign key to `users(user_id)`
- `status`: `pending | sending | sent | permanent_failure | unknown`
- `attempt_count`, `next_attempt_at`
- `lease_token`, `lease_until`
- `telegram_message_id` (nullable)
- `last_error` (sanitized, bounded; never tokens or sensitive payloads)
- `created_at`, `updated_at`, `sent_at`
- unique `(signal_id, user_id)`
- indexes for due pending rows and expired leases

Use a restrictive, reviewed deletion policy. Do not cascade-delete delivery evidence when a user or signal is deactivated; define retention/cleanup separately. Store the minimum required message metadata; avoid duplicating the full formatted signal text unless there is a specific audit requirement.

## 3. Worker semantics

1. Claim a due `pending` row transactionally as `sending`, assign a random lease token and bounded lease expiry, increment attempt count, then commit before network I/O.
2. Send one Telegram message outside the DB transaction. Never hold a SQLite write transaction open during network I/O.
3. On a confirmed Telegram success, mark `sent` only if the lease token still matches; store message ID and sent timestamp.
4. On a definite permanent API rejection (e.g. recipient blocked the bot), mark `permanent_failure`.
5. On a definite retryable rejection with a clear provider response (e.g. rate limit with retry delay), return to `pending` with bounded exponential backoff and provider retry delay.
6. On timeout, connection reset, process crash or lease expiry after request may have reached Telegram, mark `unknown` rather than silently retrying.
7. Do not automatically convert expired `sending` rows to `pending`. The external send may have succeeded before the process died.

## 4. Exactly-once limitation

SQLite can atomically persist signal + delivery intent, but it cannot atomically commit with Telegram's external send operation. Without a provider-supported idempotency key or a reliable message-status lookup, exactly-once delivery is not achievable.

There are two explicit policies:
- **At-most-once:** never retry ambiguous `unknown` outcomes automatically. Avoids duplicate notices but can lose a notice if the send did not reach Telegram.
- **At-least-once:** retry ambiguous outcomes. Improves eventual delivery but can duplicate a notice if Telegram accepted the first send.

Default recommendation: use conservative at-most-once handling for ambiguous sends, keep `unknown` visible in diagnostics, and require explicit operational policy before manual resend. Retry only outcomes proven not delivered.

## 5. Migration and rollout gates

Do not implement the schema or enable a worker until all gates pass:
- Obtain a fresh production SQLite backup from the actual mounted DB.
- Verify backup and source with `PRAGMA integrity_check` and `PRAGMA foreign_key_check`; record outputs and DB path/mount.
- Review migration against the exact deployed schema and backup/restore procedure.
- Keep migration additive and idempotent; never recreate or replace existing tables/data.
- Test old DB fixture migration, repeated startup, rollback on partial migration, backup failure, and read-only/disk-full failures.
- Add deterministic tests for atomic signal+event+delivery enqueue, unique idempotency, recipient-scope separation, preference handling, user deactivation, Telegram 429, permanent errors, timeout-after-acceptance, process crash before send, crash after send before marking sent, lease expiry and restart.
- Exact-head CI must pass before merge. Deploy remains a separate user-authorized action; do not restart/redeploy automatically.

## 6. Current scope and safety

This document is design-only. No strategy gates/formulas, risk, leverage, SL/TP, production schema, credentials, exchange order execution or deployment changed. Strategy B remains signal-only; REST 1m remains authoritative. PR #21 remains held pending actual production DB evidence.

## 7. Merge and verification record

- PR: https://github.com/danil0555/gold-bot/pull/93
- Exact tested head: `364b1eaa07b48db74e9404d740f73545ae57d82f`
- Exact-head GitHub Actions run: `46530532636`, all mandatory steps successful.
- Merge commit: `43ccabf5312126684929e7e7fcf40fed4b43130a`.
- The PR changed documentation only. No production code, DB schema, strategy behavior, credentials, exchange orders or deployment changed.
