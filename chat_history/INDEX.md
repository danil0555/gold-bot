# Trading Bot chat history

This folder stores concise, dated project-session summaries so later chats can recover decisions and resume work. It is not a full transcript archive.

## Rules

1. At the start of every recognizable Trading Bot chat, read `BOT_CONTEXT.md`, the latest context supplement, this index, the newest relevant session summaries, and all relevant files in `planned_tasks/`; then verify current GitHub state.
2. At the end of each substantial work chat, add a dated summary and update this index and the latest context supplement in a documentation PR.
3. Record only project-relevant decisions, permissions, verified commits/PRs/tests, unresolved risks and the next resume point. Never store API keys, tokens, passwords or private credentials.
4. Do not add a new file for every short “continue” exchange; update the current session summary until the user starts a distinct work session.
5. This protocol is followed by the assistant when working on this project. It is not a platform-level trigger and cannot force every unrelated new ChatGPT chat to read these files or recover complete old transcripts. Use `/RESTORE_BOT_CONTEXT` when project context is not obvious.

## Sessions

- [2026-11-30 — production logic and cross-chat continuity audit](2026-11-30-production-and-continuity-audit.md)
- [2026-12-01 — Strategy B boundary matrix completed](2026-12-01-strategy-b-boundary-matrix.md): PR #87 merged; exact-head CI passed; test-only coverage for ATR/ADX, regime precedence, SL/TP geometry and no-lookahead.
- [2026-12-01 — scan lifecycle audit](2026-12-01-scan-lifecycle-audit.md): PR #89 merged; exact-head CI passed; tests for early signal-cap finalization and cancellation while waiting for scan lock.
- [2026-12-01 — WebSocket handshake and delivery audit](2026-12-01-ws-handshake-and-delivery-audit.md): PR #90 archive and PR #91 handshake trade-buffer fix merged; exact-head CI passed.

## Latest state
- Latest verified `main`: `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`.
- Latest exact-head CI for PR #91: run `46528409814`, success on `570f92479a7683a3a467468264dc237055f75e04`. PR #90 exact-head CI run `46518582391` also passed.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; current main deployment is unverified and no redeploy was performed.

- [2026-12-01 — signal delivery outbox design](signal-delivery-outbox-design.md): read-only audit of current persistence/send boundaries, recipient scopes and idempotent outbox requirements; no production schema or code changes.
