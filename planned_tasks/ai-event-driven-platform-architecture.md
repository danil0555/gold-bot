# Event-driven trading platform architecture — proposal

**Date:** 2026-12-15  
**Status:** architecture proposal; research/design only  
**Base:** production `main` at `77a89b8c1d0f2807a3f999b57c72ca6d3f231ca6`  
**Runtime baseline:** `main.py` blob `29d04d8d04611b1908afee45510ddf15598226a8`; last independently verified FadeHost runtime `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`  
**Production boundary:** no runtime, DB/schema, strategy, risk, order-execution, secrets or deployment changes in this proposal.

## 1. Product direction

Evolve the current Telegram signal bot into a lightweight multi-horizon market-analysis platform:
- Telegram remains the low-latency notification channel.
- A Telegram Mini App becomes the read-only dashboard for charts, signal history, market state, news and strategy analytics.
- A lightweight market engine handles exchange data and deterministic calculations.
- Separate strategy families evaluate scalping, intraday, swing and longer-horizon setups.
- An external AI service interprets selected news/events asynchronously; it is not in the critical path for scalping decisions.

The objective is more *valid opportunities*, not a larger raw alert count. No model or strategy may auto-promote itself.

## 2. Verified current constraints

- FadeHost free runtime has a 256 MB memory ceiling; do not load local LLMs, transformer weights, large embedding models or heavy browser/chart runtimes there.
- Current `main.py` is a 2,966-line monolith. It subscribes to BingX public `@trade` streams and aggregates read-only 1m candles from trade prints; this stream is diagnostic-only and REST klines remain authoritative for Strategy B. Market scans are still cycle-based: `MARKET_SCAN_INTERVAL_SEC=60` after the previous cycle completes.
- `scan_market()` uses Strategy B as the active default; C/D/E builders exist and the add-on switch is false by default. Existing scan logic includes shared signal-cap/arbitration behavior, so turning on the flag is not equivalent to independent strategy execution.
- Current dependencies are deliberately small: aiogram, aiohttp, numpy, pandas, python-dotenv. Do not add a heavy runtime dependency without a measured need.
- Current matrix replay workflow runs exact production builders against closed candles, but it is a candidate-builder research tool, not a live execution or fill simulator.
- Production Strategy B stays frozen until a separately reviewed, cost-aware validation demonstrates a robust improvement. C/D/E remain shadow-only. Real exchange order placement remains disabled.
- A prior two-window aggregate for C was not positive overall (14 TP-first vs 22 SL-first among 36 240-bar labelled setups); do not promote C on the strength of one better window. The newest run #49502425961 is a single 12-hour episode and is not independent proof of an edge.

## 3. Target architecture

### A. Market data adapter
- Keep the current BingX REST candle path as the verified historical/reference source until WS-vs-REST reconciliation and gap handling pass.
- Treat WebSocket updates as event notifications, not automatically trusted final candles.
- Add a normalized event envelope: exchange, symbol, channel, exchange event time, local receive time, sequence/update ID if supplied, stream epoch, payload version and data-quality flags.
- Detect stale streams, reconnect gaps, duplicate/out-of-order updates and missing symbols. Never silently fill missing market data with fabricated values.
- Stage additional trade/depth feeds separately; only use them for production decisions after subscription coverage, sequence semantics, reconnect recovery and REST reconciliation are demonstrated.

### B. Event-driven fast path
- Replace the wait-for-next-full-scan bottleneck gradually, not by rewriting the whole bot.
- On a relevant market event, mark only the affected symbol/timeframe dirty and schedule a bounded incremental evaluation.
- Coalesce bursts (latest state wins) and enforce per-symbol cooldowns so a burst cannot create duplicate alerts or overload the 256 MB process.
- Separate event ingestion from strategy evaluation and Telegram delivery; use bounded queues, backpressure, timeouts and cancellation-safe workers.
- Maintain a periodic reconciliation scan as a safety net. Event-driven evaluation must not be the only path.
- Measure p50/p95/p99 receive-to-evaluate and evaluate-to-Telegram latency, stale-event rate, queue depth, dropped/coalesced events and per-symbol coverage.

### C. Independent strategy and horizon workers
- Give B, C, D, E and future hypotheses independent candidate evaluation; one strategy's acceptance must not suppress another strategy's research candidate.
- Apply a central deduplication/arbitration layer only after independent candidates exist. Deduplication must preserve strategy provenance and must not hide competing candidates from the research ledger.
- Separate horizons: scalp (1m/5m context), intraday (15m/1H), swing (4H/1D) and position/long-term (1D/1W). Exact bars and holding periods must be preregistered per strategy, not chosen after observing outcomes.
- Each horizon has its own setup, invalidation, stop/target geometry, expiry, alert cooldown and outcome labels. Do not reuse scalp thresholds for daily signals.
- Preserve the frozen B control and Strategy A documented benchmark. No live threshold loosening based on one replay.

### D. News intelligence (asynchronous)
- Ingest official project/exchange announcements and reputable news feeds; store canonical URL, publisher, publication time, first-seen time, affected assets, language and content hash.
- Deduplicate syndicated copies and distinguish publication time from first-seen time. Retain source provenance and corrections.
- Use deterministic rules first for high-impact categories (listing/delisting, exploit, chain halt, regulatory decision, token unlock, exchange outage); call an external LLM only for classification/summarization when the rule layer cannot decide.
- Require structured output: event type, assets, source quality, confidence in classification, expected impact horizon, evidence quotes/URLs and uncertainty. AI confidence is not a probability of price direction.
- Correlate news with subsequent market reaction; never assume a bullish headline produces a profitable LONG.
- Cache by content hash, cap requests/cost, use timeouts and circuit breakers. AI outage must not delay or stop market scanning.
- News-derived signals remain informational/shadow-only until event-time and cost-aware studies demonstrate value.

### E. Telegram Mini App
- Separate frontend deployment from the FadeHost trading process. Prefer static hosting for the UI; keep the API small and read-only initially.
- First release: market watchlist, signal feed, charts, strategy/horizon filters, signal details, news timeline, latency/data-health indicators and research performance summaries.
- Authenticate Telegram Mini App requests by validating Telegram `initData` server-side; never trust client-provided user IDs or authorization flags.
- Do not expose exchange credentials, API secrets, private account data or order endpoints to the browser.
- No trading controls or order execution in the first release. Keep Telegram notifications usable if the Mini App is unavailable.

### F. Research ledger and feedback
- Extend the existing decision-ledger design with event provenance, per-strategy candidates, rejected candidates and decision-time feature snapshots.
- Label outcomes at fixed horizons with no-lookahead rules; account for overlapping labels, correlated symbols/episodes and censoring.
- Evaluate net of verified fees, spread, funding, slippage and realistic latency when evidence is available. If costs cannot be observed, mark them as unknown instead of inventing estimates.
- Use purged chronological walk-forward and untouched holdout. Report sample sizes, coverage, uncertainty and failure modes by strategy, side, symbol, horizon and regime.
- Keep human approval as the only promotion gate. No automatic self-editing of production code or strategy parameters.

## 4. Delivery sequence and gates

1. **Read-only audit and observability:** map current WS channels, scanner flow, DB writes, event-loop work and memory/CPU baseline. Add no production behavior yet.
2. **Research event adapter:** build deterministic event normalization and WS/REST quality/reconciliation tests in an isolated branch; no live strategy use.
3. **Latency instrumentation:** collect receive/evaluate/delivery timestamps and memory/queue metrics; define a baseline before optimizing.
4. **Shadow event-driven evaluator:** one symbol can trigger bounded independent candidate evaluation while periodic REST reconciliation remains authoritative. Compare candidates with current cycle scanner.
5. **Independent strategy/horizon matrix:** keep candidates separate, deduplicate after evaluation, and run identical-snapshot replay plus cost-aware outcome evaluation.
6. **News shadow service:** independent scheduled/async worker outside the critical market path; test source provenance, deduplication, event-time correctness and API budget.
7. **Mini App read-only MVP:** static frontend and authenticated minimal API, only after stable read models exist.
8. **Promotion review:** separate PR, exact-head CI, holdout evidence, operational/memory budget and explicit approval before any production rollout.

## 5. Hard non-goals

- No local LLM or large ML model on the 256 MB FadeHost instance.
- No LLM call on every tick/candle or in the critical scalp decision path.
- No increase in alert volume by simply weakening ADX, trend, structure, volume, RR or quality filters.
- No enabling C/D/E in production merely because builders exist.
- No autonomous strategy mutation, auto-merge, auto-deploy or live order execution.
- No DB schema migration until a separate backup/integrity/foreign-key and rollback review.
- No claim that a backtest candidate equals an executable trade or realized PnL.

## 6. Next concrete engineering slice

Start with a read-only architecture audit and a small design/test PR:
- document exact current `@trade` WebSocket subscriptions and consumers (diagnostic 1m aggregation only), plus REST candle usage;
- trace scan scheduling, per-symbol evaluation, add-on arbitration, signal persistence and Telegram delivery;
- identify whether WS trade data can safely trigger provisional/incremental evaluation without confusing incomplete minutes with closed REST-authoritative candles;
- define a bounded per-symbol event queue and latency metrics with deterministic unit tests;
- estimate incremental memory and CPU cost before choosing implementation.

Do not modify `main.py` in this first slice. Keep production `main` and FadeHost untouched.


## Follow-up after replay #49635180999 — implementation gates
- Run #7 confirms the matrix can complete all 14 symbols and all four builders, but its outcome mix is still horizon-sensitive and hypothetical. Keep B frozen and C/D/E shadow-only.
- Next implementation work is confined to an isolated research branch: define an immutable normalized trade-event schema; deterministic parser/normalizer fixtures for trade ID, exchange timestamp, price, quantity, buyer-maker flag, receive timestamp and feed epoch; bounded rolling feature windows; and a per-symbol dirty/coalescing scheduler.
- Test duplicates, out-of-order and late trades, minute boundaries, missing minutes, stale feeds, reconnect epoch resets, queue overflow/backpressure and single-flight per-symbol evaluation. Never infer closed candles from a partial WS minute.
- Benchmark memory/CPU and p50/p95/p99 event-to-feature latency with synthetic/replayed fixture streams before any live shadow subscriber. Do not call REST per trade; keep periodic REST reconciliation separate.
- No production `main.py`, DB/schema, dependencies, risk, order execution or FadeHost changes in this slice. News AI remains asynchronous and Mini App separately hosted/read-only.
