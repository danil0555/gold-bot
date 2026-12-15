# Read-only audit: event-driven market core

Date: 2026-12-15
Base production commit: 77a89b8c1d0f2807a3f999b57c72ca6d3f231ca6
Audited source: `main.py` blob `29d04d8d04611b1908afee45510ddf15598226a8` (2,966 lines)
Scope: static source audit only. No runtime, DB, strategy, risk, or deployment changes.

## Executive finding

The repository already has a working public USDT-M trade WebSocket connection, but it is currently a diagnostic feed. It does not trigger strategy evaluation. The background scanner remains sequential, REST-heavy, and waits 60 seconds after each completed cycle. This is the clearest latency bottleneck to investigate first.

This does **not** establish that an event-driven scanner will produce more profitable signals. The first implementation must be shadow-only and must preserve Strategy B exactly.

## Verified current flow

1. `BINGX_SWAP_WS_URL` is `wss://open-api-swap.bingx.com/swap-market`.
2. `bingx_kline_websocket_loop()` subscribes to `{symbol}@trade` for the 14 configured symbols and requires correlated subscription acknowledgements.
3. `_consume_ws_trade_payload()` expects the documented array payload and routes each trade to `_update_ws_trade()`.
4. The aggregator deduplicates trade IDs, uses exchange trade timestamp `T`, counts duplicate/out-of-order/late trades, and creates a 1m OHLCV row only after a later minute's trade arrives. It deliberately discards in-flight candles and clears the WS candle buffer on reconnect.
5. `analyze_market_symbol()` fetches 1m/5m/15m/1h/4h sequentially through REST. WS 1m is logged as diagnostic-only; B remains REST-authoritative.
6. `scan_market()` is protected by one global `_scan_lock`, walks symbols sequentially, and may perform live quote validation after B has built a candidate.
7. `background_scan()` awaits the entire scan and broadcasts results, then sleeps 60 seconds. Actual cycle interval is therefore scan duration + 60 seconds.
8. Addon C/D/E are disabled by default. When enabled, their evaluation happens in a post-pass; they are not concurrent independent event consumers. A B signal for a symbol can suppress addon delivery, and the shared cap can suppress other candidates.

## Critical correctness and performance constraints

- The trade payload includes `m` (whether buyer is maker). Current aggregation ignores it. A future aggressor-flow feature must interpret `m=true` as seller taker / aggressive sell and `m=false` as buyer taker / aggressive buy, after verifying the current swap contract documentation and sample payloads.
- Trade IDs must remain strings. The source currently does this correctly.
- Exchange trade time `T` and trade ID `t` are different fields. Do not treat `t` as a timestamp.
- The current candle aggregator only closes a minute when a later-minute trade arrives. During an illiquid minute, a final candle can remain pending indefinitely; a safe event trigger must not fabricate a close or use a partial candle as closed.
- Current reconnect behavior clears diagnostic candles. A shadow evaluator must have explicit per-symbol warm-up/continuity state and must never silently bridge gaps with REST data.
- Subscription ACK proves subscription acceptance, not message completeness. Track last exchange event time, last local receive time, per-symbol event age, reconnect epoch, gap duration and message counts.
- A single event must not launch overlapping REST scans. Use a bounded per-symbol dirty flag / coalescing queue, one in-flight evaluation per symbol, bounded concurrency and backpressure.
- Existing `api_get()` globally serializes REST calls with a 1.2-second minimum interval and retry/cooldown behavior. Naively launching five timeframe requests for many symbols concurrently will queue behind this lock, amplify latency and risk rate limits.
- A shadow fast path should begin with in-memory features derived from trade events and cached closed candles. It should not call five REST endpoints per trade.
- Keep slow REST reconciliation as an independent periodic path; compare WS and REST bars only on aligned timestamps and record discrepancies.
- Persist candidate, source event time, local receive time, feature snapshot, strategy version, feed epoch, candle freshness and rejection reasons before any promotion decision.
- Signal TTL, quote validation, duplicate/cooldown handling and delivery semantics must be evaluated separately. A faster candidate builder is not useful if the final quote or Telegram delivery arrives too late.

## Recommended phased engineering plan

### Phase 0 — measurement only
Add no production behavior. Build a deterministic replay/diagnostic harness for recorded trade messages. Measure event-to-feature latency, per-symbol feed gaps, duplicate/out-of-order rates, minute close delay, REST queue wait, scan duration and notification delay. Define acceptance thresholds before implementing triggers.

### Phase 1 — shadow event detector
Consume the existing trade stream and calculate bounded per-symbol rolling features: trade count, quote turnover, signed taker flow using `m`, short-window return, realized range/volatility, volume acceleration and event freshness. No orders, no Telegram signals and no change to B. Emit structured shadow events only.

### Phase 2 — shadow candidate evaluation
On a coalesced event, evaluate candidate builders against the latest valid closed-candle snapshot plus explicitly marked live microstructure features. B remains on the original REST path. Compare candidate timestamps and outcomes against the frozen baseline with costs and walk-forward splits.

### Phase 3 — arbitration and delivery
Only after evidence: independent B/C/D/E candidate collection, conflict policy, per-strategy quotas, duplicate policy and user-facing delivery. Do not allow one strategy to silently suppress another before recording all candidates.

### Phase 4 — horizons, news and Mini App
Run 1H/4H/1D/weekly strategies on their own schedules. News collection/classification runs asynchronously outside the signal critical path. Mini App is a separately hosted read-only frontend over a small authenticated API; validate Telegram WebApp initData server-side.

## Suggested first shadow features

- Signed taker volume / quote turnover over 5s, 15s, 30s and 60s windows.
- Trade count and median/percentile inter-trade time.
- Price return and range over the same windows.
- Volume acceleration versus a rolling baseline.
- Feed freshness and gap flags.
- Optional order-book imbalance only after a separate bounded depth-stream audit; do not subscribe to depth100 for all 14 symbols on the 256 MB runtime without measuring bandwidth, parsing cost and memory.

## Explicit non-goals

No local LLM on FadeHost; no LLM call per trade/tick; no automatic strategy tuning; no weakening of B gates; no activation of C/D/E; no production DB migration; no real orders; no FadeHost deployment.

## External protocol references

- BingX swap WebSocket market-data API reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- BingX swap WebSocket skill overview: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/SKILL.md

Protocol note: current official reference documents `{symbol}@trade`, `data[]`, `t` as string trade ID, `T` as millisecond trade time, `p`/ `q` as price/quantity and `m` as buyer-maker flag. It also documents depth streams separately. Verify against live sample payloads before adding any new parser branch.

## Decision

Proceed with Phase 0 and Phase 1 in an isolated research branch and offline tests. Do not change production `main.py` until the shadow event pipeline has proven feed continuity, bounded resource use and measurable latency benefit.
