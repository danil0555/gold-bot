# Strategy B logic and production reliability audit

**Audit date:** 2026-11-30  
**Source baseline:** `main` at `b9539579e9bb5d93d6044af8ee274a94ce701009`  
**Scope:** read-only code review. No production code or strategy changes were made.

## Findings and proposed work

- [x] Complete the current deterministic Strategy B matrix: regime/ATR/ADX boundaries, BUY/SELL SL/TP geometry, and prefix-causal indicator/structure invariants. PR #87 merged as `fe61b2b237f2ef78cc5f92670c77bba0b1db141f`; exact-head CI run `46509486505` passed on `49a4c3e9f511b7152b19d00c0252926345d28ca7`. This closes the listed matrix items but does not mean every Strategy B gate or live execution path is exhaustively tested.
- [x] Resolve the quality-score mismatch: `build_signal_b()` awards +3 points for `vol_ratio >= 1.5`, while Strategy B live enrichment recomputes quality without that bonus. Centralize the calculation and test score stability from candidate creation through quote validation.
- [x] Keep REST 1m candles authoritative for Strategy B until WebSocket startup/reconnect completeness is proven; WS frames are diagnostic only. Full WS completeness verification remains future work. Current analysis can replace REST 1m candles with trade-built WS candles based on recency and minute continuity. Those checks do not prove no trade messages were missed, especially around reconnects. Test gaps, reconnects, late trades and partial minutes. Keep REST authoritative until the WS path is proven complete.
- [x] Add cancellation regression coverage for cancellation during the optional C/D/E post-pass; keep add-ons disabled by default. PR #80 merged as `e119b8a3c608694e5965ea20aedd6144b285131e`; exact-head CI run `46434309354` passed on `24ffe8ed42c120e1238ca94061ff5c321292cfa7`.
- [x] Add `tests/test_signal_audit_atomicity.py` to `.github/workflows/python-validation.yml`; current workflow does not invoke it.
- [ ] Rework stale draft PR #21 into a DB-integrity-only PR. The atomic signal/audit changes already landed in PR #53. PR #21's workflow references nonexistent `tests/test_db_atomicity.py` while the test file is named `tests/test_signal_audit_atomicity.py`. Its source DB guard must be reviewed and tested separately; inspect production DB integrity/FK state before any fail-closed startup change.

## Completed in 2026-11-30 continuation

- PR #58 merged: atomicity tests run in CI.
- PR #60 merged: common Strategy B quality-score function; preserve `vol_ratio`; four regression tests.
- PR #61 merged: Strategy B REST 1m source is authoritative; one async regression test confirms a fresh contiguous WS frame cannot replace REST.
- Exact-head CI passed for #60 and #61.

## Production verification limitation

The latest FadeHost deployed SHA known from prior verified user evidence is `f07741335840ff4b22499eec4c5201290adf663b`. GitHub `main` and Actions CI do not prove which commit is running on FadeHost. Current live logs and deployed SHA require a fresh non-secret FadeHost Console screenshot/log from the user.

## Safety boundary

Do not change Strategy B filters, thresholds, ranking, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, production DB, credentials, real-order behavior, or FadeHost deployment as part of this audit. Any code proposal must pass exact-head CI and remain separate from deployment approval.


## BCH missed-reversal audit (2026-11-30)

### Verified log evidence
- Parsed `веб-архив 4.webarchive`: 87 `B_REJECT` rows across scan IDs #1219–#1225, timestamps 22:52:19–23:01:05 Moscow time.
- Rejection categories: 51 multi-timeframe trend/impulse mismatches; 36 extension/EMA20 or `exhaustion`.
- BCH failed six complete scans: 1H bullish OK, 15m bullish NO, 5m bullish NO; SHORT 1H bearish NO, 15m bearish NO, 5m bearish NO. 1m bearish was OK only in first three.
- The log begins about 59 minutes after the 21:53 LONG, so it cannot identify the exact rejection gate at selloff onset.

### Code-level reasons a sharp reversal can be missed
- Global ADX, ATR%, EMA20-extension and `exhaustion` gates run before side selection.
- SHORT requires 1H close below EMA200 and EMA20 below EMA50, plus bearish 15m structure, bearish 5m EMA/MACD/RSI (RSI 28–50), bearish 1m EMA/MACD.
- Then it requires 15m BOS-down or failed upside sweep, price below VWAP, volume >=0.85, raw score >=7, gross RR >=1, net RR >=1.30 and quality >=85.
- Therefore Strategy B is a strict multi-timeframe continuation filter, not an early reversal detector. This explains a plausible blind spot but does not prove the exact 21:53 BCH event.

### New work queue
- [x] Obtain/retrieve timestamp-aligned BCH BingX REST candles for 2026-11-29 21:30–23:05 Moscow time; replay every existing gate at each scan boundary. Completed replay is documented below; distinguish the exact replay window from later unaligned logs.
- [x] Build and run the isolated research-only early-reversal diagnostic (PR #70, merged as `9e0f887359543b40d9ca19ff4138c139e56abc16`). Four symbols, 7 days, closed 1m/5m/15m/1h bars, 300-bar warm-up, next-1m-open entry, 5/15/30/60m forward returns, MAE/MFE, lead time and fixed 12 bps screening cost. Exact-head CI/replay run #46395806838 passed; artifact 15366021910 (expires 2026-12-14).
- [x] Add deterministic tests for Strategy B's existing early gates and trend alignment, including: bearish 1m while 1H remains bullish; extension >2.2 ATR; exhaustion regime; bearish 1H but missing 5m RSI/MACD; structural BOS/sweep; VWAP and volume boundaries. Existing gate behavior was pinned in PRs #64/#76/#78/#85; do not treat these as permission to alter thresholds.
- [x] Preserve trade frames received during WebSocket subscription handshake rather than dropping non-ACK messages while waiting for the final subscription acknowledgement. PR #91 merged as `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`; exact-head CI run `46528409814` passed on `570f92479a7683a3a467468264dc237055f75e04`. This fixes only handshake buffering; reconnects still have no backfill, no sequence-gap reconciliation exists, and stream_epoch does not prove completeness.
- [x] PR #95: isolate `ws_1m_frames` from REST cache and clear previous-epoch closed frames on reconnect; exact-head CI `46535892297` passed; merged as `e878c09911d65b658a9b01e96f4ea6436a01022d`.
- [x] PR #96: deterministic tests for minimum contiguous WS minutes, missing-minute gap, stale tail and not-yet-closed tail; exact-head CI `46536775033` passed on `3e6179d9f10ce2dc6f44b7e107473ece6ddc6301`; merged as `9667b4067daf38307408269cdc906fa8f7e9ab01`.
- [ ] Continue WS completeness review: quantify per-symbol stream coverage and investigate provider sequence/coverage signals; design REST reconciliation/backfill before considering any WS-derived candle authoritative. Minute continuity alone cannot prove that no trades were missed within a minute. REST remains authoritative for Strategy B.
- [ ] Design durable per-user signal-delivery outbox. Current `save_signal()` precedes Telegram sends; failures are logged but not retried. Avoid blind retries because ambiguous send timeouts can duplicate notifications. Any outbox schema migration requires separate review and production DB backup/integrity evidence.
- [ ] Keep all production Strategy B formulas/thresholds, risk, leverage, TP/SL, DB, order execution and FadeHost deployment unchanged pending evidence and explicit approval.


## PR #64 and WebSocket lifecycle review (2026-11-30)

- [x] Add deterministic reversal-gate tests and run them in CI. PR #64 merged as 5f48158983f64a4beaef03b916fa099447539ebd; exact-head CI #46325734996 passed (106 total tests across all workflow pytest steps).
- [x] Pin current behavior: bearish 1m/5m/15m does not override bullish 1H for Strategy B SHORT; extension, exhaustion and low-ADX global gates reject before direction selection.
- [x] Add deterministic tests for 5m RSI/MACD boundaries, BUY-side BOS/downside sweep, VWAP, volume, raw-score branch and net-RR rejection. PR #76 merged as `5403a29202a8592a906ecc6b0ec9d7f65a701760`; exact-head CI #46411526644 passed on `1281e8ea2b4f963137afb293a938cfbc1c4c068f`. The configured raw-score floor 7.0 is non-binding after preceding gates (minimum 9.5); test-only threshold 10.1 exercises the branch without changing production.
- [x] WS lifecycle follow-up: partial-minute reset tests were added in PR #66; per-symbol subscription acknowledgements and a connection stream epoch were added in PR #72. Keep WS diagnostic-only; REST remains authoritative.
- [x] Build a timestamp-aligned BCH historical replay using BingX public swap klines (1m/5m/15m/1h/4h), closed bars only, and the exact Strategy B code. Required window: 2026-11-29 21:30–23:05 Moscow (18:30–20:05 UTC). Output per-scan values and first rejecting gate. If API history is unavailable, state that explicitly rather than estimate.


## PR #66 WebSocket reconnect fix (2026-11-30)

- [x] Clear in-flight `ws_current_minute` state in the WebSocket loop's `finally` block on every disconnect/exit, preventing a partial minute from the old connection being carried into a new stream. Closed diagnostic frames and trade-ID deduplication history are retained.
- [x] Add `tests/test_websocket_reconnect.py`: partial-minute discard, new partial minute after reconnect, and late/out-of-order trade behavior. Add test to CI.
- [x] PR #66 merged as `a091c8d1185c036fc048bc3be2a1a2f4029ce493`; exact-head CI #46384806414 passed. The optional 7-day add-on backtest was skipped by its branch condition.
- [x] Validate the documented BingX Swap trade-subscription response shape (correlated request id, code=0 success) and implement fail-closed acknowledgement validation in PR #72. No live socket handshake was run; protocol behavior is covered by deterministic fixtures.
- [x] Add a diagnostic stream_epoch incremented only after all subscription acknowledgements succeed. This marks a successfully subscribed connection only; it does not prove complete delivery or full-minute integrity. WS remains diagnostic-only; REST remains authoritative for Strategy B.

## BCH replay status

- [x] Timestamp-aligned replay completed and recorded below. The earlier “not retrieved” status is superseded by the completed replay section.
- Do not infer indicator values or exact rejecting gates from later unsynchronized log archives.


## BCH historical replay — completed 2026-11-30

- [x] Add standalone read-only replay utility using AST-extracted production Strategy B builder/helpers, exact 300-bar lookback, closed-bar cutoff, five timeframes, gap rejection, per-minute first-reject metrics and JSON artifact.
- [x] PR #68 merged as `b6396475540b1b9527adc3b9e9bbafaae25b86df`; exact-head CI/replay run #46391081312 passed on head `a07fefcb21e1a0a07f4df43c83728ddd7dad7cf6`. Artifact 15364345508 (expires 2026-12-14).
- [x] 240 closed-1m evaluations over 2026-11-29 18:30–22:30 UTC; all 1m/5m/15m/1h/4h histories contiguous and 300-bar lookbacks available.
- [x] Reproduced LONG candidate at 21:53:02 Moscow: entry 212.6000, SL 211.1272325, TP1 215.2509815, TP2 217.0183025, quality 100/100. Seven consecutive minute candidate accepts 21:53–21:59; do not interpret as seven delivered alerts.
- [x] OHLC level touches: TP1 first at 22:17 Moscow Nov 29 (high 215.27); TP2 not reached through 01:30 Moscow Nov 30; SL first touched at 01:02 Moscow Nov 30 (low 210.89). These are price touches, not fills/PnL.
- [x] TTL qualification: signal expired 22:01:26 Moscow; TP1 touch occurred 15m34s later. Entry validity and post-entry position lifetime are distinct.
- [x] Reversal diagnosis: 1H bearish and 15m bearish checks were never true during 240 evaluations; 5m bearish first appeared at 01:10 Moscow, after SL touch. First sharp 1m selloff at 00:31–00:32 occurred while 1H/15m remained bullish and 5m bearish confirmation was absent. Strategy B correctly remained silent under its existing strict gates; it is not an early reversal detector.
- [x] Compared last-known deployed SHA `f07741335840ff4b22499eec4c5201290adf663b` with replay source: indicator helpers, thresholds and gate behavior identical; quality formula refactor is mathematically equivalent; current builder adds vol_ratio metadata only.
- [ ] Resolve time-basis/candle-boundary discrepancy between the previously archived late FadeHost logs and replay snapshots before using those logs as synchronized evidence.
- [ ] Prototype isolated diagnostic-only early-reversal evaluator; do not wire to production signals or weaken Strategy B. Validate on independent UTC-day blocks and regimes, false positives, lead time, MAE/MFE and realistic fees/spread/slippage/funding.
- [ ] Continue WebSocket per-symbol subscription-ack and stream-epoch review. REST remains authoritative.


## Early-reversal diagnostic — completed, research-only (2026-11-30)

- [x] PR #70 merged; isolated script, five offline tests, branch-scoped historical replay and artifact. No Telegram, production signal path, DB, account or order access.
- [x] BCH/BTC/ETH/SOL 7-day event study. Candidate: bearish 1m + weakening 5m (RSI <50 and MACD below signal) while 15m/1h remain bullish. Baseline: bearish 1m only. 60m cooldown per symbol/event type.
- [x] BCH event caught retrospectively: trigger 21:29:59.999 UTC, entry 214.16 at next 1m open, 2m to first close beyond the fixed 12 bps cost threshold; forward net returns +62.71/+95.40/+92.13/+143.96 bps at 5/15/30/60m.
- [x] Overall candidate sample: 45 events across 7 UTC-date clusters. Mean net returns -10.874/-10.810/-7.743/+5.584 bps; median -12.000/-10.559/-14.057/-4.507; win rates 13.33/37.78/33.33/46.67%. 60m positive mean is contradicted by negative median and <50% win rate. Do not call UTC-date clusters independent samples.
- [x] Candidate 60m median time to first net-positive 1m close: 7m; 31.11% had no such close within a fully observed 60m window. This is post-entry time-to-threshold, not pre-reversal lead time.
- [x] Strategy B directional gates would accept neither LONG nor SHORT at the 45 candidate timestamps. This is a gate-level comparison, not a full builder replay.
- [x] Decision: no evidence for a generalizable edge; retain research-only. No production Strategy B/risk/leverage/TP-SL/DB/order/deployment changes.
- [ ] Expand only with longer independent out-of-sample windows, more symbols, untouched holdout, robust trend/range coverage and measured per-symbol spread/fees/funding/slippage. Require improvement in median and win rate, not only mean.
- [ ] Continue WebSocket per-symbol subscription-ack and stream-epoch review; REST remains authoritative.


## PR #72 WebSocket subscription acknowledgement validation (2026-11-30)

- [x] PR #72 merged as 63f7ad8305d813e51541e7be1e3055ba4de1bd4f; exact-head CI run #46397804123 passed on head 75c0549509acc8f6f7d920941ae67692d89b7c74.
- [x] BingX official Swap WebSocket reference confirms request id correlation and code=0 success response for subscriptions. No live production socket was opened; deterministic fixtures cover documented response forms.
- [x] Every configured symbol's ack is correlated by unique request id; malformed, nonzero-code or mismatched-channel responses fail closed; missing ack after 15s causes reconnect.
- [x] connected is true only after all symbol acknowledgements; expected/acknowledged counts and stream_epoch are tracked; ack count resets on disconnect.
- [x] All WebSocket reconnect lifecycle tests passed, including missing-ack timeout. All remaining CI test groups passed; external replay/backtest steps skipped by branch filters.
- [x] No production strategy, REST candle source, DB, risk, leverage, order behavior, or deployment changed.
- [x] PR #74 exposes acknowledged/expected subscription counts and stream_epoch in the Telegram status panel, with an explicit data-completeness caveat. Exact-head CI run #46410421538 passed on 975dce4913ce14745949e354e6b6f2e081259c6b. This remains observability only; do not treat stream_epoch as proof of full trade-feed completeness.


## PR #74 Telegram WebSocket status diagnostics (2026-11-30)

- [x] Show `subscriptions_acknowledged/subscriptions_expected` and `stream_epoch` in the Telegram system status panel.
- [x] Add an explicit warning that handshake success does not prove complete feed delivery.
- [x] Add deterministic tests for valid, missing and malformed status values.
- [x] PR #74 merged as `b22e774ab49ab7866b61a57fda78a5522a316606`; exact-head CI run #46410421538 passed on `975dce4913ce14745949e354e6b6f2e081259c6b`.
- [x] No Strategy B, REST candle source, DB, risk, leverage, order behavior or deployment changes.


## PR #76 Strategy B gate-boundary tests (2026-11-30)

- [x] 5m RSI inclusive boundaries 50/72 and out-of-band rejection; strict MACD inequality.
- [x] BUY-side BOS and downside-sweep alternatives; no-trigger rejection.
- [x] VWAP side, volume floor, net-RR cost rejection and raw-score rejection branch.
- [x] Exact-head CI run #46411526644 passed on `1281e8ea2b4f963137afb293a938cfbc1c4c068f`; PR #76 merged as `5403a29202a8592a906ecc6b0ec9d7f65a701760`.
- [x] First CI fixture failure was corrected: a BUY setup requires a downside sweep, not an upside sweep. The corrected exact-head CI run passed.
- [x] Add SHORT-side boundary tests and live quote revalidation coverage. PR #78 merged as `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`; exact-head CI #46413887709 passed on `072080eeec09c758dd3a117b84b803512dc5de28`. Covers RSI 28/50, strict MACD, SELL BOS/upside sweep, VWAP, volume, Bid-based market-entry repricing, net-RR recalculation and synthetic-spread cancellation. No production code changed.
- Note: the configured raw-score floor 7.0 is non-binding after preceding upstream gates because the minimum possible score is 9.5. The branch test uses a test-only threshold 10.1; no production threshold change is proposed.


## PR #78 Strategy B SHORT and live quote tests (2026-11-30)

- [x] SHORT RSI 28/50 inclusive boundaries and out-of-range rejection; strict MACD.
- [x] SELL-side BOS and upside-sweep alternatives; no-trigger rejection.
- [x] SELL VWAP side and volume floor.
- [x] Live quote revalidation uses Bid for SELL market entries, preserves stop distance, recalculates Net RR and rejects synthetic spread.
- [x] Exact-head CI #46413887709 passed on `072080eeec09c758dd3a117b84b803512dc5de28`; PR #78 merged as `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`.
- [x] No production strategy code changed in PR #78.
- Next: optional C/D/E post-pass cancellation regression. These add-ons remain disabled by default; no enabling is approved.


## PR #80 — add-on post-pass cancellation (2026-11-30)

- [x] Finalize scan diagnostics on `CancelledError` during the optional C/D/E post-pass, preserve partial per-symbol results, clear active scan/current symbol and re-raise cancellation.
- [x] Async regression test cancels the add-on analyzer after the Strategy B symbol pass and checks finished timestamp, active-state cleanup, completed count, partial diagnostic maps and cancellation summary.
- [x] PR #80 merged as `e119b8a3c608694e5965ea20aedd6144b285131e`; exact-head CI run `46434309354` passed on `24ffe8ed42c120e1238ca94061ff5c321292cfa7`.
- C/D/E remain disabled by default; no strategy, risk, DB, order or deployment changes.


## Scan reliability follow-up — PRs #82/#83 (2026-11-30)

- [x] PR #82: cancellation during per-symbol analysis no longer counts an incomplete symbol as completed; exact-head CI `46454269212` passed; merged as `60087e2aafcdd3860722b363e472114308539acd`.
- [x] PR #83: stale-signal expiry failure before symbol analysis now finalizes scan status, preserves previous completed diagnostics, and re-raises the original exception; deterministic SQLite OperationalError test; exact-head CI `46463595993` passed; merged as `11cc463af0c1d82049c907227611bb7399db68e1`.
- [ ] Continue read-only audit of `scan_market()` and `background_scan()` for any other paths that can leave active status stale or mask an underlying exception. Add a deterministic regression test before changing runtime behavior.
- Safety boundary unchanged: no Strategy B formula/gate/threshold, risk, leverage, TP/SL, DB schema/data, secrets, live orders or deployment changes without explicit approval.


## Strategy B EMA20 extension boundary — PR #85 (2026-11-30)

- [x] Added deterministic regression coverage that pins the existing strict extension comparison: exactly `MAX_EXTENSION_ATR` passes the extension gate; a value just above is rejected by the existing extension gate.
- [x] Exact-head CI run `46480043411` passed on `896a08a04f90f2bcbc186dc740030248118e70ce`; configured deterministic test groups succeeded. Optional live/research jobs were skipped by branch conditions.
- [x] PR #85 merged to `main` as `f1d780d7ca0c05652b4ecb60a68c249f03adc88c`.
- [x] Test-only: no production strategy behavior, formulas, thresholds, risk, leverage, SL/TP policy, database, credentials, signal generation, order execution or deployment changed.
- [x] PR #87 closes the remaining explicit regime/ATR/ADX, SL/TP geometry and no-lookahead matrix described above. See `BOT_CONTEXT_LATEST.md` and `chat_history/2026-12-01-strategy-b-boundary-matrix.md` for exact test cases and CI evidence.


## Scan lifecycle audit — PR #89 (2026-12-01)

- [x] Read-only review of `scan_market()` and `background_scan()`: lock acquisition occurs before scan state is marked active; stale-signal preparation errors finalize diagnostics and re-raise; symbol-analysis cancellation is finalized without counting the interrupted symbol as completed; add-on post-pass cancellation is finalized; per-symbol API/internal errors are isolated; B-only signal-cap early exit reaches normal finalization; background cancellation propagates rather than being swallowed.
- [x] Add deterministic coverage for the two remaining unpinned paths: B-only `MAX_SIGNALS_PER_CYCLE` early exit finalizes accurate partial-universe counts/results, and cancellation while waiting for `_scan_lock` leaves prior status untouched.
- [x] PR #89 merged as `928bdc1c49428991fc86f216ce26011146060458`; exact-head CI run `46518260224` passed. Only `tests/test_scan_diagnostics.py` changed; no runtime behavior was changed.
- [ ] Continue WebSocket completeness review. During `_await_ws_subscription_acks()`, messages that are not correlated subscription acknowledgements (including trade payloads) are ignored. Thus the diagnostic WS stream may have a startup gap before all acknowledgements arrive; reconnects also do not backfill missed trades. This is acceptable only while WS remains diagnostic and REST 1m remains authoritative. Do not promote WS candles into Strategy B without a separate completeness design and evidence.
- [ ] Review whether delivery retries/observability are needed for broadcast interruptions. Current per-user send exceptions are logged and do not roll back saved signals; do not silently introduce repeat-delivery behavior without idempotency design.
- [ ] Keep PR #21 held pending actual production SQLite integrity/FK evidence; no fail-closed startup guard or DB migration changes.


## Signal delivery outbox design (2026-12-01)

- [x] Read-only audit of `save_signal()`, `scan_market()`, `background_scan()`, `broadcast_signal()`, manual scan handler and SQLite transaction wrapper.
- [x] Record delivery semantics and failure modes in `planned_tasks/signal-delivery-outbox-design.md`.
- [ ] Confirm intended semantics of `user_settings.notifications`: current broadcast ignores it, and manual scan sends directly to requester regardless of the preference.
- [ ] Implement outbox only after separate migration review and production SQLite backup plus integrity/FK evidence.
- [ ] Preserve audience: background scan -> eligible active subscribers; manual scan -> only initiating user. Snapshot recipients at scan start and insert per-user delivery intents in the same SQLite transaction as signal + created event.
- [ ] Worker must claim rows with a lease, rate-limit Telegram requests, classify definite failures vs ambiguous outcomes, and never blindly retry expired `sending` rows as if definitely unsent.
- [ ] Add crash-window, duplicate-scan, per-user-failure, Telegram 429, blocked-bot, timeout-after-acceptance, lease-expiry, migration and restart tests before enabling the worker.
- [ ] Exactly-once external delivery cannot be guaranteed by a local SQLite transaction alone. Keep ambiguous sends as `unknown` pending explicit policy; choose at-most-once (possible lost notice) or at-least-once (possible duplicate) deliberately.

## WebSocket provider sequence and reconciliation audit — 2026-12-01

Source: current main after PR #98, f48768e691a7df4b59f26f78a8bcd1ef85ba8f3d; main.py blob 2b1460267a78449deb6ed515d413a4e65b95f15c. Read-only review; no runtime changes.

### Verified provider contract
- BingX Swap WS trade messages use dataType={symbol}@trade and a data array. Documented fields include t (string trade ID), T (trade timestamp in ms), s, p, q and m. The published schema does not describe a sequence number or delivery cursor. Do not assume t is a gap-detecting monotonic sequence.
- BingX Swap REST lists /openApi/swap/v1/market/historicalTrades with fromId and limit (maximum 100). This is a possible backfill source, not a proven WS recovery mechanism: verify ID namespace equivalence, inclusive/exclusive cursor semantics, ordering, retention and pagination before implementation.
- BingX also documents {symbol}@kline_1m with provider OHLCV fields. This can be used as an independent comparison stream, but docs do not establish completeness/sequence guarantees.

### Current implementation findings
- WS deduplication stores the last 5,000 IDs per symbol. It suppresses repeats in that window but does not detect missing IDs or calculate expected delivery coverage.
- Trade aggregation updates a same-minute candle close in message-arrival order, not by greatest event timestamp T. If same-minute messages arrive out of event-time order, the close can be arrival-order-sensitive.
- A trade whose minute is earlier than the current in-flight minute is ignored. A minute jump closes the previous observed minute and starts the newer minute; no synthetic candles are created. The continuity test rejects missing minute timestamps, but cannot detect missing trades inside an otherwise present minute.
- The current Strategy B path calls REST get_klines() for all five timeframes and only inspects WS frames for diagnostics. No WS-derived candle is passed to build_signal_b().

### Next steps (no production promotion)
- [ ] Add isolated deterministic tests for same-minute out-of-order trade arrival and minute-boundary late arrivals; decide whether to correct event-time OHLC or mark the symbol/epoch diagnostic window invalid.
- [ ] Add per-symbol diagnostics: last event timestamp, duplicate count, late-event count, observed minute count, gaps, reconnect invalidations and REST comparison mismatch count. Do not label these as completeness percentages unless the denominator is independently known.
- [ ] Prototype REST 1m OHLCV reconciliation after each minute closes. Record exact OHLCV deltas and invalidate diagnostic windows on mismatch; keep REST as source of truth.
- [ ] Probe historicalTrades fromId behavior in a read-only script with small bounded requests; compare REST id against WS t and document actual pagination/retention. Respect endpoint rate limits.
- [ ] Compare the documented @kline_1m channel against REST 1m candles for a bounded symbol sample. Do not use it as authoritative without explicit finality, gap and reconnect evidence.
- [ ] Keep WS diagnostic-only and Strategy B REST-authoritative until the above evidence exists and is reviewed.

### Safety
No Strategy B formula/gate/threshold, risk, leverage, SL/TP, DB schema/data, credentials, real-order behavior or deployment changed.


## PR #100 — WS event-time OHLC ordering (2026-12-01)

- [x] Correct same-minute diagnostic candle open/close ordering: store first/last exchange event timestamps and update open/close by T rather than message-arrival order.
- [x] Preserve high/low and volume accumulation; equal-millisecond ties remain arrival-ordered. Trades from a prior minute after the current minute has advanced remain ignored.
- [x] Add deterministic regression test where a later event arrives before an earlier event, then a third event advances close.
- [x] PR #100 merged as 6a67e52361d04d95e317b7b832f0381e8275293d; exact-head CI run 46539629194 passed all 15 required deterministic/import/compile steps on 425cebd51f215ee8bca9590bbb2558d3f076f425. Optional external research jobs were skipped.
- [x] Runtime change is diagnostic WS aggregation only. Strategy B continues to use REST 1m; no strategy, risk, leverage, SL/TP, DB, credentials, order execution or deployment changes.
- [ ] Continue coverage diagnostics and bounded historicalTrades fromId validation; no monotonic sequence or completeness guarantee has been established.


## PR #102 — WS event quality counters (2026-12-01)

- [x] Add global and per-symbol counters for duplicate trade IDs, same-minute event-time reordering and late trades from a prior minute.
- [x] Keep late prior-minute trades discarded; never amend a closed candle with them.
- [x] Expose observed counters in the Telegram system-status panel. The display explicitly reports counts, not a feed completeness percentage.
- [x] Deterministic test verifies duplicate does not add volume, out-of-order same-minute trade is counted, and prior-minute late trade is counted/rejected.
- [x] PR #102 merged as 90746707338c4a85d701aa2736505d372e1cb903; exact-head CI run 46599649686 passed all 15 required compile/import/deterministic test steps on 0ac5cf1102ac31c74f01291eb083944d31914d80. Optional external research jobs were skipped.
- [x] Diagnostics only. Strategy B remains REST-authoritative; no strategy, risk, leverage, SL/TP, DB schema/data, credentials, real-order behavior or deployment changed.
- [ ] Continue with REST 1m OHLCV reconciliation and bounded historicalTrades/fromId cursor experiments. Do not interpret these counters as a completeness measure.


## PR #104 — read-only WS/REST 1m reconciliation helper (2026-12-01)

- [x] Add pure comparison of overlapping closed WS/REST 1m frames keyed by open_time.
- [x] Report missing minute timestamps on either side and per-field OHLCV deltas; use explicit float tolerances only to avoid representation noise.
- [x] Return non-match for empty/non-overlapping inputs. Do not mutate frames or choose a source for Strategy B.
- [x] Offline tests cover exact match, OHLCV mismatch, missing minute inside overlap and no-overlap.
- [x] PR #104 merged as 50b936b378da6d1c1d648c2ffd408632fbef0f88; exact-head CI run 46600330748 passed all 15 required compile/import/deterministic test steps on 88b74622dbf1527c40749e14ac117466f5fc60aa. Optional external research jobs were skipped.
- [x] Helper is not wired into live scans. REST remains authoritative; WS remains diagnostic-only.
- [x] PR #106 adds a standalone bounded public-only historicalTrades probe, offline parser/order tests and a manual workflow. Exact-head Python validation run `46615919662` passed on `2867f356d9d3b0642218416e50a80064eb7208d2`; merge SHA `7f4f9547d583ff8f48ea944ffcbee9a44ef77f12`.
- [ ] Manually dispatch `.github/workflows/bingx-historical-trades-cursor-probe.yml` once for BTC-USDT (12-second WS sample); inspect artifact for exact WS `t` vs REST `id`, REST ID order and `fromId` inclusivity. A no-match result is inconclusive; one matching ID is only an observed match.
- [ ] Use PR #104 helper against a bounded captured WS/REST 1m overlap and compare provider `@kline_1m` against REST if capture can be obtained without production load.
- [ ] Do not implement reconnect backfill or promote WS candles based on this bounded probe alone; REST remains authoritative for Strategy B.
