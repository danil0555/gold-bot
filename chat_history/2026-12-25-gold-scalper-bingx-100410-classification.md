# GOLD SCALPER — BingX 100410 classification hardening

Date: 2026-12-25
Branch: `feature/gold-scalper-module`

## Public documentation re-check
Official BingX documentation now explicitly distinguishes:
1. REST instant endpoint throttling without an unblock timestamp: bounded exponential backoff with jitter.
2. REST IP/UID temporary endpoint block with unblock timestamp and/or HTTP `Retry-After`: stop requests and wait until the specified boundary (up to 300 seconds).
3. WebSocket connection request throttling: separate connection-level pacing/batching behavior.

Sources checked 2026-12-25: [BingX API docs](https://developers.bingx.com/), [BingX API FAQ](https://bingx.com/en/support/articles/18616973128975), [BingX API error-code reference](https://github.com/BingX-API/api-ai-skills/blob/main/skills/references/error-codes.md).

## Finding and change
The collector previously imposed a fixed five-minute cooldown for every 100410. This was too broad for the documented instant-throttle case.
- `src/bingx-client.js`: explicit unblock time/Retry-After now creates a timed endpoint block with no retry during cooldown; no-timestamp instant throttling gets at most two exponential retries with jitter (250ms and 500ms base), then a short one-second same-isolate guard.
- `src/index.js`: persisted cooldown reads the stored error classification. Instant events do not create a five-minute persisted block. Timed events persist the exact retry boundary. Old/unclassified rows remain conservative with a five-minute fallback.
- `test.mjs`: regression coverage for timed-block timestamp, instant-vs-blocked persistence, bounded retries and local cooldown.

## Commit and CI evidence
- Client implementation: `55e45c6fcbd816a9f513745d0cdb6791f2a0c8c0`.
- Persisted cooldown implementation: `78fb1edf89f4a6a6840aca7bd4ef1a1fc67d18ec`.
- New tests: `8b5ce8e90660d5fd4aaacb697142fb9ae38e8e95`.
- Existing legacy assertion correction: `414fe725ecc01fbf8876d6fa2cbc82d07a8235e7`.
- Follow-up source comment / current branch HEAD: `d47cf70652b178aa76f381e395b895846698e714`.
- Collector Validation [51828167998](https://github.com/danil0555/gold-bot/actions/runs/51828167998) failed on intermediate SHA `8b5ce8e...` because the pre-existing legacy cooldown test still expected the old object shape. The assertion was corrected in `414fe725...`.
- Preview artifact [51828192791](https://github.com/danil0555/gold-bot/actions/runs/51828192791) was pending; guarded deployment [51828192940](https://github.com/danil0555/gold-bot/actions/runs/51828192940) was skipped. No exact-head Collector Validation run had been returned for `d47cf706...` at journal time.

## Safety and limitations
The scheduled catch path continues to insert an error collection_run with zero candles and zero quotes if a public endpoint fails before quote persistence. No D1 remote schema or data was modified. No Worker deployment, Pages publication, secret mutation, paper-engine activation or real exchange order.

## Next
Obtain Collector Validation on exact branch head `d47cf706...`. Only after exact-head success proceed with read-only data export diagnostics; migration 0003–0005, export token and Worker deployment remain approval-gated.
