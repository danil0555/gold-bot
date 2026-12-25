# GOLD read-only WebSocket collector — architecture and cost gate

Date: 2026-12-25
Status: design only; not implemented or deployed
Research branch: `research/gold-opportunity-discovery-20261225`

## Evidence that justifies this design

The exact BingX contract `NCCOGOLD2USD-USDT` emitted real payloads on all four tested public channels during a 91.58-second read-only probe (run #51835907779, artifact #17868725425):
- `@trade`: 236 payloads
- `@kline_1m`: 213 payloads
- `@bookTicker`: 158 payloads
- `@depth20@500ms`: 180 payloads

This establishes short-sample symbol/channel compatibility only. It does not establish continuous uptime, matching-engine freshness, reliable event ordering, historical replayability, or executable fills.

## Why the existing Collector is not enough

The deployed design currently uses a once-per-minute Cron and stores one quote/depth snapshot per successful cycle. It cannot reconstruct intraminute trade paths, quote changes, or transient liquidity. Five-minute forecasts are not a substitute for an independent opportunity-discovery tape.

The discovery stream must remain separate from entry validation. Candidate detection should record market events and coverage; the entry gate independently decides whether a manual LONG/SHORT instruction is safe. A candidate is not a trade signal.

## Proposed logical architecture (not deployment approval)

1. **One read-only stream session for the exact GOLD symbol.** Subscribe to trade, active 1m kline, bookTicker and depth20. Avoid multiple redundant sockets unless failover testing demonstrates a need.
2. **Normalize and validate before persistence.** Preserve raw exchange event time, local receive time, channel, symbol, payload type, connection/session ID and parser version. Validate finite prices/quantities, positive prices, bid < ask, depth ordering, trade IDs where present, and kline open/close semantics.
3. **Keep event families separate.** Trades and quote/depth changes are observations. Kline updates are provisional until the exchange marks the candle closed. Never treat a partial candle as a completed bar.
4. **Deduplicate and detect gaps.** Use exchange trade IDs where available; otherwise use a documented stable composite key. Track reconnect intervals, missing sequence/range evidence, timestamp regressions, duplicate rates and channel silence. Do not silently interpolate missing market data.
5. **Batch persistence.** Do not write every WebSocket message directly to D1. Aggregate compact records and flush bounded batches at a controlled interval; retain raw compressed segments separately if long-term replay is needed. D1 should hold indexes, summaries, health and compact research events rather than an unbounded tick archive.
6. **Independent opportunity layer.** Replay trade/quote/kline/depth data to measure early detection, missed moves, false-watch density and LONG/SHORT asymmetry. Do not let execution filters suppress discovery records. Do not send WATCH candidates to Telegram as entry instructions.
7. **Separate entry validation.** Any future manual-entry instruction still requires fresh LONG Ask / SHORT Bid, spread/depth, fees, slippage, funding, contract minimums, expiry and net-edge checks immediately before delivery. A historical LAST_PRICE excursion is not an executable return.
8. **Health and fail-closed behavior.** On disconnect, parser error, clock anomaly, stale quote, unresolved gap or persistence failure, mark the stream degraded and block any claim of live coverage. Do not fabricate data or continue with stale state.

## Cloudflare-specific constraints and cost gate

- Cloudflare documents that Durable Objects support outbound WebSockets, but outbound WebSockets do **not** use the Hibernation WebSocket API. An open outbound connection prevents eviction for at most 15 minutes; the connection may remain open after that, but the object can become evictable under normal lifecycle rules. A reconnect/rotation strategy would therefore need empirical validation. See https://developers.cloudflare.com/durable-objects/best-practices/websockets/ and https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/.
- Cron Trigger invocations have a 15-minute wall-time limit. This does not make a minute Cron a reliable continuous socket daemon. See https://developers.cloudflare.com/workers/platform/limits/.
- Workers Free currently lists 100,000 requests/day and 10 ms CPU per invocation; Durable Objects have separate plan/usage constraints and pricing. Workers Paid starts at $5/month, with additional Durable Objects usage charges. A continuously active outbound socket can incur duration cost; do not assume hibernation savings. See https://developers.cloudflare.com/workers/platform/pricing/ and https://developers.cloudflare.com/durable-objects/platform/pricing/.
- Cloudflare's published example is not a cost estimate for this project. No monthly cost is claimed until message rates, CPU, memory, connection rotation, writes, retention, and plan are measured.
- If Durable Objects are considered, configure a spending limit and an explicit budget ceiling before any deployment. Do not upgrade the account or change billing without user approval.

## Minimum staged validation before any deployment proposal

### Stage A — local/offline parser tests
- Fixtures for GZIP, Ping/Pong, subscription acknowledgements, each channel payload, malformed JSON, unknown fields, invalid numeric values and oversized messages.
- Trade ID dedupe, out-of-order delivery, timestamp regression, duplicate kline updates, partial/final kline handling.
- Depth snapshot validation, crossed/empty book rejection, and book reset after reconnect.
- Deterministic replay proving no look-ahead and exact event-time vs receive-time separation.

### Stage B — bounded probe, no persistence
- Repeat short exact-symbol probes across multiple sessions, including reconnects and market closures.
- Measure per-channel message rates, p50/p95/p99 receive intervals, silence periods, disconnect reasons, reconnect time, payload size and CPU.
- Confirm the exchange's event timestamp semantics per channel; do not equate receive interval with source freshness.

### Stage C — costed persistence prototype, isolated
- Use a synthetic stream or captured artifact first.
- Measure bytes/message, batch size, writes/day, storage growth/day and replay throughput.
- Establish retention and deletion policy before storing any long-lived raw tape.
- Test partial writes, duplicate batches, crash recovery and gaps.

### Stage D — deployment proposal only
Requires a separate explicit user approval for service type, account plan/budget, persistence destination, retention, and deployment. Until then: no Worker/DO/D1/Cron/Pages deployment, no D1 migration/write, no secrets, no Telegram integration, no Paper Engine activation, and no real orders.

## Go / no-go

**GO:** continue offline parser/replay design and repeat bounded public probes.

**NO-GO:** continuous production socket collection, unbounded tick storage, per-message D1 writes, Telegram alert integration, or any trading/entry-rule change.

The collector is a data-acquisition prerequisite, not evidence that any strategy is profitable.
