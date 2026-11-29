# 2026-11-30 — production logic and cross-chat continuity audit

## User request
Review Trading Bot operation and logic, propose improvements, and verify that the canonical prompt/context plus the separate folder preserve previous chat decisions and are updated across chats.

## Repository state checked
- `main`: `1a7d652d1bd0de30d47998603ce809ebba0e314c`.
- Research branch `research/capture-v2-4h-run`: `0726b466843e4acfd20c77a1bfea276df6e4c1ef`.
- Last FadeHost deployed SHA verifiable from prior user evidence: `f07741335840ff4b22499eec4c5201290adf663b`; no current FadeHost runtime log/SHA was available in this chat.
- `planned_tasks/` had one file, `production-scan-diagnostics.md`; no chat-history archive existed in main.
- `BOT_CONTEXT.md` contained a restore protocol but its header still described PR #55 while main had advanced to PR #56.

## Findings
1. No dedicated Strategy B test module exists in main.
2. Strategy B candidate quality scoring adds +3 for volume ratio >=1.5; live enrichment recomputes the score without that bonus.
3. Strategy B may use trade-built WebSocket 1m candles in place of REST 1m candles. Recency/continuity checks do not prove complete trade-message capture, especially around reconnects.
4. `backup_and_verify_db()` currently logs a failed source integrity check but does not fail closed and does not check source foreign keys.
5. Current Python validation workflow does not invoke `tests/test_signal_audit_atomicity.py`.
6. Draft PR #21 is stale/dirty, duplicates atomic audit changes already merged in PR #53, and its workflow patch references `tests/test_db_atomicity.py` although the added file is `tests/test_signal_audit_atomicity.py`.
7. Cancellation during the optional C/D/E post-pass needs a regression test if add-ons are enabled.
8. GitHub CI logs are not FadeHost runtime logs; deployed SHA and live process health remain unverified.

## Changes in this session
- Read-only review only; no production code, strategy, risk, database, credentials, orders or deployment changed.
- Added prioritized work items to `planned_tasks/strategy-b-logic-audit.md`.
- Added this session summary and `chat_history/INDEX.md`.
- Updated canonical `BOT_CONTEXT.md` with the audit findings and a clear cross-chat start/end protocol.
- These documentation changes are proposed on a branch/PR and must not be described as merged until CI and merge are verified.

## Next resume point
1. Verify the documentation PR and exact-head CI.
2. Add the atomicity regression file to CI.
3. Build Strategy B unit tests, then fix the quality-score inconsistency.
4. Validate WS 1m candle completeness before any Strategy B data-source decision.
5. Request a fresh non-secret FadeHost Console log/SHA to verify the running production version.
6. Keep PR #21 held pending DB inspection and a clean DB-only rebase.
