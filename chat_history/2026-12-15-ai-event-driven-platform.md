# Session checkpoint — 2026-12-15: AI/event-driven platform direction

## Repository and continuity audit
- Re-read the current repository tree and continuity index. Canonical files are `BOT_CONTEXT.md`, `BOT_CONTEXT_LATEST.md`, `planned_tasks/`, `research/`, and `chat_history/INDEX.md`; `chat_history/` contains concise session summaries, not full transcripts.
- GitHub `main` is `77a89b8c1d0f2807a3f999b57c72ca6d3f231ca6` (PR #178 merge). `main.py` remains blob `29d04d8d04611b1908afee45510ddf15598226a8`, 2,966 lines. No runtime change since the previously verified checkpoint.
- Last independently verified FadeHost runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`; no new deployment evidence and no redeploy.
- The previous `BOT_CONTEXT_LATEST.md` still had a Dec 10 checkpoint; this session updates it to Dec 15 and records the newer PR/replay status.
- Run #49502425961: manual workflow dispatch on `main` SHA `77a89b8c1d0f2807a3f999b57c72ca6d3f231ca6`, completed successfully; replay job succeeded; artifact `multi-strategy-matrix-replay` present (6,132,609 bytes). Results are one 12h market episode, not independent evidence. Existing prior two-window aggregate and caution against promoting C remain in force.

## New product direction recorded
- User wants faster market reaction, more high-quality scalping opportunities, separate medium/long-horizon alerts, AI-assisted news analysis, and a Telegram Mini App; limited FadeHost compute/memory is a hard constraint.
- Architecture proposal: lightweight exchange-data/feature engine; event-driven bounded incremental evaluation with periodic REST reconciliation; independent strategy candidates and post-evaluation arbitration; separate scalp/intraday/swing/position horizons; asynchronous external AI news analysis outside the critical signal path; separately hosted read-only Mini App; decision ledger and human promotion gate.
- No local LLM on 256 MB FadeHost, no LLM per tick, no weakening production filters, no production auto-learning, no real order execution, no DB migration or runtime change in this proposal.
- Important current-code observation: `main.py` has public `@trade` WebSocket subscriptions that aggregate diagnostic 1m candles, but scanning remains cycle-based and the WS-derived candle buffer is diagnostic-only; REST klines remain authoritative for B with a 60-second pause after each completed cycle. This is a credible latency investigation target; it does not yet prove that event-driven scanning will improve net signal quality.
- C/D/E remain shadow-only; B remains frozen; Strategy A remains a documented benchmark. The prior two-window C aggregate was 14 TP-first vs 22 SL-first among 36 labelled 240-bar setups; the newest 12h replay is not independent proof.

## Files updated in this documentation PR
- Added `planned_tasks/ai-event-driven-platform-architecture.md`.
- Updated `BOT_CONTEXT_LATEST.md`.
- Updated `planned_tasks/market-research-roadmap.md`.
- Added this session summary and updated `chat_history/INDEX.md`.

## Next work and user action
- Next engineering slice: read-only audit of exact WebSocket channel semantics, scan scheduling, addon arbitration, signal persistence/delivery, and runtime memory/latency; then deterministic design/tests for a bounded event queue. Do not edit `main.py` in this first slice.
- The next 12h matrix replay should use a non-overlapping UTC window after 23:00 Moscow on Dec 15. User does not need to dispatch before the reminder; a reminder was scheduled for 22:45 Moscow.
- When a manual workflow run is needed, user should only dispatch it from the supplied direct workflow URL and send the run URL. No FadeHost action is needed for research/docs.
