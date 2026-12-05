# 2026-12-05 — PR #141 CI and Decision Ledger writer failure-path tests

## Verified state
- PR #141 exact-head CI #47522532962 passed on 1c6f792e04797dbcbc7bea121445f8a7e1bcf253. It ran compile/dependency setup, safe runtime import/default checks and deterministic regression groups. Conditional EVAA historical audit, BCH replay and 7-day backtest were skipped.
- PR #140 remains Draft/open at a79c051c0693007279275e1dcdc11dc33e31f484.
- PR #141 remains Draft/open at 1c6f792e04797dbcbc7bea121445f8a7e1bcf253.
- PR #142 remains Draft/open at 9b0d47925fa82aa23d103dd650e167fa511242a3.
- PR #143 remains Draft/open at e8f4ca490a62ef7d833a406daf44d849b16012f9. No review submissions or inline review threads were found.

## PR #143 writer review and new tests
- Writer uses BEGIN IMMEDIATE, plain INSERT, rollback on validation/SQLite errors, per-decision contiguous sequence checks and full affected-scan structural validation before commit.
- Export uses a same-directory temporary file, fsync, structural validation and atomic no-clobber hard-link publication.
- Added three tests in commit e8f4ca490a62ef7d833a406daf44d849b16012f9:
  1. SQLite busy/locked failure leaves no partial row; append succeeds after lock release.
  2. Export fsync failure does not publish an artifact or leave a temporary file.
  3. Atomic hard-link publication failure does not publish an artifact or leave a temporary file.
- Exact-head push CI #47547833876 completed successfully on e8f4ca490a62ef7d833a406daf44d849b16012f9. Logs confirm 184 deterministic tests passed in 5.17s and 5 EVAA tests passed in 0.25s. Conditional EVAA historical audit, BingX smoke/backtests, futures portfolio, microstructure and walk-forward stages were skipped.
- Prior exact-head CI #1109 / run #47453963753 passed 181 deterministic tests + 5 EVAA tests on earlier head df4f0bbb7afb47b6ea604dee983cde08a1b229bc. All conditional/live research stages were skipped.

## Remaining limitations
- No async queue/worker, bounded backpressure, shutdown flush, crash recovery, queue saturation/drop propagation or event-loop latency benchmark.
- No process-kill recovery test or full SQLite disk-full/write-failure injection yet.
- Payload SHA-256 is unkeyed and stored beside the payload. SQLite triggers and hashes are guardrails, not tamper-proof immutability against a filesystem/database administrator; independent anchoring/signing is needed for stronger authenticity.
- Prototype remains research-only and disconnected from main.py, production DB, exchange APIs and Telegram delivery. No production Strategy B, risk, leverage, SL/TP, credentials, FadeHost or deployment changes.

## Next
1. Verify exact-head CI #47547833876.
2. Continue bounded queue/durability design and failure tests in the research branch.
3. Keep all PRs Draft/unmerged; no production instrumentation without explicit authorization.
4. Preserve current four-hour capture and multi-day coverage limitations; no strategy-edge claim.

- Docs-only archive PR #141 was advanced to 85e97ea8a8bc2f81dbde471c5af423d6babf8980; exact-head CI #47547970346 is in progress. Compile passed; dependency installation was running at last check.
