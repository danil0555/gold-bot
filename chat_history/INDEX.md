# Trading Bot chat history

This folder stores concise, dated project-session summaries so later chats can recover decisions and resume work. It is not a full transcript archive.

## Rules

1. At the start of every recognizable Trading Bot chat, read `BOT_CONTEXT.md`, this index, the newest relevant session summaries, and all relevant files in `planned_tasks/`; then verify current GitHub state.
2. At the end of each substantial work chat, add a dated summary and update this index and `BOT_CONTEXT.md` in a documentation PR.
3. Record only project-relevant decisions, permissions, verified commits/PRs/tests, unresolved risks and the next resume point. Never store API keys, tokens, passwords or private credentials.
4. Do not add a new file for every short “continue” exchange; update the current session summary until the user starts a distinct work session.
5. This protocol is followed by the assistant when working on this project. It is not a platform-level trigger and cannot force every unrelated new ChatGPT chat to read these files or recover complete old transcripts. Use `/RESTORE_BOT_CONTEXT` when project context is not obvious.

## Sessions

- [2026-11-30 — production logic and cross-chat continuity audit](2026-11-30-production-and-continuity-audit.md)


- PR #64 continuation: Strategy B reversal-gate tests merged; WebSocket reconnect audit and BCH replay next steps recorded in BOT_CONTEXT.md and the current session archive.


- PR #65 continuation: docs checkpoint merged; PR #66 fixed partial WebSocket minute carry-over across disconnects and passed exact-head CI. BCH timestamp-aligned historical replay remains pending.


- PR #68 continuation: BCH-USDT historical replay completed against BingX closed candles; TP1 and later SL price touches reproduced, while strict 1H/15m SHORT gates remained false. See the 2026-11-30 session archive and \`planned_tasks/strategy-b-logic-audit.md\` for exact timestamps and limitations.


- [2026-11-30 — early-reversal diagnostic research](2026-11-30-early-reversal-diagnostic.md): PR #70 merged; 7-day BingX replay across BCH/BTC/ETH/SOL caught the BCH selloff retrospectively but did not show a robust cross-symbol edge. Diagnostic remains research-only.


- [2026-11-30 — WebSocket subscription acknowledgement validation](2026-11-30-websocket-subscription-ack.md): PR #72 merged; exact-head CI passed. All configured trade subscriptions must acknowledge before the socket is marked connected; REST remains authoritative.


- [2026-11-30 — Telegram WebSocket status diagnostics](2026-11-30-ws-status-diagnostics.md): PR #74 merged; Telegram status now exposes acknowledged/expected subscriptions and stream epoch, with a data-completeness caveat. Exact-head CI passed.


- [2026-11-30 — Strategy B gate-boundary tests](2026-11-30-strategy-b-gate-tests.md): PR #76 merged; added deterministic coverage for RSI/MACD, BUY-side BOS/sweep, VWAP, volume, raw-score and net-RR gates. Exact-head CI passed after correcting the sweep fixture.


- [2026-11-30 — Strategy B SHORT and live quote tests](2026-11-30-strategy-b-short-quote-tests.md): PR #78 merged; added SELL-side gate coverage and live bid/ask revalidation tests. Exact-head CI passed after correcting an entry-mode fixture.


- [2026-11-30 — add-on post-pass cancellation fix](2026-11-30-addon-cancellation-fix.md): PR #80 merged; scan diagnostics now finalize on cancellation during the optional C/D/E post-pass. Exact-head CI passed; add-ons remain disabled.



- [2026-11-30 — scan cancellation and preparation-failure fixes](2026-11-30-scan-finalization-fixes.md): PRs #82 and #83 merged after exact-head CI; cancellation progress and SQLite preparation-failure status cleanup fixed. FadeHost deployment remains unconfirmed.


- [2026-11-30 — Strategy B EMA20 extension boundary](2026-11-30-strategy-b-extension-boundary.md): PR #85 merged; exact-head CI run `46480043411` passed. Added a test-only boundary assertion; no production trading logic changed. Canonical context and audit plan refreshed in PR #86.
