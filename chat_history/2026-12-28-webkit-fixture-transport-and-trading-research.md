# WebKit fixture transport refactor and trading research — 2026-12-28

Repository: danil0555/gold-bot  
PR: #348 — https://github.com/danil0555/gold-bot/pull/348  
Branch: feature/unified-miniapp-shell-20261227  
Release state: OPEN / DRAFT; no merge or production publication.

## Mini App / WebKit diagnosis

Previous run #52184537014 failed in the mobile WebKit Mini App browser smoke at `miniapp/browser-smoke.mjs:422`. Chromium Mini App and both GOLD SCALPER browser smoke steps passed before the WebKit Mini App step. The failure reported WebKit Fetch API access-control errors for same-local-host `/__api/api/v1/ticker` and `/__api/api/v1/me/signals/active`, even though captured Playwright response events showed HTTP 200 and exact matching `Access-Control-Allow-Origin` / `Vary: Origin`; no OPTIONS preflight was observed. This did not establish a production Worker CORS defect.

## Change made

The local mock API fixture transport was moved out of Playwright `page.route(...).fulfill()` and into the same Node HTTP server that serves the Mini App. The existing fixture routing logic, payloads, CORS diagnostic capture and scenario counters were retained through a small adapter. This is a targeted test-harness change to remove Playwright interception from the local API response path; it does not change application runtime code or production Worker behavior.

- Commit: `266448e578168058577da71d36dc66da57b404b3`
- Commit URL: https://github.com/danil0555/gold-bot/commit/266448e578168058577da71d36dc66da57b404b3
- Workflow: #52185026999 — https://github.com/danil0555/gold-bot/actions/runs/52185026999
- Last checked state: IN_PROGRESS; Node setup complete, browser installation in progress, browser test steps not yet run. No PASS claimed.

## Latest workflow checkpoint

A subsequent poll of workflow #52185026999 showed:
- GOLD SCALPER Chromium smoke: SUCCESS.
- GOLD SCALPER mobile WebKit smoke: SUCCESS.
- Mini App Chromium fixture smoke: SUCCESS.
- Mini App mobile WebKit fixture smoke: IN_PROGRESS.
- Syntax, live proxy smoke, static/security validation and isolated preview steps had not started yet at this checkpoint.

Therefore the refactor has passed the previously problematic GOLD SCALPER mobile WebKit smoke and the Mini App Chromium smoke, but the key Mini App mobile WebKit step is still pending. No overall workflow PASS is claimed.

## Trading / market microstructure research

Created `research/trading-market-microstructure-learning-plan.md` with a free source map and a structured study sequence:
- CME Group Introduction to Futures (18 lessons; futures mechanics, margin, ticks, volume, open interest, price discovery).
- CME Group Things to Know Before Trading Futures (orders, exchange workflow and risk management).
- CME lesson on liquidity and immediacy (spread and liquidity).
- IBKR Campus free futures education.
- Fat Cats free Primer Course (scalping, DOM, delta/CVD, sample size/review).
- Tim Edge free order-flow lecture series.
- Volusia free footprint / volume-profile / heatmap primer.
- University of Tübingen and Peking University / Baruch College academic microstructure materials.

Important qualification: this is a source inventory and curriculum, not evidence that every course has been completed. No claim is made that any scalping method has a durable edge. Promotional claims are not treated as empirical evidence.

Engineering hypotheses recorded (not yet implemented as strategy changes):
- Keep high-coverage opportunity detection distinct from trade admission and risk controls.
- Do not label candle-derived approximations as true order flow/CVD/footprint.
- Treat DOM imbalance as a transient snapshot, not proof of executable liquidity or direction.
- Evaluate net expectancy after spread, fees, funding and slippage.
- Keep Strategy A unchanged as a control and validate candidates out-of-sample.

## BingX public market-data research finding

A first technical review of the BingX swap-market API reference identified public REST recent-trade and depth endpoints plus WebSocket trade/depth/book-ticker streams. The REST swap trades schema documents `isBuyerMaker`; the WebSocket trade schema documents `m` (buyer is maker). With correct interpretation, this makes trade-derived aggressor delta/CVD technically plausible without inferring it from candle volume. The docs also flag important caveats: preserve large trade IDs as strings, GZIP/Ping-Pong handling, WebSocket depth timestamp semantics, REST-depth/incremental-depth synchronization limits, and unreliable REST trade `limit` behavior.
- Developer portal: https://developers.bingx.com/
- REST reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
- WebSocket reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- This is documentation-level capability discovery only. No collector implementation, live schema verification or trading-rule change has been made.

## Documentation updates

- Added `research/trading-market-microstructure-learning-plan.md`.
- Updated `chat_history/INDEX.md` — commit `b53fcbb039ade6016fba265a849615f5d138f6bf`.
- Updated `planned_tasks/gold-multiasset-miniapp-integration-2026-12-27.md` — commit `b3b4488876221b23490e805c532854f9d0f0d3ea`.

## Safety and release boundaries

- PR #348 remains Draft/unmerged.
- No GitHub Pages publication, Worker deployment, D1 mutation, secret change, Telegram activation, Paper Engine activation, FadeHost/main.py change, private exchange account connection or exchange order was performed.
- Real orders remain disabled; Paper Engine remains deliberately disabled.
- Do not ask for the iPhone Telegram manual check until automated browser validation is green and a verified preview URL is available.
- Next: inspect #52185026999. If mobile WebKit still fails, read the exact job log and isolate the failing request/transport; do not weaken the test or claim success.


## Follow-up diagnostic — GOLD klines request

Workflow #52185026999 completed with FAILURE:
- GOLD SCALPER Chromium: SUCCESS.
- GOLD SCALPER mobile WebKit: SUCCESS.
- Mini App Chromium fixture smoke: SUCCESS.
- Mini App mobile WebKit fixture smoke: FAILURE on GET /__api/api/v1/gold/klines?interval=1m&limit=240, reported as Fetch API access-control checks.
- Ticker and personal-signals fixture requests showed HTTP 200 and matching Access-Control-Allow-Origin / Vary: Origin headers. The diagnostic capture at that time only recorded those two endpoint families, so the failing GOLD response headers were not yet visible. No failed request or OPTIONS preflight was recorded. Remaining workflow steps were skipped.

Added full response status/header capture for every local /__api/* response in miniapp/browser-smoke.mjs (no app runtime or production Worker change).
- Commit: dfca1c25e7d37db1b5da230ccb8f214db7acc30a
- PR: https://github.com/danil0555/gold-bot/pull/348
- Exact-head browser validation #52185469556: IN_PROGRESS at checkpoint, installing browser dependencies.
- API validation #52185469551: QUEUED.
- Isolated static preview #52185469686: QUEUED; production publication remains not authorized.

Do not infer production CORS failure from this local fixture issue. Next: inspect all-response diagnostics from the new WebKit run, isolate the GOLD klines response, then rerun the complete workflow. Do not relax or skip the failing assertion.


## Final validation checkpoint — 2026-12-28

### Exact PR-head browser/preview validation
Workflow #52185469556: https://github.com/danil0555/gold-bot/actions/runs/52185469556
- Job `161372622554` completed `success`.
- Successful steps: install Chromium/WebKit; GOLD SCALPER multi-market browser smoke in Chromium and mobile WebKit; Mini App fixture smoke in Chromium and mobile WebKit; frontend and Worker JavaScript syntax; static assets/API contract/security boundaries; isolated Render preview build and API shutdown checks.
- The isolated preview build asserts that market API origins and collector API origins are removed, the `worker` and `gold-collector` directories are absent, and the preview reports its API as disabled. It only checks Telegram `initData` presence as a boolean; this is not Telegram identity/authentication verification.
- The `Live smoke test of deployed read-only market proxy` step was `skipped`. Therefore this run does not establish current public Worker health or live upstream connectivity.

### Companion workflows
- Worker/API validation #52185469551: https://github.com/danil0555/gold-bot/actions/runs/52185469551 — job `161372622831` SUCCESS; JavaScript syntax and read-only Worker tests passed.
- Static preview build #52185469686: https://github.com/danil0555/gold-bot/actions/runs/52185469686 — build job `161372623775` SUCCESS; publish job `161372831110` SKIPPED.
- Artifact `github-pages`: ID `18005847146`, size 123,419 bytes, SHA-256 `7975a14d99413595ba783068f61bd0edc1fccc1fc3b6f45853605fb8f20f24e0`; source head `dfca1c25e7d37db1b5da230ccb8f214db7acc30a`, branch `feature/unified-miniapp-shell-20261227`. This is a build archive only, not a deployed preview URL.

### What this proves / does not prove
- The previous Mini App mobile WebKit fixture failure is now cleared on the exact PR head with the existing assertions intact; no test was weakened or skipped to obtain the browser pass.
- The diagnostics change in `miniapp/browser-smoke.mjs` remains at commit `dfca1c25e7d37db1b5da230ccb8f214db7acc30a`.
- Still unverified: current public Worker health (the live step was skipped), actual Telegram iPhone WebView behavior, Telegram initData server-side validation in a real user session, account-specific Personal Signals access, GOLD collector persistence/Telegram delivery, and any real deployed paper-ledger operation.
- No production Pages publication, Worker deployment, D1 mutation, secrets change, Telegram activation, Paper Engine activation, FadeHost/main.py change, private exchange account API or exchange order was performed. PR #348 remains Draft/open/unmerged.

### Next work
1. Run a separate read-only live health/contract smoke against the already-deployed public Worker; do not deploy it.
2. Obtain a verified isolated preview URL. The `github-pages` artifact must not be presented as a URL; do not direct the user to the old production Pages URL for the unpublished shell.
3. Only after a working preview URL exists, ask for one concrete iPhone Telegram WebView check with exact steps.
4. Continue the trading microstructure curriculum and perform a read-only public BingX trade-stream schema/continuity audit before any Delta/CVD implementation. No strategy threshold or live-trading behavior change.


## Trading curriculum progress — CME liquidity and immediacy

Completed one focused study module (not the whole course): CME Group's `Liquidity and Immediacy` lesson and `How Traders Measure Liquidity` article.
- Sources: https://www.cmegroup.com/education/courses/trading-and-analysis/liquidity-and-immediacy and https://www.cmegroup.com/education/articles-and-reports/how-traders-measure-liquidity
- Technical conclusion: liquidity must be evaluated using spread, displayed depth/size and actual trade frequency together. Narrow spread alone does not guarantee executable size; displayed depth is not a fill guarantee; candle volume is not order flow.
- Mini App requirements recorded: separate bid/ask/spread/quote-age/top size; separate resting depth from executed volume; use executable-side pricing (LONG Ask entry/Bid exit, SHORT Bid entry/Ask exit); account for fees/slippage; monitor spread/depth deterioration around impulse events without suppressing the high-coverage opportunity detector.
- Research plan updated at commit `d414cb72f40701bed521519838a8b95791d12d5d`; index updated at `51b528eb47d15cc8363dadba111b700bf7cbfcf8`.
- No code, strategy threshold, Strategy A/B logic, paper execution or live-trading setting changed. Course completion is partial; no profitability/edge claim.


## BingX public order-flow schema re-audit — 2026-12-28

Reviewed current BingX developer portal/changelog and current maintained REST + WebSocket market-data references. The portal changelog includes updates dated 2026-12-25, so the prior preliminary schema notes were rechecked rather than assumed current.

### Confirmed current fields and semantics
- WS `{symbol}@trade` messages can contain an array; process every item. Each item documents `t` (string trade ID, **not** timestamp), `T` (trade timestamp ms), `s`, `p`, `q`, `m` (buyer-is-market-maker).
- `m=true`: buyer maker, therefore seller taker / sell-initiated. `m=false`: buyer taker / buy-initiated. A research signed base-volume delta could be `-q` / `+q` respectively, but only after validating samples against price response and trade semantics.
- REST `/openApi/swap/v2/quote/trades` documents `fillId` string, `price`, `qty`, `quoteQty`, `time`/`ts`, `isBuyerMaker`. Do not assume REST `fillId` and WS `t` are interchangeable across streams.
- WS frames are GZIP compressed; respond to Ping with Pong. Do not numeric-convert WS `t`.

### Depth protocol clarification
- Current USDT-M `@incrDepth` documentation specifies waiting for a real `action=all` snapshot on the active subscription connection before initializing. A subscription acknowledgement or `action=update` is insufficient.
- Apply `action=update` in reception order. Quantities are absolute replacement quantities; zero deletes a price level.
- Require consecutive `lastUpdateId` while the stream remains healthy. On gap, rollback, dropped/unparseable messages or reconnect, invalidate the local book; rebuild only after a new `action=all` on the new active connection.
- The docs state no checksum/previous-update range is supplied, so sequence continuity is evidence but not checksum-level proof. REST `/depth` has no matching sequence baseline and must not be stitched to incremental updates.
- Limited-depth `@depthN@interval` uses a top-level `ts` assigned at message construction, not matching-engine/source-book event time. It cannot alone prove source-book age.

### Engineering conclusion
The public API is sufficient to prototype an empirical trade-delta/CVD research collector and a stream-native local-book experiment, but it does not mean either is already running. The current Mini App Worker remains a REST proxy and does not subscribe to these WebSocket channels. Its ticker/depth/OHLCV output must not be labelled order flow. Any collector remains a separate read-only component and must pass decompression, heartbeat, string-ID, side-semantics, duplicate/gap/reconnect, timestamp and depth invalidation tests before signal integration.

### Repo updates and validation status
- Research plan updated: `b327f42c269be1c4ed81b0680c8b480f7aeb8aca`.
- Worker README updated with explicit data-boundary statement: `999ad43547d128c7b568cae675fe908c67285c85`.
- Index updated: `ee508b9853afdd495356bfd34454a9a3d542f094`.
- PR #348 latest head at this checkpoint: `999ad43547d128c7b568cae675fe908c67285c85`, still Draft/open/unmerged. The GitHub workflow lookup returned no run for this documentation push; no new CI result is claimed.
- Live Worker endpoint was not verifiable from the available web fetch (tool could not access the workers.dev root) and no workflow live smoke was run. Public Worker health remains unverified in this turn.
- No production deployment, Pages publication, secrets/DB changes, Telegram activation, Paper Engine activation, strategy/threshold change, private account API, or exchange order occurred.


## Follow-up — Worker source and test audit (2026-12-28)

### Source inspection
Reviewed `miniapp/worker/src/index.js`, `miniapp/worker/test.mjs`, `miniapp/worker/README.md` and `.github/workflows/miniapp-validation.yml` at PR #348 branch head `23d2ea7fa7b9457c7ca88d9bd39b7c154587c09e`.

- Worker market-data routes are REST-only (ticker, klines, depth, plus fixed GOLD contract/schedule/quote endpoints). There is no WebSocket subscription or trade tape ingestion in this Worker.
- A separate personal-signals relay uses a fixed HTTPS upstream, strict path allowlist, manual redirect handling, forwards only the explicit auth headers and sets `no-store, private`. This is a relay boundary, not proof that the upstream validates Telegram initData correctly.
- Unit-test source covers fixed GOLD contract and trading-schedule checks, quote freshness, exchange depth timestamp validation, rate-limit cooldown, CORS/origin restrictions, symbol/interval/limit validation, and personal-signal relay behavior. These tests were inspected, not newly executed in this session. The last independently recorded successful Worker/API workflow remains #52185469551.
- The Worker must not be described as a Delta/CVD collector or synchronized incremental order book. REST depth snapshots have no stream sequence baseline.

### Live smoke trigger limitation
- `.github/workflows/miniapp-validation.yml` runs the live deployed proxy smoke only when `github.event_name == 'push'`; pull-request runs skip it.
- The available GitHub integration in this session supports reading workflow runs/jobs and repository file updates, but no workflow-dispatch action was exposed. Documentation commits did not produce a confirmed Actions run during this session.
- Therefore current live Worker health and active Cloudflare version remain unverified. A failed web fetch of the Worker root is not evidence that the Worker is down.
- Corrected README wording so version `e05dd88c-3a9f-424f-87f1-c1331b583e8f` is explicitly the last recorded deployment, not asserted as the currently active version. Commit: `f704e287a091c6757b2d63bdb7b3f5b8dc80f725`.

### Repository checkpoint
- Task plan update: `dc1409b7c188f51552e0aa9ae4aaac67babc303f`.
- PR #348 remains OPEN / DRAFT / unmerged; no new CI result is claimed for these documentation-only commits.
- No Pages publication, Worker deployment, D1 mutation, secrets change, Telegram activation, Paper Engine activation, FadeHost/main.py change, private exchange account API or order action.
- Next: obtain a legitimate push-triggered read-only live smoke; locate a verified isolated preview URL before requesting iPhone Telegram WebView verification; continue public WebSocket sample-audit design without implementing or integrating unvalidated Delta/CVD.


## Follow-up — live-smoke coverage review (2026-12-28)

Inspected the complete `.github/workflows/miniapp-validation.yml` live-smoke block and current Worker route implementation.

- Existing push-only live smoke checks the 14-symbol ticker, BTC depth and 15m candles, SOL/SUI/ETH depth and M1, plus SOL M5/M15/H1. It does not exercise any GOLD-specific route.
- Worker unit tests include deterministic coverage for fixed GOLD contract metadata, GOLD klines, GOLD depth timestamp, executable quote freshness and schedule gating. These tests do not establish live BingX availability for GOLD.
- Therefore a future successful crypto-only live smoke must not be reported as proof of GOLD SCALPER endpoint health. The missing live checks are `/api/v1/gold/contract` and `/api/v1/gold/klines`; schedule can be checked for a valid status, while quote should be treated as conditional because the market may be closed or paused.
- Frontend source confirms generic crypto depth snapshots are rejected if timestamp is invalid, more than 5 seconds in the future, or older than 10 seconds. On failure it clears displayed levels, spread, totals, bias and snapshot history. This is a client-side acceptance rule; the generic Worker depth route validates presence of an exchange timestamp but does not itself enforce the 10-second freshness budget.
- No code or workflow changes were made in this review; this is a documented coverage gap, not a confirmed runtime defect.
- Next: extend push-only live smoke for GOLD contract + klines, with session-aware handling for quote; obtain a real push-triggered run. Current GitHub integration has no workflow-dispatch action, and no new Actions result is claimed.
- PR #348 remains Draft/open/unmerged. No Pages publication, Worker deployment, D1/secrets mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change, private account API or exchange order.


## Follow-up — exact current PR-head validation and lifecycle audit (2026-12-28)

### Exact-head Actions
- PR #348 HEAD at validation: `bc3ed94cf1ad28ffdf93a57cf36cd0aca3d06649` (this HEAD's commit is documentation-only; application code was unchanged from the previously tested source).
- Mini App prototype validation #52187563573: SUCCESS — GOLD Chromium + mobile WebKit; unified Mini App Chromium + mobile WebKit; JavaScript syntax; static assets/API/security assertions; isolated Render preview build and API shutdown checks. The live generic proxy smoke step was SKIPPED because this was a pull_request event.
- Read-only Worker/API validation #52187563539: SUCCESS — Worker JavaScript syntax and read-only Worker unit tests.
- Static preview workflow #52187563564: build SUCCESS, publish SKIPPED. Artifact `github-pages` ID `18006213520`, 123,414 bytes, SHA-256 `6942ac19be31650f4b5a9943710426918816b57f839c2fc22263e582984f76ed`. It is an artifact, not a hosted preview URL.
- Importantly, the static preview build's live verification step did call the configured production GOLD public Worker with the exact Pages Origin. It verified active contract `NCCOGOLD2USD-USDT` and 60 fresh M1 bars (at least 55 required; observed timestamp <=120 seconds old). Logs: job `161379456194`, outputs `Verified active GOLD contract: NCCOGOLD2USD-USDT` and `Verified GOLD M1 history: 60 bars`. This is a successful live check of GOLD contract + M1 klines on the public Worker, not a full check of crypto ticker/depth, GOLD quote/schedule/depth, or every route.

### Targeted lifecycle / navigation review
- Re-read `miniapp/app.js` on this branch. Hidden-page guards are present in ticker refresh, order book, market context, Learning, Control readiness and personal-signal notification polling; resume refresh is wired to `visibilitychange` and `pageshow`.
- Telegram WebApp `ready()` and `expand()` are called on startup. No explicit `Telegram.WebApp.viewportChanged`, `window.visualViewport`, `hashchange` or `popstate` listeners were found. Tab navigation is in-memory; initial `?tab=` / `?market=` query parameters are parsed on page load. No concrete defect is established from source inspection alone; validate viewport resizing, keyboard/safe-area behavior, Back navigation and deep links in the real iPhone Telegram client before adding lifecycle handlers.
- `loadLearningData()`, `loadExecutionReadiness()` and `pollSignalNotifications()` each enforce visible-page guards internally, so their periodic timers do not by themselves establish hidden-page network activity.

### Current release / verification boundary
- PR #348 remains OPEN / DRAFT / unmerged; no production Pages publication or Worker deployment.
- Live GOLD contract + M1 candles are now verified at the Worker for this build checkpoint. Generic live crypto proxy smoke remains unverified by #52187563573 because its live step was skipped. Actual iPhone Telegram WebView, account-specific Personal Signals auth, GOLD collector forecast persistence/Telegram delivery and virtual ledger operation remain unverified; Paper Engine stays disabled.
- No code, trading logic, Strategy A/B, risk parameters, D1, secrets, Telegram opt-in, FadeHost/main.py, private account API or exchange order changed.

### Next
1. Keep PR #348 Draft and unmerged. Continue the user-facing empty/error-state review across Signals, Analytics/Flow, More/Settings and all markets.
2. Obtain an authorized push-triggered generic live proxy smoke (the available GitHub integration exposes no workflow-dispatch action); do not infer crypto endpoint health from the GOLD-only live check.
3. Locate a verified isolated user-accessible preview URL. The artifact above and isolated Render build are not URLs; do not send the user to the old production Pages build for this draft shell.
4. Only after a real preview URL exists, request one concrete iPhone Telegram WebView check.


## Follow-up — latest push-triggered checkpoint and WebKit fixture recurrence (2026-12-28)

- PR #348 current HEAD remains `8703aac28fa8d0b32f1883818ea9d9abedd2b3c5`; PR is OPEN / DRAFT / unmerged. Latest GitHub PR metadata now reports `mergeable=true` (the prior checkpoint's `mergeable=false` was transient/stale and must not be repeated as current status).
- Push-triggered Mini App validation #52187847960: FAILURE in mobile WebKit fixture step (job `161380321057`). GOLD Chromium + mobile WebKit and Mini App Chromium passed. Failure is the recurring local fixture fetch access-control error during `refreshAfterResume` ticker request. The captured response for that ticker request was HTTP 200 with `Access-Control-Allow-Origin: http://127.0.0.1:36823` and `Vary: Origin`; no failed request and no OPTIONS preflight were recorded. This is a local Playwright/WebKit fixture transport/race symptom, not evidence of a deployed Worker CORS defect. Subsequent syntax/live proxy/static/security/isolated preview steps were skipped due to fail-fast ordering.
- Read-only Worker/API run #52187847875: SUCCESS (syntax + Worker tests).
- Static GOLD preview build #52187847894: SUCCESS; publish job SKIPPED. It repeated the live public GOLD check successfully: active contract `NCCOGOLD2USD-USDT`, 60 fresh M1 bars. This is GOLD contract/M1 only; no broad crypto ticker/depth smoke.
- Reviewed lifecycle code: `refreshAfterResume()` is bound to both `visibilitychange` and `pageshow`; it coalesces resume events within five seconds, refreshes the active public panel, and polls personal signals only when the Journal is not actively displaying the active-signal list. The recurring WebKit failure stack points to this resume refresh path. Do not mask the error or weaken browser checks; isolate whether the fixture server / WebKit fetch transport or duplicate lifecycle event is responsible.
- No production change, Worker deployment, merge or Pages publication. No trading logic, account APIs, real orders, Paper Engine, D1, secrets, Telegram opt-in or main.py changes.

### Next
1. Fix the fixture transport/race deterministically and add a focused regression; preserve strict console/page-error checks.
2. Re-run exact-head Mini App validation until Chromium and mobile WebKit both pass; only then should downstream live proxy/static/security/build steps run.
3. Obtain full push-triggered live crypto proxy smoke (ticker, klines, depth) separately from the already passing GOLD-only live check.
4. Keep PR #348 Draft/unmerged and find a genuine isolated user-accessible preview URL before asking for iPhone testing.


## Follow-up — same-origin fixture transport correction (2026-12-28)

- Updated `miniapp/browser-smoke.mjs` in commit `0da6175d202c35a0b79816e9e18bc7440786d74b` (https://github.com/danil0555/gold-bot/commit/0da6175d202c35a0b79816e9e18bc7440786d74b).
- The local Node HTTP fixture adapter now maps Playwright `contentType` into an actual `Content-Type` header, buffers the response body and supplies explicit `Content-Length` for body-bearing responses. The local API is same-origin with the test page, so its mock responses no longer advertise CORS headers; assertions now require every local API request to remain same-origin and fail if an OPTIONS preflight appears. The separately intercepted GOLD SCALPER relay retains its CORS headers because it is cross-origin.
- This is a targeted fixture-transport hypothesis based on the prior WebKit trace (HTTP 200 + matching ACAO/Vary, no requestfailed or OPTIONS) and the adapter's omission of `contentType`/explicit body length. It is **not yet a confirmed root cause** until mobile WebKit passes on this exact commit.
- Exact-head Actions started: Mini App push run #52188326736 and PR run #52188329832; both were still installing Chromium/WebKit at the latest observation. Read-only Worker/API run #52188329918 SUCCESS. Static GOLD build #52188329828 SUCCESS, publish SKIPPED; its live check verified active contract `NCCOGOLD2USD-USDT` and fresh M1 data. These checks do not prove generic crypto ticker/depth health or a hosted preview URL.
- PR #348 remains OPEN / DRAFT / unmerged; latest metadata reports mergeable=true. No production Pages publish, Worker deployment, D1/secrets mutation, Paper Engine activation, FadeHost/main.py change, private account API, real order or trading-strategy change.
- Next: wait for both browser runs and inspect the mobile WebKit step. If it passes, continue broad live crypto proxy coverage and the isolated preview URL gate; if it fails, use the new same-origin/no-preflight diagnostics and response framing to isolate the transport rather than weakening checks.

## Follow-up — WebKit correction confirmed on exact PR HEAD (2026-12-28)

- Exact PR HEAD 91adec37f1fecbb84546f18af366b2f3a0b22104; PR #348 remains OPEN / DRAFT / unmerged, mergeable=true.
- Mini App prototype validation #52188458147 completed SUCCESS; job 161382279896. Both Mini App Chromium and mobile WebKit passed, as did GOLD SCALPER Chromium/mobile WebKit, frontend/Worker JavaScript syntax, static assets/API contract/security-boundary checks, and isolated Render preview build/API shutdown verification.
- This confirms the same-origin local fixture transport correction from code commit 0da6175d202c35a0b79816e9e18bc7440786d74b removes the previously recurring WebKit refreshAfterResume fetch error in this CI scenario. It does not prove a single underlying browser/network root cause, nor test the production Worker from WebKit.
- The PR-triggered live deployed proxy smoke was SKIPPED by workflow design (push-only). No fresh broad live crypto ticker/klines/depth check is claimed.
- Worker/API validation #52188458115 SUCCESS. Static GOLD build #52188457993 SUCCESS / publish SKIPPED; artifact github-pages ID 18005564850, 123,419 bytes. It is an artifact, not a hosted preview URL. Do not infer every GOLD route or generic crypto route health from this artifact/build.
- Isolated Render preview build and API shutdown assertions passed: preview API origins are removed and preview API is disabled. This is a build/test result, not a hosted Render URL.
- No production Pages publish, Worker deployment, D1/secrets mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change, private account API, real order or trading-strategy change.
- Next: find a verifiable isolated user-accessible preview URL; obtain an authorized push-triggered broad live proxy smoke (the available GitHub integration has no workflow-dispatch action); then verify real iPhone Telegram WebView/initData. Keep PR Draft/unmerged.
- Read-only Render account inventory check: the selected workspace returned no services, including preview services. Therefore there is no existing Render-hosted preview URL to reuse; no service was created or deployed.

## Exact current PR-head validation — 2026-12-28 late checkpoint

- Current PR head: `6231c9d7230a7ee2edff5c3e1e7f25ef9d8ab31d`.
- PR #348 metadata recheck: OPEN, DRAFT, merged=false, mergeable=true. Base `research/telegram-mini-app` at `c71532e65d90e8576f1a0d2daffea97daf744043`; compare reports ahead_by=282, behind_by=0, status=ahead. The previously observed mergeable=false was transient; no conflict is currently reported.
- Exact-head PR validation #52188815828: SUCCESS (job `161383418668`). GOLD SCALPER Chromium/mobile WebKit, Mini App Chromium/mobile WebKit, JS syntax/unit tests, static assets/API/security-boundary checks, and isolated Render preview/API-shutdown assertions all passed.
- The workflow's deployed live-proxy smoke step was SKIPPED because this was a pull_request event; the workflow condition is `github.event_name == 'push'`. The workflow also has path filters, so documentation-only pushes do not trigger this validation workflow. No workflow_dispatch entry exists in this validation workflow.
- Attempted direct read-only endpoint probing from the available container runtime, but outbound DNS resolution failed (`Temporary failure in name resolution`) for workers.dev. This is an environment limitation, not evidence that the Worker is down. No live endpoint result is claimed.
- The currently configured live smoke covers 14-symbol crypto ticker, BTC depth/M15, SOL/SUI/ETH depth/M1, and SOL M5/M15/H1. It does not cover GOLD routes. Worker source confirms GOLD endpoints: contract, schedule, quote, depth, and klines for fixed symbol `NCCOGOLD2USD-USDT`; live quote is schedule-dependent and must not be used as an always-open health assertion.
- Current PR remains Draft/open/unmerged. No Pages publication, Worker deployment, Render service creation/deployment, D1 mutation, secrets change, Telegram activation, Paper Engine activation, FadeHost/main.py change, private account API, or exchange order occurred.
- Next: find a legitimate, already-authorized way to run a read-only live smoke (ideally a narrowly scoped manual validation workflow, but do not modify workflows or push code solely to force it without user approval); separately extend coverage to GOLD contract/klines/depth and conditional schedule/quote. Continue locating an isolated preview URL without publishing production Pages or creating Render services.


## Final PR-head browser validation — 2026-12-28 (late checkpoint)

- Exact PR HEAD: `9553df815f9878f393a4c9e06dc1b76bb88d8ebb`.
- Browser workflow #52189056418 completed SUCCESS (job `161384176840`). Chromium and mobile WebKit passed for both GOLD SCALPER multi-market smoke and Mini App isolated-fixture smoke. JavaScript syntax, static assets/API contract/security boundaries, and isolated Render preview/API shutdown checks also passed.
- The deployed read-only market proxy live-smoke step completed as SKIPPED because this was a pull-request event and the workflow gates that step to push events. No live Worker health claim is made.
- Companion read-only API validation #52189056408 SUCCESS; GOLD static preview build #52189056437 SUCCESS. No Pages publish job was run and no hosted preview URL was produced.
- PR #348 remains OPEN / DRAFT / unmerged; latest head `9553df815f9878f393a4c9e06dc1b76bb88d8ebb`; mergeable=true at this poll. Compare against `research/telegram-mini-app`: 286 ahead / 0 behind, merge base `c71532e65d90e8576f1a0d2daffea97daf744043`.
- Still open: real public Worker/GOLD route live smoke, verified isolated preview URL, Telegram iPhone WebView/initData end-to-end verification. No production Pages publication, Worker deployment, D1/secrets mutation, Render service creation, Telegram activation, Paper Engine activation, FadeHost/main.py change, private exchange account API or exchange order.


## Correction — separate live GOLD smoke passed on PR event

A final audit of `.github/workflows/gold-scalper-static-pages.yml` revealed a separate live-data check that is independent of the push-only generic proxy smoke in `miniapp-validation.yml`:
- GOLD static preview build #52189056437, job `161384216590`, step `Verify live GOLD contract and fresh M1 data` completed SUCCESS on the PR event.
- Job logs confirm a real HTTPS request to the deployed public Worker with `Origin: https://danil0555.github.io`, followed by validation of active fixed contract `NCCOGOLD2USD-USDT` and 60 fresh M1 candles. Log output: “Verified active GOLD contract: NCCOGOLD2USD-USDT” and “Verified GOLD M1 history: 60 bars”.
- This is valid live evidence for the GOLD contract and M1 klines routes at the time of that run. It corrects the earlier broad statement that no live GOLD route had been tested.
- Scope remains limited: this job does not live-test GOLD schedule, depth or quote, and does not assert the returned CORS headers. The generic multi-market live smoke step in #52189056418 remains SKIPPED. Do not generalize this result to complete Worker health or Telegram WebView/auth.
- The build artifact was uploaded; the publish job was SKIPPED. No hosted preview URL was produced and no production publication occurred.


## Exact-head validation after explicit fixture CORS headers — 2026-12-28 late

- PR HEAD: `7669b671197cea7fa5717a84d647e678b6100d0e`; PR #348 remains OPEN / DRAFT / unmerged, mergeable=true. Base `c71532e65d90e8576f1a0d2daffea97daf744043`; compare: 293 ahead / 0 behind.
- Browser workflow #52189656949 completed SUCCESS (job `161386115034`). GOLD SCALPER multi-market smoke passed Chromium and mobile WebKit; Mini App fixture smoke passed Chromium and mobile WebKit; frontend/Worker syntax, static assets/API contract/security checks and isolated Render preview/API shutdown checks passed. This confirms the CORS fixture correction on this run; no assertions were disabled.
- The generic live smoke of the deployed read-only market proxy was SKIPPED because this was a PR event and that step is push-only. It does not establish broad live Worker health. Separate GOLD static build #52189656956 completed SUCCESS: live public request verified fixed contract `NCCOGOLD2USD-USDT` and fresh M1 data; static artifact uploaded, publish job SKIPPED. Scope remains contract + M1 only, not schedule/depth/quote or all proxy routes.
- Read-only API validation #52189656961 SUCCESS. The Cloudflare GitHub App check for `gold-scalper-shadow-collector` reported FAILURE on this same SHA; the available check result exposed only the build ID and service name, not a diagnostic log. Treat collector build health as unresolved; do not infer a runtime outage or successful deployment. No Worker deployment was initiated by this work.
- A second exact-head browser workflow #52189653419 was still running at the documentation checkpoint; its GOLD Chromium/WebKit and Mini App Chromium steps passed, Mini App mobile WebKit was in progress. Do not claim its overall result until terminal.
- No Pages publication, Worker deployment, D1 mutation, secrets change, Render service creation/deployment, Telegram activation, Paper Engine activation, FadeHost/main.py change, private exchange account API or exchange order occurred. PR remains Draft and unpublished.
- Next: reconcile workflow #52189653419; diagnose the Cloudflare collector build through its own build logs/dashboard if accessible; expand live GOLD coverage to schedule/depth and schedule-aware quote without deploying; continue searching for a verified isolated preview URL and defer iPhone Telegram WebView verification until one exists.


## Repeat-run flake after one successful exact-head browser pass — 2026-12-28

A second workflow on the same product code/test SHA completed with FAILURE, so the earlier pass must not be interpreted as a stable fix:
- Workflow #52189653419, job 161386103565: GOLD SCALPER Chromium and mobile WebKit SUCCESS; Mini App Chromium SUCCESS; Mini App mobile WebKit FAILURE. Later syntax/live-smoke/static-security/isolated-preview steps were skipped after the failure.
- Exact failure again occurs in refreshAfterResume() during ticker and personal-signals fetches. The browser reports WebKit “due to access control checks”, but diagnostics show failedRequests=[], corsPreflights=[], and captured responses are HTTP 200 with matching Access-Control-Allow-Origin: http://127.0.0.1:<port>, allowed GET/OPTIONS, allowed Accept/Content-Type and Vary: Origin. The requests are same-origin with the logged page origin. This conflicts with a normal CORS rejection and points to an intermittent WebKit/local-fixture transport or browser-state issue that is not yet isolated; do not claim a definitive root cause.
- On the same commit, workflow #52189656949 passed all four browser scenarios and all remaining validation steps. The contradictory outcomes demonstrate nondeterminism. Do not remove the refreshAfterResume behavior, skip the WebKit test, or weaken CORS assertions to manufacture a green result.
- Current investigation focus: local HTTP fixture adapter and event timing around page startup/foreground refresh; distinguish server-side response completion from WebKit Fetch acceptance. Preserve both run IDs and raw failure evidence.
- Documentation-only commits recorded this checkpoint; latest branch head moved to 48daca389d7027124e2f0ddbc9c5e827a2c8a2ae. PR #348 remains OPEN/DRAFT/unmerged. The API and static build checks on product SHA remain as previously recorded; no deployment/publication occurred.


## 2026-12-28 follow-up — exact failure narrowed, root cause still unproven

- Re-read the complete failing WebKit job log (job 161386103565) and the successful exact-head job log (161386115034). The failing stack is specifically `getJson → loadLiveMarket → refreshAfterResume` for `/api/v1/ticker`, plus `pollSignalNotifications → refreshAfterResume` for `/api/v1/me/signals/active`. WebKit reports “due to access control checks”.
- The failing run records page origin `http://127.0.0.1:46811`; both rejected URLs use that exact same origin and `/__api` path. Captured responses are 200 with `Access-Control-Allow-Origin: http://127.0.0.1:46811`, allowed methods/headers and `Vary: Origin`; `failedRequests=[]`, `corsPreflights=[]`. Thus this is not evidence of a missing ACAO header or an actual cross-origin request. The browser's diagnostic label alone is insufficient to identify the cause.
- The successful run on the same product SHA also completed the mobile WebKit scenario and subsequent syntax/static/security/isolated-preview checks. The success/failure pair confirms run-to-run nondeterminism, not a stable fixture correction.
- Current source review: the local Node server adapts Playwright-style `fulfill` calls into `http.ServerResponse.writeHead/end`; `refreshAfterResume` calls ticker and signal polling synchronously when foreground events fire. No proven defect in either path has yet been isolated. Do not change product lifecycle behavior or CORS policy based on current evidence.
- GitHub check record for Cloudflare Workers Build exposes the exact dashboard URL but no build log/diagnostic output. The check is `Workers Builds: gold-scalper-shadow-collector`, failure, build `6f5f6ac7-9296-4235-aee0-c06457a5d2e9`. Available dashboard deep link: https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/services/view/gold-scalper-shadow-collector/production/builds/6f5f6ac7-9296-4235-aee0-c06457a5d2e9 . No deployment was initiated; build/runtime state remains unresolved.
- PR #348 still OPEN/DRAFT/unmerged; current head before this documentation addendum was `70958334d8863998a03c5f91ec9cc3039ed1aa38`. No product code change, publish, Worker deployment, D1 mutation, secrets change, or trading action.


## 2026-12-28 — second diagnostic run progress

- Added diagnostic-only instrumentation in `miniapp/browser-smoke.mjs`, commit `d16dc019434f35665b5fdd7fa6efcf272ad65ab8`: per-request IDs, request headers, response `finish/close/error`, fulfill status/body byte count/Content-Length/ACAO, browser `requestfinished`, and `fromServiceWorker` in captured response metadata. If Mini App WebKit fails, the thrown diagnostic includes the fixture event timeline. No app lifecycle or test assertions were weakened.
- Two independent PR validation runs started on this exact SHA: run `52190333501` / job `161388297557` and run `52190338837` / job `161388313699`. At latest inspection, both had passed browser installation and GOLD SCALPER Chromium + mobile WebKit; the second run also passed Mini App Chromium and was executing Mini App mobile WebKit. Neither run had yet reported a terminal result, so diagnostic outcome is pending.
- Build artifact check for this SHA succeeded; Pages publish was skipped. Cloudflare Workers Build for `gold-scalper-shadow-collector` failed again, build ID `84325fe3-7513-427c-bc02-244d98da3525`; GitHub check exposes no failure logs. This remains unresolved and does not prove runtime outage. No redeployment.
- PR #348 remains OPEN/DRAFT/unmerged, HEAD `d16dc019434f35665b5fdd7fa6efcf272ad65ab8`, mergeable=true at latest check. No product UI/business logic change, production publication, Worker deployment, D1 mutation, secrets change, or trading action.


## 2026-12-28 — diagnostic run outcomes and log-size correction

- Run `52190333501` / job `161388297557` on diagnostic SHA `d16dc019434f35665b5fdd7fa6efcf272ad65ab8` completed SUCCESS. It passed Mini App mobile WebKit and all subsequent syntax, live read-only market proxy smoke, static/API/security, and isolated Render preview/API shutdown steps.
- Independent run `52190338837` / job `161388313699` on the same SHA completed FAILURE only at Mini App mobile WebKit. GOLD SCALPER Chromium/mobile WebKit and Mini App Chromium passed. The same ticker and personal-signals Fetch access-control errors recurred; responses still show HTTP 200, exact same-origin ACAO, `fromServiceWorker=false`, and no `requestfailed`/preflight.
- The first lifecycle telemetry attempt appended the entire `fixtureHttpEvents` and `corsResponses` arrays to one error line; GitHub log output truncated that line before the new event timeline. This is a logging-volume issue, not a new product finding.
- Corrected diagnostic output in commit `a44d39a7694e2a518e2a9c04fb9164c38fbb542f`: restricts response details and lifecycle events to the two failing API paths and bounds the event count. This should make the Node response `finish/close/error` timeline visible in GitHub logs.
- Cloudflare collector check for diagnostic SHA `d16dc019...` failed again (build `84325fe3-7513-427c-bc02-244d98da3525`); no logs exposed by GitHub. Not evidence of runtime outage. No redeployment.
- Current PR HEAD has since advanced through documentation-only commits to `85627f0aa47aab75de41e806b24532f9cb585f1e`; latest code-only diagnostic correction is `a44d39a...`. PR remains OPEN/DRAFT/unmerged. Pages publish skipped; no production deployment, D1/secrets mutation, or trading action.


## 2026-12-28 — bounded telemetry findings and correlation fix

- On SHA `a44d39a7694e2a518e2a9c04fb9164c38fbb542f`, run #52190546194 completed SUCCESS including Mini App mobile WebKit, live read-only market proxy smoke, static/API/security checks, and isolated Render preview/API shutdown. Independent run #52190549559 failed only at Mini App mobile WebKit; all preceding browser stages passed.
- Failure log confirms ticker and active personal-signals fetch errors in `refreshAfterResume`. Browser emitted `requestfinished` for both routes; observed HTTP 200 responses with exact matching ACAO, `fromServiceWorker=false`; no browser requestfailed or CORS preflight. Node incoming request headers show `Origin: null` (normal for same-origin GET requests; not evidence of cross-origin request).
- Found a defect in the diagnostic filter, not yet in product code: request events carried `url`, but server `fulfill/finish/close/error` events carried only request ID. The route filter therefore discarded all server response lifecycle events, making the timeline incomplete.
- Fixed event correlation in commit `ddeec4d5a6dbfc5d1a5a02264a346cf4c231b336` by adding the originating request URL to fulfill, finish, close, response-error, and handler-error records. No app runtime change and no assertion weakening. Await next run to establish actual server-side completion sequence.
- One passing and one failing independent run demonstrate nondeterministic WebKit failure remains unresolved. Do not call this fixed and do not change CORS/app lifecycle speculatively.
- PR remains Draft/open/unmerged. Pages publish skipped. No Worker deployment, D1/secrets mutation, Render deployment, Telegram activation, or trading action.


## 2026-12-28 — correlated WebKit response lifecycle and Fetch-level diagnostics

- Workflow #52190796802 on diagnostic commit `ddeec4d5a6dbfc5d1a5a02264a346cf4c231b336` completed SUCCESS. Mini App mobile WebKit passed, followed by frontend/Worker syntax, static/API/security checks, and isolated Render preview/API shutdown. Live proxy smoke and Pages publication were skipped as expected for this PR event.
- Independent workflow #52190824530 on documentation-only head `e5d25f8095d9845a2ba1444ce66f5eb81a4f6ef9` failed only at Mini App mobile WebKit. It reproduces ticker and active Personal Signals Fetch rejections while the browser records requestfinished and HTTP 200 responses with exact same-origin ACAO; no requestfailed event or preflight.
- The correlated server events now show `fulfill → finish → close`, with `writableFinished=true` and `close.complete=true`. This is evidence that Node completed the response lifecycle, not premature server-side connection closure. Important instrumentation correction: the old field named `bytesWritten` was actually `res.writableLength` (queued bytes remaining), so a value of 0 at finish is expected and is not a count of transmitted bytes. Do not interpret it as a zero-byte response.
- Root cause remains unresolved: same code passes in one WebKit run and fails in another; transport completion alone does not explain the Fetch rejection. No product behavior or assertions were changed.
- Added a test-only Fetch diagnostic in commit `b4fb36057deade1dd4fa0ed4ee238309630f7dc6`: records Fetch resolve/reject metadata (origin, URL, mode, credentials, document visibility/readiness, response type/status or rejection) and performs a simple same-origin ticker fetch probe only when the smoke test is already failing. Renamed the misleading response field to `writableLengthAtFinish` and records `writableFinished` explicitly. This instrumentation does not change request options or application runtime.
- Next: inspect the new Fetch-level trace from the next validation. Compare failed app requests with the simple same-origin probe. If the probe succeeds, isolate request-specific options/headers or lifecycle timing; if it also fails, isolate WebKit's same-origin fetch behavior against the local Node fixture. Preserve the test and assertions.
- PR #348 remains OPEN/DRAFT/unmerged. No Pages publication, Worker deployment, D1/secrets mutation, Render service deployment, Telegram activation, Paper Engine activation, FadeHost/main.py changes, private exchange API use, or real trading.


## 2026-12-28 — Fetch probe result and error-time snapshots

- Workflow #52191111869 on `66eccdaf...` failed only at Mini App mobile WebKit. GOLD SCALPER Chromium and mobile WebKit both passed; Mini App Chromium passed. Later validation steps were skipped due to the WebKit failure.
- The added Fetch instrumentation produced a useful but contradictory trace: the direct same-origin probe succeeded (HTTP 200, `type=basic`, 1371-byte body); recent wrapped app fetch records also show resolved HTTP 200 responses. Yet Playwright captured page errors saying the ticker and active Personal Signals fetches were rejected by WebKit access-control checks. Server response lifecycle completed normally, with matching same-origin ACAO and no failedRequests/preflight.
- Interpretation: this rules out a consistently broken same-origin endpoint and reinforces an intermittent / timing-sensitive WebKit failure. It does NOT prove the app requests always succeed; the captured resolved records may be later retries and the final diagnostic snapshot was taken after the browser error. Need correlate state at the instant of browser error before drawing conclusions.
- Added browser-side `error` and `unhandledrejection` listeners that snapshot the last Fetch outcomes, URL/origin, visibility and document readiness at event time. Test-only change commit `5f5063ad6d3bd151f5e32a4ff9f1f5786164ef2d`; no product app behavior or assertions changed.
- New workflow #52191312054 queued (job/check 161391445522) to validate this diagnostic. Inspect its mobile WebKit result and snapshots.
- Estimate: the existing Mini App implementation is substantially present; remaining work is not a blank-slate coding task. A realistic estimate for a stable, reviewed code-complete candidate is about 1–3 focused working days if this WebKit issue is isolated quickly and no major UI/auth scope changes emerge. A Telegram iPhone WebView authorization proof, Cloudflare collector build diagnosis, and a real isolated preview remain separate release-readiness gates; therefore no honest fixed production-ready date can be promised yet.
- PR #348 remains OPEN/DRAFT/unmerged. No Pages publish, Worker deployment, D1/secrets changes, Render deployment, Telegram activation, or real trading.


## 2026-12-28 — Intermittent WebKit reproduced across duplicate CI triggers

- Push validation #52191312054 (source code SHA `5f5063ad...`) completed SUCCESS: GOLD SCALPER Chromium/WebKit, Mini App Chromium/WebKit, JavaScript syntax, live read-only market proxy smoke, static/API/security checks, and isolated Render preview/API shutdown all passed.
- The PR-triggered validation on the later docs-only HEAD `a01a687...` failed at Mini App mobile WebKit with the same generic access-control pageerror. At the same time, a separate push-triggered validate run on that docs-only HEAD succeeded (#52191350041). The failing run's browser-error snapshot array was empty; wrapped app fetches and direct same-origin probe still resolved HTTP 200/basic. Fixture response lifecycle completed; failedRequests and preflights remained empty.
- This confirms a nondeterministic WebKit CI failure, not a deterministic product regression and not a proven CORS misconfiguration. Do not mark the suite reliably green yet; retain the strict test and continue isolating the local browser fixture / event timing. No runtime workaround or assertion weakening.
- PR #348 remains OPEN/DRAFT/unmerged. The collector check for build `23a8f5e5-2b82-490b-a79c-a15ad54878cd` is still in progress at the time of this note; inspect terminal result separately.


## 2026-12-28 — Cloudflare collector build terminal result

- Cloudflare GitHub check for `gold-scalper-shadow-collector` build `23a8f5e5-2b82-490b-a79c-a15ad54878cd` reached FAILURE (check 161391991868). As before, connected GitHub integration exposes only build ID/service name, not Cloudflare build logs; exact failure cause is not confirmed.
- Existing repository audit `miniapp/gold-collector/CLOUDFLARE_PREVIEW_AUDIT_2026-12-26.md` already records two confirmed Preview configuration gaps: empty `[previews]` (no isolated D1 binding) and no project-pinned Wrangler dependency; Preview Cron does not invoke scheduled(). These are relevant risks, but cannot be asserted as the cause of this particular failure.
- Safe path: keep collector build status separate from Mini App static/browser readiness. Do not copy production D1 ID into Preview, create remote D1, run migrations, or deploy without explicit approval. No secrets or runtime changes.
- Mini App code/build validations remain strong: push workflow #52191312054 fully passed, including live read-only market proxy and isolated Render preview. Duplicate PR validation #52191350215 remained intermittently failing only at mobile WebKit, while push validation #52191350041 on the same docs-only HEAD passed. Root cause of WebKit flake remains unresolved.


## 2026-12-28 — Personal Signals integration boundary confirmed

- Current PR #348 feature branch Worker (miniapp/worker/src/index.js) has a strict private route allowlist for /api/v1/me/signals/{active|history|id[/events]}. It forwards only X-Telegram-Init-Data and Authorization to FADEHOST_API_ORIGIN, blocks redirects, disables caching and does not expose arbitrary upstream paths.
- Frontend (miniapp/app.js) requires raw Telegram WebApp.initData and sends it to the Worker. It does not accept a client-supplied Telegram user ID.
- Critical integration gap: PR #348 base SHA c71532e... does not contain scripts/signal_api.py or tests/test_signal_api.py; base main.py does not import/start start_signal_api. The default/main branch has a separate read-only API implementation with HMAC/freshness checks and recipient-scoped queries, but that code is not part of PR #348 base/runtime. Thus a real FadeHost API upstream is not established by this PR and Personal Signals must remain unverified/blocked until an authorized isolated integration path is approved and configured.
- Do not copy the default-branch API into production runtime, modify main.py, change FadeHost settings, expose SQLite, enable API, or change secrets under this task's isolation rules. Do not claim iPhone Telegram WebView authentication works until actual endpoint and Telegram WebView test both pass.
- Latest PR checks on HEAD 22af4417...: both Mini App validation jobs PASS; static artifact build PASS; Pages publish SKIPPED. Cloudflare gold-scalper-shadow-collector check FAILED again (build e5030680-0ac9-4fbc-9e1c-7b514055e6da), with no diagnostic log available through GitHub check. PR #348 remains Draft/open/unmerged.
