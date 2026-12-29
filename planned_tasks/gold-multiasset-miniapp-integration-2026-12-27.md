# Planned task — finish multi-market Mini App integration (2026-12-27)

## Priority

Finish integrating existing research into the working Mini App before collecting any more market data.

## Current implementation

PR #347: https://github.com/danil0555/gold-bot/pull/347  
Branch: `feature/gold-multiasset-miniapp-ui-20261227`  
Base: `research/telegram-mini-app`  
Cloudflare Worker Production branch: `feature/gold-scalper-module`

GOLD / SOL / SUI / ETH selector is implemented. GOLD forecast, Telegram, model-bias and virtual-ledger panels remain GOLD-only. Crypto uses public candles and order-book snapshots only. Shared past-only detector shows compression, impulse, breakout and failed-breakout observations independently for LONG and SHORT. No crypto forecasts, trade authorization, hard filters or PnL claims.

## Exact-head validation

Code head `a334e37d1c13df7a15719d4099abe08dcc0010f6`:

- Browser + root Mini App + live read-only proxy smoke #52093730380: SUCCESS (Chromium + mobile WebKit).
- API/security #52093732213: SUCCESS.
- Static Pages artifact build #52093732312: SUCCESS; publish SKIPPED.
- GOLD shadow collector validation #52093732224: SUCCESS; no capture job run.
- Synthetic detector tests cover all four event families, both reversal directions, zero volume and M1 gaps.

## Remaining work

1. Reconcile the asynchronous Cloudflare Worker build check. It is not a successful deployment. Its Wrangler config has an empty `[previews]` block despite a production D1 binding; official Cloudflare docs require Preview-safe resource bindings. The actual build log is inaccessible, so the cause remains unconfirmed.
2. Do not bind a Preview to production D1. Creating a separate remote Preview database, applying migrations, or changing Cloudflare settings requires separate explicit approval.
3. Keep the existing 90-day M1 archive and two forward-capture sessions as the current evidence. Do not trigger new captures.
4. Ask for explicit approval before merging PR #347 into the research Mini App branch. Ask separately before Pages publication or any Worker/D1 deployment.

## Acceptance

- Chromium and mobile WebKit tests pass for GOLD → SOL → SUI → ETH → GOLD.
- Delayed response races cannot cross-contaminate market views.
- Crypto shows public observations only; all GOLD-specific forecast/Telegram/ledger panels are hidden.
- Event discovery remains broad, past-only and independent of LONG/SHORT; gaps are not synthesized and volume does not filter candidates.
- No production deployment or market-data collection is triggered.


## Follow-up — current status (2026-12-27)

- Current PR head `ac6988eaca5fe56e8e14796c0404d897759553f2`; PR remains Draft/open/unmerged.
- Exact-head browser, API/security, static artifact build and collector validation all SUCCESS (#52093957520, #52093957568, #52093957552, #52093957573). Browser live-proxy substep was skipped for this PR event; Pages publish was skipped.
- Cloudflare Worker Preview check failed and explicitly reports Not deployed (build `3fe3bd5c-eafc-41e7-ad56-e0d85d0f4367`). Likely root-directory mismatch: dashboard screenshot showed blank root while Wrangler config is in `miniapp/gold-collector/`. Cloudflare docs require the monorepo Worker root directory to point to the folder containing its Wrangler config. This is a strong diagnosis, not confirmed from private logs. See https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ and https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/.
- Preview D1 isolation is a separate blocker. Never use production D1 for Preview; separate database creation/migration and dashboard edits need approval.
- Merge alone does not publish Pages; publication has a separate manual confirmation gate. Do not merge, publish, or deploy without the respective approval.
- No new market capture. No production changes.


## Exact-head check and focused review — 2026-12-27 10:30 UTC

- Current head `9b589dda821d262e68227304ab320bfebbc5509d`; PR #347 remains OPEN / Draft / unmerged.
- Exact-head checks: browser #52095069452, API/security #52095069458, static artifact build #52095069459 and collector validation #52095069451 all SUCCESS.
- Static artifact #17970685333, 110,986 bytes, SHA-256 `ba64240e98c40a2d84ed0240cfb16fc3e4bc6d8ce26b3a6c8da6cb7fd6be0010`. Build/upload passed; publish job SKIPPED. No live Pages update.
- Cloudflare Worker Preview still Failed / Not deployed on this head (build `256e3d3a-ab9f-479e-8377-d122b4d980d5`). Root-directory diagnosis is still unconfirmed; Preview must never use production D1.
- Focused review found no confirmed critical issue in market allowlists, read-only crypto endpoints, GOLD/crypto UI isolation, stale-request guards or closed-M1 detector. No claim of complete defect-free status.
- Next boundary: do not merge PR #347, publish Pages, alter Cloudflare/D1 or deploy Worker without separate explicit approval. Do not start new data collection.


## User approval and merge — 2026-12-27

- User explicitly approved continuing the integration, merge and publication work.
- PR #347 squash-merged into `research/telegram-mini-app` as `f46380b7dba60825cd52ed906d78caaab5d94e2d`; production/main unchanged.
- Exact pre-merge head `be36692b92358f91f83b965b9e0acb8e0e55634e`: browser, API/security, static artifact build and collector validation all SUCCESS.
- Static Pages publication is being triggered via the approved `[publish-approved-miniapp]` push marker. Push path cannot run the Worker deploy job; it is restricted to manual workflow_dispatch.
- No Worker deployment, D1 change, secrets, Cron, Telegram, FadeHost, Paper Engine, real trading or new data capture. Do not deploy the GOLD collector Worker with its one-minute Cron as part of static publication.


## Deployment result — 2026-12-27

- PR #347 merged into `research/telegram-mini-app` as `f46380b7dba60825cd52ed906d78caaab5d94e2d`.
- Pages publication succeeded in run #52096044576; URL `https://danil0555.github.io/gold-bot/`. Static package excludes Worker and collector source.
- Post-merge browser validation #52095986206 succeeded in Chromium and mobile WebKit; live public proxy smoke returned 14 ticker symbols, 20/20 BTC depth levels and 120 BTC 15m candles.
- GOLD shadow collector deployment #52096149465 succeeded; deployed version `05918b3c-240b-45a9-a768-4c675a0dd524`; health check passed; one-minute Cron active. Remote schema and FK checks passed before deploy; no migration executed.
- Worker writes only to dedicated research D1; `GOLD_PAPER_ENGINE_ENABLED=false`; no exchange orders. Telegram secret installed for authenticated opt-in alerts only.
- Scheduled GOLD-only public data collection is active. Multi-asset forward capture remains stopped. Production/main branch, FadeHost and real trading unchanged.
- Cloudflare PR Preview settings remain unmodified; direct production Worker deployment succeeded independently.


## Collector runtime health follow-up

- Initial post-deploy HTTP 200 returned an old health payload; deployment workflow was strengthened to assert exact runtime fields with no-cache retries.
- Re-deploy #52096383869 SUCCESS; strict health contract passed. Current version 5db60f87-9dab-4c8a-93de-ca4e2824ee5b, one-minute Cron, paper engine false, Telegram configured, dedicated D1 only, no exchange orders.
- Follow-up task: audit first scheduled D1 capture rows and forecast cycle results. Health endpoint success alone does not prove that market-data collection is succeeding.


## First scheduled-cycle audit result

- Read-only D1 audit #52096552711 SUCCESS (27/27 steps).
- Since Worker version 5db60f87: 2 scheduled runs, both successful, zero failures. New provenance: 2 each for M1, M5, contract specs and quotes.
- First new forecast was OBSERVATION and resolved AMBIGUOUS (entry and barrier touched within the same candle); not counted as win/loss. No new signal or Telegram outbox rows in last 24h.
- Telegram bot token identity verified; one subscription row exists but enabled_count=0. Preserve the opt-out; do not send alerts until the user voluntarily enables subscription in Mini App.
- D1 FK check clean; depth history 63 snapshots with zero request/response-order violations. Keep the collector under observation; this sample is too small to infer strategy performance.


## Initial live data-quality audit

- Audit #52096552711 SUCCESS (27/27 read-only checks). Since Worker version 5db60f87: 2 scheduled cycles SUCCESS, 0 failures; new M1/M5/contract/quote provenance 2 captures each.
- New forecast gold-1798368000000 was OBSERVATION, outcome AMBIGUOUS (entry and barrier in one candle). No new SIGNAL or Telegram outbox row in last 24h. D1 has 1 Telegram subscription, 0 enabled; preserve opt-in state.
- Telegram token verified as @ZolotoAnalitiiikBot; Worker health mode and safety fields match source. FK integrity clean; 63 historical depth snapshots have zero request/response order violations.
- Expanded live public-proxy smoke to exercise SOL/SUI/ETH depth and 1m candles; run #52096820616 is pending.


## Live multi-market proxy verification complete

- Run #52096820616 SUCCESS: Chromium + mobile WebKit browser tests, root Mini App smoke, syntax and static/security checks passed.
- Live proxy: 14 tickers; BTC depth 20/20 and 120 candles; SOL/SUI/ETH each depth 20/20 and 50 valid 1m candles. No upstream rate-limit fallback.
- Existing deployed proxy supports the newly exposed observation markets; no Worker redeploy required.


## Mini App Analytics context panel — 2026-12-27

- Added a read-only "Контекст цены" card to the unified root Mini App Analytics view for the selected crypto market.
- It requests only public closed-candle data through the existing read-only proxy: M1 100, M5/M15/H1 50. It computes descriptive direction, net move, path straightness, channel location and range expansion for lookbacks M1=60, M5=24, M15=16, H1=12.
- Decision timestamp is floored from the earliest API observation time; every candle must close at or before it. Recent gaps, stale snapshots, invalid OHLCV, duplicates/unsorted rows and insufficient history fail closed. No interpolation or stale-symbol carryover.
- Context is cleared immediately on market change; old in-flight responses are discarded. Refresh runs only when Analytics is active and the app is visible.
- UI copy explicitly states that context is descriptive, not causal, not a price forecast and not an entry approval. No trade-flow/quote-size/depth inference is made from candle data.
- Browser smoke #52123074023 passed Chromium + mobile WebKit; live read-only API validation #52123198403 passed M1/M5/M15/H1; static PR preview #52123198379 passed.
- A chart diagnostics collision was also fixed: data freshness/gap detail and market-structure explanation now occupy separate elements.
- PR #348 remains OPEN/DRAFT. No production Pages publish, Worker deployment, D1 mutation, account connection, data collection or order action.


## Current release gates — 2026-12-27

- Unified shell PR #348 is OPEN/DRAFT, base research/telegram-mini-app, current head d78f81bcad618a67422b495e9ec31f1d8889278b. No merge.
- Research PR #349 remains a separate OPEN/DRAFT branch; do not merge its research code into the UI branch automatically.
- The multi-timeframe Analytics context panel is implemented and browser/API/static-preview checks passed. It remains a draft feature.
- No production Pages publish. Finish the full Mini App, review all data and security boundaries, complete mobile/browser validation, then wait for explicit release approval.


## Unified Mini App shell — current follow-up (2026-12-27)

- Main integration now continues in draft PR #348: https://github.com/danil0555/gold-bot/pull/348
- Branch: `feature/unified-miniapp-shell-20261227`; base: `research/telegram-mini-app`.
- Current validated app HEAD before documentation-only commits: `97a1d71b260767d34d1a959d272c97fbb8d8cb4a`.
- Latest exact-head browser validation #52124757092 SUCCESS: Chromium + mobile WebKit, including delayed active-to-history signal-feed response race.
- Read-only API validation #52124757136 SUCCESS.
- Static preview #52124757157 SUCCESS; live GOLD contract/M1 check and artifact upload passed; Pages publish SKIPPED.
- Signal feed now ignores stale responses when the user changes between Active and History, queues the latest selected state behind an in-flight request, and shows explicit loading/error states after refresh.
- The previous PR #347 integration and its publication are historical. Do not treat PR #347 as the active development branch; the unified-shell follow-up is PR #348.
- Keep PR #348 OPEN/DRAFT. No production Pages publish, merge, Worker/D1 mutation, Telegram opt-in change, Paper Engine activation, FadeHost/main.py change, exchange account connection or order operation without the relevant separate approval.
- Next: complete end-to-end review of Overview, chart, Analytics, More/settings/control, and Telegram-authenticated Signals. Then run full validation again on the final integrated app before asking for release approval.


## Chart closed-candle structure check — 2026-12-27

- Current shared chart still displays the latest forming candle, but structure/pivots/support/resistance are now calculated only from fully closed candles.
- Browser fixture injects a forming-candle spike that would falsely confirm a pivot if the current candle were included.
- Exact validated app PR HEAD: `e5f84548bc1f2f58cf6c24b728c807f3060146f8`.
- Chromium + mobile WebKit regression passed (#52127152227); read-only API #52127152209 passed; static preview #52127152225 passed with publication skipped.
- PR #348 remains Draft/unmerged. Continue the remaining Overview/Analytics/More user scenarios and then the separate trading-logic review. Do not publish production.


## Stale market data and order-book isolation — 2026-12-27

- Ticker observations require valid `observed_at` (max age 30s; max future skew 5s). On failure the selected quote is immediately marked stale and its price is not presented as live.
- Order-book snapshots require valid `observed_at` (max age 10s; max future skew 5s). Stale responses clear all derived values and history.
- Switching market clears previous depth rows, spread/mid, imbalance, timestamp and history before the new snapshot arrives.
- Browser regression covers 60-second-old ticker, 20-second-old depth, delayed depth on market switch, plus recovery on fresh response.
- Exact validated code HEAD: `d36ffbad8ebdcbf4715e90a09907df76b4bd03a5`; Chromium + mobile WebKit passed (#52129536617), API #52129536722 passed, static preview #52129536619 passed with publish skipped.
- PR #348 remains Draft/unmerged. Continue the remaining integrated screen review; do not publish production.


## More / Settings / Demo semantics — 2026-12-27

- Settings now reports current read-only safety configuration rather than a blank placeholder: public BingX endpoints only; no exchange-account connection; real orders disabled; Paper Engine disabled; Telegram delivery subscriptions off; personal signals require Telegram Mini App context.
- Demo Statistics explicitly identifies itself as an internal virtual Mini App ledger, not BingX Demo Trading/VST, not BingX demo-order history and not actual demo/live PnL.
- Control panel explicitly remains a design/readiness view, not connected to live decisions.
- Browser navigation and disclosure tests passed Chromium + mobile WebKit (#52130486937); static preview build #52130486899 passed and publish was skipped.
- PR #348 remains Draft/unmerged; no production publication or trading activation.


## Integrated Mini App validation checkpoint — 2026-12-27

- Current PR #348 HEAD `c5f4746ed73c225403e854ca3579707b6f008d71`; latest application-code commit `0b64d1b2ca78e03e2c9d58b9c2d31958ef0b4ee4`.
- Full Chromium + mobile WebKit prototype validation #52130764640 SUCCESS; live push smoke #52130481056 SUCCESS; static artifact #52130749909 SUCCESS with production publish skipped.
- The latest PR-head Worker API run #52130764636 was pending. Worker source and tests are unchanged since the previous successful read-only API validation.
- Next: final real-iPhone/Telegram visual and initData check, reconcile the pending Worker run, verify the exact GOLD contract inside BingX Demo/VST, then request explicit publication approval only after the user-facing app is complete.
- PR #348 remains Draft/unmerged. Do not publish production or activate Telegram, Paper Engine or any exchange action.


## Telegram authentication boundary regression — 2026-12-27

- Added a browser case with no Telegram WebApp object and no `initData`.
- Signals view must show the explicit "open through Telegram bot" message and must not issue any personal-signals API request.
- Full push workflow #52131502534 SUCCESS, including live public market-proxy smoke; exact PR workflow #52131508937 SUCCESS in Chromium + mobile WebKit; Worker/API #52131508864 SUCCESS; static preview #52131508910 SUCCESS with production publication skipped.
- PR #348 app-code HEAD: `c8db566709da6a625538a791701fef47bc843052`. PR remains OPEN/DRAFT.
- Remaining user-facing gate: visual inspection on the actual iPhone Telegram client and account-specific confirmation of `NCCOGOLD2USD-USDT` inside BingX Demo/VST. No production publish until final user approval.


## 2026-12-28 — Mini App readiness review and CI hardening
- PR #348 remains isolated OPEN/DRAFT on `feature/unified-miniapp-shell-20261227`; no merge or production Pages publication.
- Live proxy smoke now requests 60 SOL M5/M15/H1 rows while retaining >=50 valid OHLCV rows, preventing a false failure when one malformed upstream row is filtered. Push validation #52183871522 SUCCESS across Chromium/WebKit, live proxy, syntax, static/security and isolated preview checks.
- Fixed local browser fixture CORS: mock API responses now include the exact local `Access-Control-Allow-Origin` and `Vary: Origin`; added an assertion for the observed ticker/signal fixture responses. Added static regression guard for request limit 60 and minimum valid row count 50.
- Current app code head at report checkpoint `b8e52cd2ccbc227f1480a8f9e44e53bedef734ea`. API validation #52184247620 SUCCESS; static preview #52184247575 SUCCESS with publish skipped. Push browser validation #52184243821 failed in Mobile WebKit with access-control errors despite exact matching ACAO/Vary headers and no preflight; exact-head PR browser validation #52184247560 was IN_PROGRESS. Earlier PR browser #52184034305 failed before fixture CORS headers were added. This remains an intermittent local WebKit/Playwright fixture anomaly, not a confirmed production Worker CORS failure.
- Release gates: real iPhone Telegram WebView visual pass; account-specific personal Signals verification through authenticated Telegram initData; operational verification of GOLD server forecast/alert endpoints; paper ledger remains deliberately disabled. No release approval requested yet.
- Session report: `chat_history/2026-12-28-miniapp-readiness-and-validation.md`.

## Follow-up — local WebKit fixture transport and trading research
- [x] Move local `/__api/*` fixtures from Playwright route interception to the local Node HTTP server (commit `266448e578168058577da71d36dc66da57b404b3`).
- [x] Verify push workflow #52185026999 and isolate the failing Mini App mobile WebKit GOLD klines fixture request.
- [x] Keep all checks intact and run exact PR-head validation #52185469556; Mini App mobile WebKit, syntax, static/security checks and isolated Render preview all passed. Live deployed Worker smoke was explicitly skipped; no production Worker CORS conclusion.
- [ ] Continue the documented free trading/microstructure curriculum. Source map and study sequence: `research/trading-market-microstructure-learning-plan.md`. Complete and summarize lessons rather than claiming the courses are already finished.
- [ ] Conduct a read-only BingX public swap-trades/WebSocket schema and continuity audit before considering trade-derived Delta/CVD; preserve trade IDs as strings, verify aggressor-side semantics, reconnect gaps, duplicate handling and timestamps. Do not infer order flow from OHLCV.
- [ ] Locate a verified, user-accessible isolated preview URL (none confirmed by these runs; the Pages artifact is not a deployed URL). Only then prepare the real iPhone Telegram WebView manual gate.
- Release constraints unchanged: PR #348 stays Draft; no merge/publish/deploy, D1/secret mutation, Telegram opt-in, Paper Engine activation, FadeHost/main.py change or exchange action without explicit approval.


## 2026-12-28 — Mini App WebKit GOLD klines fixture diagnosis
- Workflow #52185026999 completed FAILURE. GOLD SCALPER Chromium/WebKit and Mini App Chromium passed; Mini App mobile WebKit failed at GET /__api/api/v1/gold/klines. Remaining syntax, live proxy, static/security and isolated preview steps were skipped.
- Exact failure: WebKit Fetch API access-control check on local same-origin GOLD klines URL; ticker and personal-signals fixture responses returned HTTP 200 with matching ACAO/Vary headers. This is still a browser-fixture transport diagnostic, not evidence of production Worker CORS failure.
- Added diagnostics to capture response status/headers for every local /__api/* response, not only ticker/signals. Commit dfca1c25e7d37db1b5da230ccb8f214db7acc30a.
- Exact PR-head workflow #52185469556 started; at checkpoint it was installing Chromium/WebKit. API validation #52185469551 and static preview #52185469686 were queued. No results claimed.
- PR #348 remains OPEN/DRAFT/unmerged. Continue with exact failing endpoint diagnosis; do not weaken checks or publish.


## 2026-12-28 — exact PR-head validation completed
- [x] Workflow #52185469556: job `161372622554` completed SUCCESS. GOLD SCALPER Chromium/WebKit, Mini App Chromium/WebKit, frontend/Worker syntax, static assets/API/security checks and isolated Render preview build/API shutdown checks passed.
- [x] Workflow #52185469551: job `161372622831` completed SUCCESS; JavaScript syntax and read-only Worker tests passed.
- [x] Workflow #52185469686: build job `161372623775` completed SUCCESS; publish job `161372831110` was SKIPPED. Artifact `github-pages` ID `18005847146`, 123,419 bytes, SHA-256 `7975a14d99413595ba783068f61bd0edc1fccc1fc3b6f45853605fb8f20f24e0`. Artifact is not a live preview URL.
- Remaining gates: live deployed Worker smoke was skipped in #52185469556; verify public proxy health separately. No verified iPhone-accessible preview URL yet. Actual Telegram WebView, Personal Signals auth and GOLD collector operational verification remain open.
- Release constraints unchanged: PR #348 remains Draft/unmerged; no Pages publication, Worker deployment, D1/secret mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change or exchange action.


## 2026-12-28 — BingX schema audit / outstanding Mini App gates
- [x] Recheck current official-facing BingX docs and changelog (latest page shows 2026-12-25 updates): WS trade ID `t` is a string distinct from timestamp `T`; `m` encodes buyer-maker; process every trade in message arrays. REST trades use `fillId`; do not conflate IDs.
- [x] Document `@incrDepth` stream-only initialization/recovery: require `action=all` on active connection; apply absolute quantity updates; invalidate on sequence gap/reconnect and rebuild from a new full snapshot. Never stitch REST depth to this stream.
- [x] Clarify in Worker README that the deployed Mini App Worker is REST-only and is not a Delta/CVD collector.
- [ ] Obtain a GitHub Actions run that executes the read-only live Worker smoke step on a push event; the workflow lookup for docs commit `999ad43547d128c7b568cae675fe908c67285c85` returned no run. Do not claim current public Worker health until a live smoke result is available.
- [ ] Locate a verified isolated preview URL, then conduct iPhone Telegram WebView test. Pages artifact is not a URL; production Pages URL remains old build.
- [ ] Design/capture a separate read-only BingX public trade/depth sample audit before implementing any CVD/DOM features.



## Follow-up — Worker source audit and live-verification blocker (2026-12-28)

- Reviewed the current PR-branch Worker source, unit tests, README and validation workflow. The Worker exposes REST ticker, klines and depth routes plus a separate fixed-upstream personal-signals relay. The market-data routes remain read-only; the Worker contains no BingX private account/order path and does not subscribe to public WebSocket trade/depth channels.
- Unit-test source covers fixed GOLD contract validation, market schedule gating, quote freshness, depth timestamps, rate-limit cooldown, CORS/origin rejection, input allowlists and personal-signal forwarding/no-store behavior. This is source inspection, not a new test execution; the previous successful Worker/API workflow remains #52185469551.
- Found a documentation precision issue: README called version `e05dd88c-3a9f-424f-87f1-c1331b583e8f` the deployed version without clearly identifying it as historical. Updated wording to “last recorded deployment”; current Cloudflare version remains unverified. README commit: `f704e287a091c6757b2d63bdb7b3f5b8dc80f725`.
- Validation workflow runs live public proxy smoke only for `push` events; pull-request runs skip it. The available GitHub integration exposes read operations and file updates but no workflow-dispatch action. Documentation-only commits in this session did not yield a confirmed Actions run. No live Worker health claim is made.
- PR #348 remains OPEN / DRAFT / unmerged. No Worker deployment, Pages publication, D1 mutation, secrets change, Telegram activation, Paper Engine activation, FadeHost/main.py change, private account API or exchange order.
- Next: obtain an authorized push-triggered live smoke without changing production; otherwise keep the live-health gate open. Separately locate a verified isolated preview URL before asking for the actual iPhone Telegram WebView check. Continue public WebSocket sample-audit design only as research; do not label REST snapshots as order flow or implement Delta/CVD before empirical validation.


## Follow-up — GOLD live-smoke coverage gap (2026-12-28)

- Reviewed the full live-smoke block in `.github/workflows/miniapp-validation.yml` and the current Worker GOLD routes.
- The existing push-only live smoke exercises crypto ticker, BTC depth/15m candles, SOL/SUI/ETH depth/M1, and SOL M5/M15/H1. It does **not** call `/api/v1/gold/contract`, `/api/v1/gold/klines`, `/api/v1/gold/schedule`, `/api/v1/gold/quote` or `/api/v1/gold/depth`.
- Thus even a successful historical crypto live smoke would not prove current GOLD endpoint availability. Unit tests cover GOLD contract/klines/depth and quote market-open/staleness behavior, but they are deterministic mocks, not live upstream verification.
- Frontend source inspection confirms crypto REST depth is rejected when timestamp is invalid/future-skewed or older than 10 seconds; on failure the displayed book, derived metrics and history are cleared. This is a client-side freshness guard; the Worker route itself does not impose the same age cutoff for the generic crypto depth snapshot.
- [ ] Extend the push-only live smoke with GOLD contract and GOLD klines schema/freshness checks. Treat GOLD quote as conditional on the published trading schedule; do not make a closed session look like a proxy outage.
- [ ] Obtain an actual push-triggered run and record its result. The currently available GitHub integration has no workflow-dispatch action; no new run is claimed.
- PR #348 remains OPEN / DRAFT / unmerged. No runtime, trading logic, deployment or publication changed.


## 2026-12-28 — exact current PR-head validation and next gates
- PR #348 current checkpoint HEAD: `bc3ed94cf1ad28ffdf93a57cf36cd0aca3d06649`; PR remains OPEN/DRAFT/unmerged.
- [x] Browser prototype validation #52187563573 SUCCESS: GOLD Chromium/mobile WebKit; unified Mini App Chromium/mobile WebKit; syntax; static/API/security checks; isolated Render preview build and API shutdown. Generic live proxy smoke was SKIPPED on pull_request.
- [x] Read-only Worker/API validation #52187563539 SUCCESS (syntax + Worker tests).
- [x] Static preview build #52187563564 SUCCESS; publish SKIPPED. Artifact ID `18006213520`, 123,414 bytes, SHA-256 `6942ac19be31650f4b5a9943710426918816b57f839c2fc22263e582984f76ed`; not a live preview URL.
- [x] The static build's live public GOLD Worker check passed: active `NCCOGOLD2USD-USDT` and 60 fresh M1 candles, via the exact Pages Origin (job `161379456194`). This does not cover crypto ticker/depth or GOLD quote/schedule/depth.
- [x] Re-audited hidden-page guards and lifecycle: ticker, depth, context, Learning, Control and signal notification polling guard visibility; app calls Telegram `ready()` / `expand()`; no explicit Telegram viewportChanged, visualViewport, hashchange or popstate listeners. This is a manual iPhone Telegram WebView verification item, not a confirmed defect.
- [ ] Obtain push-triggered generic live proxy smoke for crypto ticker/depth/klines; PR workflow skipped this step.
- [ ] Continue empty/error-state and inactive-tab review for Signals, Analytics/Flow, More/Settings and all market selections.
- [ ] Locate an actual isolated preview URL; neither the uploaded Pages artifact nor the local isolated Render build is a hosted URL.
- [ ] Only after a working isolated URL exists, run the real iPhone Telegram WebView visual/authentication check.
- [ ] Separately verify personal Signals server-side Telegram initData validation and GOLD collector forecast/Telegram delivery. Paper Engine remains disabled.
- Safety: no merge, production Pages publication, Worker deployment, D1/secrets change, Telegram opt-in, Paper Engine activation, FadeHost/main.py change, private account API or exchange order without explicit approval.


## 2026-12-28 — latest validation checkpoint
- PR #348 HEAD `8703aac28fa8d0b32f1883818ea9d9abedd2b3c5`; OPEN/DRAFT/unmerged; GitHub currently reports `mergeable=true`.
- [x] Worker/API #52187847875 SUCCESS.
- [x] Static GOLD preview build #52187847894 SUCCESS / publish SKIPPED; live active contract `NCCOGOLD2USD-USDT` and 60 fresh M1 candles verified.
- [ ] Mini App validation #52187847960 failed at mobile WebKit fixture step. Chromium tests passed; WebKit reports a fetch access-control error in `refreshAfterResume` ticker request despite captured HTTP 200 + matching ACAO + Vary headers, with no failed request or OPTIONS preflight. Later checks skipped. Investigate fixture transport/lifecycle race; do not weaken checks or infer production CORS failure.
- [ ] Fix and deterministically regression-test the fixture transport/race, then rerun exact-head validation.
- [ ] Complete broad live crypto proxy smoke for ticker/klines/depth; GOLD-only Worker check is not sufficient.
- [ ] Obtain actual isolated preview URL before requesting iPhone Telegram WebView test.
- No merge, Pages publication, Worker deployment, secrets/D1 changes, trading changes, private account API, real orders or Paper Engine activation.


## 2026-12-28 — WebKit fixture transport correction checkpoint
- [x] Commit `0da6175d202c35a0b79816e9e18bc7440786d74b`: local Node fixture adapter emits Playwright content type and explicit content length; local API mocks are treated as same-origin (no CORS headers), with explicit assertions against cross-origin API calls and unexpected OPTIONS. Cross-origin GOLD SCALPER relay CORS remains intact.
- [ ] Confirm the fixture correction on both exact-head browser runs: push #52188326736 and PR #52188329832 were still installing Chromium/WebKit at last observation. Do not mark WebKit fixed until the mobile WebKit step passes.
- [x] Read-only Worker/API #52188329918 SUCCESS.
- [x] Static GOLD build #52188329828 SUCCESS / publish SKIPPED; live active contract `NCCOGOLD2USD-USDT` and fresh M1 data verified. This is not a generic crypto ticker/depth smoke or a hosted preview URL.
- PR #348 remains OPEN/DRAFT/unmerged; no production publication, Worker deployment, D1/secrets change, Paper Engine, private account API, real orders, strategy or main.py change.
- Next: verify browser runs; then complete broad live crypto proxy smoke, find a genuine isolated user-accessible preview URL, and only then request iPhone Telegram WebView validation.

## 2026-12-28 — WebKit fixture correction confirmed
- [x] Exact PR-head Mini App validation #52188458147 SUCCESS on HEAD 91adec37f1fecbb84546f18af366b2f3a0b22104, job 161382279896: GOLD SCALPER Chromium/mobile WebKit; Mini App Chromium/mobile WebKit; JS syntax; static/API/security checks; isolated Render preview build and API shutdown assertions.
- [x] Same-origin fixture correction in 0da6175d202c35a0b79816e9e18bc7440786d74b passes the previously failing mobile WebKit scenario. This is not proof of a unique browser/network root cause or production CORS validation.
- [x] Worker/API #52188458115 SUCCESS.
- [x] Static GOLD build #52188457993 SUCCESS / publish SKIPPED; artifact github-pages ID 18005564850 (123,419 bytes), not a hosted URL.
- [ ] Broad live public proxy smoke remains open: PR run skipped the push-only live step. Need an authorized push-triggered run for crypto ticker, klines and depth.
- [ ] Locate a verified isolated user-accessible preview URL. Isolated Render preview build success is not a hosted URL; GitHub Pages artifact is not a hosted URL.
- [ ] After a working isolated URL exists, perform actual iPhone Telegram WebView visual and initData authentication checks.
- PR #348 remains OPEN/DRAFT/unmerged. No production Pages publish, Worker deploy, D1/secrets mutation, Paper Engine activation, private account API, real orders, strategy/main.py/runtime changes.
- [x] Read-only Render inventory check found no existing services or preview services in the selected workspace. No deployment/service creation was attempted.

## 2026-12-28 late validation checkpoint

- PR #348 current head `6231c9d7230a7ee2edff5c3e1e7f25ef9d8ab31d`; PR OPEN/DRAFT/unmerged, mergeable=true. Base comparison: 282 commits ahead, 0 behind.
- Exact-head PR browser/contract workflow #52188815828 SUCCESS: both Chromium and mobile WebKit for GOLD SCALPER and Mini App; syntax/unit checks; static/API/security checks; isolated Render preview build and API shutdown assertions.
- Push-only deployed proxy smoke was skipped on the PR event. Documentation-only commits do not match the workflow's path filter. Direct container probe was blocked by outbound DNS resolution failure; do not infer Worker health.
- Existing live-smoke scope is crypto-only and omits GOLD-specific routes. Open validation gap: live GOLD contract, klines, depth, schedule; quote is conditional on market being open. The Worker currently exposes fixed GOLD symbol `NCCOGOLD2USD-USDT`.
- Next gates: (1) safe read-only live smoke with a legitimate trigger and explicit GOLD route coverage; (2) verified isolated preview URL; (3) iPhone Telegram WebView/initData real-session verification only after preview exists. Do not deploy Worker, publish Pages, create Render service, or merge PR without explicit approval.


## 2026-12-28 late validation checkpoint

- Exact PR head `9553df815f9878f393a4c9e06dc1b76bb88d8ebb`; PR #348 OPEN/DRAFT/unmerged, mergeable=true at last poll; 286 commits ahead / 0 behind base.
- Browser workflow #52189056418 SUCCESS: GOLD SCALPER and Mini App both passed Chromium and mobile WebKit. Syntax, static/API/security checks and isolated Render preview build/API shutdown checks passed.
- Read-only API workflow #52189056408 SUCCESS; GOLD static preview build #52189056437 SUCCESS. Live deployed Worker smoke was SKIPPED on PR event (push-only condition); this does not verify live proxy health. No hosted preview URL is available.
- Next gates remain: (1) legitimate read-only live smoke for public Worker, including GOLD contract/schedule/klines/depth and schedule-aware quote; (2) obtain verified isolated preview URL without publishing production Pages; (3) only then perform Telegram iPhone WebView/initData verification. Keep tests read-only.
- No production publish/deploy, Render service creation, D1/secrets mutation, Telegram/Paper Engine activation, FadeHost/main.py change, private exchange API or order action.


## Live GOLD route evidence update (2026-12-28)

- Separate workflow #52189056437 / build job `161384216590` did execute a live public Worker check on the PR event. It verified active `NCCOGOLD2USD-USDT` contract and 60 fresh M1 candles; logs explicitly confirm both.
- Therefore GOLD contract + M1 klines are now verified live at that run time. Remaining live gaps: GOLD schedule, depth, quote, explicit CORS-header assertion, and broader crypto proxy smoke (the generic live smoke in #52189056418 was skipped).
- GOLD static artifact build passed, but publish was skipped; no preview URL exists. Continue to keep production release gated.


## 2026-12-28 late — exact-head fixture correction verified

- [x] On HEAD `7669b671197cea7fa5717a84d647e678b6100d0e`, browser workflow #52189656949 SUCCESS: GOLD SCALPER Chromium + mobile WebKit; Mini App Chromium + mobile WebKit; syntax; static/API/security checks; isolated Render preview build and API shutdown.
- [x] Read-only API validation #52189656961 SUCCESS.
- [x] GOLD static artifact build #52189656956 SUCCESS; live check verified fixed contract `NCCOGOLD2USD-USDT` and fresh M1 candles. Publish job skipped; no hosted preview URL.
- [ ] Generic live proxy smoke remains skipped on PR event (push-only). Extend read-only live coverage for GOLD schedule/depth and schedule-aware quote; do not deploy Worker to perform the check.
- [ ] Investigate Cloudflare check failure for `gold-scalper-shadow-collector` (build ID `6f5f6ac7-9296-4235-aee0-c06457a5d2e9`). Diagnostic output unavailable in current GitHub check response; do not claim deployment/runtime status.
- [ ] Reconcile second exact-head browser workflow #52189653419, which was still in progress at checkpoint (GOLD browser tests and Mini App Chromium passed; Mini App mobile WebKit in progress).
- [ ] Obtain a verified isolated preview URL before requesting iPhone Telegram WebView/initData verification.
- PR #348 remains OPEN/DRAFT/unmerged (293 ahead / 0 behind at this checkpoint). No Pages publication, Worker deploy, Render service creation/deploy, D1/secrets mutation, Telegram/Paper Engine activation, FadeHost/main.py change, private exchange API or order action.


## 2026-12-28 — intermittent WebKit fixture failure remains open

- [x] One exact-head browser run #52189656949 passed all browser and validation steps on product SHA 7669b671197cea7fa5717a84d647e678b6100d0e.
- [x] Repeated run #52189653419 on the same product SHA failed Mini App mobile WebKit in refreshAfterResume(); GOLD Chromium/WebKit and Mini App Chromium passed. Logs show same-origin HTTP 200 responses with matching ACAO/Vary, no failed requests and no OPTIONS preflight, yet WebKit Fetch reports access-control checks. This is intermittent and unresolved.
- [ ] Investigate local Node HTTP fixture adapter and startup/foreground event timing. Preserve test and assertions; do not skip WebKit or weaken checks.
- [ ] Diagnose Cloudflare gold-scalper-shadow-collector build failure separately; its available check record lacks diagnostic logs.
- [ ] Complete broader read-only live GOLD route coverage and obtain a verified isolated preview URL before iPhone Telegram WebView verification.
- Latest documentation head at checkpoint: 48daca389d7027124e2f0ddbc9c5e827a2c8a2ae; PR #348 OPEN/DRAFT/unmerged. No production publication/deployment or trading action.


## 2026-12-28 follow-up — evidence and next diagnostic steps

- [x] Re-read failing job 161386103565 and passing job 161386115034. The failing WebKit Fetches are same-origin requests to local `/__api`; HTTP 200 and matching ACAO/Vary headers are present, with no requestfailed event and no preflight. WebKit still reports access-control checks. Root cause remains unproven.
- [ ] Instrument a diagnostic-only run to record request/response lifecycle and server-side socket/response completion for the two exact endpoints; compare with the passing run. Do not change app lifecycle, relax CORS assertions, or skip WebKit.
- [ ] Cloudflare collector failure remains unresolved. GitHub check has dashboard build link but no logs; inspect existing Cloudflare build detail only if an authorized session is available. Do not redeploy or alter secrets.
- [ ] Keep read-only GOLD route coverage (schedule, depth, schedule-aware quote, intervals) and verified isolated preview URL outstanding.
- Current PR #348 remains OPEN/DRAFT/unmerged. Latest pre-addendum head: 70958334d8863998a03c5f91ec9cc3039ed1aa38. No production publication/deployment or trading action.


## 2026-12-28 — diagnostic instrumentation and pending run

- [x] Added diagnostic-only HTTP lifecycle telemetry to `miniapp/browser-smoke.mjs` (request IDs/headers, fulfill byte counts and Content-Length, response finish/close/error, browser requestfinished, response service-worker metadata). No test assertions weakened and no product lifecycle changes.
- [ ] Await terminal results of PR validation runs #52190333501 and #52190338837 on SHA `d16dc019434f35665b5fdd7fa6efcf272ad65ab8`. At last check both passed GOLD SCALPER Chromium/mobile WebKit; run #52190338837 additionally passed Mini App Chromium and was in Mini App mobile WebKit.
- [ ] If Mini App WebKit fails, inspect emitted `fixtureHttpEvents` and compare request/response completion with browser errors; if it passes, repeat to establish stability.
- [ ] Cloudflare collector build failed again (build `84325fe3-7513-427c-bc02-244d98da3525`); GitHub provides no diagnostic logs. Inspect via existing authorized Cloudflare session only; no redeploy.
- PR remains Draft/open/unmerged. Pages publish skipped; no production deployment or trading action.


## 2026-12-28 — repeat WebKit failure and bounded telemetry

- [x] Run #52190333501 passed Mini App mobile WebKit and all later checks, including read-only proxy smoke, static/API/security validation, and isolated preview build.
- [x] Independent run #52190338837 failed only Mini App mobile WebKit after GOLD SCALPER Chromium/WebKit and Mini App Chromium passed. Same-origin ticker and personal-signals Fetch failures recur; HTTP 200, ACAO matches origin, no preflight/requestfailed, service worker not involved.
- [x] Corrected oversized diagnostic output: commit `a44d39a7694e2a518e2a9c04fb9164c38fbb542f` now emits bounded lifecycle events only for ticker and personal-signals paths, so the timeline is not swallowed by GitHub log truncation.
- [ ] Await validation on `a44d39a...`; inspect finish/close/error lifecycle for the two API routes. Do not weaken assertions or alter app lifecycle without a proven cause.
- [ ] Cloudflare collector build remains failed/undocumented (build `84325fe3-7513-427c-bc02-244d98da3525`); no redeploy.
- PR stays Draft/open/unmerged. Production publication and trading remain disabled.


## 2026-12-28 — WebKit results and fixture event correlation

- [x] On SHA `a44d39a...`, run #52190546194 passed all checks including Mini App mobile WebKit and later read-only proxy/security/isolated preview steps.
- [x] Independent run #52190549559 failed only Mini App mobile WebKit. Logs show same two fetch errors; browser `requestfinished`, HTTP 200, exact ACAO, no requestfailed/preflight.
- [x] Identified telemetry bug: server response lifecycle events lacked URL and were filtered out. Commit `ddeec4d5a6dbfc5d1a5a02264a346cf4c231b336` adds URL to fulfill/finish/close/error/handler-error events so response lifecycle can be correlated with the failing routes.
- [ ] Await validation on `ddeec4d...`; use correlated finish/close/error records to decide if fixture server response transport completes. No speculative CORS or product lifecycle changes.
- PR remains Draft/open/unmerged; no production publication or deployment.


## 2026-12-28 — response transport ruled out; Fetch-level probe added

- [x] Diagnostic run #52190796802 on `ddeec4d...` passed all browser and later validation steps, including Mini App mobile WebKit.
- [x] Independent run #52190824530 on docs-only SHA `e5d25f8...` failed only Mini App mobile WebKit with the same ticker/Personal Signals Fetch access-control messages.
- [x] Correlated Node lifecycle shows `finish` + `close`, `writableFinished=true`, `close.complete=true`; no evidence of premature server response closure. The former `bytesWritten` metric was actually `writableLength`, i.e. pending bytes at finish; zero is expected, not a transmitted-byte count.
- [x] Added test-only Fetch outcome tracing and a same-origin direct-fetch probe in `b4fb36057deade1dd4fa0ed4ee238309630f7dc6`; renamed the queue metric to `writableLengthAtFinish`. No app behavior/assertions changed.
- [ ] Inspect the next workflow's Fetch trace and direct probe to separate request-specific issue from WebKit/local same-origin fetch behavior.
- [ ] Keep Cloudflare collector build diagnosis, broader live GOLD schedule/depth/quote coverage, and verified isolated preview URL outstanding. Do not deploy/publish or change secrets/D1.
- PR #348 remains OPEN/DRAFT/unmerged; no real trading or production changes.


## 2026-12-28 — Fetch error-time capture and completion estimate

- [x] Run #52191111869: GOLD SCALPER Chromium + mobile WebKit PASS; Mini App Chromium PASS; Mini App mobile WebKit FAIL. Subsequent checks skipped.
- [x] Same-origin direct ticker probe succeeded with HTTP 200/basic response and full body. App Fetch trace also showed successful retries, while pageerror still reported access-control failures. The result is contradictory and likely timing/intermittency; no root cause claim.
- [x] Added browser-side error/unhandledrejection snapshots to capture Fetch state at error time in test-only commit `5f5063ad6d3bd151f5e32a4ff9f1f5786164ef2d`.
- [ ] Inspect workflow #52191312054 / job 161391445522 and its mobile WebKit snapshots.
- [ ] After WebKit stability, complete Telegram iPhone WebView Personal Signals authorization proof, diagnose Cloudflare shadow collector build failure, and produce/verify an isolated preview before release approval.
- Planning estimate: 1–3 focused working days for a stable code-complete candidate if no new major blockers; production/release readiness may take longer due to independent auth, collector, and preview gates. No publication or deployment without explicit approval.


## 2026-12-28 — Duplicate CI trigger results

- [x] Push run #52191312054 passed every validation step, including Mini App mobile WebKit, live read-only market proxy, API/security, and isolated Render preview.
- [x] On the docs-only PR HEAD `a01a687...`, PR validate run #52191350215 failed again at Mini App mobile WebKit, while separate push validate run #52191350041 passed. Failure snapshots remained empty; fetch traces/direct probe resolved HTTP 200; no preflight or failedRequests. Treat as intermittent CI/fixture issue, not established product CORS defect.
- [ ] Keep WebKit assertion strict; isolate local fixture/event ordering and obtain repeatable green PR validation.
- [ ] Inspect Cloudflare collector build `23a8f5e5-2b82-490b-a79c-a15ad54878cd` after completion.
- [ ] Telegram iPhone WebView authorization and final preview acceptance remain release gates.


## 2026-12-28 — Cloudflare collector gate update

- [x] Cloudflare collector build `23a8f5e5-2b82-490b-a79c-a15ad54878cd` reached FAILURE; no logs available through GitHub check. Existing Preview audit documents missing isolated Preview D1 binding and project-pinned Wrangler as configuration gaps, but do not claim these caused this exact failure.
- [ ] Keep Collector Preview separate from Mini App code completion. Do not create remote D1 / migrate / deploy or reuse production D1 without explicit approval.
- [x] Mini App push validation #52191312054 fully passed, including live read-only proxy and isolated Render preview; PR-triggered WebKit validation still flaky (one failure and one pass on docs-only HEAD).


## 2026-12-28 — Newly confirmed Personal Signals release blocker

- [x] Confirmed Worker private relay and frontend initData client are present, but PR #348 base runtime lacks scripts/signal_api.py and does not start the protected API from main.py. The default branch has a separate HMAC/freshness-protected, read-only API implementation, but it is not in this PR's base.
- [ ] Keep Personal Signals labeled unavailable/unverified until a separately approved integration plan can provide a protected upstream. No public SQLite, no production main.py or FadeHost changes, no secrets changes.
- [x] Latest PR HEAD 22af4417...: both validate jobs PASS; static artifact build PASS; Pages publish SKIPPED. Collector build e5030680-0ac9-4fbc-9e1c-7b514055e6da FAILED; logs unavailable.
- [ ] Telegram iPhone WebView test remains blocked until protected API upstream exists; it cannot be substituted by ordinary browser checks.


## 2026-12-28 — Cloudflare feature-branch build isolation checkpoint

- User confirmed Cloudflare Worker `gold-scalper-shadow-collector` settings saved: Production branch=`main`; Builds for Preview branches disabled; Disable builds remains off; deploy command remains `npx wrangler deploy`; root directory remains `miniapp/gold-collector`.
- This should stop feature-branch Preview builds while retaining production builds from `main`. No Worker deploy, D1 migration, secret/runtime change or Pages publication was performed.
- PR #348 HEAD before this docs checkpoint: `66cc1d3f1af39f6af5ea17a9b88d428af606900d`, OPEN/DRAFT, mergeable. Push validation #52234631968, PR validation #52234637344, API validation #52234637294 and static build #52234637386 all SUCCESS; Pages publish skipped. Mobile WebKit passed after fetch-drain/navigation fixture fix.
- Cloudflare check on that SHA failed at 05:50 UTC, before the user saved the branch-control settings. It is stale and must not be interpreted as a post-change result.
- Next: observe a fresh docs-only feature-branch push and confirm no new Cloudflare Worker build/check appears. Stop if a new build is created, especially under production. Keep PR Draft and do not merge until isolation is demonstrated.
- Other gates remain: protected Personal Signals upstream and Telegram iPhone WebView verification; verified isolated preview URL; broader read-only GOLD schedule/depth/schedule-aware quote coverage. No production Pages publish, Worker deployment, D1/secrets mutation, Render service, FadeHost/main.py change, Paper Engine, or real trading.


## 2026-12-28 — Feature-branch Cloudflare trigger test result

- After the user saved Production branch=`main` and disabled Builds for Preview branches, a documentation-only change was made inside `miniapp/gold-collector/README.md` at commit `035cf47c2197b6412783cf49e1e36157d3391492`.
- Normal GitHub Actions validation/build checks were created; no Cloudflare Workers Builds check appeared. This is positive evidence that Preview branch builds are disabled for the feature branch. The static build passed; Pages publish was skipped. One validation job passed and three remained in progress at the last poll.
- No Worker deployment, D1 change, secret change or production publication occurred.
- PR #348 remains OPEN/DRAFT/unmerged. Do not merge until the protected Personal Signals upstream, isolated preview URL and Telegram iPhone WebView/initData verification are resolved. Continue read-only GOLD route coverage.


## 2026-12-28 — Integrated validation completed; release gates remain

- Feature head `d37c2ab99a0f80bc3efdd002b69836afddb024b0`.
- Push workflow #52237663998 SUCCESS: GOLD SCALPER Chromium/WebKit, Mini App Chromium/WebKit, syntax, live public market proxy, static/API/security and isolated Render build.
- PR workflows: Mini App #52237670259 SUCCESS; read-only API #52237670205 SUCCESS; GOLD collector #52237670269 SUCCESS; static GOLD preview #52237670268 build/artifact SUCCESS, publish SKIPPED.
- Live public proxy smoke: 14 approved ticker symbols; BTC depth 20x20 and 120 M15 candles; SOL/SUI/ETH each depth 20x20 and 100 M1 candles; SOL M5/M15/H1 validated.
- Live GOLD static-preview check: fixed contract `NCCOGOLD2USD-USDT` active; 60 fresh M1 candles. No Pages publish.
- Cloudflare Preview isolation positive: no Worker Builds check on feature-branch test pushes after Production branch=`main` and Preview builds disabled. Old check was pre-change and explicitly Not deployed.
- Movement detector audit confirms independent closed-M1 event discovery for compression, impulse, breakout and failed-breakout reversal, including LONG/SHORT tests and gap rejection. It does not authorize entries.
- PR #348 remains OPEN/DRAFT, 343 commits / 43 changed files / 3,046 additions / 87 deletions; no submitted reviews. Prefer squash merge later to condense granular history, but do not merge now.
- Release gates: protected Personal Signals upstream is absent from PR base runtime; no verified isolated preview URL or Telegram iPhone WebView/initData proof; no final review. Keep fail-closed and Draft.
- No production Pages publication, Worker deploy, D1 migration, secrets change, Render service creation, FadeHost/main.py change, Paper Engine activation or real trading.


## 2026-12-28 — Hidden-state WebKit smoke race follow-up

- Mini App mobile WebKit failed on head `58e0caad...` because a ticker request already in flight before the test hid the document was counted after the baseline. App code has a visibility guard; the test ordering was race-prone.
- Fixed in `881582cf51c885d2bcec821ec2cffd624500525c`: hide document, wait for active fetch count to reach zero, then baseline and assert hidden refresh issues no request. Assertion retained.
- New head static build and read-only Worker tests passed; full browser/collector workflows still in progress at checkpoint. Keep Draft; no deploy/publish.


## 2026-12-29 — Mini App continuity and public trade-flow follow-up
- The integrated Mini App PR #348 is no longer open: it was merged into `research/telegram-mini-app`; server forecast auto-refresh PR #350 was merged and the static Mini App publication completed on 2026-12-28. See `chat_history/2026-12-28-miniapp-readiness-and-validation.md` and the current `chat_history/INDEX.md`.
- Resumed development on isolated branch `feature/miniapp-trade-flow-20261229`, base `research/telegram-mini-app` at `c26e881b9e0f83fb8bf9415717909d743a03de26`.
- Added bounded public BingX recent-trades API and UI panel; Draft PR #351 opened. It is not deployed/published and does not change GOLD SCALPER forecasts, ledger or production bot.
- Exact code-head Mini App validation #52413088380 SUCCESS; Worker/API component validation #52413050215 SUCCESS. PR exact-head CI remains pending.
- Do not merge, deploy Worker or publish Pages until separately approved. No main.py, FadeHost, production DB, secrets, private BingX API or real orders changed.


## PR #351 validation — 2026-12-29
- PR #351 head `d6cb749aff0debf384211f0853b444bb6196636b`: Mini App prototype validation #52413694195 SUCCESS and read-only API validation #52413694180 SUCCESS.
- Static preview artifact build #52413694256 SUCCESS; publish job SKIPPED. No production Pages publish, Worker deployment, D1 mutation or secrets change.
- PR remains Draft. A following documentation-only archive commit does not change Mini App or Worker code and must not be mistaken for a release.


## 2026-12-29 — final Mini App trade-flow race validation
- Added and passed a delayed SOL → BTC market-switch regression. An old SOL response is deliberately delayed; the new BTC response is also delayed; the UI must not display SOL data while BTC is pending.
- Mini App prototype validation #52414358210 SUCCESS on code head `d355e1b6d9fff47d101f2a74c7eb51dd44e7c128` (GOLD and Mini App Chromium/mobile WebKit, syntax, live read-only proxy smoke, static/API/security, isolated build/shutdown).
- Worker/API validation #52414058767 SUCCESS on Worker component head `259c9cc024091f9ba1263bb2872d947c0ac92cf6`; Worker source/tests unchanged since.
- PR #351 remains Draft. No merge, production Worker deployment, Pages publication, D1 mutation or secrets changes.
