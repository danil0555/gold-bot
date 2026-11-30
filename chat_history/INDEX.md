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
- [2026-12-01 — signal delivery outbox design](2026-12-01-signal-delivery-outbox-design.md): PR #93 merged; exact-head CI passed; design-only specification, no production schema or code changes.
- [2026-12-01 — WebSocket coverage follow-up](2026-12-01-ws-coverage-followup.md): PR #95 merged; WS diagnostic history isolated from REST and reset across reconnects; PR #96 adds continuity/freshness boundary tests and awaits exact-head CI.

## Latest state
- Latest verified `main`: `e878c09911d65b658a9b01e96f4ea6436a01022d`.
- PR #95 exact-head CI run `46535892297` passed on `dca5285234ab32bd466a27807a31e8f67437f099`; merge SHA `e878c09911d65b658a9b01e96f4ea6436a01022d`. PR #94 exact-head CI run `46535320151` passed on `598f2013afe332b26cfa14e4b24f8246cbb87759`; merge SHA `e64912cb8b2adeea46d7191de08bf044f6ff5b6d`. PR #93 exact-head CI run `46530532636` passed on `364b1eaa07b48db74e9404d740f73545ae57d82f`; PR #92 run `46528741618` and PR #91 run `46528409814` also passed on their exact heads.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; current main deployment is unverified and no redeploy was performed.
- PR #96 open: exact-head SHA `3e6179d9f10ce2dc6f44b7e107473ece6ddc6301`, CI run `46536775033` in progress. Do not merge until all mandatory checks pass.
- Next work: finish WS continuity tests, then continue read-only review of provider sequence/coverage and REST reconciliation. Resolve intended semantics of `user_settings.notifications` before any outbox implementation; require production DB backup/integrity/FK evidence and migration review. Preserve background-vs-manual recipient scopes and conservative handling of ambiguous Telegram sends.
