# WebSocket coverage follow-up — PRs #95 and #96

**Date:** 2026-12-01  
**Repository baseline:** `e878c09911d65b658a9b01e96f4ea6436a01022d`

## PR #95 — isolate diagnostic WebSocket history

- [x] Confirmed `_append_closed_ws_candle()` previously merged REST 1m cache candles into `ws_1m_frames`. This could make REST-filled history look like continuous WebSocket coverage.
- [x] Changed the diagnostic buffer to contain only candles built from WS trades.
- [x] Clear closed WS diagnostic frames at every disconnect/reconnect boundary; a new stream epoch must establish its own window.
- [x] Added regression tests for REST/WS source separation and clearing all symbols' previous-epoch frames.
- [x] Exact-head CI run `46535892297` passed on `dca5285234ab32bd466a27807a31e8f67437f099`; PR #95 merged as `e878c09911d65b658a9b01e96f4ea6436a01022d`.
- [x] No Strategy B gates/formulas, REST source, risk, leverage, SL/TP, database schema/data, credentials, real orders or deployment changed.

## PR #96 — continuity and freshness boundaries (merged)

- [x] Add test for a minimum-length, fresh, contiguous closed WS minute window.
- [x] Add test that one missing minute makes the diagnostic frame unusable.
- [x] Add tests that stale and not-yet-closed tails are rejected.
- [x] Correct reconnect reset docstring: closed diagnostic frames are cleared; trade-ID deduplication history is retained.
- [x] Exact-head CI run `46536775033` passed on `3e6179d9f10ce2dc6f44b7e107473ece6ddc6301`; PR #96 merged as `9667b4067daf38307408269cdc906fa8f7e9ab01`.

## Verified architecture

- BingX public WS trade stream is read-only and diagnostic-only.
- Strategy B obtains its 1m candles from BingX REST. A deterministic test confirms even a fresh, contiguous WS frame with deliberately different prices cannot replace the REST frame passed to `build_signal_b()`.
- Subscription ACK counts and `stream_epoch` prove subscription handshake success only; they do not prove all trades were delivered.
- Minute continuity and freshness checks are necessary but still cannot prove absence of missed trades that occur within a minute. A future WS promotion would require provider sequence/coverage evidence and REST reconciliation/backfill.
- No live production socket was opened for this work. No FadeHost deploy/restart, DB migration or exchange order was performed.

## Next steps

1. Finish PR #96 exact-head CI and merge only if all mandatory jobs pass.
2. Keep WS diagnostic-only and REST authoritative.
3. Investigate provider-supported sequence IDs or other coverage signals and design REST reconciliation/backfill before any future promotion.
4. Update canonical archive after PR #96 reaches a final state.
