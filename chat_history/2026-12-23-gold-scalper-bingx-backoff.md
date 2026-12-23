# GOLD SCALPER — BingX rate-limit handling checkpoint

Date: 2026-12-23
Branch: feature/gold-scalper-module
Code checkpoint: 88226cdc5e80f0330e11145d3e6e6fc95db2e4be

## Scope and preflight
- Re-read `planned_tasks/gold-scalper-autonomous-plan.md` and `chat_history/INDEX.md` before editing.
- Confirmed PR #279 is merged into `research/telegram-mini-app`; the active feature branch remains separate and is not production `main`.
- Current feature branch head before this change was 4072a701822d3cb20502df026fc5379b01a57043. PR #279 merge commit is ac08b0ed44521bf1cbb165587868579df9a50b37.
- Exact-head baseline validation at code commit a9c236b3da0b02826f234fae4453ea06944fb95: collector run 51360294028 SUCCESS; Mini App run 51360293982 SUCCESS. Manual deployment run 51360293983 SKIPPED by approval gate.
- No remote D1 migration, Worker deploy, Pages publication or secret change was performed.

## Public API research
- BingX developer docs, checked 2026-12-23: error 100410 is an endpoint-scoped fixed 300-second cooldown; honor Retry-After and the retry timestamp in the response message. Retrying during the cooldown does not extend it. Source: https://developers.bingx.com/
- BingX API FAQ, checked 2026-12-23: reduce/pause related requests, inspect response headers and endpoint quota; 100410 is associated with too many invalid requests in a short period. Source: https://bingx.com/en/support/articles/18616973128975
- This is consistent with the earlier observed quote gaps but does not prove the root cause of those historical events.

## Code changes
- Added `miniapp/gold-collector/src/bingx-client.js`.
  - Endpoint-scoped isolate-local cooldown map.
  - 100410 is never retried in the same invocation; cooldown is at least 300 seconds and incorporates a later API Retry-After/message timestamp.
  - A retained Worker isolate suppresses repeated requests to the same endpoint while cooldown remains active.
  - 100500 and HTTP 429/5xx/network failures receive at most two bounded exponential retries with jitter; retry delays are capped.
  - Request timeout remains 8 seconds.
- Updated `miniapp/gold-collector/src/index.js` to use the shared client.
- Extended `miniapp/gold-collector/test.mjs` with regressions for 100410 no-retry/cooldown and bounded 100500 retry delays.
- Collection writes remain atomic at the end of successful collection. A failed request exits before quote/candle batch insertion; scheduled handler writes an error row with zero candles/quotes, so a failed request cannot create a fabricated quote.

## Commits and validation
- Helper commit: 37890dcebf9259ba3f4f25eb2a1a56e107fa76f1.
- Collector integration commit: 19678b589b75c1c02d37f93202e688f6d78c8582.
- Regression-test commit / exact current code head: 88226cdc5e80f0330e11145d3e6e6fc95db2e4be.
- GOLD shadow collector validation run 51406393134 was QUEUED at checkpoint time: https://github.com/danil0555/gold-bot/actions/runs/51406393134
- Mini App prototype validation run 51406393229 was IN_PROGRESS at checkpoint time: https://github.com/danil0555/gold-bot/actions/runs/51406393229
- Do not claim either run passed until exact-head results are checked.

## Limitations
- Cooldown map is isolate-local and therefore best-effort across Worker isolate eviction/restart. BingX itself enforces the fixed endpoint cooldown; retries during the exchange cooldown do not extend it. Durable cooldown persistence would require a separately reviewed D1 schema/write addition.
- This change does not establish why earlier 100410 events occurred; request quota/invalid-parameter root cause still needs endpoint-level error diagnostics and observation after an approved deployment.
- No code from this checkpoint is confirmed deployed. Remote migration 0003 remains unapplied and deliberate deployment is approval-gated.

## Next
1. Verify collector and Mini App CI results on exact SHA 88226cdc5e80f0330e11145d3e6e6fc95db2e4be; fix any failures.
2. If green, inspect error-run payload behavior with a controlled Worker test and consider durable endpoint cooldown state only if needed.
3. Continue the independent replay work; live D1 replay remains blocked until migration 0003 is separately approved/applied.


## CI follow-up
- First collector run 51406393134 failed only because the new test expected incorrect jitter values (the implementation's formula correctly returned 250ms and 500ms for the fixed test random input). Corrected the assertion in commit b2509add3e2b807f446fdebfb2eafb06114231e2.
- Collector validation run 51406576403 passed on exact SHA b2509add3e2b807f446fdebfb2eafb06114231e2: https://github.com/danil0555/gold-bot/actions/runs/51406576403
- Added endpoint path to the recorded 100410 error so the D1 error-run identifies which endpoint was rate-limited; added regression assertion. Commits b4b62875efd369706eaf9a06980fae1da544da78 and 3c454a8b05a2f6067aceaff5b95e906ec36c26d2.
- Latest exact-head collector run 51406666497 and Mini App run 51406666434 are IN PROGRESS on SHA 3c454a8b05a2f6067aceaff5b95e906ec36c26d2. Do not mark the latest head green until these finish.
