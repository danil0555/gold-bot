# Mini App WebKit stability and Cloudflare build isolation — 2026-12-28

Repository: `danil0555/gold-bot`
PR: #348 — https://github.com/danil0555/gold-bot/pull/348
Feature branch: `feature/unified-miniapp-shell-20261227`
Base: `research/telegram-mini-app`
Validated code HEAD before this documentation checkpoint: `66cc1d3f1af39f6af5ea17a9b88d428af606900d`

## Cloudflare branch/build isolation

The user confirmed that the Cloudflare Worker `gold-scalper-shadow-collector` Build settings were saved with:
- Git repository: `danil0555/gold-bot`
- Production branch: `main`
- `Builds for Preview branches`: disabled
- `Disable builds`: off (builds are not globally disabled)
- Build command: none
- Deploy command: `npx wrangler deploy`
- Root directory: `miniapp/gold-collector`

This is intended to restrict production builds to `main` and prevent Preview builds from feature branches. The setting change was user-reported; it is not independently readable through the connected GitHub integration. No Worker deployment, D1 migration, secret change, or Cloudflare runtime change was performed.

The existing Cloudflare check on SHA `66cc1d3...` is stale relative to this settings change: it started at 2026-12-28 05:50:25 UTC and failed at 05:50:58 UTC, before the user changed/saved the settings. It is not evidence that the new configuration failed. A fresh feature-branch push is required to observe whether the Cloudflare app still creates a build/check. Treat any new `production/builds` execution as a stop condition; do not merge.

## Exact PR state checked

At 2026-12-28 09:10 Europe/Berlin:
- PR #348: OPEN, DRAFT, not merged, `mergeable=true`.
- Head SHA: `66cc1d3f1af39f6af5ea17a9b88d428af606900d`.
- Base branch: `research/telegram-mini-app`.
- Exact-head GitHub Actions:
  - Push validation #52234631968: SUCCESS.
  - PR prototype validation #52234637344: SUCCESS.
  - PR read-only API validation #52234637294: SUCCESS.
  - PR static preview build #52234637386: SUCCESS; publish job was SKIPPED.
- Cloudflare Workers Builds check ID `161530147945`: FAILURE, but its timestamp predates the Cloudflare setting change.
- The GitHub Actions checks include Chromium and mobile WebKit, syntax, static/API/security checks, and isolated Render build. These checks do not prove Telegram iPhone WebView authorization or a deployed preview URL.

## WebKit fixture fix

Latest code commit `66cc1d3f1af39f6af5ea17a9b88d428af606900d` changed only the browser smoke fixture/navigation coordination:
- Track active fetch count.
- Before deliberate document navigation, mark the old document hidden and wait for in-flight fetches to drain.
- Do not weaken assertions or change application behavior.

This resolved the intermittent WebKit access-control/pageerror failure in two independent complete runs (#52234631968 and #52234637344). All browser and downstream validation steps passed.

## Remaining release/integration gates

- Observe a fresh feature-branch push after the Cloudflare settings change. Do not merge if Cloudflare still initiates a production build or if the isolation is unclear.
- Keep PR #348 Draft until final review and required checks are clear.
- No GitHub Pages production publication.
- No Cloudflare Worker deploy, D1 migration, secret change, Render service creation/deploy, FadeHost or `main.py` change.
- Personal Signals remain unavailable/unverified end-to-end: PR base runtime does not start the protected FadeHost signal API. Do not expose SQLite or bypass Telegram WebApp initData authentication.
- Obtain a verified isolated preview URL before requesting iPhone Telegram WebView/initData verification.
- Expand read-only GOLD live endpoint coverage (schedule, depth, schedule-aware quote, intervals); current live evidence covers fixed contract `NCCOGOLD2USD-USDT` and fresh M1 klines only.
- Keep `GOLD_PAPER_ENGINE_ENABLED=false`, Paper Engine/virtual ledger disabled, and real orders disabled.

## Next action

After the Cloudflare settings update, create/observe one documentation-only feature-branch push. Confirm that GitHub Actions pass and that Cloudflare does not create a new Worker build from the feature branch. If it does, stop and inspect Cloudflare branch-control settings before any further pushes or merge.


## Post-change feature-branch trigger test

- User confirmed Preview branch builds were disabled and saved after Production branch was set to `main`.
- Created a harmless documentation-only change inside the Worker root, `miniapp/gold-collector/README.md`, commit `035cf47c2197b6412783cf49e1e36157d3391492`. No Worker source, Wrangler config, D1, secrets or runtime settings changed.
- On this commit, GitHub created normal repository validation/build checks, but no Cloudflare `Workers Builds: gold-scalper-shadow-collector` check appeared. This is positive evidence that disabling Preview branch builds stopped the feature-branch Worker build trigger. It is not proof about future production-branch deployments; those remain attached to `main`.
- At the latest poll: static build job #52237394264 SUCCESS and Pages publish SKIPPED; one validation job #52237394305 SUCCESS; remaining validation jobs #52237394335, #52237394297 and #52237389796 were still in progress. No Cloudflare Worker build was created for the test commit.
- PR #348 remains OPEN/DRAFT/unmerged. Latest test commit is `035cf47c2197b6412783cf49e1e36157d3391492`; mergeability was true at last poll.
- Keep the PR Draft and do not merge yet: protected Personal Signals upstream, iPhone Telegram WebView/initData verification and verified isolated preview URL are still outstanding. Broader live GOLD schedule/depth/conditional quote coverage is also incomplete.


## Final validation checkpoint on documentation-cleaned feature head

- Latest code/docs cleanup commit: `d37c2ab99a0f80bc3efdd002b69836afddb024b0`. It removes the temporary Cloudflare test marker from `miniapp/gold-collector/README.md`; no Worker code or runtime config changed.
- PR #348 remains OPEN, DRAFT, unmerged, mergeable; base `research/telegram-mini-app`. GitHub reports 343 commits, 43 changed files, 3,046 additions and 87 deletions. The history consists of many small, narrowly scoped implementation/test/documentation commits from the Mini App work. There are no submitted PR reviews or review comments. Prefer squash merge if/when all release gates are satisfied, to avoid importing 343 granular commits into the target branch.
- Push workflow #52237663998: SUCCESS. It completed GOLD SCALPER Chromium and mobile WebKit, Mini App Chromium and mobile WebKit, syntax, live market-proxy smoke, static/API/security checks, and isolated Render build.
- PR workflows on the same head:
  - #52237670259 Mini App prototype validation: SUCCESS.
  - #52237670205 Mini App read-only API validation: SUCCESS.
  - #52237670269 GOLD shadow collector validation: SUCCESS.
  - #52237670268 GOLD SCALPER static preview build/artifact: SUCCESS; publish job SKIPPED.
- Live read-only crypto proxy evidence from push run #52237663998:
  - All 14 approved ticker symbols returned with valid price/change fields and expected CORS.
  - BTC depth returned 20/20 levels; BTC 15m candles returned 120.
  - SOL, SUI and ETH each returned 20/20 depth and 100 M1 candles.
  - SOL M5/M15/H1 requests passed the live validation loop.
- Live GOLD evidence from static preview build #52237670268:
  - Public Worker verified active fixed contract `NCCOGOLD2USD-USDT`.
  - Public Worker returned 60 fresh M1 candles with valid timestamp and freshness (under 120 seconds).
  - This is a read-only live check; the Pages artifact was uploaded but the publish job was skipped. No production Pages publication occurred.
- GOLD collector validation #52237670269 passed: source and tests, Telegram notification migration safety, isolated optional paper-ledger schema, D1 provenance/lineage/depth schema tests, and manual deploy/migration workflow safety checks. No D1 migration or Worker deploy was run.
- Cloudflare branch isolation: on test commit `035cf47c...`, and again after removal of the temporary marker on `d37c2ab...`, GitHub check-runs showed normal repository workflows but no `Workers Builds: gold-scalper-shadow-collector` check. Together with the user-confirmed settings (`Production branch=main`, Preview branch builds disabled), this is positive evidence feature pushes no longer trigger Cloudflare Preview builds. The only Cloudflare bot comment still references the pre-change failure on `66cc1d3...`, whose decoded status explicitly says `deployment_state=Not deployed`.
- GOLD movement-event detector audit: the UI uses the independent closed-M1 `movement-detector.mjs` to surface pre-breakout compression, impulse expansion, range breakout and failed-breakout reversal. Unit tests cover LONG/SHORT impulses and breakouts, failed breakouts in both directions, compression, zero-volume diagnostic behavior, and gap rejection. This is opportunity detection, not entry authorization or a calibrated forecast.
- Remaining blockers are unchanged:
  1. Personal Signals upstream is not started in the PR base runtime; keep the feature fail-closed and do not claim end-to-end availability.
  2. No verified isolated preview URL exists for the user to test Telegram iPhone WebView/initData.
  3. No PR reviews have been submitted; a final code/release review is still required.
- Do not mark PR ready or merge yet. Keep Draft until the protected Personal Signals integration decision, preview/WebView verification, and review are resolved. No production Pages publish, Worker deployment, D1 migration, secrets change, Render service creation, FadeHost/main.py change, Paper Engine activation, or real trading.


## 2026-12-28 — follow-up: hidden-document smoke-test race

- On feature head `58e0caadbe255ac9f00676d63c1f95a6df0bf586`, all three validation workflows completed except the Mini App mobile WebKit job, which failed at `miniapp/browser-smoke.mjs:170`: a ticker request was observed after the test marked the document hidden.
- The application already guards `loadLiveMarket()` with `document.visibilityState==='visible'`. The smoke test took its ticker-request baseline before draining fetches already in flight. A request begun while visible could therefore complete/be observed after the baseline and be misattributed to a hidden-state refresh. This is a test synchronization race, not evidence that the app's hidden-state guard failed.
- Corrected the test ordering: mark the document hidden first, wait for `window.__activeFetchCount===0`, then take the ticker-request baseline and explicitly invoke `loadLiveMarket()`. This mirrors the existing active-fetch drain discipline used before deliberate navigation and does not weaken the assertion.
- Fix commit: `881582cf51c885d2bcec821ec2cffd624500525c`.
- On the new head: static build SUCCESS, publish SKIPPED, read-only Worker tests SUCCESS. Browser smoke and collector validation were still in progress at the last poll; do not call the full validation green until they finish.
- Cloudflare Workers Builds check remains absent on the new feature commit; no Worker deployment or Pages publication occurred.
