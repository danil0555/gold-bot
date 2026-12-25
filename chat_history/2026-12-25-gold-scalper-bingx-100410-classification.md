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


## Final CI confirmation — 2026-12-25
- Corrected two test-only issues found by CI: (1) legacy cooldown test expected the old return shape; (2) instant-throttle delay assertion did not account for injected random=0 jitter factor (0.5x). Also corrected a real regex escaping defect in the persisted timestamp parser, and added a regression for old persisted messages containing the server's `retry after <epoch-ms>` timestamp.
- Final code/test SHA: `e360c582137c703916eb298ecaf0726aebcfaac2`.
- Exact-head GOLD shadow collector validation [51828408905](https://github.com/danil0555/gold-bot/actions/runs/51828408905): SUCCESS, including collector source tests, D1 schema/paper-ledger validation and deployment safety assertions.
- Exact-head Mini App validation [51828408964](https://github.com/danil0555/gold-bot/actions/runs/51828408964): still in progress at the time of this documentation update; not required to validate the collector retry implementation. Preview artifact [51828408929](https://github.com/danil0555/gold-bot/actions/runs/51828408929): status to be checked separately. Guarded deploy [51828408932](https://github.com/danil0555/gold-bot/actions/runs/51828408932): SKIPPED.
- Collector CI proved the new unit/regression suite passes on the exact code/test SHA. It did not exercise a live BingX 100410 response or a deployed Worker/D1. No deployment/migration was done.


## Exact-head scheduled error-run test passed — 2026-12-25
- Collector Validation [51828601958](https://github.com/danil0555/gold-bot/actions/runs/51828601958) completed SUCCESS on exact code/test SHA `b7c91b4ec346e015e024228ce846f522a93fd6a7`. This includes the new scheduled-handler test that simulates instant 100410 on M5 after successful M1 retrieval and asserts: error run inserted; status=error; candle_count=0; quote_count=0; no bookTicker call; no candle/quote INSERT batch.
- The immediately preceding Collector Validation on `e360c582137c703916eb298ecaf0726aebcfaac2` also passed [51828408905](https://github.com/danil0555/gold-bot/actions/runs/51828408905); b7c91b4 adds the scheduled integration test.
- Mini App Validation [51828601867](https://github.com/danil0555/gold-bot/actions/runs/51828601867) and Preview artifact [51828602000](https://github.com/danil0555/gold-bot/actions/runs/51828602000) remained in progress at the final check. Guarded Worker deployment [51828601877](https://github.com/danil0555/gold-bot/actions/runs/51828601877) was SKIPPED.
- Documentation follow-ups after the code/test head: plan `5fbf0373...`, journal `69fd46d0...`, index `314a24ae...`. These are docs-only and do not alter the validated source/test tree.
- Current branch head after documentation: `314a24ae85911dd946c4604aff9eae8b91b89e26`. PR #279 remains CLOSED/MERGED; feature branch remains active for isolated follow-up.
