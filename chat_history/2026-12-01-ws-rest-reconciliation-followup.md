# WS/REST reconciliation follow-up — 2026-12-01

## Repository checkpoint
- PR #103 docs archive merged as 0ad5a77ac4887b46f434191a2e632f4c19d484f3; exact-head CI 46600024780 passed all 15 required steps.
- PR #104 reconciliation helper merged as 50b936b378da6d1c1d648c2ffd408632fbef0f88; exact-head CI 46600330748 passed all 15 required steps on 88b74622dbf1527c40749e14ac117466f5fc60aa.
- Current main: 50b936b378da6d1c1d648c2ffd408632fbef0f88.
- main.py blob: f7146677f4f59ef624c396e13453cca9236af3a3.

## PR #104 result
- Pure read-only helper compares overlapping WS and REST 1m OHLCV keyed by open_time.
- Reports missing minutes on either side and per-field value deltas; empty/non-overlapping frames do not pass.
- Float tolerances are only for representation noise; all comparisons are diagnostic.
- Offline tests cover exact match, OHLCV mismatch, missing minute and no-overlap.
- The helper is not called by live scan and does not change Strategy B's source. REST remains authoritative.

## BingX cursor work
- Official docs describe WS trade t as string and REST historicalTrades response id as string, with fromId int64, max limit 100, timestamp required and rate limit 1/sec/IP.
- Docs do not guarantee the two IDs share a namespace. A bounded experiment is still needed before implementing reconnect backfill.
- Any probe should use a small fixed request cap, one symbol, 1 request/sec, public read-only endpoint only; record order and cursor inclusivity. Do not persist secrets or enable authenticated endpoints.

## Next tasks
- [ ] Build a bounded research probe for historicalTrades cursor semantics; do not wire it into production reconnect path until WS t vs REST id is empirically checked.
- [ ] Use the PR #104 reconciliation helper against a bounded captured WS/REST overlap, preferably with offline artifacts first; matching candles still do not prove all trades were delivered.
- [ ] Compare provider @kline_1m to REST candles over a bounded sample, if the existing stream capture workflow can collect it without adding production load.
- [ ] Keep WS diagnostic-only and Strategy B REST-authoritative.
- [ ] Keep outbox blocked until the user confirms whether notifications=0 suppresses only background broadcasts or also manual scan responses, and until production DB backup/integrity/FK review.

## Safety
No Strategy B gates/formulas, risk, leverage, SL/TP, DB schema/data, credentials, real orders or FadeHost deployment changed.
