# 2026-12-05 — Async Decision Ledger queue prototype

## Exact-head verification
- PR #141 head 20de608203a3c304fa856641dc8c297941e6820d passed CI #47551143387. Ten deterministic groups passed: 34, 66, 2, 4, 1, 26, 21, 5, 4 and 6 tests (169 total). Optional 7-day early-reversal diagnostic, BCH replay and 7-day backtest skipped.
- PR #142 design head 14b197d39143fb5b8a0c375cf96925cada001d54 passed CI #47551061528, including compile/import/default checks, deterministic tests, EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest. A later doc-only alignment commit a7ac4ca2f526cc429a0dc9669e83133e99c3617d updated the queue design to match the tested implementation pattern; no exact-head run for that later documentation-only commit was found.
- PR #143 exact-head push CI #47551645239 passed on 6ae327efec5c549d3f8cb7b15464d77a14a17ec7: 195 deterministic tests in 6.22s and 5 EVAA tests in 0.26s. Compile, safe defaults and deterministic groups passed. Conditional research steps skipped on push.
- PR #143 PR run #47551649977 on the same head passed compile, safe defaults, 195 deterministic tests, 5 EVAA tests and public BingX spot-perpetual smoke; the 180-day spot-perpetual backtest was still running at last check. Do not claim it passed until terminal.
- PR #140 remains Draft/open at a79c051c0693007279275e1dcdc11dc33e31f484.
- PR #141 remains Draft/open at 20de608203a3c304fa856641dc8c297941e6820d.
- PR #142 remains Draft/open at a7ac4ca2f526cc429a0dc9669e83133e99c3617d.
- PR #143 remains Draft/open at 6ae327efec5c549d3f8cb7b15464d77a14a17ec7.
- None merged.

## PR #143 implementation
Added:
- scripts/decision_ledger_async_writer.py
- tests/test_decision_ledger_async_writer.py
- CI invocation of the new test file in .github/workflows/python-validation.yml

Prototype behavior:
- bounded thread-safe queue.Queue with a dedicated worker thread; that worker exclusively opens, uses and closes the SQLite connection.
- limits on waiting queue items, events per batch, serialized bytes per batch and total outstanding payload bytes.
- deep-copied/canonical-validated immutable event snapshots.
- per-request ticket; durable acknowledgment only after append_events returns after SQLite COMMIT.
- async waiting via shielded asyncio.wrap_future; cancellation of a waiting coroutine does not cancel the queued write.
- typed queue-full, oversize, closed and startup failures; metrics for submitted/committed/append_failed/queue_full/pending bytes/depth/oldest age.
- graceful close drains accepted requests; startup timeout sends a shutdown marker to a late-starting worker.
- per-batch append failure is surfaced on its ticket; no automatic retry.

Eleven new deterministic tests cover commit acknowledgment, queue saturation, graceful drain, append failure, async cancellation, event/byte limits, close timeout/retry, malformed DB startup, caller mutation after enqueue, total outstanding-byte budget and late startup cleanup. The 195-test CI suite includes all 11.

## Remaining gaps — do not integrate yet
- No production hooks or main.py integration.
- No versioned scan_started/scan_finished lifecycle or persisted scan completeness counters.
- Queue-full and append errors are surfaced to the caller, but caller-side incomplete-scan persistence is not implemented.
- No process-kill recovery test, durable ticket registry or restart reconciliation helper; in-memory queued requests can be lost on process crash.
- No automatic retry; ambiguous commit outcomes must be reconciled by event IDs in a future step.
- No production shadow latency benchmark.
- Daemon worker requires explicit graceful close; interpreter shutdown is not a durability guarantee.
- Prototype is not tamper-proof against filesystem/database administrators; SHA-256 remains unkeyed.

## PR #142 design alignment
Updated research/decision-ledger/WRITER_STORAGE_DESIGN.md at a7ac4ca2f526cc429a0dc9669e83133e99c3617d to match the tested queue.Queue + dedicated worker-thread design instead of asyncio.Queue + executor. Single-thread SQLite ownership, byte bounds and commit acknowledgment remain required. This doc-only head has no exact-head CI result yet.

## Production boundary
No production main.py, DB, Strategy B, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. All four PRs remain Draft/unmerged.

## Next
1. Confirm terminal state of PR #143 PR run #47551649977.
2. Review worker fatal-error/shutdown edges and define versioned scan_started/scan_finished completeness semantics.
3. Do not integrate production hooks or merge PRs without explicit authorization.
