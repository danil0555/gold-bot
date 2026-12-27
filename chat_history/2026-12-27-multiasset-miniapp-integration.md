# Multi-market GOLD SCALPER Mini App integration — 2026-12-27

## Decision

Stop expanding market-data collection. Reuse the existing 90-day M1 archive and already-deployed public BingX market proxy. Integrate SOL and SUI as observation markets, ETH as a control, and retain GOLD as the existing control.

## Implementation

- Added market selector: GOLD, SOL, SUI, ETH.
- GOLD keeps its verified `/api/v1/gold/*` contract, quote, forecast, Telegram and virtual-ledger paths.
- SOL/SUI/ETH use existing read-only `/api/v1/klines` and `/api/v1/depth` endpoints. No new Worker endpoint or collector was added.
- Crypto Bid/Ask is explicitly a public order-book snapshot, not an executable fill; snapshots older than 10 seconds are rejected.
- Crypto has no transferred GOLD forecasts. GOLD-only forecast cards, Telegram controls, model-bias card and virtual ledger are hidden while a crypto market is selected.
- Added request-generation guards for contract, candles, depth and quote fetches. Old responses from a previously selected market cannot overwrite the current selection.
- Extracted the frozen past-only M1 movement detector into a shared pure module used by both the Mini App and research collector.
- Added observation-only events for pre-breakout compression, impulse expansion, range breakout and failed-breakout reversal. It uses closed M1 bars, prior-only baselines, independent LONG/SHORT events and the latest contiguous segment. Missing minutes are never filled; volume is diagnostic only.
- Events are not forecasts, trade entries, probabilities, execution approvals or PnL. The UI does not hard-filter candidates.
- Static Pages artifact includes only the detector runtime module, not Worker/collector source or test files.

## Validation

- PR: https://github.com/danil0555/gold-bot/pull/347
- Branch: `feature/gold-multiasset-miniapp-ui-20261227`
- Exact tested code head: `a334e37d1c13df7a15719d4099abe08dcc0010f6`.
- Prototype/browser run #52093730380: SUCCESS. Chromium and mobile WebKit passed the dedicated multi-market test and the existing root Mini App smoke test; the live read-only market-proxy smoke test and static/security checks also passed.
- API/security run #52093732213: SUCCESS.
- Static artifact build run #52093732312: SUCCESS; the publication job was SKIPPED. This is not a Pages deployment.
- GOLD shadow collector validation run #52093732224: SUCCESS; no collection job was started.
- Synthetic detector tests cover compression, impulse, breakout, failed-breakout in both directions, zero-volume diagnostic handling, and fail-closed behavior on M1 gaps.
- The exact-head browser test verifies GOLD → SOL → SUI → ETH, crypto-only observations, GOLD-only panels hidden on crypto, and a delayed SOL response not overwriting the newer SUI selection.
- The separate Cloudflare Workers Builds check for this Worker is asynchronous and has repeatedly failed with status `Not deployed` on earlier commits. For head `a334e37`, the Cloudflare check later completed `failure` (build ID `fb6294d7-6d54-448d-a927-53df87d01484`); Cloudflare reports no deployment URL. The failure reason is not exposed in the GitHub check. Do not treat this as a successful Worker preview or production deployment.
- The Worker config `miniapp/gold-collector/wrangler.toml` contains a production D1 binding and an empty `[previews]` block. Cloudflare's current documentation says Preview settings do not inherit production bindings and D1 Previews must bind to a Preview-safe database. This is a concrete configuration gap, but the inaccessible build log means it is not confirmed as the build's root cause. Official docs: https://developers.cloudflare.com/workers/previews/configuration/ and https://developers.cloudflare.com/workers/previews/resources/.
- Do not point Preview at production D1, create or migrate a remote D1 database, or change Cloudflare settings without separate explicit approval.

## Safety / deployment boundary

- Cloudflare Worker Production branch confirmed by user: `feature/gold-scalper-module`.
- PR branch: `feature/gold-multiasset-miniapp-ui-20261227`; PR base: `research/telegram-mini-app`.
- PR #347 remains Draft and unmerged.
- No Pages publication, Worker deployment, D1 access/migration/write, secrets, Cron, Telegram, FadeHost, Paper Engine, real trading or production-branch changes.
- No additional market-data collection was triggered. The recurring capture automation remains disabled.

## Next step

Only after all validation is complete, request separate explicit approval to merge the Draft PR into `research/telegram-mini-app). Pages publication and Worker/D1 Preview remediation remain separate decisions. The live Mini App has not yet changed.


## Follow-up verification — 2026-12-27

- Reconciled current PR head `ac6988eaca5fe56e8e14796c0404d897759553f2`: PR #347 remains OPEN, Draft, unmerged, base `research/telegram-mini-app`.
- Exact-head Actions runs: browser prototype #52093957520 SUCCESS (Chromium + mobile WebKit; live proxy substep SKIPPED on this PR event); read-only API/security #52093957568 SUCCESS; static artifact build #52093957552 SUCCESS; collector validation #52093957573 SUCCESS. Pages `publish` job was SKIPPED.
- Static artifact #17970140610 exists (110,984 bytes; SHA-256 `2d482714a5f8bfebf54f8e5d8d030dad4d4a581d27ac861df0feb198ddbbc415`), expires 2026-12-28 10:19:53 UTC. It is an artifact, not a deployment.
- Cloudflare check on the same head failed; Cloudflare PR comment explicitly says `Not deployed`, with no Preview URL. Build ID `3fe3bd5c-eafc-41e7-ad56-e0d85d0f4367`.
- Strong, unconfirmed root-directory diagnosis: the Cloudflare dashboard screenshot previously showed Root directory blank, while the connected Worker Wrangler config is nested at `miniapp/gold-collector/wrangler.toml` and there is no root-level Wrangler config. Current Cloudflare docs state Root directory controls where Workers Builds runs and explicitly recommend setting each monorepo Worker root to its project directory; the troubleshooting guide identifies a missing Wrangler config in the configured root as a build failure. Thus the likely dashboard root should be `miniapp/gold-collector`. This is not confirmed without the private build log. Sources: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ and https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/.
- Separate Preview blocker remains: Preview D1 bindings are not inherited from Production. Do not bind Preview to production D1 or create/migrate a separate D1 database without explicit approval.
- Publication workflow review: merging PR #347 alone does not publish Pages. `miniapp-pages.yml` requires a manual `workflow_dispatch` with `confirm_publication=true` (or its documented marker path); `gold-scalper-static-pages.yml` similarly skips publication on PR and requires the approved marker on a push to the research branch.
- No repository code/runtime change, merge, Pages publication, Worker deployment, D1 access/migration/write, secrets, Cron, Telegram, FadeHost or market-data capture was performed in this follow-up.


## Exact-head reconciliation and focused code review — 2026-12-27 10:30 UTC

- Current PR head: `9b589dda821d262e68227304ab320bfebbc5509d`; PR #347 OPEN, Draft, unmerged, base `research/telegram-mini-app`.
- Exact-head Actions: Mini App read-only API #52095069458 SUCCESS; GOLD static preview build #52095069459 SUCCESS; GOLD shadow collector validation #52095069451 SUCCESS; Mini App prototype/browser #52095069452 SUCCESS.
- Static preview workflow built and uploaded artifact #17970685333 (110,986 bytes; SHA-256 `ba64240e98c40a2d84ed0240cfb16fc3e4bc6d8ce26b3a6c8da6cb7fd6be0010`). Its `build` job passed; its `publish` job was SKIPPED. This is a validated Pages artifact, not a live publication.
- Cloudflare PR comment for this exact head reports Worker `gold-scalper-shadow-collector` Failed / Not deployed; build ID `256e3d3a-ab9f-479e-8377-d122b4d980d5`; no Preview URL. The root-directory mismatch remains a likely but unconfirmed cause. No Worker deployment occurred.
- Focused review of `miniapp/gold/gold.js`, `miniapp/gold/movement-detector.mjs`, `miniapp/worker/src/index.js`, and `miniapp/gold-collector/wrangler.toml`: crypto symbols SOL/SUI/ETH are allowlisted in the existing public routes; candle/depth requests are read-only; UI labels crypto quotes as non-executable book snapshots; crypto GOLD-only forecast/Telegram/ledger panels are isolated; stale request generations are checked; detector uses closed M1 bars and fails closed on gaps. No critical defect was confirmed in these reviewed paths. This is a focused review, not a guarantee of zero defects.
- No code/runtime change, merge, Pages publication, Worker deployment, D1 access/migration/write, secret change, Telegram action, Paper Engine, real trading, or market-data capture was performed.


## User approval and integration merge — 2026-12-27

- User explicitly authorized continuing the previously gated integration, merge and publication work.
- PR #347 was marked Ready for review; current head `be36692b92358f91f83b965b9e0acb8e0e55634e` passed all four exact-head Actions: browser #52095817653, API/security #52095817660, static preview build #52095817655 and collector validation #52095817651.
- PR #347 squash-merged into `research/telegram-mini-app`. Merge commit: `f46380b7dba60825cd52ed906d78caaab5d94e2d`. Production/main branch was not changed.
- User authorized proceeding with Pages publication. Triggering the explicitly gated static Mini App publication via the `[publish-approved-miniapp]` push marker. The push-triggered workflow's Worker deploy job is guarded to run only on manual workflow_dispatch; this path publishes static Pages only.
- No Worker deployment, D1 access/migration/write, secrets, Telegram, FadeHost, Paper Engine, real trading or market-data capture performed. Gold collector Cron in `miniapp/gold-collector/wrangler.toml` remains untouched and not deployed.


## Publication and scheduled collector deployment — 2026-12-27

- Static Mini App Pages publication run #52096044576 completed SUCCESS. Pages deployment ID/build version: `a5eaf4b320362eac4786b839c7589a7c53f3d688`. Uploaded artifact #17970049038 (117,571 bytes; SHA-256 `a9a27ffea0217330ed30dd89977889e4780450f0644cef7d049f7f675c6dd348`). GitHub Pages reported success; environment URL from deploy log: `https://danil0555.github.io/gold-bot/`. Public entry points: `/gold-bot/` and `/gold-bot/gold/`.
- Static bundle was explicitly assembled from root Mini App assets plus GOLD module files. Build asserted that `_site/worker` and `_site/gold-collector` are absent; tests are excluded. The Worker deploy job in this Pages run was SKIPPED.
- Research-branch push smoke run #52095986206 SUCCESS: Chromium and mobile WebKit multi-market tests; root Mini App browser tests; static/security checks; live existing public proxy smoke. Live proxy returned 14 ticker symbols, BTC depth 20/20 levels and 120 BTC 15m candles.
- After user explicitly authorized all further integration/deployment steps, isolated GOLD shadow collector deployment workflow #52096149465 completed SUCCESS. Before deploy: all collector tests passed; required Cloudflare secrets were present; remote D1 provenance schema check passed; remote `pragma_foreign_key_check` returned zero rows (no FK violations). No migration was run.
- Deployed Worker `gold-scalper-shadow-collector`, version `05918b3c-240b-45a9-a768-4c675a0dd524`, URL `https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev`, Cron `* * * * *` (once per minute). Health endpoint check passed. Worker is bound to the dedicated `gold-scalper-research` D1. `GOLD_PAPER_ENGINE_ENABLED=false`; deployment output explicitly reports separate D1 research writes and no exchange orders. The Telegram bot token secret was installed for the authenticated, opt-in notification path; delivery is limited to enabled subscriptions/outbox items and does not create exchange orders.
- The deployment did not run D1 migrations, modify main/FadeHost runtime, enable Paper Engine, enable real trading, or collect multi-asset forward tapes. The scheduled GOLD public-data collector is now active; unlike the previous paused state, it will collect GOLD-only market data every minute into the dedicated research D1.
- Cloudflare GitHub App PR Preview failure is no longer a blocker to the production collector deployment: the direct approved Wrangler deployment succeeded. No change was made to Cloudflare Workers Builds Root directory or Preview D1 configuration; Preview remains a separate concern.


## Collector health-version reconciliation — 2026-12-27

- The first post-deploy health check returned HTTP 200 but exposed an older payload shape/mode. This was treated as a version-propagation/serving mismatch, not accepted as full runtime verification.
- Updated .github/workflows/gold-collector-deploy.yml to validate the exact health contract, with no-cache retries: service name, mode scheduled-read-only-forecast, symbol NCCOGOLD2USD-USDT, paper_engine_enabled=false, telegram_delivery_configured=true, and dedicated-D1-only write scope.
- Re-deployment run #52096383869 SUCCESS. The exact runtime health assertion passed: “Collector runtime verified: paper engine disabled; Telegram path configured; dedicated D1 only; no exchange orders.”
- Current deployed Worker version: 5db60f87-9dab-4c8a-93de-ca4e2824ee5b; endpoint https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev; Cron * * * * *.
- Thus the initial discrepancy is resolved by a subsequent deployment and strict health verification. The collector's actual D1 row growth/forecast yield still requires a separate post-deploy data-quality audit; health success alone does not establish that each scheduled collection succeeds.


## First scheduled D1 capture audit — 2026-12-27

- Read-only audit workflow #52096552711 completed SUCCESS. All 27 audit steps passed, including remote migration listing, Worker token verification, Telegram bot identity, Worker health/API, schema/DDL, FK integrity, data freshness, failure attribution, forecast/outcome reconciliation, Telegram subscription/outbox and depth-history checks.
- Since deployed Worker version 5db60f87 (deployment timestamp 1798368093000): 2 scheduled collection runs, 2 SUCCESS, 0 ERROR. Latest completed at 1798368168153.
- New provenance since deployment: candlesM1 2 captures / 2 mapped rows; candlesM5 2 / 2; contractSpecs 2 / 2; quotes 2 / 2. Latest capture timestamps are approximately 10:42:48 UTC. D1 reads reported changed_db=false and rows_written=0 during this audit.
- Overall D1 snapshot at audit time: collection_runs 5,596 rows (4,030 successful historical rows); gold_candles M1 4,503 rows; M5 969; gold_quotes 4,030; gold_forecasts 243 (211 SIGNAL overall, historical population). Historical errors include BingX 100410 and 100503, but no failures since current deployment.
- One new forecast in the last 24h: `gold-1798368000000`, class OBSERVATION, later resolved AMBIGUOUS with reason ENTRY_AND_BARRIER_IN_SAME_CANDLE. It is not a trade signal and is excluded from hit-rate win/loss. No new signal forecasts and no Telegram outbox rows in the last 24h.
- Telegram API token verified active and identifies `@ZolotoAnalitiiikBot`. D1 has one subscription row but enabled_count=0; do not override the opt-out. Telegram delivery path is configured but currently has no enabled subscribers.
- Historical order-book depth table has 63 snapshots across 63 collection runs, with zero request/response ordering violations; two new scheduled cycles completed after deployment.
- Conclusion: the collector is now demonstrably executing and persisting public GOLD data to the isolated research D1. Two cycles are only an initial smoke sample, not proof of long-term uptime or a strategy edge. Continue monitoring; do not tune strategy from this tiny sample.


## Post-deploy data-quality findings and crypto proxy smoke expansion — 2026-12-27

- Read-only D1 audit #52096552711 completed SUCCESS (27/27 steps). Worker API token active; token resolves to target Worker; Telegram token resolves to @ZolotoAnalitiiikBot; deployed /health reports mode scheduled-read-only-forecast, paper_engine_enabled=false, telegram_delivery_configured=true. Forecast API returned the expected GOLD schema.
- Since version 5db60f87: 2 scheduled runs, both successful, 0 failures. New provenance captures: candlesM1 2, candlesM5 2, contractSpecs 2, quotes 2; 2 mapped rows for each dataset.
- Latest new forecast gold-1798368000000 is OBSERVATION and was resolved AMBIGUOUS (ENTRY_AND_BARRIER_IN_SAME_CANDLE). This is correctly excluded from signal win/loss statistics. Only 1 forecast row was created in the last 24h; 0 were SIGNAL; Telegram outbox had 0 new rows.
- Telegram subscription state: 1 row, 0 enabled. Token is valid, but no user has an enabled subscription. Preserve this state; no opt-in was forced.
- D1 snapshot: 5,596 collection_runs (4,030 successful historical rows), 4,503 M1 candles, 969 M5 candles, 4,030 quotes, 243 total forecasts (211 historical SIGNALs). Depth table: 63 snapshots across 63 runs; zero request/response timestamp-order violations. No FK violations.
- Historical BingX failures include 15 instances of code 100410 and 2 of 100503; none occurred since current deployment. Two post-deploy runs were clean.
- Expanded .github/workflows/miniapp-validation.yml live proxy smoke to check SOL, SUI and ETH read-only depth and M1 kline routes in addition to BTC. Run #52096820616 is in progress; no production code or Worker was changed by this test expansion.


## Live multi-market proxy verification — 2026-12-27

- Expanded read-only live proxy smoke run #52096820616 completed SUCCESS. Chromium and mobile WebKit multi-market browser tests passed; root Mini App Chromium/WebKit smoke passed; JavaScript syntax and static/security checks passed.
- Existing proxy live checks passed for 14 ticker symbols and BTC (20/20 depth levels, 120 candles).
- New direct live checks passed for SOL-USDT, SUI-USDT and ETH-USDT: each returned 20/20 depth levels and 50 valid 1m candles. No upstream rate-limit fallback was needed for these three markets.
- This confirms the existing deployed read-only Worker supports all three crypto observation markets. No Worker redeploy was necessary; the test workflow change does not alter the published static app.
