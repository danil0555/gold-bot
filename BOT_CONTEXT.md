# Trading Bot — canonical project context

> Last updated: 2026-12-04 (main `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d`; PR #136 continuity docs merged; PR #135 validator merged research-only; see latest supplement).  
> Repository: https://github.com/danil0555/gold-bot  
> Default branch: `main`  
> Purpose: persistent handoff record across ChatGPT conversations. This file is a project-state snapshot, not a substitute for checking the live repository, open PRs, CI, deployment console, or the latest user instructions.


## Latest authoritative checkpoint — 2026-12-04

- Current verified GitHub `main`: `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d` (PR #136 documentation-only continuity update; exact-head CI #47208808743 passed; merged after validation).
- Current research base `research/market-walkforward-regimes`: `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48` (PR #133 contract, PR #135 validator and PR #138 partial-ledger merger merged research-only; PR #138 exact-head CI #47209894566 passed).
- PR #135 merged research-only into `research/market-walkforward-regimes` at `b223fe0e15e3614325b38ce96d3aa2f388443b30` after exact-head CI #47208082707 passed on head `7cc4685ef07e83ae943106982216319d1d043f2a`: compile/import, safe-default checks, 141 deterministic tests and 5 EVAA helper tests passed. This push-triggered run skipped optional BingX/live research stages. The validator is offline structural validation only; it is not a production event writer or proof of edge.
- Production `main.py` remains blob `f7146677f4f59ef624c396e13453cca9236af3a3`. No production code, DB/schema, strategy/risk/leverage/SL/TP, credentials, FadeHost or deployment changes were made. Last known deployed SHA remains historical and unverified.
- The 4-hour capture #46935600634 is complete and audited, but it covers one UTC date only. At least three more qualifying UTC dates are needed for the four-date aggregation gate; capture dispatch remains a manual user action.
- PR #138 merged research-only at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48` after exact-head PR CI #47209894566 passed: 148 deterministic tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage. The backtest itself produced only 13 closed trades across 8 symbols (10 ADA, 2 LINK, 1 LTC; 5 symbols had zero), all 13 net positive but too few observations for edge inference; profit factor is undefined because no losses. Synthetic slippage and no historical order book were used. This is a separate 1h basis-arbitrage research stage, not the core futures-scalping Strategy B. PR #137 was closed unmerged because its branch diverged one commit behind the research base.
- Read `BOT_CONTEXT_LATEST.md`, `chat_history/INDEX.md` and the research roadmap for current evidence and next actions.

## How to resume work

At the start of every new Trading Bot conversation:

1. Read this file from the current repository default branch.
2. Check the latest `main` commit and compare it with the deployed FadeHost commit (ask the user for a fresh Console screenshot/log if not available).
3. List and inspect open PRs, especially their base/head branches, exact head SHAs, draft status, and exact-head CI.
4. Check the latest GitHub Actions runs relevant to the active research capture and merge workflows.
5. Read `planned_tasks/` and identify the next unfinished item; do not redo completed work.
6. Reconcile this document against current code and verified external state. If sources conflict, apply this precedence:
   - latest explicit user instruction;
   - current repository code and current GitHub branch/PR state;
   - verified production deployment state;
   - project documentation and planned tasks;
   - earlier conversation history;
   - unapproved proposals.
7. Continue from the last verified stopping point. When the user says «Продолжай», do useful concrete repository/testing/research work and inspect planned tasks as part of the workflow.
8. Never claim access to every past chat. Use available conversation context, this file, GitHub and connected sources; if something cannot be retrieved, say so and do not invent it.
9. At the end of every distinct Trading Bot work chat, refresh `BOT_CONTEXT_LATEST.md` with the verified stopping point and next action. After every substantial milestone, also add a concise dated summary and update `chat_history/INDEX.md`; short continuation exchanges may update the latest supplement without creating a duplicate summary. Keep this canonical file accurate through a branch/PR when its durable rules or top-level checkpoint change. Do not write secrets, API keys, tokens, or private credentials here.

## Mandatory continuation-time rule for ChatGPT

For **every user-facing assistant message in a Trading Bot work conversation**, including short milestone reports, continuation handoffs, and restored-context sessions, finish with one final line in this exact style:

`Когда продолжить: через N минут` or `Когда продолжить: через N часов`.

Rules for choosing the interval:
- Give a concrete, realistic estimate based on the next useful checkpoint: expected GitHub Actions completion, research capture completion, artifact availability, test duration, or the next point at which a fresh status check is worthwhile.
- If there is no meaningful reason to wait, say `Когда продолжить: можешь написать «Продолжай» сейчас`.
- If progress depends on a user action (for example, checking FadeHost or providing a screenshot/log), state that dependency in the same final line rather than inventing a wait time.
- Do not repeatedly ask the user to type «Продолжай» after every tiny subtask; batch the work within the active turn and report only meaningful checkpoints.
- Never imply that ChatGPT continues running, monitors GitHub, or will send a message in the background after the response ends. A suggested interval is only the best time for the user to return and request the next check; it is not a background-job guarantee.
- This rule applies even when the answer is that work is complete, blocked, or awaiting user approval. In those cases, make clear whether the user can continue immediately or must first perform the named action.

## Product and production invariants

- Telegram market-scanning/signal bot for BingX USDT-M Futures.
- Production strategy baseline: Strategy B. Do not change its formulas, entry filters, thresholds, or ranking merely to increase signal count.
- Production risk sizing: 10% per signal; leverage: fixed 5x; TP1: 1.8R; TP2: 3R.
- Futures-only scope; configured production universe: 14 USDT-M symbols (TON-USDT was removed because BingX returned 109425 / contract not found).
- Strategies C/D/E remain disabled by default.
- Real exchange order placement remains disabled. No private order endpoints or autonomous order execution.
- No trade-monitoring / “My Trades” / “I entered” lifecycle feature; user explicitly abandoned that direction.
- Bot should remain selective and quiet when no high-quality setup exists. Do not weaken filters to force messages.
- Setup quality (0–100) is independent of account-specific position readiness. A high score is not a probability of profit and does not prove that the calculated size fits the user's saved balance or BingX contract limits.
- Position quantity is not shown as executable unless fresh BingX public contract constraints and saved-balance margin checks both pass. Unknown/stale exchange metadata or insufficient margin must fail closed.
- For entry zones, size against the largest stop distance within the zone; calculate margin at the highest possible entry price. Display gross/net RR at the least favorable zone edge. Public contract metadata plus a saved balance is still not a live private-account margin check; describe a passed result as a preliminary calculation, never as an order or guaranteed execution.
- A nominal 10% risk setting does not cap total portfolio loss: simultaneous positions, fees, funding, slippage, gaps and execution conditions can increase realized losses. Never imply profitability or guarantee results.
- Do not change API credentials or secrets.
- Preserve production SQLite data and schema. The user said `trading_bot_v9.db` has only about an hour of data and can be recreated if needed, but inspect and back up before any migration/recreation and warn first.
- No deployment/restart and no live orders without explicit, current user permission.

## Hosting and deployment

- Runtime host: FadeHost, bot `gold-bot`.
- Dashboard: https://laplace.fadehost.com/bots/bot_50f411135baf42c39cecda0878054b11
- FadeHost dashboard is private/authenticated; a URL alone does not grant access through ChatGPT.
- On the Free plan, pushes to GitHub do not automatically deploy. User must select **Redeploy (pull latest)** to fetch the latest repository commit. **Restart** only restarts currently deployed code and does not fetch changes.
- The user must perform the FadeHost action manually. Do not request passwords/tokens or screenshots containing secrets.
- Last verified deployed commit in available history: `f07741335840ff4b22499eec4c5201290adf663b` (PR #24). PR #25 and PR #26 were merged later, but their deployment was not verified. Thus do not state that production includes #25/#26 until a fresh FadeHost Console SHA confirms it.
- On 2026-11-27 the user reported all three free deploys for the day had been used and the next free deploy would be available in about 20 hours. Do not assume quota has reset; ask/check with the user before recommending a deploy.
- No current permission to deploy PR #26 or any subsequent changes.

## Main branch — verified state

Latest verified `main`: `f1d780d7ca0c05652b4ecb60a68c249f03adc88c` (PR #85 Strategy B EMA20 extension boundary test). PRs #82–#85 are merged; latest runtime changes remain scan-reliability fixes from #82/#83, while #84/#85 are documentation/test-only. The latest merge has not been confirmed deployed to FadeHost.

### Merged documentation PRs

- PR #27 — https://github.com/danil0555/gold-bot/pull/27  
  Added this canonical context file and reconciled `planned_tasks/production-scan-diagnostics.md`. Documentation-only; exact-head CI run `46057225162` passed. Squash merge SHA `58550ee9e513c7cc2e5d1c1da425f2392e6573d8`. No runtime or deployment changes.
- PR #28 — https://github.com/danil0555/gold-bot/pull/28  
  Recorded PR #27 merge and refreshed the capture #8 checkpoint. Documentation-only; exact-head CI run `46057434710` passed. Squash merge SHA `3b85d7d1019bc63e7dad4b543fb0b81c7fbc6e75`. No runtime or deployment changes.
- PR #29 — https://github.com/danil0555/gold-bot/pull/29  
  Recorded PR #28 merge and the capture #8 checkpoint. Documentation-only; exact-head CI run `46057681405` passed. Squash merge SHA `4ce5d348b2ed81c8ee50dd5ccdff2a6ac4118cae`. No runtime or deployment changes.
- PR #30 — https://github.com/danil0555/gold-bot/pull/30  
  Recorded six-capture integration validation, PR #22 merge and the pending capture checkpoint; added API telemetry deployment verification to planned tasks. Documentation-only; exact-head CI run `46062030832` passed. Squash merge SHA `ace34ea42312755c55b7628beab96cf84a9fc8df`. No runtime or deployment changes.
- PR #33 — https://github.com/danil0555/gold-bot/pull/33  
  Refreshed canonical context with verified capture #9/#12 results. Documentation-only; exact-head CI run `46136730496` passed. Squash merge SHA `524397df254238ed6182e1d9c149be7a97dd8da2`. No runtime or deployment changes.

- PR #45 — https://github.com/danil0555/gold-bot/pull/45  
  Documentation-only canonical context refresh after PR #44; exact-head CI run `46200584984` passed; merged to `main` as `0b85473a74304f2c5de9554e3b8992c2a183e538`. No runtime or deployment changes.

- PR #49 — https://github.com/danil0555/gold-bot/pull/49  
  Documentation-only canonical context update linking the full twelve-capture report. Exact-head CI run `46244466505` passed; merged to `main` as `5d65fafdf95dfdebfebb273b79a1e6098b0b1471`. No runtime or deployment changes.

- PR #54 — https://github.com/danil0555/gold-bot/pull/54  
  Documentation-only canonical context refresh after PR #53; exact-head CI run `46260839606` passed; merged to `main` as `a08608e3eb776557dff84f9c30e33e0f4d367853`. No runtime or deployment changes.

### Merged production PRs

- PR #44 — https://github.com/danil0555/gold-bot/pull/44  
  Fail-closed guard for exchange validation results: any result other than explicit `validated: true` blocks position readiness. If BingX rejects validation with an empty or missing reasons list, the code emits `exchange_validation_failed_without_reason` instead of accidentally allowing `ready=True`. Regression test covers `validated: false, reasons: []`. Exact-head CI run `46198482228` passed on `670851ebb1c88a2bb27e141ddfa1172548ebc725`: compile/import, deterministic addon/reliability/API/scan-diagnostics tests, and signal/balance/position-sizing tests. Squash merge SHA `22f66477536b07c621fc0e49c201de073115f6b4`. No Strategy B scoring/filter, risk, leverage, TP/SL, DB, credentials, order execution or deployment changes. Not deployed to FadeHost.

- PR #23 — https://github.com/danil0555/gold-bot/pull/23  
  Exposed scan rejection reasons in Telegram status; no strategy changes. Exact-head CI passed. User deployed it manually.
- PR #24 — https://github.com/danil0555/gold-bot/pull/24  
  Removed unavailable `TON-USDT` from shared symbol universe, therefore both REST scan and WebSocket subscription. Added AST-based symbol-universe regression test. Merge SHA `f07741335840ff4b22499eec4c5201290adf663b`. User explicitly authorized merge and deployment; FadeHost deployment and BingX API/WS health were verified.
- PR #25 — https://github.com/danil0555/gold-bot/pull/25  
  Live scan progress, current symbol, elapsed time, and per-symbol outcomes/logs; no strategy changes. Merge SHA `e7da50719ac80e031d15093541a399afca929c93`. Exact-head CI passed. Deployment not independently verified.
- PR #26 — https://github.com/danil0555/gold-bot/pull/26  
  Preserves previous completed scan duration while a new scan runs; clears active-scan state and retains partial per-symbol results when symbol analysis is cancelled. Added test and roadmap update. Merge SHA `179a7d23ee3fedbc35ea3e79f0893594d810c1d9`. Exact-head CI run `46013439823` passed. User has NOT authorized FadeHost deployment; do not deploy.
- PR #41 — https://github.com/danil0555/gold-bot/pull/41  
  Separates Strategy B setup quality from account-specific position readiness. Quantity/notional are hidden unless fresh BingX public contract constraints and saved-balance margin checks pass. Entry-zone sizing uses the edge with the largest stop distance for quantity and the highest zone price for margin; RR/Net RR are evaluated at the least favorable zone edge. Merge SHA `65851e120c1104d6866e1b06f26e5e9dc0b07e70`. Exact-head CI run `46197074742` passed: compile/import checks, 29 diagnostics tests and 65 signal/balance/position-sizing tests (94 total). Strategy B scoring/filters, risk 10%, leverage 5x, TP1/TP2, DB schema and order execution unchanged. Not deployed to FadeHost.

- PR #53 — https://github.com/danil0555/gold-bot/pull/53  
  Makes signal creation + `created` audit insertion atomic, and stale-signal expiry + `expired` audit insertion atomic. Fault-injection tests prove a failed audit insert rolls back the paired signal insert/status update. Exact-head CI run `46260676356` passed compile/import/safe-default checks and all configured deterministic tests. Squash merge SHA `5d9c60c9fe602ef3f7710ef58082b415af436db9`. No schema migration, strategy/risk/leverage/TP/SL, credentials, private API, live order, deployment or restart changes. Not deployed to FadeHost.

## Open PRs requiring review


- PR #20 — https://github.com/danil0555/gold-bot/pull/20  
  Merged only into research base `research/capture-v2-4h-run`, merge SHA `3c9abdb9191640676a20a6db5ea0b4460c6860c6`; never merged into production `main`. Implements strict merge of capture-scoped SQLite databases preserving capture/session provenance, v2 features/candles/derivatives/events and separately maintaining legacy convenience tables. Exact-head PR validation run `46061627933` passed. Push integration run `46061621061` passed all six real artifacts; merged artifact `15229047580` independently inspected: 6 sessions, 11,532 observations, 2,878 features, 2,888 candles, 5,760 derivatives snapshots, 66 events; integrity OK, FK check empty, no legacy duplicate rows discarded. Research branch runtime safe-default check uses 2% risk; this is not production and must never be confused with production 10%.
- PR #21 — https://github.com/danil0555/gold-bot/pull/21  
  Draft reliability PR remains open and intentionally held. Its atomic signal/audit and expiry/audit changes were split out and safely merged as PR #53. The remaining unmerged scope is stricter source/backup `integrity_check` + `foreign_key_check` gating before migration. Do not merge this remaining startup/DB guard until the actual FadeHost production SQLite database is inspected and its integrity/FK results are known; a failure would deliberately stop startup. The old PR head is stale/dirty and its historical exact-head CI (`45880066203`) is not evidence that a rebased/current version is safe. No production DB opened/migrated; no deployment.
- PR #22 — https://github.com/danil0555/gold-bot/pull/22  
  Merged to production `main`, squash SHA `f7f4c97ed099bef3dc20984fd7793e42c12dda04`. Clears stale BingX API error on valid successful response, records/displays last successful response timestamp. Exact-head CI run `45891145506` passed; 22 addon/reliability/API tests + 59 signal/balance/sizing/portfolio tests (81 total). Safe defaults confirmed: real trading OFF, add-ons OFF, risk 10%, leverage 5x. No DB migration, strategy or risk changes. FadeHost deployment is NOT verified.
- Check whether any newer PRs exist; this list is a dated snapshot. Current verified `main` before this documentation refresh: `a08608e3eb776557dff84f9c30e33e0f4d367853`. Latest deployed FadeHost SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; PR #53/#54 and research PR #55 are not deployed.

## Market-data capture research

Research capture is isolated from production. Never merge research into `main` or change production signals based on exploratory results without independent validation and explicit approval.

### Capture sessions 1–5

Five separate 4-hour windows (not continuous coverage) were collected from BTC-USDT and ETH-USDT. Their total duration is 20 hours over about 41.5 elapsed hours, with gaps.

1. 2026-11-25 21:36:49.903–2026-11-26 01:36:49.905 UTC; 1,923 observations, 480 features, 482 candles, 960 derivatives.
2. 2026-11-26 06:43:59.705–2026-11-26 10:43:59.707 UTC; 1,919 observations, 478 features, 480 candles, 960 derivatives.
3. 2026-11-26 18:41:52.256–2026-11-26 22:41:52.258 UTC; 1,923 observations, 480 features, 482 candles, 960 derivatives.
4. 2026-11-27 06:53:19.865–2026-11-27 10:53:19.867 UTC; 1,923 observations, 480 features, 482 candles, 960 derivatives.
5. 2026-11-27 11:08:00.654–2026-11-27 15:08:00.656 UTC; 1,921 observations, 480 features, 480 candles, 960 derivatives.

Capture #5 DB integrity check OK, foreign-key check empty, both symbols had continuous 240-minute features/candles, clean stop event. Event-study outputs are exploratory only: every event/horizon had just one independent 24-hour cluster and was labelled `insufficient_independent_clusters`. Some attractive small-sample statistics are not validated edge, not trade recommendations, and must not be promoted into live signals.

### Capture #8 — completed and independently inspected

- GitHub Actions run `46029620348`, branch `research/capture-v2-multiday-merge-v1`, head `8d40c3bb6029e99df1fd9e6929751286dffa0681`; completed successfully.
- Artifacts: DB `15227733846`, event study `15227813816`.
- Session `2026-11-27T15:59:06Z`–`19:59:06Z`, BTC-USDT and ETH-USDT. 1,923 provenance observations, 480 features, 482 candles, 960 derivatives snapshots, 11 collector events; all 6 WS subscription acknowledgements and clean stop.
- Independent SQLite check: integrity `ok`, FK check empty; both symbols have uninterrupted 240-minute feature sequences. Depth samples were zero in 2 BTC minutes (0.83%) and 3 ETH minutes (1.25%).
- Event study: four event hypotheses, 1m/5m/15m horizons; all had only one independent 24h cluster vs required minimum 4. With fixed 12 bps costs all four hypotheses had negative mean net returns at all horizons. No strategy signal is approved.

### Six-capture merge validation and pooled event study

- PR #20 research-only merge passed exact-head PR validation run `46061627933` and six-artifact push integration run `46061621061` on head `a0ffde2a1fdd5933c57fad15d4639c1985be5bad`; merge SHA into research base `3c9abdb9191640676a20a6db5ea0b4460c6860c6`.
- Merged artifact `15229047580`: 6 sessions, 11,532 observations, 2,878 features, 2,888 candles, 5,760 derivatives snapshots, 66 events; integrity `ok`, FK check empty, zero legacy duplicates.
- PR #31 — https://github.com/danil0555/gold-bot/pull/31 — merged only into `research/capture-v2-4h-run`, merge SHA `eec54ba3df345e33bafd42cade43b7c99b62d610`. Exact-head CI run `46062576165` passed after fixing a test expectation. It added gap-aware segment resets to the event-study pipeline and a six-capture pooled report.
- Pooled artifact `15228738674` from run `46062576165`: 2,876 matched symbol/minute rows across 12 continuous segments (six capture sessions × two symbols). The analysis now resets rolling thresholds, returns, OI deltas and forward labels at each missing/non-consecutive minute.
- Every event/horizon has only 3 independent 24h clusters, below the minimum 4. Every result remains `insufficient_independent_clusters`. After 12 bps costs, mean net returns were negative for all four hypotheses at 1m/5m/15m. No signal is approved.
- The two next scheduled capture workflows have now completed successfully; see the verified #9/#12 checkpoint below.

### Captures #13 and #14 — completed and independently inspected (2026-11-28)

- Capture #13: Actions run `46150651693`, head `e5efdbae53e33c16df96a8bf9b8f59a99ef951f0`; success. Session `2026-11-28T13:39:16.059Z`–`2026-11-28T17:39:16.061Z`. DB artifact `15273753200`; event-study artifact `15273514875`.
- Capture #14: Actions run `46150864558`, head `1ba8b52c351f97b3d8311fd84da5acba9e1b4e45`; success. Session `2026-11-28T17:39:40.206Z`–`2026-11-28T21:39:40.208Z`. DB artifact `15282437618`; event-study artifact `15282462502`.
- Each source DB has one cleanly stopped session, 1,923 provenance observations, 480 feature rows, 482 candles, 960 derivatives snapshots, and six WebSocket subscription acknowledgements. Both symbols have 240 feature minutes and 241 candles.
- SQLite integrity `ok`; foreign-key check empty for both. #13 has zero zero-depth feature minutes; #14 has one per symbol. Source feature/candle/derivatives provenance is complete.
- The two captures fall in the same `2026-11-28` UTC block already represented by capture #12; they add sample size but no additional independent 24-hour cluster.

### Captures #15 and #16 — completed and independently inspected (2026-11-29)

- Capture #15: Actions run `46194453101`, head `395309327d5ae82f502d57ac51e2fd151e68ad31`; success. Session `2026-11-28T22:01:00.930Z`–`2026-11-29T02:01:00.933Z`; DB artifact `15290409089`; event-study artifact `15290334632`.
- Capture #16: Actions run `46194701689`, head `35078c671f35e4813a1f604ea3a4962f47d848ff`; success. Session `2026-11-29T02:01:27.705Z`–`2026-11-29T06:01:27.708Z`; DB artifact `15297773664`; event-study artifact `15298601000`.
- Both jobs completed all stages: read-only collector, capture DB validation, event-study diagnostics and artifact uploads. Six WebSocket subscription acknowledgements and a clean stop event were recorded in each.
- #15: 1,921 observations (one session marker + 480 feature + 480 candle + 960 derivatives records); 480 features (240 per symbol); 480 closed candles (240 per symbol); 960 derivatives snapshots. SQLite integrity `ok`; foreign-key check empty; no duplicate feature/candle keys; no wrong/null capture IDs. Two zero-depth feature minutes, both BTC-USDT. Event-study panel: 478 matched rows, 2 continuous segments; each hypothesis/horizon has 2 independent 24h clusters, below the configured minimum 4. All 12 mean net returns are negative after fixed 12 bps costs.
- #16: 1,923 observations (one session marker + 482 candle + 480 feature + 960 derivatives records); 480 features (240 per symbol); 482 closed candles (241 per symbol); 960 derivatives snapshots. SQLite integrity `ok`; foreign-key check empty; no duplicate feature/candle keys; no wrong/null capture IDs. One zero-depth feature minute, BTC-USDT. Event-study panel: 480 matched rows, 2 continuous segments; each hypothesis/horizon has 1 independent 24h cluster. All 12 mean net returns are negative after fixed 12 bps costs.
- These two sessions are adjacent with a 26.8-second gap, not a continuous four-hour-plus-four-hour series. Their data remain research-only. The #15/#16 individual event-study cluster counts are not sufficient for inference.
- Current production `main` after docs PR #45 is `0b85473a74304f2c5de9554e3b8992c2a183e538`. Neither captures nor PR #45 changed FadeHost deployment.

### Follow-on capture workflow runs after research merges (2026-11-29) — resolved

- Run #17: Actions run `46244116950`, completed successfully at `2026-11-29T12:46:06Z`. DB artifact `15311352054`; event-study artifact `15311436446`. The session ran 08:46:00.706–12:46:00.708 UTC, with 1,921 observations, 480 features, 480 closed candles, 960 derivatives snapshots, 11 collector events, six WebSocket subscription acknowledgements and a clean stop. SQLite integrity `ok`; foreign-key check empty; four zero-depth feature minutes (3 BTC, 1 ETH).
- Run #18: Actions run `46244432978`, cancelled/replaced before the collector started; no data artifact and not counted.
- Run #21: Actions run `46244804884`, completed `skipped` after the explicit `[run-capture]` gate; not a capture.
- Run #22: Actions run `46244952074`, completed `skipped` as intended after job-scoped concurrency hardening; not a capture.
- PR #55 — https://github.com/danil0555/gold-bot/pull/55 — integrates #17 into the exact real-artifact merge, extends the structural/data-quality checks to 13 sessions, and adds `research/THIRTEEN_CAPTURE_EVENT_STUDY.md`. Exact-head CI run `46286897430` passed both `syntax` and `real-capture-merge-integration`; squash merged only into `research/capture-v2-4h-run` as `0726b466843e4acfd20c77a1bfea276df6e4c1ef`. Final reproducible artifact `15320332694`; post-merge push run `46286980561` was `skipped` as intended.
- Current research branch head: `0726b466843e4acfd20c77a1bfea276df6e4c1ef`. Capture #17 occurs in the same 2026-11-29 UTC block as #16 and therefore does not add a sixth independent 24h cluster.

### Twelve-capture integration — PR #46 merged and independently inspected

- Detailed report: [research/TWELVE_CAPTURE_EVENT_STUDY.md](https://github.com/danil0555/gold-bot/blob/research/capture-v2-4h-run/research/TWELVE_CAPTURE_EVENT_STUDY.md). PR #48 — https://github.com/danil0555/gold-bot/pull/48 — added this full twelve-capture methods/results report; exact-head CI run `46244328352` passed; merged only into `research/capture-v2-4h-run` as `cf859e0ad6403b190db95a4772de6de037d6fe08`. Current research branch head: `cf859e0ad6403b190db95a4772de6de037d6fe08`.

- PR #46 — https://github.com/danil0555/gold-bot/pull/46 — extends the exact real-artifact merge and gap-aware event study from 10 to 12 captures, including runs `46194453101` (#15) and `46194701689` (#16).
- First exact-head run `46243827474` on `32d49e347b21e236b3f267dc4e480c1d51e62418`: syntax passed; all 12 artifacts downloaded; exact merger succeeded; merged SQLite integrity/FK validation succeeded; event study completed. Only the final structural assertion failed because the forecast panel dimensions were wrong, not because data validation or merging failed.
- Corrected exact head `2e39c594c99faecc9fe58c24cf879586e7118df9`; exact-head CI run `46244011478` passed both `syntax` and `real-capture-merge-integration`. Squash merged only into `research/capture-v2-4h-run` as `ad1d51a259719a173afcba8ea1c9a0fe533e735e`.
- Reproducible artifact `15303426432` independently downloaded and inspected. Capture-scoped totals: 12 sessions, 23,068 observations, 5,758 features, 5,778 candles, 11,520 derivatives snapshots, 132 collector events; all 12 sessions have clean stop events; 72 WebSocket subscription acknowledgements. SQLite integrity `ok`; foreign-key errors 0; missing/orphan provenance links 0 for features, candles and derivatives. 42 of 5,758 feature minutes have zero depth samples: 17 BTC-USDT and 25 ETH-USDT.
- Legacy tables contain 5,774 candles, 5,758 features and 11,520 derivatives snapshots. Two identical legacy duplicate candle rows were ignored; two conflicting boundary candle keys from #13/#14 were excluded from legacy convenience tables, while both source versions remain preserved in capture-scoped tables.
- Actual event-study panel: 5,754 matched rows and 22 continuous symbol segments. Captures #15/#16 are consecutive at the minute-feature level, adding one segment per symbol, not two per capture. Study uses past-only 120-minute rolling quantiles, 60-observation minimum history, 5-minute per-symbol event thinning, 1m/5m/15m horizons and fixed 12 bps round-trip cost.
- All 12 event/horizon combinations have exactly five independent 24h UTC clusters. Mean net returns (bps, 1m / 5m / 15m) are all negative:
  - sell absorption LONG: `-12.563 / -13.035 / -14.117`;
  - buy absorption SHORT: `-12.130 / -11.092 / -10.179`;
  - bid support LONG: `-12.311 / -12.085 / -13.585`;
  - OI expansion + sell pressure SHORT: `-11.580 / -10.076 / -8.403`.
- Five UTC-day clusters are better than the prior four but remain a small sample, not robust multi-regime validation. No event hypothesis is approved for Strategy B or live trading; continue untouched holdouts and realistic spread/slippage/funding/latency/execution simulation.
- PR #46 changes only the research branch; no production `main`, strategy, risk, leverage, production DB, credentials, FadeHost or order execution changes. Research branch head after PR #48 and capture-trigger hardening is now `bb2e79fac2e1caeff32cde82b51c365fafaaa19d`.
- PR #50 — https://github.com/danil0555/gold-bot/pull/50 — exact-head CI run `46244728849` passed; merged only into `research/capture-v2-4h-run` as `6bedb950db7657d2ce4e3fb5b41d944ca4c67a93`. It gates the four-hour collector behind an explicit `[run-capture]` commit-message prefix so ordinary code/report merges do not run the collector.
- PR #51 — https://github.com/danil0555/gold-bot/pull/51 — exact-head CI run `46244875145` passed; merged only into `research/capture-v2-4h-run` as `bb2e79fac2e1caeff32cde82b51c365fafaaa19d`. It moves concurrency from workflow scope to the gated job, so non-capture pushes do not replace queued captures. The push generated run `46244952074`, which was skipped as intended.


### Ten-capture pooled merge and event study — verified (2026-11-29)

- Research PR #38 — https://github.com/danil0555/gold-bot/pull/38 — extends the real-artifact CI integration from eight to ten captures and adds explicit opt-in handling for conflicting legacy boundary keys. Merged only into `research/capture-v2-4h-run`; squash merge SHA `395309327d5ae82f502d57ac51e2fd151e68ad31`. Exact-head CI run `46194337528` passed both `syntax` and `real-capture-merge-integration`. Integration artifact `15282304448` independently downloaded and inspected.
- Ten sessions span `2026-11-25 21:36 UTC` through `2026-11-28 21:39 UTC`: 40 hours of actual collection over roughly 72 hours elapsed, not continuous coverage.
- Merged capture-scoped counts: 10 sessions; 19,224 observations; 4,798 feature rows; 4,816 candle rows; 9,600 derivatives snapshots; 110 collector events. SQLite integrity `ok`; foreign-key errors 0; missing/orphan provenance links 0 for features, candles and derivatives; all 10 sessions have clean stop events and exact capture links.
- 39 of 4,798 feature minutes (0.81%) have zero depth samples: 14 BTC-USDT and 25 ETH-USDT.
- **Boundary conflict:** #13 and #14 contain two conflicting legacy closed-candle keys at `2026-11-28 17:38 UTC` (one BTC and one ETH). The merger's default remains strict rejection. The explicit research-only `--exclude-conflicting-legacy-keys` option excludes those two ambiguous keys from legacy analysis tables while preserving both source versions in capture-scoped tables and their provenance. The two conflicting candle keys are not silently selected or overwritten.
- Legacy merged tables contain 4,812 candles, 4,798 features and 9,600 derivatives snapshots. The gap-aware event-study panel has 4,794 matched rows and 20 continuous symbol segments; the omitted boundary rows create explicit segment breaks.
- Event study uses past-only 120-minute rolling quantiles, 60-observation minimum, 5-minute per-symbol event thinning, 1m/5m/15m horizons, fixed 12 bps round-trip cost, and 24h block clustering. Every hypothesis/horizon has exactly four independent 24h clusters (the configured minimum, not robust multi-regime validation). All 12 mean net returns remain negative:
  - sell absorption LONG: `-12.689 / -13.402 / -14.719 bps`;
  - buy absorption SHORT: `-12.175 / -10.782 / -9.236 bps`;
  - bid support LONG: `-12.317 / -11.798 / -13.834 bps`;
  - OI expansion + sell pressure SHORT: `-11.376 / -9.309 / -6.840 bps`.
- Decision: no event hypothesis is approved for Strategy B or live trading. Four clusters are only the minimum; collect additional independent UTC-day blocks across multiple market regimes, reserve untouched holdouts, and run realistic spread/slippage/funding/execution simulation before reconsideration.
- Research-only. No production code, Strategy B, risk, leverage, TP/SL, database, credentials, FadeHost deployment, or live orders changed.

## Position readiness and entry-zone sizing — PR #41 merged (2026-11-29)

- Bot message review found AVAX-USDT SHORT with quality score 100/100 while the position-sizing block warned `leverage_unknown_or_too_high` and the calculated margin exceeded a saved balance of 100 USDT.
- Root cause: Strategy B's quality score is computed only from market/setup features and RR. It does not include user balance or contract metadata. The old formatter appended a warning when BingX metadata validation failed but still displayed the calculated quantity and notional, which looked executable.
- PR #41 merged to production GitHub `main`: `65851e120c1104d6866e1b06f26e5e9dc0b07e70`. Exact-head CI `46197074742` succeeded (29 + 65 = 94 tests). New tests cover fail-closed readiness, insufficient margin, conservative entry-zone sizing and worst-edge RR.
- For the reported SHORT zone 6.4160–6.4361, SL 6.4425, balance 100 USDT and risk 10%, conservative sizing uses the lower zone edge for maximum stop distance (0.0265) and the upper zone edge for margin. Indicative unrounded quantity is about 377.3585 AVAX; worst-case notional at 6.4361 is about 2,428.72 USDT; estimated margin at 5x is about 485.74 USDT, exceeding balance by about 385.74 USDT. The formatter now hides quantity/notional when readiness checks fail.
- Entry-zone RR/Net RR are computed at the least favorable zone edge. For SHORT this is the lower edge; for LONG the upper edge. If the zone RR is below existing thresholds, position readiness is blocked.
- Strategy B score/formulas/filters, 10% risk, 5x leverage, TP1 1.8R, TP2 3R, DB schema, credentials and real order execution are unchanged. Real orders remain disabled.
- Production deployment is NOT performed. FadeHost last verified deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; the PR #41 merge on GitHub does not mean FadeHost has the code.

## Scan diagnostics — current interpretation

- Production logs observed 14/14 symbols checked; a representative scan completed in about 18.9 seconds.
- BingX API OK, WebSocket connected, trades and 1m candles received.
- Zero signals were accepted in observed scans because Strategy B filters rejected candidates (trend/momentum alignment absent, ADX below threshold, price too far from EMA20/exhaustion).
- This is not evidence that scanner is stuck. Keep filters unchanged; inspect fresh logs and market conditions before diagnosing.
- PR #25/#26 diagnostics deployment needs confirmation via FadeHost deployed SHA.

## Planned work and next actions

1. Continue collecting independent UTC-day blocks across multiple volatility/trend regimes. The 12-capture study has five 24h clusters (still a small sample) and all event hypotheses remain negative after 12 bps costs. Require untouched holdouts and realistic spread/slippage/funding/latency/execution simulation before strategy consideration. Do not promote exploratory events into production.
2. Keep PR #21 on hold until production SQLite integrity and foreign-key checks can be verified; do not let fail-closed startup guard surprise the running bot.
3. Verify PR #22's API-success timestamp in Telegram only after the new `main` commit is deployed; merge does not equal deployment.
4. Confirm FadeHost's deployed SHA and current deploy quota with the user before recommending a redeploy; latest verified deployed SHA remains `f077413...`.
5. Continue collecting independent capture windows and require multiple independent time clusters, untouched holdouts and realistic cost/execution simulation before strategy consideration.
6. Keep BOT_CONTEXT.md updated after each meaningful milestone.

### Captures #9 and #12 — completed and independently inspected (2026-11-28)

- Capture #9: Actions run `46061561700`, branch `research/capture-v2-multiday-merge-v1`, head `517c2fcf31435f69bb4bbc475056c10ac544dab1`; success. Four-hour session `2026-11-27T20:08:52.982Z`–`2026-11-28T00:08:52.984Z`. DB artifact `15239625601`; event-study artifact `15239555778`.
- Capture #12: Actions run `46062718647`, branch `research/capture-v2-4h-run`, head `eec54ba3df345e33bafd42cade43b7c99b62d610`; success. Four-hour session `2026-11-28T00:09:23.387Z`–`2026-11-28T04:09:23.388Z`. DB artifact `15247044348`; event-study artifact `15247812336`.
- Each source DB has one capture session, 1,923 provenance observations, 480 features (240 per symbol), 482 candles, 960 derivatives snapshots, 11 collector events; both BTC-USDT and ETH-USDT present, six WS subscription acknowledgements, clean stop.
- Capture #9 depth samples were zero in 1 BTC feature minute and 2 ETH feature minutes; #12 had zero in 1 BTC minute and 1 ETH minute.
- The two windows are adjacent but not continuous: #9's last feature minute is 00:07 UTC, #12's first is 00:09 UTC. Preserve this as a segment boundary.

### Eight-capture pooled event study — verified and reproducible

- Research PR #34 — https://github.com/danil0555/gold-bot/pull/34 — merged into research base `research/capture-v2-4h-run`, squash SHA `e5efdbae53e33c16df96a8bf9b8f59a99ef951f0`. Added `research/EIGHT_CAPTURE_EVENT_STUDY.md` and `research/eight-capture-event-study.json`; exact-head CI run `46150574981` passed.
- Research PR #35 — https://github.com/danil0555/gold-bot/pull/35 — extended the real-artifact CI to merge all eight capture databases and rerun the gap-aware event study; merged into the research branch, squash SHA `1ba8b52c351f97b3d8311fd84da5acba9e1b4e45`. Exact-head CI run `46150773407` passed. Eight-capture integration artifact `15265752149` independently downloaded and inspected; it contains the merged SQLite DB, merge report and pooled event-study JSON.
- Eight sessions span `2026-11-25 21:36 UTC` through `2026-11-28 04:09 UTC`: 32 hours of collection over roughly 54.5 elapsed hours, not continuous coverage.
- Merged data: 8 capture sessions, 15,378 provenance observations, 3,838 capture-scoped feature rows, 3,852 candles, 7,680 derivatives snapshots, 88 collector events. SQLite integrity `ok`; foreign-key errors 0; missing/orphan provenance links 0; all 8 sessions have exact session links and clean stop events.
- 37 of 3,838 feature minutes (0.96%) had zero depth samples. The event-study panel has 3,836 matched closed-candle/feature rows and 16 continuous symbol segments (8 per symbol); there are 7 non-consecutive-minute boundaries per symbol. Rolling thresholds, OI deltas and forward labels reset at every gap.
- Event study: past-only 120-minute rolling quantiles, 60-observation minimum, 5-minute per-symbol event thinning, 1m/5m/15m forward horizons, fixed 12 bps round-trip cost and 24h time-block clustered uncertainty.
- Every event/horizon has exactly 4 independent 24h clusters: the configured minimum, not robust multi-regime validation. All 12 mean net returns remain negative:
  - sell absorption LONG: `-12.572 / -13.715 / -15.151 bps`;
  - buy absorption SHORT: `-12.028 / -10.337 / -8.745 bps`;
  - bid support LONG: `-12.130 / -11.239 / -13.683 bps`;
  - OI expansion + sell pressure SHORT: `-11.430 / -9.364 / -6.731 bps`.
- Decision: no event hypothesis is approved for Strategy B or live trading. Require substantially more independent UTC-day blocks across different market regimes, untouched holdouts and realistic execution/funding/slippage simulation before reconsideration.
- Research only. No production code, strategy, risk, leverage, database, credentials, or deployment changed.

## Permission ledger

- PR #19: user authorized merge into research branch `research/capture-v2-4h-run` only; merged there.
- PR #23: merged and deployed with user authorization.
- PR #24: user authorized merge and deployment; merged and deployed.
- PR #25: merge authorized and merged; deployment not verified.
- PR #26: merge authorized and merged; deployment NOT authorized/verified.
- PR #20: broad user permission covered routine research work; six-artifact integration passed and it was merged only into `research/capture-v2-4h-run`; no production `main` changes.
- PR #21: remains Draft; not merged because fail-closed startup behavior depends on the real production DB passing integrity/FK checks, which has not been inspected. Keep it separate until production DB health is verified.
- PR #22: merged to `main` after exact-head CI passed; no deployment permission inferred.
- PR #27: explicitly authorized by user's broad approval and merged; documentation-only.
- PR #28: explicitly authorized by user's broad approval and merged; documentation-only.
- PR #29: explicitly authorized by user's broad approval and merged; documentation-only.
- PR #30: explicitly authorized by user's broad approval and merged; documentation-only.
- PR #31: broad user permission covered routine research work; gap-aware pooled event-study validation passed and it was merged only into `research/capture-v2-4h-run`; no production `main` changes.
- PR #32: documentation-only context refresh after PR #30/#31.
- PR #33: documentation-only context refresh; merged to main after exact-head CI passed.
- PR #34: user-authorized research-only documentation/analysis merge into `research/capture-v2-4h-run`; no production `main` change.
- PR #35: user-authorized research-only CI integration merge into `research/capture-v2-4h-run`; exact-head eight-artifact merge/event-study CI passed; no production `main` change.
- PR #36: documentation-only refresh of eight-capture pooled research context; merged to production `main`, exact-head CI run `46150952036` passed; merge SHA `7212bc89e2d4059c3b518a51a0e4f30e044a93cb`.
- PR #37: documentation-only addition of mandatory continuation-time rule; merged to production `main`, exact-head CI run `46151770963` passed; merge SHA `d4134d0237142bcfc489695898488d9805984183`.
- PR #38: research-only ten-capture integration; merged only into `research/capture-v2-4h-run`, exact-head CI run `46194337528` passed; merge SHA `395309327d5ae82f502d57ac51e2fd151e68ad31`; no production `main` change.
- PR #41: user-authorized safe production formatting/sizing guard fix; exact-head CI run `46197074742` passed; merged to `main` as `65851e120c1104d6866e1b06f26e5e9dc0b07e70`. No FadeHost deployment or live orders.
- PR #42: documentation-only context refresh; exact-head CI run `46197215688` passed; merged to `main` as `be1777b1bf4db938e805708ec65393943fc2ac37`. No runtime or deployment changes.
- PR #43: documentation-only refresh after PR #42; exact-head CI run `46198451976` passed; merged to `main` as `d2dc22a6deccca6a08c96b35eb685d0668ced10b`. No runtime or deployment changes.
- PR #44: user-authorized safe fail-closed position-readiness edge-case fix; exact-head CI run `46198482228` passed; merged to `main` as `22f66477536b07c621fc0e49c201de073115f6b4`. No strategy/risk/DB/order/deployment changes; not deployed to FadeHost.
- PR #45: documentation-only canonical context refresh; exact-head CI run `46200584984` passed; merged to `main` as `0b85473a74304f2c5de9554e3b8992c2a183e538`.
- PR #46: broad user permission covered routine research-only integration; exact-head CI run `46244011478` passed; merged only into `research/capture-v2-4h-run` as `ad1d51a259719a173afcba8ea1c9a0fe533e735e`. Twelve-capture artifact `15303426432` independently inspected; no production changes.
- PR #48: broad user permission covered routine research documentation; exact-head CI run `46244328352` passed; merged only into `research/capture-v2-4h-run` as `cf859e0ad6403b190db95a4772de6de037d6fe08`. Adds `research/TWELVE_CAPTURE_EVENT_STUDY.md`; no production changes.
- PR #49: documentation-only link to the twelve-capture report; exact-head CI run `46244466505` passed; merged to `main` as `5d65fafdf95dfdebfebb273b79a1e6098b0b1471`.
- PR #50: broad user permission covered routine research workflow hardening; exact-head CI run `46244728849` passed; merged only into `research/capture-v2-4h-run` as `6bedb950db7657d2ce4e3fb5b41d944ca4c67a93`; adds explicit `[run-capture]` gate.
- PR #51: broad user permission covered routine research workflow hardening; exact-head CI run `46244875145` passed; merged only into `research/capture-v2-4h-run` as `bb2e79fac2e1caeff32cde82b51c365fafaaa19d`; job-scoped concurrency prevents ordinary pushes from replacing queued captures.
- PR #55: exact-head CI run `46286897430` passed both jobs; merged only into `research/capture-v2-4h-run` as `0726b466843e4acfd20c77a1bfea276df6e4c1ef`. Adds the 13th validated capture, stronger provenance/clean-stop/depth-gap assertions, and `research/THIRTEEN_CAPTURE_EVENT_STUDY.md`; no production changes.
- Any future merge, FadeHost redeploy/restart, database migration, credential change, or live order action requires explicit user authorization.

## End-of-stage handoff

At the end of each substantial work stage, report:
- what changed and why;
- branch, commit SHA, PR URL;
- tests/CI with exact run IDs and results;
- production/deployment status separately from repository merge status;
- research artifacts and limitations;
- remaining tasks and any required user permission.

Append a concise `/RESTORE_BOT_CONTEXT` handoff instruction to the conversation. Never claim automatic access to unavailable chat history; use this file plus current repository and verified sources to restore continuity.


## 2026-11-30 — production logic and cross-chat continuity audit

Audit baseline:
- Production GitHub `main`: `1a7d652d1bd0de30d47998603ce809ebba0e314c`.
- Research branch `research/capture-v2-4h-run`: `0726b466843e4acfd20c77a1bfea276df6e4c1ef`.
- Latest FadeHost deployed SHA verifiable from prior user-provided evidence remains `f07741335840ff4b22499eec4c5201290adf663b`; current live runtime logs and deployment SHA are not accessible to ChatGPT without a fresh user-provided Console screenshot/log. Do not equate GitHub main with deployed production.
- No production code, Strategy B formulas, risk, leverage, TP/SL, DB, credentials, or deployment changed during this audit.

### Verified code-review findings

1. **Strategy B test coverage gap.** There is no dedicated `tests/test_strategy_b.py` in current main. Existing tests cover add-ons, API retries, reliability, scan diagnostics, symbol universe, signal formatting, position sizing and portfolio risk, but not the complete Strategy B decision path. Add deterministic tests for each gate, boundary values, BOS/sweep, VWAP, multi-timeframe alignment, RR/cost checks, closed-candle/no-lookahead behavior, and final live-quote revalidation.
2. **Strategy B quality-score inconsistency.** `build_signal_b()` awards +3 quality points when `vol_ratio >= 1.5`; the Strategy B branch in `enrich_signal_with_live_data()` recomputes quality without that volume bonus. This can lower the score after live-quote validation and reject a candidate that passed the initial quality gate. Centralize the formula or preserve the exact bonus input, with regression tests. Do not change thresholds until the intended formula is verified.
3. **WebSocket 1m data provenance.** `analyze_market_symbol()` can replace the REST 1m frame with trade-built WebSocket candles when the frame is recent and minute-contiguous. This means Strategy B does not always use the REST 1m source, despite nearby comments describing the original REST path. Continuity and recency alone do not prove all trades were received; reconnects or missed trade messages can create incomplete OHLCV without an obvious minute gap. Validate the feed-completeness assumptions and add reconnect/missed-trade tests before relying on this frame for Strategy B. Conservative option: keep REST candles authoritative for B until completeness is proven.
4. **Database integrity guard remains incomplete in main.** `backup_and_verify_db()` logs a failed source `integrity_check` but can continue, and it does not run `foreign_key_check` on the source. Draft PR #21 contains a stricter guard but is stale/dirty and includes changes already merged separately in PR #53. Its workflow patch invokes `tests/test_db_atomicity.py`, while the added test file is `tests/test_signal_audit_atomicity.py`. Do not merge PR #21 as-is. Rebase/split only the DB guard, use a correctly named test, run exact-head CI, and inspect the actual FadeHost DB before enabling a fail-closed startup gate.
5. **CI omits a critical regression file.** Current `.github/workflows/python-validation.yml` does not invoke `tests/test_signal_audit_atomicity.py`, although that file exists and covers the PR #53 atomic signal/audit transaction behavior. Add it to the deterministic test command and verify the exact PR head.
6. **Scan cancellation edge case to test.** Cancellation during the optional C/D/E post-pass propagates without calling the same scan-finalization helper used for cancellation during per-symbol B analysis. Add a regression test if add-ons are ever enabled; keep C/D/E disabled by default.
7. **Production logs are not independently verified.** GitHub Actions logs describe research/CI jobs, not the live FadeHost process. Request a fresh non-secret FadeHost Console log/status screenshot before claiming the deployed bot is healthy or that later PRs are running in production.

### Cross-chat continuity and session archive protocol

- `BOT_CONTEXT.md` is the canonical current project state; `planned_tasks/` is for actionable work items, not a chat archive. At this audit, `planned_tasks/` contained only `production-scan-diagnostics.md`.
- `chat_history/INDEX.md` is the chronological index; each substantial Trading Bot work chat gets a concise dated summary in `chat_history/`. Record decisions, user permissions/constraints, verified changes/SHAs, tests, outstanding issues and the exact resume point. Do not store secrets or claim that a summary is a full transcript.
- At the start of every recognizable Trading Bot chat, read `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the latest relevant session summaries, and all relevant `planned_tasks/` files; then verify current GitHub branches, PRs and CI rather than trusting stale notes.
- At the end of each substantial work chat, append/update the session summary and index, then refresh `BOT_CONTEXT.md` through a documentation PR after verifying facts. Do not create a new summary for every trivial exchange.
- This is an assistant workflow, not a ChatGPT platform hook: GitHub cannot force every new ChatGPT chat to read or update these files, and ChatGPT cannot automatically retrieve every complete old transcript. When a new chat is not clearly connected to this project, use `/RESTORE_BOT_CONTEXT` (or say “Продолжай” with the project context); the assistant must then restore from these files and live repository state.
- The archive stores concise project-relevant summaries, not private conversation transcripts. The latest explicit user instruction always overrides older summaries.

### Prioritized next work

1. Add `tests/test_signal_audit_atomicity.py` to CI and verify the test actually runs.
2. Build the Strategy B deterministic test suite before modifying signal formulas or thresholds.
3. Resolve the Strategy B volume-bonus discrepancy through a tested shared quality-score calculation.
4. Decide, based on completeness tests, whether trade-built WS 1m candles may safely replace REST 1m candles in Strategy B.
5. Rework PR #21 into a DB-integrity-only change after production DB inspection; do not merge/deploy the stale PR.
6. Obtain a fresh FadeHost runtime log/SHA from the user to verify actual production behavior.



## 2026-11-30 continuation — CI coverage and Strategy B safeguards

Verified continuation:
- PR #57 merged; cross-chat archive and restore protocol now exist in `chat_history/`.
- PR #58 merged as `ed51372f0a81d6181b0d530e142547f94f4f8789`; CI now runs `tests/test_signal_audit_atomicity.py`.
- PR #60 merged as `6f80855f780b3fddf7013ece9f15df19afbffea0`; Strategy B quality scoring is centralized in `_strategy_b_quality_score`, and candidate `vol_ratio` is preserved for live validation.
- PR #61 merged as `9d7e5fa9347b946dd7999bb38d90b50a1348cdee`; Strategy B continues to use BingX REST 1m candles. WS trade candles remain collected/diagnostic only until startup/reconnect completeness is proven.
- Exact-head CI passed for PR #60 (run `46320061874`) and PR #61 (run `46320216277`). PR #60 run executed 29 addon/reliability/API/scan tests, 66 signal/position tests, 2 atomicity tests and 4 Strategy B quality tests; all passed. PR #61 run additionally passed the REST-candle-source regression test.
- Closed superseded PR #59; its clean replacement is PR #60.
- Current production GitHub `main`: `9d7e5fa9347b946dd7999bb38d90b50a1348cdee`.
- Research branch remains `0726b466843e4acfd20c77a1bfea276df6e4c1ef`.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; no current FadeHost runtime verification, deployment or restart occurred.
- No changes to Strategy B filters/thresholds, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, DB schema/data, credentials or order execution.

Remaining priorities:
1. Build broader deterministic Strategy B decision-path tests (current new tests cover quality scoring and REST 1m source, not every signal gate).
2. Inspect trade stream lifecycle/reconnect handling and test completeness before considering WS candles for signal input.
3. Add cancellation regression for optional C/D/E post-pass if add-ons are reactivated.
4. Keep PR #21 held; split out DB-only integrity protection, resolve stale base and inspect production DB before any fail-closed startup behavior.
5. Obtain fresh non-secret FadeHost runtime logs/deployed SHA before making production-health claims.


## 2026-11-30 continuation — BCH signal outcome and FadeHost log audit

Verified GitHub state:
- PR #62 merged after exact-head Python validation run `46320381678` completed with conclusion `success`; merge commit is `b9539579e9bb5d93d6044af8ee274a94ce701009`.
- Current `main` at this checkpoint: `b9539579e9bb5d93d6044af8ee274a94ce701009`.
- FadeHost deployed SHA remains last verified as `f07741335840ff4b22499eec4c5201290adf663b`; this is historical evidence only. No current runtime SHA verification, deployment or restart.
- Open PR #21 remains draft/held pending production DB integrity inspection; research PRs remain separate from production.

User-reported signal:
- BCH-USDT LONG, Strategy B, received 2026-11-29 21:53 Moscow time.
- Entry 212.6000; entry zone 211.3384–212.6000; SL 211.1272; TP1 215.2510 (1.8R); TP2 217.0183 (3R).
- User reports TP1 was reached, TP2 was not, then BCH sold off sharply. The bot does not place orders or monitor/manage positions; this signal result does not prove realized profit or a closed trade.
- Signal message showed quality 100/100, but quality is an internal capped filter score, not a win probability.

FadeHost log archive:
- Located and parsed Library file `веб-архив 4.webarchive` (created 2026-11-29 23:01:36 UTC). It contains logs from 2026-11-29 22:52:18 through 23:01:05 Moscow time.
- Seven scan IDs appear: #1219–#1225. The first cycle is partial (12 symbol rejections captured); the last cycle is partial (5 rejections captured).
- Exactly 87 B_REJECT records: 51 due to multi-timeframe trend/impulse disagreement, 36 due to price extension beyond EMA20 or `exhaustion`.
- BCH was rejected in six complete scans (#1219–#1224), each with `1H_bull=OK`, `4H_not_bear=OK`, `15m_bull=NO`, `5m_bull=NO`; the corresponding SHORT checks had `1H_bear=NO`, `15m_bear=NO`, `5m_bear=NO`. `1m_bear` was OK in the first three of those scans, then NO in the last three. Thus the bot did not see a fully aligned SHORT on those later snapshots.
- The archive begins roughly 59 minutes after the 21:53 signal. It does NOT contain the signal-time or immediate reversal-time candle/indicator state, so it cannot prove the precise gate that blocked an early SHORT around the selloff.
- Prior assistant summary stated 87 rejections / 36 extension / 51 trend mismatch; direct archive parsing now independently confirms those counts. The six BCH rejections are the precise per-symbol evidence.

Code-level Strategy B findings from current `main.py`:
1. Global ATR% and ADX gates run before side selection; ADX must be >=18 and ATR% must remain within 0.08–1.50.
2. Global extension gate rejects if absolute distance from 15m EMA20 exceeds 2.2 ATR; `exhaustion` also rejects before direction selection. Exhaustion is defined when prior 15m volume ratio >=1.5, current ratio <0.9 and ADX >=18.
3. SHORT requires a fully bearish 1H state: 1H close below EMA200 AND EMA20 below EMA50. A bearish 1m impulse alone is insufficient.
4. SHORT additionally requires bearish 15m EMA20/EMA50 structure, 5m bearish EMA ordering + MACD below signal + RSI 28–50, and 1m close below EMA20 + MACD below signal.
5. After direction selection, SHORT still requires a 15m downside BOS (close below previous swing low) or upside sweep with close back below range high, price below 15m VWAP, minimum volume ratio 0.85, raw score >=7, gross RR >=1, net RR >=1.30 and quality >=85.
6. This is a conservative continuation/trend-following filter, not an early reversal detector. A fast selloff can be missed while 1H remains bullish, 5m RSI/momentum has not entered the bearish band, or the 15m structure/VWAP checks have not confirmed. If extension/exhaustion triggers first, the function exits before it even evaluates SHORT.

Next work:
- Keep production Strategy B unchanged. Do NOT lower 1H/15m/5m thresholds or remove exhaustion/extension checks based on this single event.
- Add a separate, diagnostic-only early reversal candidate evaluator on an isolated research branch (not a signal source and not wired to Telegram). Compare its alerts with Strategy B and measure lead time, false positives, missed moves, max adverse excursion, net returns after fees/slippage and independent day/regime coverage.
- First reproduce the BCH move with timestamp-aligned BingX REST 1m/5m/15m/1h/4h candles around 21:30–23:05 Moscow time, if retrievable, and run a per-gate replay. The archived FadeHost log is insufficient for this exact historical replay.
- Add deterministic Strategy B decision-path tests for the existing gates without changing their behavior. Add explicit tests proving a bearish 1m impulse with bullish 1H cannot produce a Strategy B SHORT, and that extension/exhaustion rejection happens before side selection.
- Continue inspecting WS reconnect/startup completeness; REST remains authoritative for Strategy B.
- No production code, signal formulas, thresholds, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, DB, credentials, orders or deployment changed in this audit.


## 2026-11-30 continuation — PR #64 and WebSocket lifecycle audit

- PR #64 merged: https://github.com/danil0555/gold-bot/pull/64; merge SHA 5f48158983f64a4beaef03b916fa099447539ebd. Exact-head CI run 46325734996 passed. Job 141543959272 shows 106 tests passed in total: 29 diagnostics/reliability/API, 66 signal/position, 2 atomicity, 4 Strategy B quality, 1 REST-source and 4 reversal-gate tests. Read-only 7d addon backtest was skipped by workflow condition. Node 20 deprecation warning only.
- PR #64 adds four deterministic tests and CI invocation for Strategy B's existing reversal-related gates: bullish 1H blocks SHORT despite bearish lower timeframes; EMA20 extension and exhaustion reject before side selection; low ADX rejects before side selection. No strategy behavior changed.
- Current GitHub main: 5f48158983f64a4beaef03b916fa099447539ebd. The previous user-facing report's 241a4e5... was a stale intermediate SHA; use this verified current main.
- WebSocket lifecycle code review: connection loop marks connected true and sends subscriptions, but does not wait for/validate per-symbol subscription acknowledgements. On disconnect, finally marks disconnected but retains ws_current_minute, ws_seen_trade_ids and ws_1m_frames; a stale partial minute can be considered on the first post-reconnect trade. _is_usable_ws_1m_frame requires continuous minute timestamps and freshness, which should reject gaps; however no explicit reconnect epoch/completeness proof exists. WS remains diagnostic-only and cannot replace REST 1m for Strategy B.
- BingX public swap kline endpoint is documented as /openApi/swap/v3/quote/klines with symbol/interval/startTime/endTime/limit; project already has a read-only fetch pattern in scripts/backtest_addons.py. Direct API access from this ChatGPT environment was unavailable, so no timestamp-aligned BCH candles were retrieved and no per-gate replay has been claimed.
- Next: build a standalone, read-only BCH Strategy B replay script that reuses the exact production builder via AST extraction or equivalent, fetches BingX 1m/5m/15m/1h/4h candles, enforces closed bars and timestamp alignment, and emits every gate/reason around 2026-11-29 21:30–23:05 Moscow time. Run it in GitHub Actions only if a safe artifact workflow can be added; otherwise retain it as a tested research utility and report that the data replay is blocked. Do not infer missing candles.
- Keep production Strategy B, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, DB, credentials, live orders and FadeHost deployment unchanged.


## 2026-11-30 continuation — PR #65 and #66

- PR #65 merged as `d8f939432bdb54735f2ef5fa4ea76073403fc457`; docs-only checkpoint records PR #64 and BCH/WebSocket audit.
- PR #66 merged as `a091c8d1185c036fc048bc3be2a1a2f4029ce493`; exact-head CI run #46384806414 passed. CI covered syntax/import safety, all existing tests, and three new WebSocket reconnect lifecycle tests. The optional 7-day addon backtest was skipped by its branch condition.
- PR #66 adds `_reset_ws_connection_state()`, called from the WebSocket loop's `finally` block. It discards in-flight per-symbol partial minutes at disconnect while preserving closed diagnostic frames and trade-ID deduplication history. Tests cover partial-minute discard, first trade after reconnect, and late/out-of-order trade behavior.
- WebSocket candles remain diagnostic-only. Strategy B continues to use BingX REST candles as authoritative. No per-symbol subscription-ack validation or explicit stream-epoch/completeness proof has been implemented; do not promote WS candles into signal input.
- Historical BCH replay remains incomplete: this session has not obtained timestamp-aligned candles for 2026-11-29 18:30–20:05 UTC. The available archived logs start about 59 minutes after the reported signal, and direct API retrieval was unavailable from this session. No exact replay or first-rejecting-gate claim is made.
- Current GitHub main checkpoint: `a091c8d1185c036fc048bc3be2a1a2f4029ce493`. Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; no deployment/restart was performed.
- Next: build and validate a read-only BCH historical replay utility with closed-bar alignment and exact Strategy B gate diagnostics; determine whether BingX still serves the requested historical window. Keep production strategy, risk, leverage, TP/SL, DB, credentials, orders and deployment unchanged.


## 2026-11-30 — BCH historical Strategy B replay completed

- PR #67 merged as \`9ca4a9fa278665ac70cd12987a59a32c5e070c15\`; PR #68 merged as \`b6396475540b1b9527adc3b9e9bbafaae25b86df\`.
- PR #68 adds \`scripts/replay_strategy_b.py\`, offline tests, and a dedicated-branch CI replay/artifact step. Exact-head CI run #46391081312 passed on PR head \`a07fefcb21e1a0a07f4df43c83728ddd7dad7cf6\`; historical replay and artifact upload succeeded. Artifact ID 15364345508, expires 2026-12-14.
- Replay used public BingX USDT-M klines for BCH-USDT, 1m/5m/15m/1h/4h, 2026-11-29 18:30 UTC through 2026-11-29 22:30 UTC (21:30 Nov 29 through 01:30 Nov 30 Moscow). 240 one-minute evaluations; all five fetched histories contiguous; each evaluation used the latest 300 fully closed candles, matching production KLINE_LIMIT.
- Replay AST-extracted the current \`main.py\` Strategy B builder and indicator helpers. Compared with last known deployed FadeHost SHA \`f07741335840ff4b22499eec4c5201290adf663b\`: \`safe_float\`, \`indicators\`, \`enrich_scalper_series\`, \`_detect_market_regime\`, all relevant thresholds and all decision gates in \`build_signal_b\` match. The only builder differences are the quality-score formula moved into a helper with the same formula and \`vol_ratio\` added to returned metadata. Thus gate behavior is equivalent to last-known deployed code; this does not prove exact production scan scheduling/runtime state.
- Reproduced the reported BCH LONG at 21:53:02 Moscow: entry 212.6000, SL 211.1272325, TP1 215.2509815, TP2 217.0183025, quality 100, raw score 10. Candidate was accepted in seven consecutive minute evaluations 21:53–21:59; this is candidate eligibility, not seven delivered messages. Replay \`net_rr\` 2.369 is pre-live-quote with \`quote=None\`; the original displayed signal used the subsequent live quote (spread ~0.005%), so its displayed Net RR can differ while levels remain identical.
- Level-touch audit: TP1 first touched at 22:17 Moscow Nov 29 (1m high 215.27); TP2 was not touched through 01:30 Moscow Nov 30; original SL first touched at 01:02 Moscow Nov 30 (1m low 210.89, close 211.01). These are OHLC touches only, not verified fills or realized PnL.
- Important TTL: original signal validity ended 22:01:26 Moscow; first TP1 touch was 15m34s after that expiry. If user entered before expiry, subsequent position levels remain relevant; if no entry was made before expiry, the later TP1 touch is outside the signal's valid entry window.
- Reversal miss: across all 240 replay evaluations, 1H bearish was never true and 15m bearish was never true. The first sharp 1m drop began around 00:31–00:32 Moscow Nov 30 (bar O 214.04 / H 214.04 / L 212.24 / C 212.43); at that point 1m was bearish but 5m/15m/1H bearish confirmations were absent, while 1H and 15m still classified bullish. At 00:45 15m was neither bullish nor bearish; 5m bearish first became true around 01:10, after the SL touch. Therefore the strict multi-timeframe continuation strategy had no valid SHORT candidate during the fall. This is a demonstrated structural limitation, not evidence that thresholds should be loosened.
- 90/240 evaluations were first rejected by the combined EMA20-extension/exhaustion gate. No production Strategy B filters/formulas, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, DB, credentials, order execution or deployment changed.
- Existing archived FadeHost log summary for the late 22:52–23:01 interval does not fully line up with the replay's lower-timeframe gate flags at the same interpreted Moscow times. Raw log clock basis/candle boundary has not been independently reconciled; do not merge those observations as if they were synchronized.
- Bot currently sends entry signals only; it does not monitor a user's open position or notify TP/SL touches. No automatic order placement.
- Next: keep the early-reversal evaluator research-only and expand only with longer out-of-sample data, more symbols, independent UTC-day blocks and measured execution costs. Do not connect it to Telegram or production signals. WebSocket subscription acknowledgements are now validated by PR #72; REST remains authoritative.


## 2026-11-30 — early-reversal diagnostic research completed

- PR #70 merged as `9e0f887359543b40d9ca19ff4138c139e56abc16`. It adds `scripts/early_reversal_diagnostic.py`, deterministic offline tests, and a branch-scoped BingX historical replay/artifact step. Exact-head CI run #46395806838 passed on head `40b40b455ebc05cd291d60a85287f91e5c436353`, including all offline suites and the 7-day four-symbol replay. Five new deterministic tests pass. Artifact 15366021910 expires 2026-12-14.
- Data window: 2026-11-23 10:01:13 UTC to 2026-11-30 10:01:13 UTC. BingX USDT-M Futures, BCH/BTC/ETH/SOL, 1m/5m/15m/1h; closed candles, 300 warm-up bars, timestamp-as-of alignment and gap validation.
- Pre-registered baseline: closed 1m close below EMA20 and MACD below signal. Candidate: baseline plus closed 5m RSI <50 and MACD below signal, while 15m remains bullish (close > EMA20 > EMA50) and 1h remains bullish (close > EMA200 and EMA20 > EMA50). Separate 60m cooldown per symbol/event type. Entry is next 1m open. Forward horizons 5/15/30/60m. Fixed 12 bps round-trip cost deducted; MAE/MFE before costs. This fixed cost is a screening assumption, not measured symbol-specific execution cost.
- Event counts after cooldown: 598 baseline events across 8 UTC-date clusters; 45 candidate events across 7 UTC-date clusters. UTC-date clusters are not independent samples.
- Candidate pooled net short returns: 5m mean -10.874 bps, median -12.000, win 13.33%, false-positive 86.67%; 15m mean -10.810, median -10.559, win 37.78%, false-positive 62.22%; 30m mean -7.743, median -14.057, win 33.33%, false-positive 66.67%; 60m mean +5.584, median -4.507, win 46.67%, false-positive 53.33%. The positive 60m mean is not robust: median remains negative and fewer than half the events finish positive after costs.
- Candidate first net-positive 1m close within 60m: 31/45 events; median lead time 7 minutes, 31.11% had no positive close within the fully observed 60m window. This measures time from next-open entry to first close beyond the fixed cost threshold, not prediction lead time before the initial reversal.
- Baseline mean net returns were negative at all horizons: -11.445 / -12.856 / -15.620 / -12.801 bps (5/15/30/60m). Baseline win rates: 17.39% / 32.11% / 37.35% / 42.76%.
- Candidate by symbol: BCH 21 events / 7 UTC-date clusters; 60m mean +14.364 bps, median +11.251, win 57.14%, false-positive 42.86%, while 15m mean -4.796 and win 47.62%. BTC 6 events / 2 dates; 60m mean -5.868, win 16.67%. ETH 5 events / 2 dates; 60m mean +12.150 but median -9.812 and win 40%. SOL 13 events / 5 dates; 60m mean -5.838 and win 46.15%. Small, clustered per-symbol samples; no broad cross-symbol edge.
- Simple 15m trend/range split: 40 candidate trend events, 5 range events. Trend 60m mean +6.669 bps but median -9.946 and win 42.5%. Range sample only 5 events across 2 UTC-date clusters; 60m mean -3.096, median +11.251, win 80%. Too small to infer a regime effect.
- Target BCH reversal was caught retrospectively: candidate at 2026-11-29 21:29:59.999 UTC (00:29:59.999 Moscow), next-open entry 214.16. The sharp 1m selloff began around 21:31 UTC. First 1m close beyond the 12 bps cost threshold came 2 minutes after entry. Net short returns: +62.710 bps at 5m, +95.396 at 15m, +92.128 at 30m, +143.958 at 60m; 60m MAE 7.938 bps and MFE 200.318 bps. This is one successful retrospective case, not validation of a deployable signal.
- Strategy B directional-gate comparison at the 45 candidate timestamps: zero eligible LONG or SHORT directions. Bearish 1m invalidates Strategy B's long 1m gate; bullish 1h/15m invalidate its short 1h/15m gates. This is a gate-level comparison, not a full builder replay.
- Decision: keep this diagnostic research-only; do not connect it to Telegram or production signal generation. Despite catching the BCH episode, overall candidate win rate is below 50% at every horizon, false-positive rate exceeds 50% at 15/30/60m, and the positive 60m mean is contradicted by a negative median. Fixed 12 bps cost excludes funding, latency, market impact, partial fills and real execution. No strategy approval.
- No production Strategy B code, thresholds, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, database, credentials, order execution or FadeHost deployment changed. No deployment/restart. Latest known FadeHost SHA remains `f07741335840ff4b22499eec4c5201290adf663b`.
- Next research only: expand to longer windows and more symbols, reserve an untouched holdout, stratify by volatility/trend regimes and model measured per-symbol spread/fees/funding/slippage. Require independent UTC-day blocks and robust median/win-rate improvement before considering any production proposal. Continue WebSocket subscription-ack/stream-epoch review; REST remains authoritative.


## 2026-11-30 — WebSocket subscription acknowledgement validation

- BingX's official Swap WebSocket market-data reference documents trade subscriptions as a request containing id, reqType=sub and dataType=SYMBOL@trade; response code=0 indicates success. Reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- PR #72 merged as 63f7ad8305d813e51541e7be1e3055ba4de1bd4f. Exact-head Python validation run #46397804123 passed on 75c0549509acc8f6f7d920941ae67692d89b7c74.
- Added correlation of every subscription acknowledgement by request ID; require code=0; reject malformed correlated acknowledgements, nonzero error codes and mismatched echoed dataType. Unknown IDs/unrelated market data are not acknowledgements.
- Added a 15-second overall acknowledgement deadline. If any symbol is unacknowledged, the socket is not marked connected and the existing reconnect path runs.
- Connection is marked connected only after all configured trade subscriptions acknowledge. Added expected/acknowledged counters and increments a diagnostic stream_epoch only after complete successful handshake. Counters clear on disconnect.
- Expanded tests/test_websocket_reconnect.py with deterministic tests for correlated success, unknown IDs, nonzero codes, wrong channel, full handshake and missing acknowledgement. The WebSocket regression step passed, as did all other deterministic CI test groups and runtime safety import. Optional external research/backtest steps were skipped by branch conditions.
- Existing PR #66 still clears in-flight partial minutes in finally. Closed WS frames and deduplication history remain diagnostic-only; REST remains authoritative for Strategy B. Stream epoch is a connection-handshake marker, not proof of every minute's completeness or zero packet loss.
- No live BingX WebSocket session was opened in this task; actual wire-level handshake was validated against official protocol documentation and deterministic fixtures, not a production feed.
- No Strategy B formulas, signal thresholds, risk, leverage, TP/SL, DB, order execution, Telegram delivery, FadeHost or deployment changed. No deployment/restart and no live orders.
- Next: if user authorizes later, inspect status display and consider exposing acknowledged/expected subscription counts. Keep REST authoritative; do not promote WS candles into Strategy B without end-to-end completeness evidence.


## 2026-11-30 — Telegram WebSocket status diagnostics (PR #74)

- PR #74: https://github.com/danil0555/gold-bot/pull/74
- Merge commit: `b22e774ab49ab7866b61a57fda78a5522a316606`.
- Exact-head GitHub Actions run #46410421538 passed on `975dce4913ce14745949e354e6b6f2e081259c6b`. Compile, runtime safe-default import, all deterministic test groups and WebSocket lifecycle regression tests passed. Optional research/backtest steps were skipped by workflow branch conditions.
- Telegram `🖥 Статус системы` now displays confirmed WebSocket subscriptions as acknowledged/expected, the stream epoch, and an explicit caveat that a successful handshake does not guarantee complete market-data delivery.
- Added deterministic formatting tests for normal counters and missing/invalid values.
- This is observability only. Strategy B formulas/filters, REST candle authority, database, risk, leverage, TP/SL, credentials, signal generation and order behavior are unchanged.
- No FadeHost deployment/restart and no live orders. Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; the merged change is not confirmed deployed.
- Next: continue the Strategy B deterministic gate-test backlog (5m RSI/MACD boundary, BOS vs sweep, VWAP, volume, raw score and net-RR), preserving current production behavior. Do not weaken filters or modify risk/execution.


## 2026-11-30 — Strategy B gate-boundary regression tests (PR #76)

- PR #76: https://github.com/danil0555/gold-bot/pull/76
- Merge commit: `5403a29202a8592a906ecc6b0ec9d7f65a701760`.
- Exact-head GitHub Actions run #46411526644 passed on `1281e8ea2b4f963137afb293a938cfbc1c4c068f`.
- Added deterministic tests for inclusive 5m RSI boundaries (50 and 72), rejection outside the band, strict MACD direction, BUY-side BOS and downside-sweep alternatives, absence of structure, VWAP side, volume floor, net-RR rejection under excessive spread, and raw-score rejection branch.
- The first CI attempt failed only in the new sweep fixture because it modeled an upside sweep for a BUY setup. Code review confirmed BUY uses a downside sweep (low below range_low, close back above); the fixture was corrected. The second exact-head CI run passed.
- Important audit finding: once all preceding directional, structure and VWAP gates pass, the raw score is at least 9.5 (2 + 2 + 2 + 1 + 1.5 + 1) before any optional volume/H4 bonus. The configured production minimum is 7.0, so that threshold is currently non-binding under the existing path. Test-only threshold 10.1 was used to exercise the rejection branch; production threshold was not changed.
- Tests only; no `main.py`, Strategy B formulas/thresholds, risk, leverage, TP/SL, DB, credentials, signal generation, order behavior or deployment changed.
- No FadeHost deployment/restart and no live orders. Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`.
- Next: continue the audit with additional boundary cases (e.g. SHORT-side equivalents and live quote revalidation) or proceed to the remaining cancellation regression. Preserve current Strategy B behavior; any production threshold change requires separate evidence and approval.


## 2026-11-30 — Strategy B SHORT gates and live quote validation tests (PR #78)

- PR #78: https://github.com/danil0555/gold-bot/pull/78
- Merge commit: `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`.
- Exact-head GitHub Actions run #46413887709 passed on `072080eeec09c758dd3a117b84b803512dc5de28`.
- Added SELL-side tests for inclusive 5m RSI 28/50 boundaries, out-of-range rejection, strict MACD direction, SELL BOS and upside-sweep alternatives, no-structure rejection, VWAP and volume floor.
- Added live quote revalidation tests: SELL market-entry uses bid, preserves stop distance when repricing, recalculates net RR, and rejects synthetic bid/ask.
- Initial CI failure exposed a fixture issue, not a production defect: fixture extension put the signal in `entry_mode=level`, where the correct behavior is not to move entry to bid. The fixture ATR was adjusted to create a market-entry candidate; exact-head CI then passed.
- Tests only; no `main.py`, strategy formulas/thresholds, risk, leverage, TP/SL policy, DB, credentials, signal generation or order execution changed.
- PR #74's Telegram status display is present in main: confirmed/expected WS subscriptions and stream epoch, with a data-completeness caveat. This is the runtime change that will become active when main is deployed.
- Latest main merge SHA: `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`.
- No FadeHost deployment/restart and no live orders. Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`.
- Before deployment, manually verify the FadeHost service's configured branch is `main`, keep existing environment variables and persistent disk/database settings unchanged, then use **Redeploy (pull latest)** rather than Restart. Do not edit secrets or DB path.


## PR #80 — add-on post-pass cancellation cleanup (2026-11-30)

- [x] PR #80 merged: https://github.com/danil0555/gold-bot/pull/80; squash merge SHA `e119b8a3c608694e5965ea20aedd6144b285131e`.
- [x] Fixes `asyncio.CancelledError` handling during the optional C/D/E post-pass: call `_finalize_cancelled_scan(system_status, scan_started, symbol_results, utc_text())`, log the cancellation, then re-raise cancellation.
- [x] Added async regression test cancelling the add-on analyzer after Strategy B symbol processing; verifies completion timestamp, cleared active-scan/current-symbol state, processed count, preserved partial symbol diagnostics and cancelled summary.
- [x] Exact-head GitHub Actions run `46434309354` passed on `24ffe8ed42c120e1238ca94061ff5c321292cfa7`; compile/import/safe-default and all configured deterministic test groups succeeded. Optional 7-day research/replay/backtest steps were skipped by workflow branch conditions.
- [x] Only `main.py` and `tests/test_scan_diagnostics.py` changed (49 insertions); no Strategy B formulas/filters, risk, leverage, TP/SL, SQLite, credentials, order execution or deployment behavior changed.
- C/D/E remain disabled by default. PR #80 is merged to GitHub `main` but not deployed to FadeHost. Last known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b` until user supplies fresh Console evidence.



## PR #82 — per-symbol cancellation progress accounting (2026-11-30)

- [x] PR #82 merged: https://github.com/danil0555/gold-bot/pull/82; squash merge SHA `60087e2aafcdd3860722b363e472114308539acd`.
- [x] Fixes scan progress when `asyncio.CancelledError` interrupts analysis of an individual symbol: the attempted symbol remains included in `checked`, but does not increment `completed`.
- [x] Preserves a per-symbol cancellation reason and finalizes scan state through the existing cancellation helper.
- [x] Added deterministic async regression coverage for checked=1/completed=0 and the cancelled symbol diagnostic.
- [x] Exact-head CI run `46454269212` passed on `395b271ba11f71bacdd80533860e812463e466c7`; all configured deterministic validation groups succeeded.
- [x] No Strategy B formulas/gates/thresholds, risk, leverage, TP/SL, DB schema/data, credentials, signal generation, order execution or deployment behavior changed.


## PR #83 — scan preparation failure finalization (2026-11-30)

- [x] PR #83 merged: https://github.com/danil0555/gold-bot/pull/83; squash merge SHA `11cc463af0c1d82049c907227611bb7399db68e1`.
- [x] If `expire_stale_signals()` raises before symbol analysis begins, the current scan now records a finished timestamp/duration, clears current symbol and active-scan monotonic state, clears only live partial results, and sets a preparation-failed summary.
- [x] The original exception is re-raised so the background scanner still observes/logs the failure; previous completed scan duration, per-symbol results, rejection counts and stage diagnostics are preserved.
- [x] Added deterministic regression coverage using `sqlite3.OperationalError("database is locked")`.
- [x] Exact-head Python validation run `46463595993` passed on `c086df911d8014254ad9783adfe56c2aa3db26cf`; syntax/import/safe-default and all configured deterministic test groups succeeded. Optional network research/replay jobs were skipped by workflow conditions.
- [x] No Strategy B formulas/gates/thresholds, risk, leverage, TP/SL, DB schema/data, credentials, signal generation, order execution or deployment behavior changed.


## Current GitHub and deployment checkpoint (2026-11-30)

- Latest known main merge SHA after PR #83: `11cc463af0c1d82049c907227611bb7399db68e1`.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; no fresh deployment evidence has been supplied.
- PRs #82 and #83 are merged to GitHub main but have not been confirmed deployed to FadeHost. User must manually redeploy latest main when ready; preserve all existing environment variables and persistent database/disk settings and use Redeploy (pull latest), not Restart.
- No production DB migration/recreation, secret changes, live order placement or assistant-initiated deployment occurred in these two PRs.


## Current GitHub and deployment checkpoint (2026-11-30, refreshed after PR #85)

- Latest verified GitHub `main`: `f1d780d7ca0c05652b4ecb60a68c249f03adc88c`.
- PR #84 documentation archive merged after exact-head CI run `46470669503` passed. It recorded PRs #82/#83 and the scan-finalization follow-up.
- PR #85 test-only change merged as `f1d780d7ca0c05652b4ecb60a68c249f03adc88c`; exact-head CI run `46480043411` passed. Added a deterministic boundary test: extension exactly `MAX_EXTENSION_ATR` passes that gate; a value just above is rejected by the existing extension gate. No production code or Strategy B threshold changed.
- Current Strategy B regression coverage includes BUY/SELL direction and structure gates, RSI/MACD, VWAP, volume, raw-score/net-RR branches, live quote revalidation, quality-score consistency, REST 1m source, and the EMA20 extension boundary. Remaining planned coverage includes additional explicit regime/ATR/ADX, SL/TP calculation and broader no-lookahead/closed-candle invariants; do not imply the entire strategy test matrix is complete.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; no fresh deployment evidence. PRs #82–#85 are not confirmed deployed. Do not deploy or restart; user must manually use Redeploy (pull latest) when ready and preserve environment variables and persistent DB/disk settings.
- No production DB migration/recreation, secret changes, live order placement or assistant-initiated deployment occurred for PRs #84/#85.


## Authoritative repository checkpoint — 2026-12-02 (supersedes older status entries above)

- Verified GitHub `main`: `4a239e81c95135fdd34ab83378d0ccd532fbc910`.
- PR #119 (documentation-only EVAA audit archive) merged to `main`: https://github.com/danil0555/gold-bot/pull/119. Merge SHA is the current main SHA above. Exact-head CI #879 passed on `593068fa418df2a9ab49879e3d09fba3dc86df65`: https://github.com/danil0555/gold-bot/actions/runs/46754473781. Duplicate exact-head run #878 also passed: https://github.com/danil0555/gold-bot/actions/runs/46754419864.
- PR #117 merged ONLY into `research/market-walkforward-regimes`: https://github.com/danil0555/gold-bot/pull/117; research merge SHA `b443382d3675a198e2b669a45a094e920beb4a18`. Its exact-head CI #874 passed and corrected artifact #15543386986 was inspected. Do not merge the research branch wholesale into main.
- EVAA source audit: 480 consecutive hourly OHLC rows each for BingX last and mark; 40/40 24h EVAA outlier returns match run #867 raw last-price returns exactly, with no missing/invalid bars in the target windows. Mark-price results corroborate the extreme moves (maximum absolute return difference 0.879680 percentage points; mean absolute 0.241784 pp). Binance USD-M archive returned no EVAA rows; current contract metadata is not historical, and OHLC is not executable bid/ask fill data. A last-price-only corruption is unlikely; root cause remains unresolved. Preserve outliers; no model is approved for production.
- Production boundary: no changes from PRs #117/#119 to `main.py`, Strategy B filters, risk, leverage, SL/TP, database, credentials, order execution or FadeHost. Real orders remain disabled. Main has not been confirmed deployed; latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b` unless user supplies newer console evidence.
- Canonical restore protocol: at each new bot chat, read `BOT_CONTEXT.md`, `BOT_CONTEXT_LATEST.md`, `chat_history/INDEX.md`, latest relevant summaries and unfinished `planned_tasks/`; verify live main, PRs and exact-head CI before resuming. These files are a maintained handoff summary, not a complete archive of every chat transcript. Continue to update context/archive after substantial milestones.
- Immediate research continuation: 1) run/inspect a 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT (need at least 60 minutes usable data before event-study interpretation); 2) repeat bounded historicalTrades cursor probe on a second symbol/time window such as ETH-USDT; 3) continue regime-aware walk-forward, execution-cost and historical-universe research. Keep all research disconnected from production signals.
- No deployment, runtime code change, database migration, credential operation, or live order action was performed in this checkpoint.


## 2026-12-02 — directional microstructure scoring correction (PR #121)

- Verified main before archive: `bfd60b52a83debad85888efa380f2d97b52610d2` (PR #120 docs-only archive merged; no runtime changes).
- Found a material research-evaluation defect on `research/market-walkforward-regimes`: `scripts/microstructure_event_study.py::summarize_events` treated every event as LONG. This incorrectly scored the intended SHORT hypotheses (buy absorption / supply absorption and expanding-OI sell pressure) using un-inverted forward returns.
- Ported only the directional scoring correction onto the current research lineage as PR #121: https://github.com/danil0555/gold-bot/pull/121. LONG hypotheses retain forward returns; SHORT hypotheses negate returns before subtracting round-trip costs. Report now includes explicit hypothesis direction, gross/net mean and median, and inference status requiring at least four independent 24h clusters. Added LONG/SHORT regression tests.
- Exact-head CI #46848013993 passed on `7bd05864f9d2d33f0c50f4b052c9bc348047ef0a`: compile/import, safe-default checks, deterministic strategy/research tests and EVAA regression tests passed. PR #121 merged research-only into `research/market-walkforward-regimes` as `adeefafa6687e64a505868c55d94345af44f8dc5`.
- Post-merge research-branch validation run #46848242685 was started on the merge commit and was still in progress at archive time; inspect it before claiming the merged branch's full workflow succeeded.
- Critical sample-size correction: a 4-hour capture can validate collector health and produce exploratory associations, but it contains at most one independent 24h time cluster. The event-study inference gate requires at least four independent 24h clusters. Therefore a single 4-hour run cannot validate a directional edge. Multi-day captures and an explicit, provenance-safe aggregation/holdout workflow are required before statistical claims.
- The current manual microstructure capture workflow is limited to 2.5–4.5 hours and uploads each run's SQLite DB/report separately. It does not itself aggregate multiple captures into one multi-day holdout. Do not present one 4-hour capture as a profitability test.
- PR #10 on the old directional branch contained the same directional-scoring correction but was divergent from the current research branch. Only the minimal evaluator/test correction was ported; do not merge the old branch wholesale. Multiple old draft PRs are separate research lineages and must be reviewed selectively.
- No production `main.py`, Strategy B, risk, leverage, SL/TP, production DB, credentials, signal generation, Telegram delivery, order execution or FadeHost deployment changes. Real orders remain disabled.
- Immediate next work: (1) verify post-merge run #46848242685; (2) design and implement multi-capture aggregation with exact capture provenance, UTC-day coverage, gaps, no duplicated independent outcomes and chronological holdout; (3) then ask user to start the first 4-hour read-only capture. Do not ask for repeated daily captures until the aggregation workflow is ready.


## Authoritative current checkpoint — 2026-12-02 (after PR #123)

- GitHub main includes docs-only PR #122 at `4932b35b48cddf6e09fe47be8d5970a9847c09e3`. Research-only PR #123 merged into `research/market-walkforward-regimes` at `1afec1539267147bfb11c156f9ff225460e3cb33`.
- PR #123 exact head `2392342f3a99cf75379f7a983af66387e7e1124b`; exact-head CI #46889841218 passed compile/import, 92 deterministic strategy/research tests and 5 EVAA tests. First expanded run #46889508224 failed one new holdout fixture because it omitted the derivatives table; the fixture was corrected and the exact-head rerun passed.
- Post-merge research workflow #46890032085 on merge SHA `1afec153...` was still running at checkpoint. Verify before claiming research branch post-merge CI green.
- Multi-capture implementation is documented in `docs/microstructure-multicapture-aggregation.md` and `chat_history/2026-12-02-multicapture-aggregation.md`. The current legacy SQLite schema is supported; capture-v2 schema is not.
- Merger is read-only and provenance-preserving: SHA-256 per capture, source path/size/time bounds, per-row source provenance, original collector event IDs; exact duplicates deduplicate, conflicts fail closed, WAL sidecars and output overwrite are rejected, gaps are reported, source databases are not modified, and output is atomically created only after validation.
- Coverage gate is four common qualifying UTC dates per symbol with >=60 paired closed candle/feature minutes each. This is a minimum screening gate, not four full 24-hour captures and not proof of statistical independence or profitability.
- Event-study rolling windows reset across missing-minute/capture boundaries. Chronological holdout reserves latest common qualifying date, requires >=3 earlier dates and purges >=15 minutes before holdout; forward labels are clipped to holdout window.
- New manual workflow `.github/workflows/microstructure-multicapture-aggregate.yml` takes successful capture workflow run IDs, downloads original artifacts, aggregates them and generates corrected event-study/holdout reports. It has not yet been run on real multi-day captures.
- Next: verify post-merge CI, run first 4-hour read-only BTC/ETH/SOL capture, inspect artifact, then collect separate UTC-day runs as needed and aggregate. Do not request repeated sessions before confirming the first artifact.
- No production `main.py`, Strategy B filters, risk, leverage, SL/TP, production DB, credentials, signal delivery, real-order execution, FadeHost or deployment changes. No model approved for production.


## Authoritative checkpoint — 2026-12-02 (after PR #124 and completed PR #123 research validation)

- GitHub `main` is `ac41310734f15a31940ff4206672527fa06a8027`. PR #124 (documentation-only context/archive) merged successfully as this SHA. Exact-head CI run #46890496408 passed on `5a961565b530abd525d6f5e0ea1c7932ee3f02a7`; all production regression steps completed successfully. PR #124 changed documentation only.
- PR #123 remains research-only on `research/market-walkforward-regimes`, merge SHA `1afec1539267147bfb11c156f9ff225460e3cb33`. Post-merge workflow #46890032085 completed successfully (run updated 2026-12-02 13:27:52 UTC); compile/import, deterministic research tests, EVAA helper tests, 3-minute read-only BingX microstructure smoke, event-study pipeline and 180-day walk-forward report all completed.
- Inspected artifacts from #46890032085: `market-walkforward-regimes-180d` (artifact 15609575702), `microstructure-event-study-smoke` (15609081265), and `bingx-microstructure-smoke` (15607514127). The smoke event study had only 6 rows across BTC/ETH, zero detected events, and insufficient independent clusters; this validates pipeline execution only, not a market edge.
- 180-day BingX-only walk-forward report: 28 symbols, three expanding train/validation/test folds, 12 bps baseline round-trip cost. No model is approved. At 12 bps, 24h Logistic produced 1,451 signals, mean net return -0.53862%, PF 0.7716; 24h HGB produced 3,122 signals, mean net return -0.16013%, PF 0.8732. 4h HGB produced 690 signals, mean net return -0.55411%, PF 0.4712; 4h Logistic and both 1h/12h model families produced no signals. Raising modeled costs to 20/30 bps worsened results. These are directional research screens, not executable portfolio backtests.
- Data limitations remain: current listed universe and current quote-volume selection create survivorship/universe bias; funding cashflows, bid/ask execution, spread/slippage calibration, liquidation/OI history, portfolio sizing, overlap and margin are not fully simulated. Some symbols had missing hourly intervals (including a 49-hour gap in NCSINASDAQ1002USD-USDT and 50 hours in NCSISP5002USD-USDT); BTW-USDT had 256 leading missing hours. Do not silently drop outliers or gaps.
- PR #123 merger/holdout implementation has passed exact-head CI #46889841218 (92 deterministic strategy/research tests + 5 EVAA tests) and post-merge workflow #46890032085. The real multi-capture aggregation workflow has not yet been run on multi-day captures.
- Next: start one 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT using the existing manual GitHub Actions workflow; inspect the artifact/schema and collector coverage before requesting further sessions. A single 4h run is exploratory only. Then gather separate UTC-day captures, run the provenance-safe multi-capture workflow, and evaluate holdout/event-study only after the coverage gate. Repeat the bounded historicalTrades cursor probe on a second symbol/time window when the manual workflow is available.
- Current GitHub integration exposes read-only workflow inspection but no workflow_dispatch action in this session; the user must start the capture from GitHub Actions UI. No capture is running as of this checkpoint.
- Production boundary unchanged: no main.py/Strategy B filter, risk/leverage/SL/TP, production DB, credentials, signal delivery, real-order execution, FadeHost or deployment changes. Real orders remain disabled; no model is approved for production.


## Authoritative checkpoint — 2026-12-02 after PR #125

- Current `main`: `890efc1e519bcf2da5e64d6c24663fc536bca1bd`. PR #125 (docs-only research checkpoint) merged successfully; merge commit `890efc1e519bcf2da5e64d6c24663fc536bca1bd`.
- PR #125 exact head `3a04efd41083a990fce9e700cfb9f97f0dc28357`; CI run #46906747859 completed successfully. Compile/import, safe-default checks, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/position-sizing, atomic persistence, Strategy B score/REST/reversal gates, WebSocket reconnect lifecycle, bounded historicalTrades probe unit tests, BCH replay utility and early-reversal offline tests all passed. Optional online diagnostic/replay/backtest steps were skipped by workflow conditions; do not claim they ran.
- Research branch remains `1afec1539267147bfb11c156f9ff225460e3cb33`; post-merge workflow #46890032085 passed. Artifact conclusions and 180d negative/insufficient results remain as documented below; no production model approved.
- PR #125 updated the canonical prompt/context archive and the roadmap with the completed 180d results. This checkpoint supersedes the older main SHA `ac41310734f15a31940ff4206672527fa06a8027` referenced in earlier dated records.
- Next operational step remains one 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT, SOL-USDT via GitHub Actions UI, branch `research/market-walkforward-regimes`. Current GitHub connector exposes workflow inspection/artifact download but no workflow_dispatch action; no capture has been started by this session. User may initiate it manually and share only the run URL.
- No production runtime/main.py/Strategy B parameters/risk/leverage/SL/TP/DB/secrets/order execution/FadeHost/deployment changed. Real orders remain disabled.


## User's standing development mandate — 2026-12-02 (PR #127 update)

The following is an explicit user instruction for every future Trading Bot work session. It supplements the restore protocol above.

### Critical thinking and project-wide review
- Do not agree reflexively with the user's proposed diagnosis, strategy, parameter change or implementation. Treat each as a hypothesis; independently test assumptions, identify counterarguments, failure modes, opportunity costs and evidence needed.
- Do not optimize only for the last message. Reconstruct the end-to-end project objective and review the canonical context, latest supplement, archive index, recent summaries, unfinished task files, current code, open PRs, CI and verified deployment state before deciding what to do.
- Explain clearly when the user's assumption is unsupported or when a requested change would increase risk, overfit, create leakage, duplicate existing functionality or slow the project. Offer the safer/better alternative and rationale.
- Separate facts, measured findings, hypotheses, proposals and unverified assumptions. Never describe a planned capability as implemented or a passing pipeline test as evidence of trading edge.

### Strategy discovery must not be limited to Strategy B
- Keep Strategy B as the production baseline unless explicitly authorized otherwise. C/D/E and addons remain disabled in production by default.
- Research independently across the full candidate strategy space: Strategy B baseline and variants, C/D/E hypotheses, existing addons, new rule-based and statistical/ML hypotheses, LONG and SHORT, trend/range/volatility/liquidity/funding regimes, multiple holding horizons and market conditions. Do not assume a strategy is active simply because it is being researched.
- Compare candidates against a frozen B baseline and simple baselines using the same universe, timestamps, labels, costs and walk-forward splits. Report per-strategy, per-symbol and per-regime results, including sample counts and uncertainty.
- Avoid current-universe survivorship bias; preserve delisted/renamed contracts where historical data is available. Preserve outliers and data gaps, and investigate rather than silently deleting them.

### Honest definition of learning and the self-improvement loop
- Current capability is research/data collection and offline evaluation, not autonomous online learning. The bot does not yet demonstrably learn from its own live signal outcomes, diagnose every loss, update weights, or improve its production strategy automatically.
- Build a research-only feedback loop in stages: (1) immutable signal/decision ledger including accepted and rejected candidates and the inputs/reason codes available at decision time; (2) outcome attribution at predefined horizons with no-lookahead labels; (3) classify false positives, missed opportunities, late/early entries, invalidation, regime mismatch and data/execution-quality failures; (4) compare candidate changes to the frozen baseline; (5) shadow evaluation; (6) purged chronological walk-forward and untouched holdout; (7) promotion review.
- Record every signal's later outcome whether profitable or not, but never let future outcome data leak into the original decision features. Distinguish market prediction error from execution/cost error and from a setup that was correctly rejected.
- Do not automatically rewrite production rules, thresholds, weights, risk, leverage or code from recent losses. First require adequate independent samples, realistic fees/spread/slippage/funding, regime robustness, uncertainty bounds, reproducible tests and explicit approval. A profitable backtest or high setup score alone is not sufficient.
- Research should analyze why price moved around events using synchronized trades, depth/order-book snapshots, OHLCV, mark/index prices, funding, open interest and liquidations where reliable historical sources exist. Measure data coverage, gaps, event timestamps, source provenance and execution feasibility.

### Faster development with less user effort
- Prefer a single prioritized queue and end-to-end vertical slices over many parallel speculative branches. Before writing code, search for existing scripts/workflows/helpers/tests and reuse them; avoid duplicate collectors, analyzers and competing roadmaps.
- Work autonomously on safe, bounded tasks: inspect code, write research-only tools, add deterministic regression tests, run offline checks, inspect artifacts, update docs and open focused PRs. Batch work and report only material checkpoints.
- Automate reproducible stages with GitHub Actions where safe: validate inputs, collect read-only public data, upload artifacts, validate schemas/coverage, run event studies, walk-forward/holdout, cost sensitivity and produce concise reports. Prefer event-driven artifact chaining and reusable workflows over asking the user to download/upload ZIPs or copy logs.
- Do not claim a workflow was started if the available integration cannot dispatch it. If a manual workflow_dispatch click remains necessary, ask for only that one action and then accept the run URL; do not ask for screenshots, ZIPs or pasted logs when artifact access is available.
- Use one research branch for coherent research work where possible, keep production main isolated, and create small PRs with explicit scope, exact-head CI and evidence. Avoid unnecessary docs-only PRs for every tiny exchange; batch context/archive changes into a meaningful checkpoint.
- After each substantial milestone, synchronize BOT_CONTEXT.md, BOT_CONTEXT_LATEST.md, chat_history/INDEX.md, one concise dated chat summary and relevant planned_tasks entries. Do not create a new chat summary for every short “Продолжай”.
- At each return, resume from the last verified commit/run/artifact; do not ask the user to repeat known facts. If blocked by a manual action, make the next action singular and explain why it is unavoidable.

### Safety and production promotion gates
- Research collectors and analysis remain read-only and isolated from production DB/runtime.
- No live orders, private trading endpoints, production deployment/restart, DB migration, strategy/risk/leverage/SL/TP change or secret operation without separate explicit current authorization.
- Never relax B filters or promote C/D/E/addons just to increase signal count. Require out-of-sample, multi-regime, realistic net-of-cost evidence and deterministic regression coverage.
- Keep a clear champion/challenger record: frozen production baseline, candidate version, dataset/provenance, split boundaries, costs, metrics, uncertainty, failure modes and promotion decision. Default decision is NO-GO when evidence is weak or incomplete.

### Mandatory Moscow-time handoff
- Every user-facing Trading Bot response ends with two practical items: what single action (if any) the user should take, and when to return/write again.
- Express clock times explicitly in Moscow time (Europe/Moscow, UTC+3); use the current time source when calculating relative times. Do not infer Moscow time from the user's device timezone.
- Give both a relative interval and the corresponding Moscow clock time when a wait is useful, e.g. “через 20 минут — в 21:20 МСК”.
- If user action is required, say exactly what to click/send and when; if no action is required, say so. Never imply background work continues or that ChatGPT will proactively message the user.


## Latest research checkpoint — 2026-12-02 (capture #46935600634 / PR #128)

- The user supplied run #46935600634. It is the read-only BingX microstructure capture on research/market-walkforward-regimes, pinned to 1afec1539267147bfb11c156f9ff225460e3cb33. Latest verified state: setup and input validation succeeded; data capture remained in progress; no artifacts yet. Workflow run metadata does not expose inputs, so 4h BTC/ETH/SOL is the expected request, not independently verified metadata.
- Draft PR #128 (research/legacy-capture-quality-audit) adds a read-only legacy capture quality audit, deterministic tests and a JSON artifact step. Exact head 76a1241759be69287dfbf7b8360a22162b21cd4f. Tests are authored; exact-head CI is not yet verified. Do not merge until validated.
- The active capture is pinned to the earlier commit and does not include PR #128's audit step.
- Several dormant capture-v2 branches contain data-quality/pre-move discovery tools but are 92 commits behind main and modify main.py/workflows. Do not merge wholesale; inspect and port isolated research-only tools after compatibility review.
- Current main.py uses RISK_PERCENT=10.0 and main validation asserts 10.0; older research-branch validation asserts 2.0. Keep branch state distinct; no production risk setting was changed in this checkpoint.
- No production code, Strategy B settings, DB, secrets, order execution, FadeHost or deployment changed. See BOT_CONTEXT_LATEST.md and chat_history/2026-12-02-capture-quality-audit.md.


## Production persistence audit — 2026-12-02

Read-only review of current main.py:
- signals stores accepted, non-cancelled candidates only; save_signal does not persist CANCELLED, setup_key duplicate or cooldown candidates.
- scan_market rejection reasons/stages are held in runtime system_status/logs, not a durable decision ledger.
- signal_events has verified writers for creation and TTL expiry; no verified SL/TP/outcome event writer or result updater was found. signals.result exists but no writer was found.
- market_candles is pruned to the latest 1,500 rows per market/symbol/interval, not a durable 180-day archive.
- Current persistence cannot support a complete learning loop. Plan a separate research-only immutable candidate/decision ledger, including rejected candidates, decision-time features and later no-lookahead outcomes. No production schema or DB change is authorized by this audit.
- This is a static code review; no live production DB was accessed.


## Trader Skills integration — 2026-12-02

- User authorized using Trader Skills as both the assistant's analytical method and research-only modules in gold-bot.
- Upstream audits are pinned in the research session record. AGIPro crypto/quant methods are more applicable; Jake's day-trader package is US-equity/session-specific and must not be blindly ported.
- Research-only draft PR #129 adds a crypto perpetual analysis protocol and read-only signal markout exporter. It is not a full self-learning ledger and is not production-integrated.
- New-chat continuation must inspect PR #129, its exact-head CI and research/trader-skills/README.md + SKILL.md before extending modules.
- Do not install or execute upstream code wholesale; preserve licenses if code is ever copied. No broker, exchange order, production DB/schema, Strategy B, risk, leverage, credentials, FadeHost or deployment changes.


## Trader Skills continuation — production baseline guard

- Current PR #129 head and exact-head CI status are tracked in BOT_CONTEXT_LATEST.md and chat_history/2026-12-02-trader-skills-adaptation.md.
- Production \`main.py\` at \`e19e4bf7063606f36aae1a697b43a65e2a3481c2\` differs from the research branch copy at \`2c6df3c17e01ef0ed712e86248218f4baa27bc22\`. Production risk is 10%; research branch risk is 2%. The inspected Strategy B decision logic is substantially aligned, but do not use research branch sizing as production behavior. Pin exact production source for any baseline replay.
- Trader Skills signal audit uses complete future 1m bars and records actual elapsed seconds; do not describe these as exact minute horizons.


## Trader Skills scan-log adapter

- PR #129 also contains a partial read-only parser for existing bot logs: B_REJECT, B_ACCEPT, B_NOT_SAVED, SKIP, API_ERROR and INTERNAL_ERROR events.
- It does not infer a timezone. Naive log timestamps require an explicit IANA timezone before UTC joins; source offsets are accepted; ambiguous/nonexistent DST times remain unnormalized.
- This is not a full decision ledger because it lacks complete decision-time feature snapshots and actual trade fills/outcomes.


## Trader Skills CEX cost profile

- PR #129 adds a read-only descriptive CEX spread/depth profile over the existing microstructure collector schema.
- It reports spread and displayed depth coverage/percentiles and notional-to-depth ratios. An optional explicitly verified taker fee yields only a spread-plus-fee proxy.
- It cannot estimate market impact, fill probability, actual slippage or funding cashflows because collector data aggregates depth rather than retaining individual price levels. Do not describe it as a complete execution-cost model.
- The capture workflow uploads this profile as a separate artifact; the existing event study's fixed 12 bps scenario remains a separate assumption.


## Current Trader Skills status — 2026-12-03

- PR #127 is merged into main at f636e433f6e9e57404f7c6e3ea5effdc9df5dfc7; this merge is documentation-only. Production main.py blob is unchanged.
- PR #129 remains a draft research-only PR. It contains three adapters: signal markout audit, scan-log partial candidate/rejection journal, and CEX spread/depth profile with a capture-workflow artifact.
- Exact-head CI for PR #129 must finish before merging into the research base. Production main must not receive these research adapters unless separately reviewed and explicitly authorized.
- Production B baseline and research-branch main.py differ; production risk 10%, research-branch risk 2%. Future B replay must pin exact production code and settings.


## Trader Skills validation result — 2026-12-03

- PR #129 exact-head run #46976515009 passed on 1c187f96ff36732a05d4653269b702f5bf33a41c: 111 deterministic tests and 5 EVAA helper tests passed; runtime safe-default import, BingX public spot/perpetual smoke and 180d spot-perpetual backtest stage passed.
- Optional research stages skipped by workflow conditions are not to be described as run.
- Keep PR #129 draft until the 4h capture artifact is inspected and the CEX profile has been exercised on real capture data. No production integration yet.


## Audit correction — current production-main Strategy B and WebSocket provenance — 2026-12-05
- Re-inspected production `main.py` at main SHA `d3108b63cf8e99f46282dca93288198654487f54` (blob `f7146677f4f59ef624c396e13453cca9236af3a3`). Two older open-risk notes in this context are now superseded by current source:
  1. Strategy B quality scoring is centralized in `_strategy_b_quality_score(score, net_rr, vol_ratio, spread_pct)`. `build_signal_b()` and `enrich_signal_with_live_data()` both call this helper; the volume-ratio bonus is therefore shared in the inspected source. The old warning about candidate/live quality-score formula drift must not be repeated as a current defect. Preserve regression tests if this helper changes.
  2. `analyze_market_symbol()` keeps BingX REST klines authoritative for Strategy B. A fresh/continuous trade-built WebSocket 1m frame is logged as `WS_1M_DIAGNOSTIC_ONLY` and is not substituted into B. The old warning that WS trade-built candles may silently replace REST candles is superseded for this inspected main revision.
- These are static source findings only; they do not prove the FadeHost deployed SHA or live runtime matches this main commit. The user has no verified deployed SHA in the current checkpoint.
- Other production persistence limitations remain: accepted signal rows are persisted, while rejected candidates and complete point-in-time feature snapshots are not yet durably recorded; no complete live outcome attribution or autonomous learning loop exists.
- Do not change Strategy B, risk, leverage, add-on activation, DB/schema or deployment as part of this documentation correction.


## Follow-up — Decision Ledger v2 incremental lifecycle CI — 2026-12-06 23:52 Moscow
- PR #148 exact-head CI #1215 (run 47696063323) completed successfully on deeb61e9265b91aaf80c93a6d3120818a63b016a. All 12 executed steps passed: compile, dependency installation, safe-default import, deterministic strategy/research tests, EVAA helper regressions, read-only public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest. EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped by workflow conditions. No artifacts were published. This is code/pipeline validation, not evidence of futures-scalping edge.
- PR #148 remains Draft and correctly targets PR #144's validator branch. It changes open/aborted scan semantics so missing accepted persistence reconciliation is pending/incomplete; finished scans still require exactly one reconciliation. Three regression tests cover open pending lifecycle, open missing work item and strict finished lifecycle. Do not merge #148 before #144; after #144 merges, rebase/retest #148 exact head.
- PR #144 remains Draft on research base; PR #147 remains separate design-only Draft. PR #143 is still v1 writer and must not be paired with the v2 validator. Next implementation must be a separate v2 synchronous sidecar writer, validated by writer->JSONL->v2-validator round-trip, exact replay/conflict, atomic rollback, schema refusal and no-clobber export tests. Keep async adapter deferred until sync interoperability passes.
- PR #141 documentation branch exact-head CI run 47696161309 completed successfully on 8d081a65f28a049190fbdc82ff699d3a0a32b5b7: compile/import, safe-default checks and deterministic production regression groups passed. The PR remains Draft; this validates the current docs head, not a merge to main.
- Production main and FadeHost remain at 3f5c599319b72bfce5c8c758a52d47ccaab59742; no production code, DB/schema, Strategy B, add-on, risk/leverage/SL/TP, exchange behavior or deployment changed in this follow-up. User does not need to redeploy.


## Follow-up — synchronous Decision Ledger v2 writer prototype — 2026-12-07 00:34 Moscow
- Opened Draft PR #149, branch research/decision-ledger-v2-sqlite-writer, stacked on PR #148. It adds scripts/decision_ledger_writer_v2.py and tests/test_decision_ledger_writer_v2.py; existing v1 writer is unchanged. No production integration.
- Writer design: new sidecar user_version=2; preflight existing DB before WAL mode changes; exact schema object/DDL verification; append-only event and metadata triggers; canonical sorted JSON and SHA-256; BEGIN IMMEDIATE atomic append; exact committed replay is idempotent; same event ID with changed payload is rejected; full affected-scan prospective history is checked with validate_events_v2 before COMMIT; durable acknowledgment only after commit; JSONL plus companion manifest use fsynced temp files and no-clobber hard-link publication.
- Exact-head CI #1220 run 47704391192 passed on earlier head fd5cd4ef17a947f352be0a22dcef125da18813fe: compile, safe-default import, deterministic strategy/research suite 181 passed, EVAA helper suite 5 passed. After adding two reopen/empty-file tests, current head is e1e4c6c94c4e099d28e1110eb933a866c193133f and CI #1222 run 47704518896 is still in progress at this checkpoint. Do not claim current-head success until it completes.
- PR #149 remains Draft, base research/decision-ledger-v2-open-scan-lifecycle; dependency chain is PR #144 -> PR #148 -> PR #149. Do not merge out of order. Rebase and rerun exact-head CI after each base merge.
- Tests cover incremental accepted->persisted lifecycle, writer->JSONL->validator round-trip, v1 DB refusal without file mutation, unknown schema object refusal, append-only triggers, exact replay/conflict, transaction rollback, independent scan/work-item sequence namespaces, cross-scan event ID uniqueness, no-clobber export, aborted incomplete export, clean DB reopen and empty-file initialization.
- Known limits: embedded manifest remains unauthenticated; filesystem must honor SQLite/WAL/fsync semantics; this proves no strategy edge or profitability. No production code, DB, strategy, risk/leverage/SL/TP, exchange behavior or FadeHost deployment changed. No Redeploy is required.


## CI completion — Decision Ledger v2 writer current head — 2026-12-07 00:36 Moscow
- Update to the prior pending checkpoint: PR #149 current head e1e4c6c94c4e099d28e1110eb933a866c193133f passed exact-head CI #1222, run 47704518896.
- Executed deterministic strategy/research suite passed: 183 tests; EVAA helper regression suite passed: 5 tests. Python compile and safe-default import passed. Additional reopen/strict-DDL and pre-created empty-file initialization tests are included in the 183 passing tests.
- Conditional BingX spot-perpetual smoke/backtests, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and 180-day walk-forward stages were skipped. No artifacts or strategy-edge result are implied.
- PR #149 remains Draft, stacked on #148; #148 remains stacked on #144. Required order #144 -> #148 -> rebase/retest #149. No merge performed.


## 2026-12-07 — afternoon continuation
- PR #149 current head: `7b2917069af72de07648f7a0505721bd82179004`. Push CI #1240 (run `47816353421`) and PR CI #1241 (run `47816359368`) both completed successfully. The PR workflow passed Python compilation, safe-default import, deterministic strategy/research tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and the 180-day spot–perpetual historical backtest. The 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped by conditions. Do not interpret this as futures-scalping edge or profitability evidence.
- The #149 code changes on the latest head address both previously identified review defects: exact integer schema-version enforcement (rejecting `2.0` and `true`) and exact-replay verification of denormalized indexed columns against the canonical event. Regression tests cover both cases. PR remains Draft; CI success is not a reason to merge before dependency reconciliation and review.
- PR #148 exact-head CI #1215 (run `47696063323`) completed successfully on `deeb61e9265b91aaf80c93a6d3120818a63b016a`; executed steps included compile, safe-default import, deterministic tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. It still needs rebase/retest against the final merged #144 base before merge.
- PR #144 exact-head CI #47765589106 passed on `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`. Keep Draft pending review and sequence reconciliation.
- PR #141 documentation branch exact-head CI #1238 (run `47816218005`) passed on the current docs head `ae7ed8f8d55eeb6c5ddb484f0a027a3eb8b08077`. Executed compile/import, safe-default checks and deterministic add-on/reliability/API/scan-diagnostics, signal/balance/position-sizing, atomic persistence/audit-event, Strategy B score/REST/reversal and WebSocket lifecycle regression groups all passed. Conditional 7-day diagnostic/replay/backtest steps were skipped.
- Required sequence remains #144 → #148 → #149. #144 is the validator base; #148 carries incremental open-scan lifecycle semantics; #149 is the v2 SQLite writer stacked on #148. Do not merge out of order. After #144 merges, rebase #148 and rerun exact-head CI; after #148 merges, rebase #149 and rerun exact-head CI.
- No unresolved inline review threads were returned for #144/#148/#149 at this check. Earlier review concerns have corresponding code/tests in current #144/#149 heads, but independent review and branch-stack reconciliation remain required.
- PR #149 description previously cited old head `e1e4c6c...`; update it to current `7b291706...` and current CI results before treating the PR record as current.
- No production code, DB/schema, Strategy B, add-on activation, risk/leverage/SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed. Production and FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.
- Latest capture run #47768373323 (2026-12-07) and prior run #46935600634 (2026-12-02) provide two qualifying UTC dates. Coverage gate remains at four qualifying dates per symbol with at least 60 paired closed minutes/day; two additional qualifying dates are still required.
- The pooled exploratory event study remains underpowered (two independent date clusters) and all four tested directional hypotheses had negative mean net returns at the assumed 12 bps round-trip cost. This is not a validated strategy rejection, nor a reason to loosen Strategy B or activate add-ons.
- The four-hour capture workflow remains manual `workflow_dispatch`; no capture was started in this continuation.
- Continue to critically assess proposals rather than agree by default. News/LLM remains an optional free-first research proposal only; audit/reuse existing shadow prediction components before creating parallel models. No news/LLM signal may change Strategy B or production filters before independent, cost-aware validation and explicit approval.
- User action: none now. Do not update FadeHost. Next useful checkpoint is after a fresh qualifying capture date or after PR #144 dependency merge/rebase state changes.




## Follow-up verification — 2026-12-07 17:37 Moscow

- Documentation branch commit `45f4b95c14e9628be5445ddc2e00b3818f14a4a3` is now verified by exact-head PR workflow run `47826162595`: completed successfully. Executed syntax/compile, safe-default import, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/position-sizing tests, atomic signal/audit persistence tests, Strategy B score/REST/reversal tests, WebSocket reconnect lifecycle tests, bounded BingX historicalTrades probe tests, BCH replay utility tests and early-reversal diagnostic tests all passed. Conditional 7-day diagnostic/replay/backtest steps were skipped.
- PR #149 current head `7b2917069af72de07648f7a0505721bd82179004`: exact-head PR workflow run `47816359368` passed. Passed compile/import, deterministic strategy/research suite, EVAA helper regression suite, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. The 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward stages were skipped. Do not treat this as futures scalping evidence.
- PR #148 head `deeb61e9265b91aaf80c93a6d3120818a63b016a`: exact-head workflow run `47696063323` passed compile/import, deterministic suite, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. It still needs rebase/retest after #144 merges.
- PR #144 head `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`: exact-head workflow run `47765589106` passed the same core compile/import, deterministic, EVAA helper, public smoke and 180-day spot–perpetual backtest stages. Optional research stages skipped.
- All PRs #141/#144/#148/#149 remain open Drafts; review-thread queries returned no inline threads for #144/#148/#149. No merge was performed. Required order remains #144 -> rebase/retest #148 -> merge #148 only after its updated checks -> rebase/retest #149.
- Production/FadeHost unchanged at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no server update required.
- Capture coverage still has two qualifying UTC dates; do not lower the four-date threshold. No new capture was started.




## Independent validator audit — 2026-12-07 evening

- Code review of PR #144 validator found an input-hardening defect: malformed JSON `decision_id` values such as arrays could be recorded as invalid and then crash a set comprehension with uncaught `TypeError`, instead of returning a structured invalid report.
- Fixed on `research/decision-ledger-v2-validator`: only non-empty string decision IDs enter the set. Added regression test `test_non_string_decision_id_is_rejected_without_crashing`.
- Latest PR #144 branch head: `c01ac5012fa29c18c27f33ba73a5d7ac16835122`. This exact head has not yet had a workflow run. Workflow `.github/workflows/python-validation.yml` supports `workflow_dispatch`; user can manually run it on branch `research/decision-ledger-v2-validator` if no PR run appears.
- Confirmed PR #144 validator branch and PR #148 lifecycle branch diverged from `ea521043110e160af61033977c11e046569aee11`: #144 branch is 2 commits ahead, #148 branch is 2 commits ahead. #148's prior successful CI used old validator base and is not integration proof. Reconcile/rebase after #144 latest head is validated, then rerun #148 CI.
- PR #149 current head CI remains green but it is stacked on the current old #148 branch. Do not merge any part of the stack until dependencies are reconciled and exact-head CI is green.
- No production code, runtime DB, Strategy B, addons, risk, leverage, SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed. No Redeploy required.




## Latest CI and dependency checkpoint — 2026-12-07

- PR #144 validator head `c01ac5012fa29c18c27f33ba73a5d7ac16835122`: push workflow run `47844918843` passed. Compile/import, deterministic strategy/research suite including Decision Ledger tests, and EVAA helper regression suite passed. Exact-head PR workflow run `47844926855` was still running the 180-day read-only spot–perpetual backtest at the last check; do not claim PR CI success until complete.
- The new malformed decision-ID fix and regression test are committed to the validator branch. The test proves a list-valued decision_id returns a validation failure rather than throwing TypeError.
- Updated branch comparison: validator branch (#144) is 4 commits ahead of common ancestor `ea521043110e160af61033977c11e046569aee11`; lifecycle branch (#148) is 2 commits ahead; branches are diverged. The earlier #148 CI run is not integration evidence for the latest validator commits. Rebase #148 onto #144 head only after #144 exact-head PR CI passes, then rerun #148 CI.
- PR #149 writer CI remains successful on its own prior head but is stacked on the unreconciled #148 branch; do not merge.
- Docs branch latest head from the preceding update was `46705e0aba6278bda67e6d9d24521df4f50b14b3`; no exact-head workflow was returned for that docs head. Keep PR #141 Draft.
- No production/FadeHost changes; production runtime remains verified at `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No Redeploy.


## 2026-12-07 validator CI and lifecycle rebase

# 2026-12-07 — validator CI completion and lifecycle rebase

## Verified exact-head CI for PR #144
- PR #144 head `c01ac5012fa29c18c27f33ba73a5d7ac16835122` completed exact-head pull_request workflow run #1250, run ID `47844926855`, conclusion `success`.
- Compile, dependency install, safe-default import, deterministic strategy/research tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and 180-day spot–perpetual backtest passed.
- Conditional EVAA historical audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped. This is not futures-scalping edge evidence.

## PR #148 lifecycle rebase
- Rebased PR #148's lifecycle changes onto the exact PR #144 head above.
- New PR #148 head: `6bf6cef817673bdda960ad287dc49e086db71f71`.
- Branch comparison is now clean: #148 is exactly one commit ahead of #144 and zero commits behind; only `scripts/decision_ledger_validate_v2.py` and its test file differ.
- The rebased validator retains the malformed non-string `decision_id` crash fix from #144. It also keeps accepted persistence reconciliation pending/incomplete in open/aborted scans, while finished scans require exactly one reconciliation.
- Added/retained three lifecycle regression tests: open accepted item pending persistence, open missing work item, and finished scan missing reconciliation.
- PR #148 remains Draft. Prior CI #1215 (`47696063323`) validated only the pre-rebase head `deeb61e...`, not the new head. No exact-head workflow run/status has appeared for `6bf6cef...`; do not merge until it is validated.

## CI trigger finding
- Inspected `.github/workflows/python-validation.yml` at PR #144 base head. Push branch filters do not include `research/decision-ledger-v2-open-scan-lifecycle`; pull_request base-branch filters include only `main` and `research/market-walkforward-regimes`, not `research/decision-ledger-v2-validator`.
- This explains why the rebased stacked PR #148 has no automatically triggered exact-head run. The old #148 CI run was on its former target/head and is not reusable.
- Next engineering task: provide a safe CI route for this stacked research PR (e.g. explicitly extend the research workflow trigger on the validator branch, or use a temporary validation PR targeting an already-enabled base). Do not merge or claim CI success until exact-head tests complete.

## Dependency and production safety
- Required research dependency order remains #144 -> #148 -> rebase/retest #149.
- PR #149 remains Draft and must be reconciled after #148 is finalized; its prior successful CI does not validate any future rebase.
- No production main.py, database/schema, Strategy B, add-on activation, risk/leverage/SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed.
- Production/FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.

## Standing project instructions
- Challenge user proposals instead of agreeing automatically; review project-wide context.
- Preserve Strategy B and production risk/execution settings. Keep all new ledger/news/LLM work research-only until independently validated and explicitly approved.
- Keep the user’s manual actions minimal; report exact server update requirement only after a production merge.


# 2026-12-07 — Decision Ledger v2 dependency merge and writer rebase

## PR #144 merged into research branch
- PR #144 exact-head CI #1250, run `47844926855`, passed on `c01ac5012fa29c18c27f33ba73a5d7ac16835122`.
- Merged PR #144 into `research/market-walkforward-regimes` only. Merge commit: `76b7734cddb6563bd6af8678f932a1a5cc7f658b`.
- This does not merge to production `main`; no FadeHost deployment.

## PR #148 lifecycle rebase and workflow routing
- PR #148 was rebased onto the merged research base. Current head: `92e3df9a8960e39981762d00facdcfe5d01bcc36`.
- Branch comparison against `research/market-walkforward-regimes`: exactly 1 commit ahead, 0 behind. Diff is limited to validator lifecycle behavior, its regression tests, and CI wiring.
- The current validator retains the malformed non-string `decision_id` crash guard and exact integer schema_version validation from PR #144.
- PR #148 exact-head CI run #1267 (`47878839691`) was still in progress at archive time; push run #1266 (`47878827757`) passed compile/import, deterministic tests and EVAA helper tests, while external/backtest stages were skipped on push.
- CI workflow now includes the lifecycle branch as a PR base and a conditional writer test step that runs only for PR head `research/decision-ledger-v2-sqlite-writer`. This is intended to let the stacked writer PR receive the correct tests after lifecycle branch merges.
- Temporary validation PR #150 was closed unmerged after its exact-head CI #1259 (`47852561131`) passed.

## PR #149 SQLite writer rebase and review
- Writer-only change rebased onto current lifecycle head `92e3df9a8960e39981762d00facdcfe5d01bcc36`.
- Current writer head: `aa2882c8c1b06fab63c872fdcc511a4ad404b966`.
- Branch comparison: exactly 1 commit ahead, 0 behind. Diff contains only `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`.
- Important cross-review correction: the old writer branch had a validator diff that weakened exact schema_version typing (it allowed numeric `2.0`) and removed the non-string decision_id guard. These validator changes were deliberately NOT transplanted. Current base's strict `type(value) is int` rule and malformed-ID handling are preserved.
- Exact-head push run #1268 (`47878900935`) and PR run #1269 (`47878920075`) were in progress at archive time; deterministic tests had started. Do not merge until the writer-specific test step and full PR workflow pass.
- PR #149 remains Draft.

## Production and runtime safety
- Production `main` remains unchanged at verified deployed SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No FadeHost Redeploy.
- No `main.py` instrumentation, production DB/schema access, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, Telegram changes, BingX orders or auto-trading.
- All Decision Ledger v2 work remains a disconnected research-only sidecar prototype; no automatic learning or production signal influence.
- Existing microstructure evidence remains insufficient for strategy promotion: only two qualifying UTC dates so far, negative exploratory net markouts under the fixed 12 bps cost assumption, and incomplete execution/funding calibration.

## Next sequence
1. Complete exact-head CI for #148 and merge it into the research branch only after success.
2. Confirm #149 remains exactly one commit ahead of the merged lifecycle base and run exact-head CI.
3. Independently review SQLite schema preflight, durability, append/replay, corruption handling and export atomicity before considering merge.
4. Keep #149 Draft if any test, provenance, durability or API-contract concern remains.
5. No production integration until a separate instrumentation design is approved, production DB backup/integrity/FK evidence is reviewed, shadow parity is demonstrated, and a human-reviewed promotion gate is met.

## Standing user instructions
- Challenge ideas rather than agree automatically; explicitly state when a proposed feature is premature or harmful.
- Continue reviewing the whole repo and existing work, avoid duplicate modules.
- Minimize user manual actions and report precise server-update requirements only after a production change is merged.
- Maintain cross-chat continuity by updating this context archive at milestones.


# 2026-12-07 — lifecycle merge, writer stack cleanup, export safety review

## Research-only merges completed
- PR #144 merged into `research/market-walkforward-regimes` as `76b7734cddb6563bd6af8678f932a1a5cc7f658b`, after exact-head PR CI #1250 passed.
- PR #148 merged into the same research branch as `eb8bdacf0b49ef50da182ce86b80cc66cbea3c39`, after exact-head PR CI #1267 passed.
- Both merges are on the research branch only. Neither was merged to production `main`.

## PR #149 writer stack
- Writer branch rebased onto the merged research base; current head `b9297722e78ce368b83c0871c73a40754ed0c297`.
- Branch comparison against `research/market-walkforward-regimes`: exactly 1 commit ahead, 0 behind. Diff contains only `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`.
- PR #149 retargeted to `research/market-walkforward-regimes`; remains Draft.
- Exact-head PR CI #1275 (`47879752388`) is queued at archive time; push CI #1274 (`47879742042`) is running. Prior run #1269 passed the writer-specific tests on the preceding head but is not current-head evidence.
- The previous validator regression from the old writer branch was deliberately not carried forward: strict exact integer `schema_version` and malformed non-string `decision_id` handling remain unchanged in the merged base.

## Export crash-consistency correction
- Independent review found that two hard-link operations cannot make a JSONL+manifest pair crash-atomic.
- Updated writer docstring and comments: JSONL is linked first, manifest last as commit marker; consumers must require both files and verify the manifest SHA-256. A process crash between links can leave an orphan JSONL without a manifest; that orphan is incomplete and must not be consumed. The writer refuses to overwrite pre-existing paths.
- Added regression test `test_export_rolls_back_jsonl_if_manifest_publication_fails` to verify ordinary failure on the second link removes the first link. This does not claim to simulate abrupt process termination.
- Latest writer head `b929772...` includes this correction and requires fresh exact-head CI.

## CI details and limitations
- PR #148 exact-head CI #1267 passed compile/import, deterministic tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and 180-day spot–perpetual backtest.
- Conditional futures portfolio, microstructure and walk-forward stages were skipped. Do not treat these validations as proof of futures scalping edge.
- Writer PR CI must execute its conditional writer-specific tests and complete its exact-head workflow before merge.
- Writer remains research-only; no production event writer or automatic learning loop.

## Production and runtime safety
- Production `main` and FadeHost remain at verified deployed SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No Redeploy.
- No `main.py` instrumentation, production DB/schema access, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, Telegram changes, BingX orders or auto-trading.
- Existing microstructure evidence remains insufficient for strategy promotion: only two qualifying UTC dates, negative exploratory net markouts under fixed 12 bps assumed cost, and incomplete execution/funding calibration.

## Next steps
1. Wait for exact-head PR CI #1275 on writer head `b929772...`.
2. If all tests pass, independently review the sidecar schema, preflight, WAL durability, append/replay, corruption handling and export semantics.
3. Keep PR #149 Draft if any provenance, durability, or contract issue remains.
4. No production integration until a separately approved instrumentation design, production DB backup/integrity/FK review, shadow parity and human-reviewed promotion gate exist.

## Standing user instructions
- Challenge ideas rather than agree automatically; explicitly say when a feature is premature or harmful.
- Review whole repo and existing work; avoid duplicate modules.
- Minimize user manual actions and state exact server update requirements only after a production change is merged.
- Maintain cross-chat continuity with milestone archive updates.


## 2026-12-07 20:40 Moscow — writer exact-head CI progress
- PR #149 current head remains `b9297722e78ce368b83c0871c73a40754ed0c297`, one commit ahead/zero behind research base.
- Exact-head PR workflow #1275, run `47879752388`: compile/import, deterministic suite, writer-specific tests (including second-link rollback), EVAA helper tests and public BingX spot–perpetual smoke all passed.
- The 180-day spot–perpetual backtest is still running; no final workflow conclusion yet. Do not merge before completion.
- Push CI #1274 passed deterministic stages; conditional research stages were skipped.
- PR #149 remains Draft. No production changes or FadeHost redeploy.


## 2026-12-07 — FadeHost memory budget and writer CI completion
- User screenshot: FadeHost Free uses 207/256 MB RAM (~80.9%), leaving ~49 MB; warning near memory limit. Disk 0.5/3 GB. Deployed SHA shown as 3f5c599, matching verified deployed production SHA 3f5c599319b72bfce5c8c758a52d47ccaab59742.
- This is a point-in-time dashboard reading, not a measured peak or proof of a leak. Do not restart/redeploy as a memory fix.
- Read-only production code audit: pandas and numpy are imported; 14 symbols × five timeframes; KLINE_LIMIT=300, MIN_CANDLE_ROWS=205; candle_cache stores per-symbol/timeframe DataFrames and returns copies; Strategy B creates enriched copies/intermediate Series for all five timeframes. WS trade-ID history is capped at 5,000 per symbol; WS closed-candle buffer is capped at 300 per symbol; reconnect clears WS candle/current-minute buffers.
- Potential memory work: profile actual RSS during startup, complete 14-symbol scan, WS reconnect and sustained operation; then test reductions in unnecessary DataFrame copies and per-minute pd.concat churn. Do not lower history below 205 or weaken candle continuity/WS provenance. No leak or dominant root cause established.
- Keep news/LLM/ML research outside FadeHost; no torch/transformers/model weights or historical datasets in the 256 MB process. Keep production dependencies lean. If measured peak remains unsafe after low-risk optimizations, recommend more RAM rather than fragile garbage-collection hacks.
- PR #149 exact-head PR workflow #1275/run 47879752388 on b9297722e78ce368b83c0871c73a40754ed0c297 completed successfully. Conditional optional market-research stages were skipped; no edge/profitability inference. PR remains Draft/research-only.
- PR #141 docs exact-head workflow run 47880100197 passed on f1726b485fe087977f5a97be3cc3ce8e1a35da90; a later archive-only head fe75335c1eed36eefa485f1d5150d0dc144e144f now needs its own exact-head CI.
- Production/FadeHost unchanged at 3f5c599319b72bfce5c8c758a52d47ccaab59742. No Redeploy.


## 2026-12-07 21:38 Moscow — CI verification follow-up
- PR #141 documentation branch exact head `1526b33cf5c906f7dd42fba6d618c2b57468f136` passed exact-head PR workflow #47886003661 (completed/success). This validates the current docs head, not just the preceding commit. PR #141 remains Draft/open for review.
- PR #149 writer exact head `b9297722e78ce368b83c0871c73a40754ed0c297` exact-head PR workflow #47879752388 completed/success. Passed compile/import/safe-default checks, deterministic strategy/research tests, writer-specific regression tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day read-only spot–perpetual historical backtest. Optional EVAA audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward stages were skipped. Passing CI validates code/test integrity, not a trading edge. PR #149 remains Draft, research-only, unmerged and not deployed.
- FadeHost screenshot still reports 207/256 MB (~81%) on the deployed production SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No new memory telemetry is available; do not claim a leak or patch memory blindly. No Redeploy.
- Next technical gate: independent review of writer durability/replay/schema/export semantics; separately design a lightweight, opt-in RSS sampler for FadeHost only after confirming platform/process constraints. It must not import new dependencies, write to trading DB, or alter Strategy B decisions. First measure before optimizing.


## 2026-12-07 22:04 Moscow — code-level FadeHost memory audit
- Re-read production main.py at deployed SHA 3f5c599. Fourteen symbols × five timeframes × 300 rows × seven 64-bit columns gives about 1.18 MB raw numeric candle payload across 70 cached DataFrames (before pandas overhead). This cache alone is unlikely to explain 207 MB; not a measured RSS estimate.
- Cache returns copies, REST refresh stores a copy, and Strategy B enriches frames/intermediate Series; transient allocation peaks are possible but unmeasured. WS buffers are bounded at 300 candles/symbol and 5,000 trade IDs/symbol. Per-minute one-row DataFrame + pd.concat causes bounded copy churn, not proof of a leak.
- No memory telemetry implementation was found in main.py by code search. FadeHost dashboard 207/256 MB is a point-in-time platform reading; do not infer leak/root cause.
- Do not lower 205-row indicator minimum, shrink history, remove WS provenance or schedule gc.collect() without measurements. Next step: minimal access-controlled Linux /proc/self/status VmRSS/VmHWM diagnostic, no new dependencies, DB writes or strategy changes. Keep news/LLM/ML outside FadeHost.
- PR #149 exact-head CI #1275/run 47879752388 succeeded; PR #141 exact-head CI run 47893350364 succeeded on docs head 2d6e891. Both PRs remain open/Draft. Production/FadeHost unchanged at 3f5c599; no Redeploy.


## 2026-12-07 22:30 Moscow — PR #151 admin memory diagnostics
- Draft PR #151: https://github.com/danil0555/gold-bot/pull/151, branch `feature/admin-memory-diagnostics`, current head `bb25759c8c8483356666251a0607f107e6124c13`.
- Adds dependency-free read-only `/proc/self/status` VmRSS/VmHWM helper and admin-only Telegram `/diag_mem`, protected by existing allowlist. No DB writes/reads, network calls, new dependencies or strategy/risk/order changes. Unit tests cover normal, unavailable, malformed, missing, wrong-unit and negative values.
- Exact-head CI has not yet appeared. Keep PR Draft and do not deploy. Workflow dispatch is not available in connected GitHub tools.
- VmRSS/VmHWM are process metrics, not total container/cgroup memory; compare cautiously to FadeHost dashboard. Existing 207/256 MB reading is not proof of a leak.
- Production/FadeHost unchanged at `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy. PR #149 remains research-only Draft despite passing CI.


## Latest continuation checkpoint — 2026-12-07 23:20 Moscow
- PR #151 admin-only memory diagnostics exact head `bb25759c8c8483356666251a0607f107e6124c13` passed both push CI #47903814330 and exact-head pull_request CI #47903848048. The syntax job succeeded; optional online research/replay/backtest steps were skipped. This is code/test validation, not deployment or trading-edge evidence.
- Reviewed the PR diff: no new dependencies, DB reads/writes, exchange/network calls or strategy/risk/order changes. The helper reads `/proc/self/status` VmRSS/VmHWM; Telegram /diag_mem is restricted by existing admin allowlist and clearly labels process memory vs container memory. Five helper tests are included in CI.
- Keep PR #151 Draft; no merge/redeploy/restart now. The user asked to avoid server changes; FadeHost is 256 MB and previous dashboard reading was 207 MB. Deployment would be a separate deliberate action after user approval. Process RSS alone is not total cgroup/container memory.
- PR #141 docs exact head `683cc7ac2873809023273ce81c1ccf38188a3648` passed exact-head PR CI #47903891464. Still Draft/open; no merge.
- Production GitHub main and verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no runtime changes. Real orders remain disabled; Strategy B frozen; add-ons disabled.


## Latest continuation checkpoint — 2026-12-08 00:35 Moscow
- PR #152 validator branch current head `8be40a2e701b4d409dba2be99de47f2405b7fb80`; exact-head push CI #1298/run 47923874303 passed compile, safe-default import, 177 deterministic strategy/research tests and EVAA helper tests. PR remains Draft/research-only.
- Important test boundary: writer implementation/tests live only in PR #149, not PR #152. A temporary attempt to run the writer test file on #152 failed because the file was absent; the workflow condition was reverted and exact-head #1298 passed. Do not describe that intermediate failure as a code defect.
- Correct dependency sequence: integrate #152 into `research/market-walkforward-regimes` after review; then rebase #149 onto the updated base and rerun writer tests against the tightened validator. PR #149 current head b9297722e78ce368b83c0871c73a40754ed0c297 passed prior writer CI #1275, but not against the #152 validator yet. Both PRs stay Draft.
- PR #149 source includes exact integer schema_version checks and exact-replay verification of denormalized indexed columns; tests cover bool/float schema version and corrupted indexed columns. Storage remains application-level append-only, not forensic-proof; export JSONL+manifest is not crash-atomic as a pair.
- PR #141 documentation branch head 3d7062574f0edcb0305969541117d21412023188 passed exact-head PR CI #1293/run 47915946519. PR remains Draft/open. Earlier docs push run #1292 was cancelled on an older head and is superseded.
- PR #151 /diag_mem remains Draft; no deploy/restart. FadeHost is constrained to 256 MB and previous dashboard reading was 207 MB; process VmRSS is not total container usage.
- Production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production/runtime DB/Strategy B/risk/leverage/TP/add-on/exchange/deployment changes. Real orders off; add-ons off; no Redeploy.
- Microstructure inference still has only two qualifying UTC date clusters; keep four-date gate. No model or strategy is approved.


## Follow-up CI completion — 2026-12-08 00:35 Moscow
- PR #152 exact-head PR CI #1299/run 47923890835 passed on 8be40a2e701b4d409dba2be99de47f2405b7fb80. Deterministic validator/research tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest passed. Exact-head push CI #1298/run 47923874303 also passed. Writer tests are correctly excluded from #152 because writer source/tests belong to #149.
- PR #141 docs branch head ba883963c20c0097ffbe71035cb5b2c3c3cfb81c passed exact-head PR CI #1301/run 47924259147. All executed deterministic production regression groups passed; optional online diagnostic/replay/backtest stages skipped. PR #141 remains Draft/open.
- PR #149 remains Draft on old research base eb8bdacf0b49ef50da182ce86b80cc66cbea3c39. Its earlier writer CI #1275 passed against the prior validator only. Required sequence: integrate #152 into research/market-walkforward-regimes, then rebase #149 and rerun writer tests against the updated validator.
- No PR merged to production; no FadeHost update. Production and last verified deployed SHA remain 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders off; add-ons off; no Redeploy.
- Microstructure sample remains at two qualifying UTC dates. No capture is running. GitHub connector does not expose workflow_dispatch, so a new capture cannot be started from this session. Manual workflow is .github/workflows/microstructure-capture.yml; if the user starts a 4.5h run around 21:35 UTC on Dec 7, it may add the Dec 8 UTC date if at least 60 paired closed minutes per symbol pass coverage. This would produce at most a third distinct qualifying UTC date; another separate date is still required. Capture is read-only public market data, not production bot runtime.


## Research merge and writer rebase — 2026-12-08
- PR #152 was squash-merged only into `research/market-walkforward-regimes` as 4d3c68aac36e22a27d165eea06fa1cfc6f1507aa after exact-head push CI #1298 and PR CI #1299 passed. Production main remains unchanged.
- PR #149 writer branch rebased onto the new research base. New head 18e53dde73955149eaff6f9c215c919dfbe74d51; exact comparison: 2 commits ahead, 0 behind, only writer source and writer test files.
- PR #149 exact-head push CI #1305 passed. PR CI #1306 has passed compile/import/safe defaults, deterministic strategy/research tests, Decision Ledger v2 writer regression tests, EVAA helper tests and public BingX spot–perpetual smoke. Its 180-day spot–perpetual historical backtest was still running at this checkpoint. Keep PR Draft until full #1306 success.
- PR #141 docs branch head aae39dc7f32e1756453d76e78d01c56b66e2cf64 passed exact-head PR CI #1303; PR remains Draft.
- No production code, runtime DB, Strategy B, signal filters, risk/leverage/TP, add-ons, exchange behavior or FadeHost deployment changed. Production and last verified FadeHost SHA remain 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders off; add-ons off; no Redeploy.
- Microstructure evidence still needs more qualifying UTC dates; no capture is running. The GitHub connector cannot dispatch workflow_dispatch. Workflow file: .github/workflows/microstructure-capture.yml. A user-initiated 4.5h public-data capture may add one additional qualifying UTC date if coverage passes; it will not by itself meet the four-date threshold.


## Decision Ledger writer merged — 2026-12-08 00:59 Moscow
- PR #149 merged only into `research/market-walkforward-regimes` as 9026829e5d38cd0de5b65ded5ecceff73e6f997a after exact-head push CI #1305 and PR CI #1306/run 47924808335 passed. PR CI included writer regression tests and 180-day read-only spot–perpetual backtest. The earlier review findings (strict integer schema version; indexed-column exact replay validation) are fixed and tested.
- Research branch now contains validator hardening PR #152 and SQLite writer PR #149. Latest verified writer source blob on branch: c0080779b210dac26d7a2df37782be346c10c7be. Post-merge branch CI #1309/run 47929073238 is running; verify before declaring branch CI green.
- Writer remains research-only. Append-only triggers/hash are not forensic-grade tamper-proof; JSONL+manifest publication is not crash-atomic as a pair; consumers must require both and verify hash. No production integration, live DB, telemetry or strategy-learning connection exists yet.
- PR #141 documentation branch remains Draft; latest pre-update exact-head PR CI #1303 passed, but this new archive/context update needs fresh CI.
- Microstructure sample remains only two qualifying UTC dates (Dec 2 and Dec 7). A user-started 4.5h capture around 00:59 Moscow Dec 8 may add Dec 8 as third qualifying UTC date if coverage includes >=60 paired closed minutes per symbol. A separate qualifying Dec 9 capture will still be needed for four-date threshold. Correct UI link: https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml. duration_hours=4.5; leave default symbols unchanged. Public read-only data; does not affect FadeHost.
- Production main and last verified FadeHost deployed SHA remain 3f5c599319b72bfce5c8c758a52d47ccaab59742. No production merge/deployment, no Redeploy. Real orders off; add-ons off.


## Latest checkpoint — 2026-12-08 10:26 Moscow
- User-launched capture run #47929786318 completed successfully from main SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`. Raw artifact #16126696009; event report #16126815748. SQLite integrity ok; 7 symbols, 1,687 closed candles, 1,680 paired feature rows, 3,360 derivatives snapshots. Per symbol: 240 feature minutes total, 117 on UTC Dec 7 and 123 on Dec 8. Actual duration about 4h (not 4.5h; run input screenshot showed `4`).
- Verified independent-day coverage from runs #46935600634, #47768373323 and #47929786318: Dec 2, Dec 7, Dec 8 = 3 qualifying UTC days/symbol. Need Dec 9 as fourth day with >=60 paired closed minutes/symbol. Do not lower aggregate gate (4 days, >=60 min/day).
- Standalone event study at fixed 12 bps still insufficient independent clusters (2 clusters); no hypothesis approved. 15m OI sell-pressure SHORT mean net +2.741 bps, n=23, only 2 clusters; exploratory only.
- Aggregation workflow: `.github/workflows/microstructure-multicapture-aggregate.yml`; requires successful run IDs and strict 4-day gate. User must manually dispatch a Dec 9 UTC capture (suggest 03:00 Moscow on Dec 9, duration 2.5h minimum or default 4h), then provide run URL. GitHub connector cannot dispatch workflow_dispatch.
- PR #149 post-merge research CI #1309/run 47929073238 success; PR #141 exact-head docs CI #1311/run 47929180785 success. PR #141 and #151 remain Draft/open.
- Production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production changes/deployment, no Redeploy. Real orders off; add-ons off.


# 2026-12-08 — live database diagnostic and scan/backup review

## User-provided deployed bot diagnostic
The user ran the existing read-only Telegram command `/diag_db` on the deployed bot and supplied:

- `integrity: ok`
- `fk_violations: 0`
- `active_signals: 0`
- Counts: `market_candles=106458`, `market_health=0`, `personal_trades=0`, `settings=0`, `signal_events=760`, `signals=539`, `sqlite_sequence=2`, `subscribers=1`, `trade_events=0`, `trade_executions=0`, `trade_history=0`, `trades=0`, `user_balances=1`, `user_dialogs=0`, `user_risk_profiles=1`, `user_settings=1`, `users=1`.
- Interpretation: the deployed SQLite database passed its integrity check and reported no foreign-key violations at the diagnostic time. This is a useful baseline, not a backup-restore test, migration test, or guarantee of future integrity.
- `active_signals=0` means no active signal rows at that moment; it does not by itself indicate that the bot is stopped.
- 106,458 market candles and 539 signal rows are counts, not database file size or proof of trading performance.

## Production source review (main SHA 3f5c599319b72bfce5c8c758a52d47ccaab59742)
- `backup_and_verify_db()` checks source `PRAGMA integrity_check` but only logs a warning if it is not `ok`; it then proceeds to backup. It does not check source `PRAGMA foreign_key_check`. The user’s actual DB currently reports clean checks, so this is a defensive code weakness, not evidence of present DB corruption.
- `scan_market()` iterates the fixed `SYMBOLS` order and, when add-ons are disabled, stops B-only scanning after `MAX_SIGNALS_PER_CYCLE` persisted signals. This means the first three saved signals may be returned without comparing every symbol in the universe. This also reduces REST calls and scan duration; do not remove the cap blindly. Next step is a bounded offline/controlled comparison of scan completeness, ranking, REST request count, rate limits, duration and memory before any runtime change.
- Strategy B quality scoring is already centralized in `_strategy_b_quality_score()`; `vol_ratio` is part of the helper signature. Existing `tests/test_strategy_b_quality.py` covers live validation behavior when the volume bonus is absent. Do not repeat stale claims that the quality formula is duplicated without rechecking the current source.
- Production CI already includes Strategy B quality/REST/reversal and signal-audit atomicity regression tests. Avoid duplicate tests without a specific uncovered behavior.
- No production code, DB/schema, Strategy B thresholds, risk/leverage/SL/TP, add-ons, exchange behavior or FadeHost deployment was changed as part of this diagnostic review. Last verified deployed SHA remains 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders remain disabled; C/D/E remain disabled.

## Next safe work
1. Add isolated tests around source DB preflight behavior (integrity and FK checks) before proposing a narrowly scoped startup backup-guard change.
2. Keep any DB guard change in a separate PR, run exact-head CI and review failure behavior before deployment.
3. Study the scan cap without changing production: quantify how often early three-signal termination occurs and its cost/benefit; preserve API rate limits and the 256 MB FadeHost memory ceiling.
4. Do not ask the user to run more diagnostic commands unless a specific new read-only check is needed. User is non-technical and requires direct links and step-by-step instructions for any manual action.



## Production database backup guard merged — 2026-12-08 13:15 Moscow
- User-provided deployed /diag_db result: integrity=ok, fk_violations=0, active_signals=0; counts include 106,458 market candles, 539 signals, 760 signal events, one subscriber, one user, one risk profile and one user settings row. Point-in-time SQLite check only; not a restore drill or performance evidence.
- Reviewed production scan_market(): fixed symbol order; B-only scan stops after MAX_SIGNALS_PER_CYCLE persisted signals. This can prevent comparing every symbol; removing cap blindly risks extra BingX requests, scan latency and memory. Keep research-only until measured against rate limits, runtime and RSS.
- PR #153 (https://github.com/danil0555/gold-bot/pull/153) merged to production main as 3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8. It requires exactly one integrity_check=ok row and zero foreign_key_check violations before a migration backup is made; failure returns no backup, and existing init_db() aborts before schema changes. Added tests for FK violation rejection, non-ok integrity rejection, and clean backup content verification. Exact-head PR CI #1322/run 48028809072 and push CI #1321/run 48028805510 passed; dedicated tests passed in both.
- Production main.py current file blob SHA after merge: 29d04d8d04611b1908afee45510ddf15598226a8. No strategy, signal scoring, risk/leverage/SL/TP, add-ons, exchange behavior or order execution changes.
- IMPORTANT: GitHub production source is updated, but FadeHost has NOT been redeployed/verified. Last confirmed deployed runtime SHA remains 3f5c599319b72bfce5c8c758a52d47ccaab59742. User must perform a controlled FadeHost Redeploy to apply PR #153; preserve the existing DB file and do not reset/replace it. After deployment, verify startup and run read-only /diag_db again. Real orders remain disabled and C/D/E remain disabled.


### FadeHost deployment safety gate after PR #153
Do NOT Redeploy until checking actual FadeHost environment variables. Production main.py sets DB_PATH from env DB_PATH, default relative trading_bot_v9.db; BACKUP_DIR defaults beside DB_PATH. FadeHost App Hosting docs state deploy resets the app checkout under /data/app while only /data volume survives. The user's live DB path is unknown from repository data. User must inspect FadeHost app Settings → Environment variables; verify DB_PATH and BACKUP_DIR are both in persistent /data (not /data/app or a relative checkout path). Hide BOT_TOKEN and all secrets in screenshots. If DB_PATH is blank/relative or points inside /data/app, stop and establish safe backup/storage migration before deploy. PR #153 is merged in GitHub main but NOT yet deployed. Last verified runtime remains 3f5c599.
