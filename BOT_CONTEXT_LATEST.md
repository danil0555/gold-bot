# Trading Bot — latest verified context supplement

> Updated: 2026-12-01  
> Canonical background: see `BOT_CONTEXT.md`. This supplement supersedes its older GitHub/PR checkpoint where the two conflict.

## Current repository
- Repository: https://github.com/danil0555/gold-bot
- Current `main`: `896acce31e043e22794453e61113ae2610efa409` (PR #110 docs archive merged; exact-head Python validation run `46642714143` / run #848 passed). Current `main.py` blob remains unchanged at `f7146677f4f59ef624c396e13453cca9236af3a3`.
- PR #103 merged: documentation archive for PR #102 and updated BingX historicalTrades API notes; exact-head CI run `46600024780` passed all 15 required steps; merge SHA `0ad5a77ac4887b46f434191a2e632f4c19d484f3`. Docs-only.
- PR #105 merged: documentation-only archive/context sync after PR #104; exact-head CI run `46600743985` passed all 15 required steps; merge SHA `fd70e76b1eefe76f776212dd8eccfcc620913915`.
- PR #106 merged: added a standalone, public-only historicalTrades cursor probe, deterministic offline tests and a manual `workflow_dispatch` workflow. Exact-head Python validation run `46615919662` (run #844) passed; PR head `2867f356d9d3b0642218416e50a80064eb7208d2`; merge SHA `7f4f9547d583ff8f48ea944ffcbee9a44ef77f12`. No production runtime/strategy/DB/order/deployment changes.
- PR #108 merged: documentation-only archive/context sync after PR #106; exact-head CI run `46616343162` passed; merge SHA `5999f421297c61316df0b38534a0958977d0859f`. No runtime changes.
- PR #110 merged: documentation-only checkpoint for PR #109; exact-head Python validation run `46642714143` (run #848) passed on `97ed9097a25d4d80fd87f9cc4ac92a1ac4fbdb8a`; merge SHA `896acce31e043e22794453e61113ae2610efa409`.
- PR #111 merged into research branch `research/market-walkforward-regimes`: prevents late WS trades/depth snapshots from recreating finalized minute aggregates and overwriting complete research rows; deterministic tests added. Push validation run `46650355005` (run #849) passed on exact head `9b90fe965756f185ba18551d263d57ea39908637`; research-branch merge SHA `d049007f9f729b154a5ed677f894bc9dc8ab91f8`. No production/main changes.
- PR #104 merged: pure read-only helper compares overlapping WS and REST 1m OHLCV by open_time, reports missing minutes and per-field deltas; offline tests cover exact match, mismatch, missing minute and no-overlap. Exact-head CI run `46600330748` passed all 15 required steps on `88b74622dbf1527c40749e14ac117466f5fc60aa`; merge SHA `50b936b378da6d1c1d648c2ffd408632fbef0f88`.
- PR #101 merged: documentation archive for PR #100 and WS provider coverage; exact-head CI run `46539871137` passed all required deterministic steps; merge SHA `21a916a5737beff18599c9059de169961c0515f`. Docs-only.
- PR #102 merged: per-symbol and global WS duplicate-ID, same-minute out-of-order and late-previous-minute counters exposed in system status; exact-head CI run `46599649686` passed all 15 required compile/import/deterministic test steps on `0ac5cf1102ac31c74f01291eb083944d31914d80`; optional live/research jobs skipped. Merge SHA `90746707338c4a85d701aa2736505d372e1cb903`.
- PR #99 merged: WebSocket provider sequence/coverage audit archive; exact-head CI `46539516450` passed all 15 required steps on `733d325b5d23168522cfb58f31ac053f7e317077`; merge SHA `fc7a622e7ffb03e7a1b835b99e4a27dfe5f81e15`. Docs-only.
- PR #100 merged: WS diagnostic minute OHLC now derives open/close from exchange event timestamps within the current minute; deterministic out-of-order regression test; exact-head CI `46539629194` passed all 15 required steps on `425cebd51f215ee8bca9590bbb2558d3f076f425`; merge SHA `6a67e52361d04d95e317b7b832f0381e8275293d`.
- PR #98 merged: documentation archive for PRs #95/#96 and WS coverage follow-up; exact-head CI run `46537422440` passed all 15 required steps on `2856c0fa429bfaa6ddfe750396af2cb677aa4c09`; optional live/research jobs were skipped. Merge SHA `f48768e691a7df4b59f26f78a8bcd1ef85ba8f3d`. Docs-only.
- PR #87 merged: Strategy B boundary tests; exact-head CI `46509486505` passed on `49a4c3e9f511b7152b19d00c0252926345d28ca7`.
- PR #88 merged: documentation archive; exact-head CI `46514325272` passed on `a46aea337b8896c1176c4d116e306279f25661e2`.
- PR #89 merged: scan-cap finalization and cancellation-before-lock regression tests; exact-head CI `46518260224` passed on `ce7687fe98a712f8a66a6ea004a8ff9766b10d09`.
- PR #90 merged: documentation archive; exact-head CI run `46518582391` passed on `fc86ca6cd2ff5805169e04bde479a233b776f3f9`; merge SHA `b3b17f1928b637d2683e9d97b6ba3b43ee113940`.
- PR #91 merged: preserve WebSocket trade frames arriving during subscription ACK wait; exact-head CI run `46528409814` passed on `570f92479a7683a3a467468264dc237055f75e04`; merge SHA `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`.
- PR #92 merged: documentation archive and delivery reliability audit; exact-head CI run `46528741618` passed on `2f3f58cfb98a922a83eb30dff5f000a3399c5f87`; merge SHA `cba6d0e472bf73170d841b36d0d6c44a22b23667`.
- PR #93 merged: outbox design and migration gates; exact-head CI run `46530532636` passed on `364b1eaa07b48db74e9404d740f73545ae57d82f`; merge SHA `43ccabf5312126684929e7e7fcf40fed4b43130a`. Docs-only: no production code/schema/strategy/credentials/deployment changes.
- PR #94 merged: documentation archive for the outbox design; exact-head CI run `46535320151` passed on `598f2013afe332b26cfa14e4b24f8246cbb87759`; merge SHA `e64912cb8b2adeea46d7191de08bf044f6ff5b6d`. Docs-only.
- PR #95 merged: WebSocket diagnostic buffer now contains WS-only candles and is cleared across reconnect boundaries; exact-head CI run `46535892297` passed on `dca5285234ab32bd466a27807a31e8f67437f099`; merge SHA `e878c09911d65b658a9b01e96f4ea6436a01022d`. Strategy B remains REST-authoritative.
- PR #96 merged: tests minimum contiguous WS minute window, missing-minute gap, stale tail and not-yet-closed tail; exact-head CI run `46536775033` passed on `3e6179d9f10ce2dc6f44b7e107473ece6ddc6301`; merge SHA `9667b4067daf38307408269cdc906fa8f7e9ab01`.

## Delivery audit and outbox design
- `broadcast_signal()` selects `users.is_active=1` and does not consult `user_settings.notifications`, despite that preference column existing and defaulting to 1. Manual scan sends directly to the requesting user and bypasses broadcast. Confirm intended preference semantics before implementation.
- `scan_market()` is called by background and manual flows. Preserve distinct recipient scopes: background scan snapshots eligible active subscribers; manual scan snapshots only the initiating user. Enqueue each `(signal_id,user_id)` atomically with the signal row and `created` audit event.
- Design is in `planned_tasks/signal-delivery-outbox-design.md`. Proposed states: `pending|sending|sent|permanent_failure|unknown`; unique `(signal_id,user_id)`; lease-based claims; network I/O outside DB transaction.
- Exactly-once Telegram delivery cannot be guaranteed with SQLite alone. Ambiguous timeout/reset/crash after request may have reached Telegram must not be blindly retried; conservative design records `unknown` until an explicit resend policy is approved.
- No outbox schema or worker has been implemented. Production SQLite backup, `integrity_check`, `foreign_key_check`, migration review and failure/restart tests are prerequisites.

## Production constraints
- Strategy B only as production baseline; keep formulas, gates and thresholds unchanged absent evidence and explicit approval.
- Risk sizing 10% per signal; fixed leverage 5x; TP1 1.8R; TP2 3R. C/D/E remain disabled by default.
- BingX USDT-M Futures, Telegram signal generation only; real exchange orders remain disabled.
- No FadeHost deploy/restart, DB migration/recreation, secret changes or real orders were performed.
- Last known FadeHost deployed SHA: `f07741335840ff4b22499eec4c5201290adf663b`. Current GitHub main is not verified deployed. User must manually choose Redeploy (pull latest), not Restart, if later authorized; preserve env vars and persistent disk/DB settings.

## Bounded historicalTrades probe — PR #106 (2026-12-01)
- Added `scripts/bingx_historical_trades_cursor_probe.py`: captures one 5–30 second public Swap `@trade` sample, then makes at most three public REST historicalTrades calls for one symbol, with 1.1-second spacing and limit 10. It compares exact WS `t` and REST `id` strings, observes returned ordering and cursor inclusion, and emits a JSON artifact.
- Added offline tests in `tests/test_bingx_historical_trades_cursor_probe.py`; exact-head CI passed in run `46615919662` (run #844), including compile/import and the full deterministic suite. One earlier compile failure from an escaped newline was corrected before the passing exact-head run.
- Manual workflow: `.github/workflows/bingx-historical-trades-cursor-probe.yml`; run `46620755687` completed successfully on main SHA `5999f421297c61316df0b38534a0958977d0859f`. Artifact `15473081453` (`bingx-historical-trades-cursor-probe`) was downloaded and independently parsed.
- Official docs: REST `fromId` is a starting trade ID, timestamp is required, response `id` is a string, max limit 100 and rate limit 1/s/IP; WS trade `t` is a string ID and `T` is event time. The docs do not guarantee WS/REST ID namespace equivalence. See https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.
- Observed BTC-USDT result (2026-12-01 09:52:21 UTC; 12-second WS sample): 59 WS trades; all 59 WS `t` values appear in the first REST `id` page (59/59 overlap). REST response order was `mixed`. The WS cursor `771208080` was returned in the REST page requested with `fromId` (at zero-based index 989 of 1,000); the report flag agrees with the serialized ID list. The first REST-page ID `771207084` was not present in the subsequent page requested with that cursor (`first_rest_cursor_inclusive_observed=false`). All report invariants checked against the exact ZIP: WS cursor flag/list membership, first REST cursor flag/list membership, WS IDs subset of latest REST IDs, and request cap (3/3) all agree.
- Interpretation: this single sample supports a shared observed WS/REST ID namespace and shows that this particular `fromId` request returned its WS cursor near the end of the page. It does not establish a stable ordering, universal inclusive/exclusive rule, pagination direction, retention, or safe reconnect backfill. Do not implement backfill or promote WS candles from one sample. An earlier assistant-side list-membership check was mistaken; the raw artifact itself is internally consistent.

## WebSocket provider coverage audit (2026-12-01)
- Current source reviewed at main f48768e691a7df4b59f26f78a8bcd1ef85ba8f3d; main.py blob SHA 2b1460267a78449deb6ed515d413a4e65b95f15c. No runtime edits made.
- BingX Swap trade WS documents t as a string trade ID and T as trade timestamp in milliseconds; the published schema does not expose a per-symbol sequence number or delivery cursor. Do not treat t as a monotonic sequence without provider confirmation.
- Runtime deduplicates t in a bounded 5,000-ID per-symbol set, but does not detect missing IDs or quantify per-symbol expected-vs-received coverage. PR #100 now derives same-minute open/close from earliest/latest event timestamp T; equal-millisecond ties remain arrival-ordered. Events from an earlier minute than the current minute are still ignored. This improves diagnostic OHLCV ordering but does not establish feed completeness and does not affect Strategy B because the signal path uses REST klines.
- BingX Swap REST lists /openApi/swap/v1/market/historicalTrades with fromId and max limit 100, but the codebase has no reconnect backfill. Before relying on it, empirically verify whether WS t and REST id share the same ID namespace, fromId inclusivity/order, pagination boundaries, retention and rate limits.
- Candidate reconciliation: compare each completed WS minute against REST 1m OHLCV by symbol/open_time; record exact mismatches and invalidate the affected diagnostic window. A matching candle is a useful check, not proof that every individual trade was delivered. Also evaluate @kline_1m as a provider-built comparison stream; it does not itself establish a sequence/completeness guarantee.
- Decision: WS remains diagnostic-only; REST remains authoritative for Strategy B. Do not promote WS candles based only on ACKs, stream_epoch, timestamp continuity, or trade-ID deduplication.
- Official references: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md

## Other verified audit results
- PR #89 pins B-only signal-cap finalization and cancellation while waiting for `_scan_lock`.
- PR #91 fixes one WebSocket startup gap: decoded trade payloads arriving while waiting for subscription ACKs are routed into the diagnostic aggregator. Reconnects still do not backfill missed trades; stream epoch is not a completeness guarantee; minute gaps/coverage are not reconciled. WS remains diagnostic-only; REST 1m remains authoritative for Strategy B.
- Signal delivery currently has no durable per-user ledger/retry queue. A crash after signal persistence but before/during broadcast can lose a notification; a blind retry after an ambiguous send can duplicate it.
- PR #21 remains held pending actual production SQLite integrity/FK evidence; atomicity changes already landed in PR #53.
- Early-reversal research remains disconnected from live signals; results do not validate a production edge.

## Research collector late-minute integrity — PR #111 (2026-12-01)
- Audited `scripts/market_data_collector.py` on `research/market-walkforward-regimes` and found that after `flush_before()` persisted a minute, a late trade/depth event could recreate the same `(symbol, minute_ts)` pending window. Its later `INSERT OR REPLACE` could overwrite the complete minute with a partial fragment and corrupt event-study features.
- PR #111 adds an in-process finalized-minute guard. Late trades and depth snapshots for a flushed minute are discarded and counted in `late_trade_events` / `late_depth_events`; `flush_all()` also marks elapsed windows finalized. Regression tests verify the previously persisted trade/depth aggregate remains unchanged and that elapsed windows finalized by `flush_all()` reject late trades.
- Exact push validation run `46650355005` (run #849) passed on `9b90fe965756f185ba18551d263d57ea39908637`: compileall, research-branch safe-default import and deterministic strategy/research tests. PR #111 merged into `research/market-walkforward-regimes` as `d049007f9f729b154a5ed677f894bc9dc8ab91f8`.
- Scope remains isolated to the research collector and its tests. GitHub `main` remains `896acce31e043e22794453e61113ae2610efa409`; production `main.py` blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`; no FadeHost deployment, production DB, Strategy B, risk, leverage, SL/TP, credentials or orders changed.
- Limitation to retain: finalized-minute keys are held in memory for the collector process. The current Actions capture uses a fresh temporary DB per run; if a future workflow resumes/reuses a research DB across process restarts, load existing finalized `(symbol, minute_ts)` rows from SQLite before accepting new events.

## Continuity
This file and `chat_history/` contain structured project summaries, not full transcripts of every prior ChatGPT conversation. At each new project session, read this supplement, `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the newest session summary and relevant `planned_tasks/` files, then verify GitHub/CI/deployment state.


## Current probe decision
- The run `46620755687` resolves the manual-dispatch task for PR #106. Do not create a code fix for the previously suspected cursor-report inconsistency: reinspection of the original ZIP confirms the flag and serialized list agree. Keep WS diagnostic-only and Strategy B REST-authoritative. The next useful evidence is a second bounded run (ideally another symbol or time window) plus closed-minute WS/REST OHLCV reconciliation, not production backfill.
