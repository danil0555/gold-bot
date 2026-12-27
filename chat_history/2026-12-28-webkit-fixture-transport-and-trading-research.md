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
