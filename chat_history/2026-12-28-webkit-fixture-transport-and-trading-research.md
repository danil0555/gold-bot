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
