# GOLD SCALPER — multi-asset forward capture protocol

Date: 2026-12-27  
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`  
Status: protocol only; no collector runtime, schedule, deployment or data capture started.

## Purpose

The 90d LAST_PRICE screen shows higher crypto movement than GOLD but does not establish executable fills or net profitability. This protocol defines the next evidence step: a bounded, public, read-only capture for SOL and SUI, with ETH as a control. DOGE remains a secondary comparator and is excluded from the first capture to keep the stream and artifact size bounded.

## Frozen universe and streams

One public USDT-M swap WebSocket connection:

- Endpoint: `wss://open-api-swap.bingx.com/swap-market`
- Symbols: `SOL-USDT`, `SUI-USDT`, `ETH-USDT`
- Per symbol subscriptions:
  - `{symbol}@trade` — individual trades
  - `{symbol}@kline_1m` — M1 updates used to finalize closed candles
  - `{symbol}@bookTicker` — best Bid/Ask price and quantity
  - `{symbol}@depth20@500ms` — bounded 20-level depth snapshots
- 12 topics total, on one connection. No account, private, order, or listen-key endpoints; no authentication required for these public market-data streams.

The BingX USDT-M WebSocket reference documents these channels, GZIP-compressed frames, Ping/Pong handling, public unauthenticated access, and the 500ms depth cadence for non-BTC/ETH symbols. It also documents that trade IDs are strings and can exceed JavaScript's safe integer range; preserve them verbatim.

## Bounded sampling design

1. Collect ten pre-registered 30-minute windows across at least five distinct UTC calendar days. Since crypto trades continuously, define a session as a pre-registered UTC window, not a fictitious exchange open/close.
2. Spread windows across different UTC time bands; do not choose a window after observing a large move. Keep all eligible windows, including quiet periods.
3. Record the preceding 60-minute realized range and relative volume from already-closed M1 bars before each window. Label LOW / MID / HIGH activity using past-only cutoffs frozen before capture. Do not use the future window to select or relabel a sample.
4. Capture all three symbols simultaneously in each window so SOL/SUI comparisons are contemporaneous; ETH is the control.
5. Minimum evidence gate: at least 10 windows across 5 days, at least 30 independent 10 bps / 5m directional episodes overall and at least 10 per direction. If event counts are lower, report the actual count and continue only with a separately approved bounded extension; do not weaken thresholds.
6. Reserve at least the final three sessions chronologically as an untouched holdout. Do not tune the frozen GOLD v2 detector or feature definitions against those sessions.

## Data integrity and timestamp semantics

Persist raw frames before transformation and record:

- exchange-provided event/update timestamps exactly as received;
- local UTC receive timestamp and monotonic receive time;
- connection/session ID, subscription acknowledgement, channel, symbol, raw payload hash and frame sequence;
- reconnects, ping/pong, parse errors, dropped frames, duplicate trade IDs, out-of-order trade arrival, queue backlog, and stop reason;
- first/last timestamp and SHA-256 manifest for every artifact.

Channel-specific rules:

- Trade: preserve `data[].t` as a string (trade ID), `data[].T` as event timestamp, `p` and `q` as decimal strings, and `m` (buyer-is-maker). Do not numerically coerce trade IDs.
- Book ticker: preserve bid/ask prices and quantities and `data.T`; compute spread only when both sides are valid and positive.
- Limited depth: preserve top-level `ts` and every bid/ask level. BingX documents this `ts` as message-construction time, not matching-engine/source-book update time. Client receive minus `ts` measures only construction-to-receipt delay; it does not prove source-book age.
- Kline: only finalized M1 candles enter the frozen price-only detector. The stream has no explicit close flag; use the documented next-period timestamp transition and reconcile quiet boundaries against server time/REST. Buffer incoming frames before reconnect backfill and deduplicate by candle timestamp.

Never label a book/depth record “fresh” from a server timestamp alone. Report source timestamp semantics, receive latency and stale/unknown intervals separately.

## Analysis protocol

### Opportunity discovery

- Run frozen `gold-m1-movement-events-v2` on finalized M1 candles; keep all event families and both directions visible.
- Define episodes independently of candidate generation: same-direction 10 bps excursion within five minutes; merge according to the existing frozen episode rule.
- Classify each episode as early, same-minute ambiguous, late or missed. Detection must precede crossing to count as early.
- Use non-overlapping 5m outcome anchors. Report candidate burden/hour, episodes, early recall, missed recall, lead time and family attribution by symbol and LONG/SHORT.
- Trade-flow/depth features may annotate or rank candidates in this research only; they must never suppress price-only candidates or become hard entry gates.

### Executable-side observability

For each candidate, align event-time and receive-time views independently. Report:

- best Bid/Ask spread in bps and top-of-book size;
- depth imbalance and cumulative notional at fixed bps bands, with depth timestamp caveats;
- quote/depth coverage and age distributions;
- LONG Ask entry / Bid exit markout and SHORT Bid entry / Ask exit markout at 1s, 3s, 5s, 15s, 30s and 60s where valid quotes exist;
- adverse selection, quote gaps, spread expansion, and symbol/session/side breakdowns.

These are markouts against observed public quotes, not guaranteed fills. Any net expectancy analysis must separately include verified taker fees, funding, conservative slippage, latency/queue assumptions and stale-quote rejection. If these cannot be sourced defensibly, executable edge remains **NOT MEASURABLE**.

## Completion gates

Do not claim market suitability, incremental predictive value or profitability unless:

- ten valid windows across at least five days are complete;
- each included window has >=90% valid trade and bookTicker coverage; depth coverage is reported separately;
- the event-count minimum is met, or the report explicitly says precision is insufficient;
- the final three sessions remain untouched until the analysis is frozen;
- any incremental feature improves early recall/lead time without materially increasing candidate burden and without removing price-only detections;
- executable-side markouts are positive after defensible costs across more than one session and are not concentrated in a single symbol, direction or regime.

These are screening gates, not guarantees of statistical power or profitability. Clustered events require session/day-block uncertainty estimates rather than naive per-event p-values.

## Operational and safety boundary

- This document does not start collection. No Actions workflow, schedule, Worker, Cron, D1, Pages, Telegram, FadeHost or external persistent resource is created or activated.
- A single explicitly bounded artifact-only run may be prepared separately, but do not start a run that consumes new resources or initiates forward collection until the user explicitly approves the capture window.
- No Paper Engine, virtual-ledger changes, live signal routing, private/account API, secrets, or real orders.
- No change to `main.py`, `main`, Strategy A/B, production database or production GOLD Worker.
