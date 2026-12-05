# 2026-12-05 — Bounded Decision Ledger queue design

## Verified GitHub state
- PR #140 Draft/open at a79c051c0693007279275e1dcdc11dc33e31f484.
- PR #141 Draft/open at 9026e970fbc030cc4734dd4cb019c7e2479290c.
- PR #142 Draft/open at 14b197d39143fb5b8a0c375cf96925cada001d54.
- PR #143 Draft/open at e8f4ca490a62ef7d833a406daf44d849b16012f9.
- None merged.
- PR #143 exact-head CI #47547833876 passed: 184 deterministic tests (5.17s) and 5 EVAA tests (0.25s). All conditional live/historical research steps were skipped.
- PR #141 run #47547970346 ended cancelled. Compile, dependencies, safe runtime import/defaults and multiple deterministic test groups had passed before cancellation during Strategy B REST candle-source regression. This is not a pass and available job summary does not establish a test failure. No confirmed exact-head CI run for latest PR #141 head 9026e970fbc030cc4734dd4cb019c7e2479290c.
- No exact-head CI run found for PR #142 design commit 14b197d39143fb5b8a0c375cf96925cada001d54.

## PR #142 bounded async queue design
Updated research/decision-ledger/WRITER_STORAGE_DESIGN.md in commit 14b197d39143fb5b8a0c375cf96925cada001d54:
- Use asyncio.Queue(maxsize=N), one consumer and one dedicated single-thread executor; open/use/close SQLite connection only on that thread.
- Enqueue is not durable acknowledgment; each immutable batch gets a ticket; resolve ticket only after SQLite COMMIT.
- Use non-blocking put_nowait. Queue full is a typed failure; no silent drop, overwrite, coalescing or reordering.
- Do not let observer queue saturation change Strategy B decisions. Fail open for trading, mark ledger incomplete, expose counters.
- In-memory queue is not durable. Process loss can discard uncommitted queued batches; durable acknowledgments only apply to committed rows.
- A versioned scan lifecycle extension is needed: durable scan_started before candidate events; final scan_finished after drain with planned/attempted/enqueued/committed/queue-full/append-failed/cancelled/API/internal/early-cap counts; completeness is false for any known loss or unscanned symbol.
- A scan_started without scan_finished marks crash-interrupted scan incomplete. If scan_started itself was never committed, internal evidence of the scan does not exist.
- Graceful shutdown drains and awaits acknowledgments before final event, integrity check and close. Worker errors fail outstanding tickets and stop accepting new events pending explicit recovery.
- Do not claim exactly-once capture; reconcile immutable event IDs and classify unacknowledged tickets as unknown/incomplete.
- This is design only; no queue code or production hooks.

## PR #141 CI observation
The latest docs archive branch had several commits while CI was in progress; run #47547970346 ended cancelled. Do not claim CI success. After archive files are finalized, allow a single exact-head CI run to complete without further commits to that branch.

## Next
1. Inspect PR #142 CI and review design for lifecycle/cancellation/overload edge cases.
2. If sound, implement standalone research-only async queue prototype and deterministic overload, shutdown, append failure, worker failure and restart tests on PR #143.
3. No production instrumentation, database writes, Strategy B/risk/leverage changes, merges or deployments without explicit authorization.
