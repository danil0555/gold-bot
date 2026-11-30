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


## Continuation in this chat (2026-11-30)

- PR #57 documentation/archive work passed exact-head CI and merged.
- PR #58 added `tests/test_signal_audit_atomicity.py` to CI; exact-head run `46319694037` passed, including the atomicity test step; merged as `ed51372f0a81d6181b0d530e142547f94f4f8789`.
- PR #60 fixed Strategy B quality-score inconsistency. Candidate and live validation now use one function; `vol_ratio` is carried with the signal. Four tests cover live validation, missing-volume default, cap and exact 1.5 threshold. Exact-head run `46320061874` passed all steps; merged as `6f80855f780b3fddf7013ece9f15df19afbffea0`. Superseded PR #59 was closed.
- PR #61 fixed the REST/WS source mismatch: Strategy B now keeps REST 1m klines authoritative. WS frames remain diagnostic until completeness across subscription startup/reconnect is proven. Async test feeds a fresh contiguous WS frame with a deliberately different close and confirms REST close reaches Strategy B. Exact-head run `46320216277` passed; merged as `9d7e5fa9347b946dd7999bb38d90b50a1348cdee`.
- PR #21 remains draft/open and unsafe to merge as-is; DB integrity work still requires separation and production DB inspection.
- No FadeHost deployment/restart, real orders, DB mutation, risk/leverage/TP changes or Strategy B filter changes.
- Current resume point: expand Strategy B decision-path tests; inspect WS reconnect lifecycle; then separately rework DB guard. Request fresh FadeHost logs/SHA for runtime verification.


## Continuation — BCH outcome and FadeHost log archive (2026-11-30)

- User reported BCH-USDT Strategy B LONG from 21:53 Moscow time: entry 212.6000, zone 211.3384–212.6000, SL 211.1272, TP1 215.2510 (1.8R), TP2 217.0183 (3R). User says TP1 was reached, TP2 was not, followed by a sharp selloff. Bot places no orders and has no trade-monitoring feature; do not imply that TP1 was realized as profit.
- Located and parsed Library archive `веб-архив 4.webarchive`, created 2026-11-29 23:01:36 UTC. Log interval: 22:52:18–23:01:05 Moscow time.
- Direct parse confirms 7 scan IDs (#1219–#1225), 87 B_REJECT records: 51 multi-timeframe trend/impulse mismatches, 36 extension/exhaustion rejections. First and last scan are partial captures.
- BCH rejected in six full scans #1219–#1224. All six: 1H bullish OK, 4H not bearish OK, 15m bullish NO, 5m bullish NO; SHORT: 1H bearish NO, 15m bearish NO, 5m bearish NO. 1m bearish was OK in the first three scans, then NO in the last three.
- These logs start roughly 59 minutes after the signal, so they explain why BCH did not qualify as a SHORT in the late snapshots, but cannot prove the gate that blocked a SHORT at the start of the actual selloff.
- Current code inspection confirms Strategy B rejects ATR% outside 0.08–1.50, ADX <18, extension >2.2 ATR, and `exhaustion` before direction selection. SHORT requires 1H close < EMA200 and EMA20 < EMA50, bearish 15m EMA20/50, 5m bearish EMA ordering + MACD + RSI 28–50, 1m bearish EMA/MACD, then 15m BOS-down or failed upside sweep, below-VWAP price, volume >=0.85, raw score >=7, gross RR >=1, net RR >=1.30 and quality >=85.
- Interpretation: current Strategy B is deliberately a strict multi-timeframe continuation filter, not an early reversal detector. A fast selloff can be missed while the 1H remains bullish or 5m/15m confirmations have not aligned. This is a code-level mechanism, not proof of the exact 21:53 event.
- PR #62 was verified merged after exact-head CI run #46320381678 succeeded; merge SHA/current main checkpoint `b9539579e9bb5d93d6044af8ee274a94ce701009`.
- No runtime code, Strategy B thresholds/formulas, risk, leverage, TP/SL, DB, credentials, order execution or FadeHost deployment changed.
- Next: if timestamp-aligned candles are available, replay BCH around 21:30–23:05 with per-gate diagnostics. Separately prototype an isolated diagnostic-only early-reversal evaluator on research branch, not connected to production signal delivery. Expand deterministic tests for Strategy B gates and keep REST 1m authoritative.


## Continuation — PR #64 and WebSocket lifecycle (2026-11-30)

- PR #64 merged successfully; merge SHA/current main checkpoint 5f48158983f64a4beaef03b916fa099447539ebd.
- Exact-head CI run #46325734996 passed. Job logs show 29 + 66 + 2 + 4 + 1 + 4 = 106 tests passed; read-only 7d add-on backtest was skipped because its branch condition was not met. Only a Node.js 20 deprecation warning remained.
- The four new tests lock current Strategy B behavior for bearish lower TFs against bullish 1H, extension, exhaustion and low ADX. They do not loosen filters or create earlier SHORT signals.
- WebSocket review found no per-symbol subscription-ack validation and no explicit reset/invalidation of in-flight per-symbol minute state on reconnect. Continuity/freshness checks should reject gaps, and REST is authoritative for Strategy B, so this is not currently a production signal-input defect. Add focused reconnect tests before considering WS candles for any signal use.
- BingX public kline API is documented, and scripts/backtest_addons.py contains a read-only fetch implementation. Direct endpoint retrieval from this session was inaccessible; no historical BCH candles or exact replay were produced.
- Next work: create a separate replay utility using exact Strategy B logic, fetch 1m/5m/15m/1h/4h data for 2026-11-29 18:30–20:05 UTC, enforce closed-bar timestamp alignment, and report per-gate diagnostics. No production code, strategy thresholds, risk, leverage, TP/SL, DB, secrets, orders or FadeHost deployment changed.


## Continuation — PR #65 and #66 (2026-11-30)

- PR #65 merged after exact-head CI success; merge SHA `d8f939432bdb54735f2ef5fa4ea76073403fc457`. Docs-only continuity checkpoint.
- PR #66 merged after exact-head CI run #46384806414 succeeded; merge SHA/current main checkpoint `a091c8d1185c036fc048bc3be2a1a2f4029ce493`.
- PR #66 change: discard in-flight partial WebSocket 1m minutes on disconnect/finally; preserve closed diagnostic frames and trade-ID deduplication. Added three deterministic tests and CI invocation. All CI steps passed; optional 7-day addon backtest skipped by workflow branch condition.
- WS candles remain diagnostic-only; Strategy B continues to use BingX REST candles. Subscription acknowledgements still are not validated per symbol.
- BCH historical replay was not completed: exact historical candles were not retrieved; do not claim a per-gate replay or infer the missing values.
- No FadeHost deployment/restart, production strategy changes, DB changes, credentials, or live orders.


## Continuation — PR #68 BCH replay (2026-11-30)

- PR #68 merged as \`b6396475540b1b9527adc3b9e9bbafaae25b86df\`. Added standalone replay utility and offline tests; exact-head CI run #46391081312 succeeded, including the dedicated historical replay and artifact upload (artifact 15364345508, expires 2026-12-14).
- Replay covers BCH-USDT 2026-11-29 18:30–22:30 UTC / 21:30 Nov 29–01:30 Nov 30 Moscow. 240 closed-1m evaluations; 1m/5m/15m/1h/4h candles contiguous; latest 300 closed candles per timeframe.
- Reproduced reported LONG candidate at 21:53:02 Moscow with entry 212.6000, SL 211.1272325, TP1 215.2509815, TP2 217.0183025, quality 100/100. Seven consecutive minute candidate accepts 21:53–21:59 are not seven delivered messages. Pre-live-quote replay Net RR differs from final displayed Net RR because replay uses quote=None as production candidate builder does before live quote validation.
- TP1 first touched at 22:17 Moscow Nov 29 (1m high 215.27); TP2 not touched through 01:30 Moscow Nov 30; SL first touched at 01:02 Moscow Nov 30 (1m low 210.89). OHLC touches do not prove execution. TP1 occurred 15m34s after signal TTL expiry at 22:01:26; user entry before expiry matters.
- No bearish 1H or bearish 15m state occurred in 240 checks; 5m bearish first appeared at 01:10 Moscow, after the SL touch. At the first sharp 1m selloff around 00:31–00:32, 1m was bearish while 5m/15m/1H confirmation was absent and 1H/15m still bullish. The strict Strategy B continuation filter therefore could not produce a SHORT. Do not loosen production thresholds from one case.
- Compared last-known deployed SHA \`f07741335840ff4b22499eec4c5201290adf663b\` to replay main: indicator helpers and gate logic/thresholds identical; quality-score refactor has identical math; current builder only adds vol_ratio metadata. Runtime scan timing/delivery still not reproduced.
- Existing archived FadeHost late-log summary does not fully match replay's lower-timeframe flags at the same interpreted Moscow times; raw log clock basis/candle boundary remains unresolved.
- Current bot is entry-signal-only and does not monitor user positions or notify TP/SL touches. No production strategy changes, live orders, DB changes or deployment.
- Next: isolated early-reversal diagnostic research only, plus resolve archived-log time-basis discrepancy and continue WS subscription-ack/epoch review.
