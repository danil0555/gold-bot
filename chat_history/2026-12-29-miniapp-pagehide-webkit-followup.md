# Mini App pagehide / mobile WebKit follow-up — 2026-12-29

## Current state

- Parent Draft PR #351: https://github.com/danil0555/gold-bot/pull/351
- Branch: `feature/miniapp-trade-flow-20261229`
- Current code/test head at checkpoint: `06bdf3cbcfca580da390f05c10ce69351bf3e051`
- Latest validation: [Actions #52506565180](https://github.com/danil0555/gold-bot/actions/runs/52506565180) — in progress at checkpoint; do not claim success.
- Child Draft PR #352 (WebSocket) remains divergent from current parent branch: 79 commits ahead / 85 behind; merge base `2ac139d06c80387ad1168b262f31beea6837be89`.
- A clean integration branch `feature/miniapp-trade-ws-integration-20261229` was created from the parent branch for a later selective port. It has not yet received WebSocket code.

## Findings and changes

1. Commit `1367a843b93cbed6665b9828e64df536beb5c22f` added `getJson(..., {trackDiagnostics:false})` for recent-trades REST. The caller now records endpoint diagnostics only after request-generation, page-visibility, online-state and symbol checks.
2. Exact validation #52505168675 passed GOLD Chromium/WebKit and Mini App Chromium, but failed Mini App mobile WebKit with: `A delayed recent-trades response mutated the Mini App after pagehide`.
3. Root lifecycle gap: invalidating the in-flight request on `pagehide` did not independently prevent a later polling call while a synthetic pagehide left the document marked visible. Added `miniAppPageActive`, disabled on pagehide/hidden/offline and restored on pageshow/visible/online. Recent-trades success/error paths and retry now require the active page lifecycle.
4. The regression test now simulates pageshow after pagehide and waits for resume refresh requests to drain before arming the market-switch race fixture.
5. Validation #52505874005 and #52506226475 still failed at the subsequent delayed market-switch fixture assertion in Mini App Chromium. Added diagnostic state to that assertion in commit `06bdf3cbcfca580da390f05c10ce69351bf3e051`; inspect its next run #52506565180 before changing application logic again.

## Relevant commits

- `1367a843` — suppress stale trade diagnostics after pagehide.
- `df3e13c7` — suspend trade polling after pagehide.
- `0bfbb957` — resume trade polling after reconnect.
- `e75081ac` — restore page after pagehide regression.
- `27d90d4b` — drain resume refresh before market race.
- `349fbf2d` — restore visible WebView after pagehide.
- `06bdf3cb` — expose market race fixture diagnostics.

## WebSocket integration boundary

PR #352 contains valuable selected-symbol BingX public WebSocket code, but its app and lifecycle implementation is based on an older parent snapshot. In particular, its REST trade loader does not include the newer `trackDiagnostics:false` protection and its lifecycle invalidation omits newer derivatives-context state. Do not merge or force-rebase it. Selectively port the WS client, UI hooks, tests, static-asset workflow changes and live smoke workflow onto the clean integration branch while preserving current parent code and lifecycle guards.

## Safety

Both PRs remain Draft/unmerged. No Pages publication, Cloudflare Worker deployment, D1 mutation, secrets change, FadeHost/main.py or production bot modification, Telegram activation, Paper Engine activation, private account API, or real orders. No user action is required. Next: diagnose #52506565180, get exact-head Chromium + mobile WebKit and remaining validation green, then continue selective WebSocket integration.

## Follow-up checkpoint — market-switch retry defect

- Exact current code/test head: `1e15add0c64cd8cb3e464e2d407074282e8965fb`.
- Latest exact-head validation: [Actions #52507205101](https://github.com/danil0555/gold-bot/actions/runs/52507205101), in progress at checkpoint; no success claim yet.
- Previous run #52506565180 failed because the temporary diagnostic itself referenced page lexical variables from Node via `page.evaluate`, causing `ReferenceError: delayTradeSymbol is not defined`. Corrected in `e8bf463c` by reporting Node-side fixture state and reading only the DOM attribute through Playwright.
- Inspection of the market-switch sequence found a real application defect: after the old market's REST request was invalidated by a symbol change, the new market's load was queued via `tradeReloadPending`; however, the old request's `finally` block required `requestId===tradeRequestId` before retrying. Since the symbol change intentionally increments the generation, that guard prevented the newest market request from ever restarting. The pending flag remained set and the trade-flow panel stayed empty.
- Fixed in `1e15add0`: the `finally` retry now checks that the page is active, visible, online and Flow tab active, but does not require the completed stale request's generation to remain current. The response itself is still guarded by request generation and symbol, so the stale payload cannot render; only the newest selected symbol is re-requested.
- This fix preserves the pagehide safety: after pagehide/hidden/offline, `miniAppPageActive` is false or the document/network guard fails, so the queued retry is not launched until resume.

## Next
1. Inspect exact-head run #52507205101 and fix only any remaining demonstrated failure.
2. Once PR #351 exact-head browser validation is green, create a fresh WS integration branch from the latest validated parent head and selectively port the WebSocket client/UI hooks. Do not merge the diverged PR #352.
3. Keep all PRs Draft/unmerged and no production publication/deployment.


## Mobile WebKit pagehide assertion refinement

- Exact current code/test head at this checkpoint: `d2321b6b93ada19cf708c5851b18749e040dca4f`.
- Validation #52507205101 passed GOLD Chromium, GOLD mobile WebKit, Mini App Chromium, and then failed Mini App mobile WebKit at the pagehide tape assertion. The failure is specific to the tape snapshot comparison; the prior run's Mini App Chromium passed including the market-switch retry fix.
- The test had captured `innerText` before an offline → online recovery sequence and compared it after a simulated pagehide. This baseline was too early and `innerText` is layout-dependent in WebKit. Moved the baseline capture to immediately before the delayed pagehide request and changed both snapshots to DOM `textContent`, so the assertion detects actual text-node mutation rather than layout/visibility differences.
- Commits: `28aebafc` moves the baseline; `d2321b6b` compares `textContent`.
- Exact-head run #52507620624 was in progress at checkpoint, currently installing Chromium/WebKit. An earlier run #52507577189 also remained in progress on the baseline-only intermediate commit; prefer #52507620624 for the current test state.
- Do not call the lifecycle regression green until Mini App mobile WebKit passes on the exact current head.


## Final checkpoint — selective WebSocket integration passed

- Validated parent PR #351 code head: `389763d09aec118568f93f96c59e01e106422c1a`; exact-head Actions #52508114900 SUCCESS.
- Created a fresh stacked integration branch `feature/miniapp-trade-ws-integration-v2-20261229` from that validated parent, rather than merging the diverged PR #352.
- Draft PR #353: https://github.com/danil0555/gold-bot/pull/353; base is PR #351's feature branch, head is the new integration branch. PR remains open, Draft, unmerged.
- Integration code/test head: `6023a97c9c8946c4e665f91ce8766a43f9e4009f`.
- Exact-head Actions #52512263164 SUCCESS: GOLD Chromium and mobile WebKit; Mini App Chromium and mobile WebKit (including the new WebSocket fixture); frontend syntax; live read-only market proxy; live public BingX WebSocket protocol; static/API/security checks; isolated Render preview build and shutdown.
- Selective implementation: added `miniapp/trade-ws.js`; integrated start/stop hooks in current `miniapp/app.js`; loaded the client from `miniapp/index.html`; added browser fixture coverage and credential-free `miniapp/trade-ws-live-smoke.mjs`; updated CI and isolated preview asset copying.
- Lifecycle invariants: connect only while Mini App is active, visible, online and Flow tab selected; selected symbol only; stop on tab leave, symbol change, pagehide, hidden and offline; restart on resume; bounded in-memory dedupe/window; REST fallback when WS is unsupported, stale or reconnecting.
- Additional race guard: `stopTradeWs()` increments the REST trade request generation and clears pending retries, preventing an old REST response from overwriting the new WebSocket tape after stop/symbol/lifecycle transitions.
- WebSocket turnover is an estimate based on `price × quantity`; it is not complete exchange CVD and must not be presented as complete historical flow.
- No merge, Pages publication, production Worker deployment, D1 mutation, secrets changes, private BingX account API, Telegram activation, FadeHost/main.py or working bot changes, Paper Engine activation, or real orders.
- Next: inspect PR #353 checks and, if any new checks are still running, wait for their completion. Keep both #351 and #353 Draft/unmerged. Do not publish without separate explicit approval.


## Follow-up hardening — deduplication, symbol isolation and truthful status

- Added browser regressions for duplicate trade IDs and SOL → BTC selected-symbol switching. The duplicate ID must not change turnover or unique-trade count; after switching, the old market's tape is cleared and only the BTC subscription may populate it.
- Initial new test run #52512755962 failed because the UI's shared REST renderer ignored the WebSocket client's `window_label`. This was a real presentation gap, not a deduplication defect. Fixed in `41082b4bf040950dfcfd3bff5ec4c58e57383b54`: render the unique-trade window label and explicitly mark WebSocket turnover as an estimate (`p×q`). Exact-head Actions #52512825894 SUCCESS.
- Changed WebSocket error/reconnect and unsupported states to mark REST fallback as stale until a successful REST snapshot arrives. This avoids presenting a fallback state as live data.
- Final hardening code/test SHA: `3e1e384fd8aa47afd371d8b21ed9fcc051744d8d`.
- Exact-head Actions #52512980600 SUCCESS: GOLD and Mini App Chromium/mobile WebKit; duplicate-ID and symbol-switch browser regressions; JavaScript syntax; live read-only proxy; live public BingX WebSocket protocol; static/API/security checks; isolated Render preview build/shutdown.
- PR #353 remains Draft, open and unmerged, stacked on PR #351. No production publication/deployment or working bot changes.


## Follow-up hardening — server close and foreground resume

- Added deterministic browser coverage for server-initiated WebSocket close: stale REST fallback, REST refresh request, reconnect, and resubscription to the same selected BTC-USDT symbol.
- Added hidden → visible lifecycle coverage: the stream must stop while hidden and create a fresh selected-symbol connection/subscription on foreground resume.
- First attempt 5c5a8da24c7b001d0952ee68dac753f8cc34e484 failed in Mini App Chromium because the test called Node-side fixture counters from a browser-page predicate (tradeWsRouteConnections is not a page global). This was a test-harness scope error; GOLD SCALPER Chromium and mobile WebKit had passed before the Mini App step.
- Corrected the assertions to poll the Node-side fixture counters from the test process and leave only app-owned state checks inside page.waitForFunction.
- Corrected test SHA: 71237676ce70ca4f5a07916e3ce0c5da0da83566.
- Exact-head Actions #52514071975 was started for that SHA. At the time of this note, the run was still in progress at browser installation; no pass is claimed yet.
- PR #353 remains Draft/unmerged. No production publication, deployment, merge, or working Telegram bot changes.


## Foreground-resume assertion timing correction

- Exact-head Actions #52514071975 completed with failure at the Mini App Chromium browser step; GOLD SCALPER Chromium and mobile WebKit passed. Logs identify a timeout at the foreground-resume wait, which required `tradeWsClient.acked` before the test had separately confirmed the new fixture subscription.
- Adjusted the test to wait first for the new BTC-USDT client/target, then independently poll Node-side fixture connection and subscription counters. This removes the premature acknowledgement predicate while retaining the actual resubscription assertion.
- Test-only commit: `9c4a88d83bea882c50f6008611669e0bee78e2e2`. New exact-head CI result is not yet available; do not claim pass.
- No production code change in this correction. PR #353 remains Draft/unmerged; no production publication/deployment or working bot changes.


## Application lifecycle fix — force refresh on foreground transition

- Exact-head Actions #52568800427 failed at Mini App Chromium line 717 after GOLD SCALPER Chromium and mobile WebKit passed. The foreground-resume test timed out waiting for a new BTC-USDT WebSocket client/target.
- Inspection found a real lifecycle edge: the `visibilitychange` visible handler called `refreshAfterResume()` without force, so the 5-second resume-refresh throttle could suppress the refresh immediately after a hidden→visible transition. That could leave the selected-symbol stream stopped after foreground return.
- Fixed in `1270ef9b36c0ce81fa987fd92d6700f0483e8af0`: explicit visible transition now calls `refreshAfterResume(true)`, matching the existing forced `pageshow` and `online` recovery paths. This is a small production-code lifecycle correction, not just a test relaxation.
- Full exact-head CI for this fix is pending. No pass claimed yet. PR #353 remains Draft/unmerged; no production publication/deployment or working bot changes.


## Final lifecycle validation — exact-head success

- Foreground-resume fix commit: `1270ef9b36c0ce81fa987fd92d6700f0483e8af0` (forces `refreshAfterResume(true)` on visible transition).
- Exact-head Actions run #52573420716 completed with `success`: https://github.com/danil0555/gold-bot/actions/runs/52573420716.
- Passed all steps: Chromium and mobile WebKit for GOLD SCALPER; Chromium and mobile WebKit for Mini App, including server-close reconnect and hidden→visible foreground resubscription; frontend/Worker syntax; live read-only market proxy; public BingX WebSocket protocol; static/API/security checks; isolated Render preview build and API shutdown.
- PR #353 body updated with the additional lifecycle coverage and exact successful run. PR remains open, Draft, unmerged; head branch is still stacked on PR #351.
- Safety boundary unchanged: no production Pages publication, production Worker deployment, merge, private exchange API, real orders, or working Telegram bot changes.
- Next engineering focus: continue Mini App integration QA beyond the WS lifecycle, inspect the current screens and data-state transitions for remaining correctness/accessibility/mobile issues, and add targeted regression coverage. Keep the work on the feature branch and do not publish without explicit approval.


## Analytics copy alignment — follow-up validation pending

- During a read-through of `miniapp/index.html` after lifecycle validation, found that the Analytics tab still listed public trade flow and derivatives context (funding, basis, open interest) as future work even though those panels are already implemented above. This was stale roadmap copy and could mislead users about delivered functionality.
- Updated the block to describe actual coverage: trade flow and derivatives context are available, trade flow is limited to the current connection window, and liquidations remain unavailable until a source with verifiable coverage/timestamps is identified.
- UI copy-only commit: `54f6d335252765ae60c6c84b8271d6601dc5b455`.
- Exact-head full CI run #52580180960 is in progress; browser dependency installation is currently running. Do not claim this copy change validated until the exact-head run completes successfully.
- PR #353 remains Draft/unmerged; no production publication or deployment.


## Analytics copy alignment — exact-head validation passed

- UI copy commit: `54f6d335252765ae60c6c84b8271d6601dc5b455`.
- Exact-head Actions run #52580180960 completed with `success`: https://github.com/danil0555/gold-bot/actions/runs/52580180960.
- All workflow steps passed: GOLD Chromium/mobile WebKit; Mini App Chromium/mobile WebKit; frontend and Worker syntax; live read-only market proxy; public BingX WebSocket protocol; static assets/API/security boundaries; isolated Render preview build and API shutdown.
- The workflow validates commit `54f6d335252765ae60c6c84b8271d6601dc5b455`. The current branch/PR head is documentation-only descendant `bdfe6ea2314026769313d34b31ced3932e33e589`; application code is unchanged after the validated commit.
- PR #353 remains open, Draft, unmerged, and stacked on PR #351. No Pages publication, production Worker deployment, or working Telegram bot changes.
- Remaining QA gate: hosted Telegram iPhone WebView verification and final cross-screen UI audit; CI success alone is not release approval.


## Cross-screen UI audit — source and regression coverage review

- Reviewed the current Mini App entry markup, app controller, stylesheet and browser smoke coverage. Main views/sections are present for Overview, Chart, Analytics/Flow, Strategy, Journal/Personal Signals, Learning, Demo statistics, Control, Settings and More.
- Browser smoke explicitly exercises primary navigation state via `aria-current`, market selection via `aria-pressed`, responsive page width at 320/360/375/390/430 px, five-column bottom navigation, market switcher bounds, Journal local-note save/delete and XSS-as-text handling, Personal Signals fail-closed state (no protected API request), Strategy A/B and disabled addon disclosure, three-session research output and cost/period selectors, Learning, Demo disclosure, Control non-live disclosure and Settings safety states.
- Static markup scan found no duplicate element IDs; all 32 buttons have visible text or an accessible label (one intentionally hidden live-region toast is text-empty); all five form controls have IDs or accessible labels. Safe-area CSS, narrow-screen media rules, min-width/overflow guards and reduced-motion handling are present.
- Important product limitations remain explicit in the UI: Personal Signals are not connected to the working Telegram bot; Demo statistics are not a completed PnL simulation; Control is not connected to live decisions; account connection and real orders are disabled. These are not treated as delivered features.
- No new blocking defect identified in this source-level pass. This does not replace a real hosted Telegram iPhone WebView session; that remains a release gate. No application code changed in this audit.


## Telegram-hosted verification blocker — preview hosting is not currently provisioned

- Reviewed `.github/workflows/miniapp-validation.yml`: its Render preview step only runs `miniapp/preview/render-build.sh`, syntax-checks the generated `dist/` assets and asserts that all market API origins and Worker/Collector bundles are removed. It does not create or deploy a Render service.
- The workflow run #52580180960 has zero uploaded artifacts. Therefore there is no candidate-specific hosted preview URL from this CI run.
- `.github/workflows/miniapp-pages.yml` publishes only from `research/telegram-mini-app` and only through the explicit publication guard. PR #353 is on a separate feature branch. Publishing that branch to the production Pages URL would violate the current no-publication gate and would replace the existing site; it was not attempted.
- A source-level review confirms Telegram WebApp SDK `ready()` and `expand()` are called when `window.Telegram.WebApp` exists. Browser fixtures cover mobile WebKit, but cannot prove behavior in the real Telegram iOS WebView.
- A non-production hosted preview is now the only missing prerequisite for a meaningful real-iPhone Telegram check of this candidate. Creating a temporary Render Static Site on the free plan from the feature branch would be a separate public preview deployment; it has not been created because deployment/resource creation requires explicit user approval. The existing production URL and production Worker were not changed.
