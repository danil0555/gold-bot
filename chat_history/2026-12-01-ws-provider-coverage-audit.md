# WebSocket provider sequence and coverage audit — 2026-12-01

## Checkpoint
- PR #98 merged after exact-head CI run 46537422440 passed all 15 required steps on 2856c0fa429bfaa6ddfe750396af2cb677aa4c09.
- PR #99 merged after exact-head CI run 46539516450 passed all 15 required steps on 733d325b5d23168522cfb58f31ac053f7e317077; merge SHA fc7a622e7ffb03e7a1b835b99e4a27dfe5f81e15.
- PR #100 merged after exact-head CI run 46539629194 passed all 15 required steps on 425cebd51f215ee8bca9590bbb2558d3f076f425; merge SHA 6a67e52361d04d95e317b7b832f0381e8275293d.
- Current main at archive update: 6a67e52361d04d95e317b7b832f0381e8275293d.
- Current main.py blob: 2b1460267a78449deb6ed515d413a4e65b95f15c.
- Audit was read-only. No runtime, strategy, DB, credential, order or deployment changes.

## Provider contract findings
- BingX Swap WS trade messages document t as string trade ID and T as millisecond trade timestamp. Published fields include s, p, q and m; no per-symbol sequence number or delivery cursor is documented.
- Do not assume t is monotonic or suitable for gap detection without provider confirmation.
- BingX REST lists /openApi/swap/v1/market/historicalTrades with fromId and max limit 100. It may support bounded backfill, but WS t and REST id namespace equivalence, cursor inclusivity, ordering, retention and pagination are unverified.
- BingX documents {symbol}@kline_1m as an alternative provider-built candle stream; no sequence/completeness guarantee is documented.

## Current code findings
- Per-symbol deduplication retains 5,000 trade IDs. It suppresses repeats in that window but cannot detect missing IDs or quantify expected coverage.
- Same-minute candle close is overwritten in message-arrival order, not greatest event timestamp T; out-of-order arrivals can make close arrival-order-sensitive.
- Trades from a minute older than the current in-flight minute are ignored. A minute jump closes only the prior observed minute and starts a new one; no synthetic candles are created.
- Continuous-minute checks detect missing minute timestamps, not missing trades inside an otherwise present minute.
- Strategy B still obtains all five timeframes via REST get_klines(); WS frames are diagnostics only and are not passed into build_signal_b().

## Work queue
- [ ] Add isolated tests for same-minute out-of-order arrivals and late events crossing a minute boundary.
- [ ] Add per-symbol diagnostic counters for duplicates, late events, observed minute count, gaps, reconnect invalidations and REST mismatches. Do not label them completeness percentages without a known denominator.
- [ ] Compare each closed WS 1m candle with REST OHLCV by symbol/open_time; record mismatches and invalidate the diagnostic window. Agreement is a check, not proof of complete trade delivery.
- [ ] Probe historicalTrades?fromId=... with small bounded read-only requests; verify ID namespace and pagination semantics before any reconnect backfill.
- [ ] Compare @kline_1m with REST 1m over a bounded sample; retain REST as source of truth.
- [ ] Do not promote WS into Strategy B until sequence/coverage, reconnect recovery and reconciliation evidence is reviewed.

## References
- BingX Swap WS: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- BingX Swap REST: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md


## PR #100 follow-up
- Same-minute open/close now use earliest/latest event timestamps, not arrival order.
- New regression test passed as part of exact-head CI.
- Equal-millisecond tie order remains arrival-dependent; late trades from earlier minutes remain discarded. This is still diagnostic-only and not a completeness guarantee.


## PR #102 follow-up — observed trade quality counters
- Added global/per-symbol counts for duplicate IDs, out-of-order events within the current minute, and late previous-minute trades.
- A duplicate ID increments only duplicate counters and does not add volume.
- Out-of-order counter is limited to unique events arriving earlier than the current candle's last event timestamp. Late prior-minute events are counted separately and remain discarded.
- System status shows counts and top affected symbols. No completeness percentage is claimed.
- PR #102 exact-head CI run 46599649686 passed all 15 required deterministic/import/compile steps; merge SHA 90746707338c4a85d701aa2736505d372e1cb903.
- Strategy B remains REST-authoritative. The new counters do not detect trades that never arrive.
