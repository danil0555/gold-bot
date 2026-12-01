# WS diagnostics follow-up — 2026-12-01

## Repository checkpoint
- PR #101 merged as 21a916a5737beff18599c9059de169961c0515f; docs-only archive.
- PR #102 merged as 90746707338c4a85d701aa2736505d372e1cb903.
- Current main: 90746707338c4a85d701aa2736505d372e1cb903.
- main.py blob: 88c03f87497fe136d96712cd222611238a358a6b.
- PR #102 exact-head CI run 46599649686 passed all 15 required compile/import/deterministic test steps on 0ac5cf1102ac31c74f01291eb083944d31914d80. Optional external research jobs were skipped.

## PR #102 changes
- Added global and per-symbol counters: duplicate trade IDs, out-of-order unique events within the current minute, and late trades from an earlier minute.
- Duplicate IDs are counted and ignored without volume accumulation.
- Out-of-order same-minute events are accepted into OHLCV and counted; event-time min/max still determine open/close.
- Previous-minute late events are counted and discarded; they do not rewrite closed candles.
- System status displays counts and up to five symbols with observed issues.
- Counters are not completeness percentages and cannot detect trades that never arrive.

## BingX endpoint documentation note
- BingX Swap WS reference documents trade t as string trade ID and T as event timestamp in milliseconds.
- Current Swap REST reference documents /openApi/swap/v1/market/historicalTrades: fromId int64, response id string, limit max 100, required current timestamp, rate limit 1 request/sec/IP.
- Docs do not explicitly promise WS t and REST id use the same ID namespace. No reconnect backfill is implemented.
- Before using fromId, test ID equivalence, inclusive/exclusive cursor semantics, ordering and pagination with bounded read-only requests.
- REST 1m OHLCV remains the source of truth for Strategy B. WS remains diagnostic-only.

## Remaining work
- [ ] Add deterministic REST-vs-WS OHLCV reconciliation helper/tests by symbol and open_time, with explicit mismatch tolerances and invalidation behavior.
- [ ] Inspect existing REST kline response normalization and add an offline fixture-based reconciliation test; no network calls in the regular test suite.
- [ ] Conduct bounded live read-only historicalTrades cursor experiment only after documenting safe timestamp handling, rate limit and max request count.
- [ ] Compare provider @kline_1m to REST candles over a bounded sample; never promote WS based on ACKs, continuity, counters or matching candles alone.
- [ ] Keep notification preference semantics unresolved until user confirms whether notifications=0 suppresses only background broadcasts or also manual scan responses. No outbox implementation until then.
- [ ] Require production DB backup, integrity_check, foreign_key_check and migration review before outbox schema work.

## Safety
No Strategy B gates/formulas, risk, leverage, SL/TP, database schema/data, credentials, real orders or FadeHost deployment changed.


## PR #104 — offline WS/REST reconciliation helper
- Added pure helper in main.py: compare overlapping WS and REST 1m frames keyed by open_time.
- Returns compared minute count, missing WS timestamps, missing REST timestamps, per-field OHLCV mismatch deltas, overlap bounds and a match flag.
- Uses explicit tiny float tolerances only for representation noise; does not alter either frame, mutate caches or select the signal data source.
- Offline tests cover exact equality, close/volume mismatch, a missing minute inside the overlap, empty frames and no overlap.
- PR #104 exact-head CI run 46600330748 passed all 15 required deterministic/import/compile steps; merge SHA 50b936b378da6d1c1d648c2ffd408632fbef0f88.
- Helper is not wired into production scanning. Strategy B remains REST-authoritative and WS remains diagnostic-only.
