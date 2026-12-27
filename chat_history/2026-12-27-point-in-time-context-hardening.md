# 2026-12-27 — Point-in-time contract hardening and archive re-verification

## Change
The descriptive M1 context function previously accepted any `decisionAt >= latest candle close`. This was weaker than the replay contract: a context computed from a candle prefix could be labelled with a later decision timestamp. It now requires exact equality:
`decisionAt === latestCandle.open_time + 60_000`.
The regression test rejects both an earlier and a later timestamp. This prevents accidental time drift when joining context to a detector event.

## Validation
- Commit with exact timestamp guard: `b56ab265f822faf37eef952e3318d53412a2d312`.
- Test commit: `52b414526ad0ae2b8400e515eb22e8300ac116ef`.
- GOLD collector validation: run #52117882853 SUCCESS.
- Mini App prototype validation on the timestamp-guard commit: run #52117871237 SUCCESS.
- Mini App prototype validation on test commit: run #52117879126 SUCCESS; second run #52117882833 was still running at report time.
- Read-only API validation #52117882755 SUCCESS; static PR preview #52117882749 SUCCESS. This is a PR preview build, not production publication.

## Raw artifact re-open
Re-downloaded immutable Actions artifacts:
- Multi-asset archive #17942160057, containing `candles.json.gz` (52,393,301 uncompressed bytes) and `summary.json`.
- GOLD archive #17868128907, containing `history.json` with 487,734 source candles and 51 gaps.

Schema confirmed:
- Crypto timestamps use `open_time`.
- GOLD timestamps use `openTime`; all 487,734 candles are valid closed rows, with 51 gaps and 52 contiguous segments.
- Multi-asset series contain exactly 129,600 rows each for SUI, DOGE, SOL, ETH.

## Independent detector-port audit
A separate local Python/Numba port of the frozen detector reproduced the aggregate crypto event totals from the archived summary:
- SUI 31,093
- DOGE 29,735
- SOL 33,127
- ETH 31,128

However, the independently ported GOLD detector counted 109,731 family events across the 52 contiguous segments, while the earlier replay report records 109,751 GOLD events. The 20-event discrepancy is unresolved. The Python port is not yet a source-equivalent implementation and must not be used to replace the earlier figure or to claim full cross-asset parity. Before any further GOLD stratification is relied upon, create a reproducible Node.js runner importing the exact checked-in detector/context modules and verify event IDs against the archive. Do not paper over this discrepancy.

## Safety and scope
No strategy thresholds were tuned, no events suppressed, no probabilities or trade permissions introduced. No new collection, forward capture, Worker/D1 operation, Telegram activation, Paper Engine, FadeHost/main, Pages production publication, account connection or exchange order action. PR #349 remains OPEN/DRAFT on its isolated research branch.
