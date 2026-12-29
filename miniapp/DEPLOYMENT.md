# Mini App publication and next integration steps

## Current published state
- Public GitHub Pages deployment completed successfully in Actions run #50545629628:
  https://github.com/danil0555/gold-bot/actions/runs/50545629628
- Expected project URL: https://danil0555.github.io/gold-bot/
- The deploy job succeeded for checkout, Pages configuration, static artifact assembly, artifact upload and deployment.
- The artifact is assembled from exactly three files in `research/telegram-mini-app`: `miniapp/index.html`, `miniapp/styles.css`, and `miniapp/app.js`.
- The Pages site is public. Do not treat successful Actions status as proof that a browser on every network can load the URL; verify actual reachability separately.
- The frontend is still a static prototype. Watchlist quote values, chart, sample signals and settings remain demo unless a verified read-only market proxy is configured.
- The Cloudflare Worker resource `gold-bot-miniapp-market-proxy` has now been created manually in the Cloudflare dashboard and shows `Ready`. Its current deployed version is the initial Hello World placeholder, not the repository proxy code. The repository Worker source is not included in the Pages artifact.
- Telegram WebApp SDK is loaded and `ready()` / `expand()` are called inside Telegram.
- There is no backend verifying Telegram `initData`. Do not expose personal signal history, user settings or account data until a server validates Telegram `initData`.

## Publishing workflow and scope
- Active workflow: `.github/workflows/static.yml` on `main`.
- It is manual-only and requires the boolean input `confirm_publication=true`.
- It checks out `research/telegram-mini-app` and copies only the three frontend files listed above to `_site`.
- It does not publish Worker source, planned-task documents, repository source files, credentials or database files.
- Do not use the GitHub-generated generic Jekyll or Static HTML workflow; the generic workflow may publish the wrong branch or the entire repository.
- User approved public publication of the demo-only static app on 2026-12-20.

## Hosting suitability note
- GitHub Pages is currently being used only as a public prototype/preview host. GitHub's Pages policy excludes sites primarily intended to provide commercial SaaS or facilitate commercial transactions; before turning this trading dashboard into an operational or commercial service, move the frontend to an appropriate application host rather than assuming Pages is a permanent production host. Source: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits.
- Cloudflare Workers Free currently includes 100,000 requests/day and 10 ms CPU per HTTP invocation. At one browser refresh per minute, a single active client is about 1,440 proxy requests/day before cache effects; monitor aggregate usage if multiple users are added. Source: https://developers.cloudflare.com/workers/platform/limits/.

## Read-only market proxy draft
- Worker path: `miniapp/worker/`.
- Upstream: public BingX USDⓢ-M ticker endpoint; no BingX credentials are used.
- Strict exact `APP_ORIGIN` CORS allowlist, fixed 14-symbol universe, GET-only API route, 10-second edge cache, 8-second upstream timeout, no account/order endpoints and no arbitrary upstream URL.
- GitHub Actions runner received HTTP 403 from BingX. Cloudflare Worker egress is not yet verified.
- Frontend API meta URL remains intentionally blank; it does not claim live prices.
- Cloudflare integration is not connected in this workspace. Do not request or paste API tokens in chat.

## Next steps
1. Verify the Pages URL in a normal browser and confirm the page renders; GitHub documents that Pages publication can take up to 10 minutes after deployment.
2. Obtain authorized Cloudflare account access through a supported connection or have the account owner configure the Worker; do not store credentials in frontend files.
3. The Worker config already sets `APP_ORIGIN` to `https://danil0555.github.io` (scheme + host only; no `/gold-bot/` path). Once both GitHub secrets are added, run the manual deployment workflow from `research/telegram-mini-app`, confirm the checkbox, then test upstream connectivity and CORS from the real site.
4. Only after Worker tests pass, configure the frontend API URL and publish a new static artifact.
5. Configure the Telegram BotFather menu button only after the public URL and market proxy have been tested.
6. A separate read-only authenticated API is still required before displaying personal bot signals, user settings or bot health.

## Manual Cloudflare Worker deployment workflow
- Added `.github/workflows/miniapp-worker-deploy.yml` on `research/telegram-mini-app`.
- It is `workflow_dispatch` only, defaults its confirmation checkbox to false, refuses to run from any other branch, validates the Worker source/tests, and deploys only `miniapp/worker/` using the official Wrangler GitHub Action.
- It requires repository Actions secrets named `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Neither value is stored in source code or printed by the workflow. Creating this new Worker requires a token with Workers Admin; after creation, access can be narrowed to the specific Worker with Workers Editor where supported.
- The user has created and saved an Account API Token scoped to `Specified Workers` → `gold-bot-miniapp-market-proxy` with the `Editor` role and a 90-day expiration. The token value must never be sent in chat or committed. GitHub repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are still awaiting confirmation; their presence cannot be inspected through the connected GitHub integration. The workflow has not been dispatched and the repository proxy code has not yet been deployed.
- Creating a new Worker generally requires Cloudflare Workers product `Admin` permission; editing/deploying an already-created Worker can use `Editor` scoped to that Worker. Use the narrowest account/Worker scope possible. See Cloudflare authorization docs.

## Safety invariants
- No FadeHost production changes, no bot runtime or DB changes, no strategy/risk changes.
- No real orders; `REAL_TRADING_ENABLED=False` remains unchanged.
- Never put Telegram bot token, BingX API secrets, private data, or DB files in the static site.
- Do not configure BotFather until the HTTPS URL is actually verified.

## Current Worker deployment update (2026-12-20)
- The user created the Worker resource `gold-bot-miniapp-market-proxy` in Cloudflare and added GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- Deployment workflow run #50553546521, attempt 2, succeeded: https://github.com/danil0555/gold-bot/actions/runs/50553546521.
- Cloudflare deployed version `e05dd88c-3a9f-424f-87f1-c1331b583e8f` at https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev.
- `miniapp/worker/wrangler.toml` compatibility date changed to `2026-12-18` after Cloudflare rejected the prior future date.
- Frontend API meta URL was set to the deployed Worker endpoint in commit `106bb9fea01b68497f6f11bdce89c36c0dee9a1b`. The corresponding Pages publication and browser-level CORS/live-data verification are not yet confirmed.
- Do not claim live prices until the published page is loaded and the Worker returns all 14 symbols with the expected CORS header. Signals, chart, bot status and settings remain demo/static; only the market ticker/watchlist can become live.
- No FadeHost production, database, strategy, risk, or trading-order changes. Real orders remain disabled.

## Verified current state — 2026-12-20 (supersedes earlier pending notes)
- GitHub Pages was successfully published from the main workflow, which checks out the approved research/telegram-mini-app branch and copies only the three static frontend files. Successful run: #50554250523. Public URL: https://danil0555.github.io/gold-bot/.
- The deployed Cloudflare Worker is https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev.
- Live integration smoke test succeeded in Mini App validation run #50554338101: request sent with Origin: https://danil0555.github.io, HTTP response was successful, CORS header matched exactly, all 14 approved symbols were returned, and each price/change field passed numeric validation. Log reported: Live proxy OK: 14 symbols; source=BingX public USDⓢ-M ticker.
- This verifies the Worker-to-BingX public ticker path from GitHub Actions and the configured CORS response. It does not yet verify the page loaded inside the Telegram iOS WebView or that Telegram's menu button has been configured.
- Only market ticker/watchlist quotes are live-capable. Chart, sample LONG/SHORT cards, bot status and settings remain demo/static. No API currently reads production `signals` or `signal_events`.
- Next user-only setup: configure the Telegram BotFather menu button to open the public URL. Do not expose personal data or add order controls.
- No FadeHost production, database, bot strategy/risk, or order changes; real orders remain disabled.

## Authoritative checkpoint — 2026-12-20, Telegram launch confirmed
- The user completed BotFather `/setmenubutton` for `@ZolotoAnalitiiikBot`, supplied the HTTPS project URL, and confirmed that the Mini App opens successfully inside Telegram.
- Public Mini App URL: https://danil0555.github.io/gold-bot/
- Cloudflare Worker `gold-bot-miniapp-market-proxy` is deployed at https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev.
- GitHub Actions run #50554338101 succeeded. Its live smoke test sent the exact allowed browser Origin, received HTTP success and the matching CORS header, and validated numeric ticker data for all 14 configured symbols. Log: `Live proxy OK: 14 symbols`.
- Frontend source on `research/telegram-mini-app` is configured to poll this proxy every 60 seconds. The user's confirmation that the app opens in Telegram proves the Telegram menu launch path; it does not by itself prove every iOS WebView refresh cycle. The CI smoke test proves the Worker-to-BingX data path and CORS response from the Actions runner.
- Only market ticker/watchlist data is intended to be live. The chart, example LONG/SHORT cards, bot state, and settings remain demo/static. There is no API currently reads production `signals` or `signal_events`.
- The API contract remains a design document, not an implemented backend. There is no Telegram `initData` validation server, no personal signal endpoint, and no authenticated bot-health endpoint.
- Production `main.py`, FadeHost deployment, SQLite database, strategy/risk settings, and order execution were not changed. Real orders remain disabled.

## Next engineering phase: authenticated read-only bot data
Do not expose SQLite or add a public unauthenticated signals endpoint. The production bot uses aiogram long polling and a local SQLite database; a separate host cannot be assumed to share that database. Before implementation:
1. Prove the actual FadeHost process/port model and whether an additional HTTP listener is supported without destabilizing polling or exceeding the 256 MB memory limit.
2. Compare two isolated designs: (a) a minimal read-only HTTP endpoint in the existing bot process using the already-installed aiohttp, versus (b) a signed outbound snapshot relay to Cloudflare storage. Do not select either until data ownership, authentication, failure behavior, and secret handling are reviewed.
3. In either design, validate raw Telegram WebApp `initData` server-side (HMAC using the bot token, auth_date freshness, constant-time comparison); never trust `initDataUnsafe` as authorization.
4. Expose only an explicit allowlist from `signals` and sanitized health timestamps. Exclude user IDs, user settings, risk profiles, credentials, raw SQL errors and all order/trading controls.
5. Build fixture-based tests first. Deploy only after separate user approval; no production changes in this phase without review.

The Worker CORS allowlist is not user authentication. It is safe only for public ticker data. Never put personal bot data behind that CORS rule alone.

## Verified runtime and build checkpoint — 2026-12-25
- GOLD Collector Worker is deployed and healthy at https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev; one-minute Cron is active. Post-deploy audit confirmed 8/8 scheduled runs succeeded.
- Read-only D1 audit confirmed fresh M1/M5 candles and quote snapshots; audit wrote zero rows. Paper engine remains disabled.
- Telegram delivery credentials are configured server-side, but Telegram subscriptions/outbox are empty. Notifications are not active until the user opts in from the Mini App.
- GOLD static artifact build #51671049241 passed and includes the validated main Mini App shell and GOLD module. The separate publish job was still guarded at that checkpoint.
- Browser tests passed in Chromium and mobile WebKit in run #51670561749. Live public market checks returned 14 tickers, 20/20 depth levels and 120 BTC M15 candles.
- The GOLD virtual-ledger panel clearly reports that its engine is disabled; no paper-ledger migration or activation was performed.
- Personal production-bot signals and process health are still not connected; they require a separately reviewed authenticated relay.
- Real trading remains disabled. No FadeHost/main production changes were made.

## Publication authorization — 2026-12-25
- The user explicitly authorized publication of the updated static Mini App and GOLD module in this conversation.
- This commit triggers the guarded `gold-scalper-static-pages.yml` workflow using the required `[publish-approved-gold-preview]` marker.
- The workflow builds from the approved `research/telegram-mini-app` branch and deploys only `_site/` containing the main static Mini App shell and `_site/gold/` module. It explicitly excludes Worker and Collector source, D1, secrets, and runtime databases.
- No Worker deployment, D1 migration, paper-engine activation, FadeHost/main change, or exchange order is part of this publication.
- Publication result must be recorded after the Actions run completes; until then, publication is pending verification.


## Telegram initData authentication correction — 2026-12-25
- Root cause of `invalid_or_expired_telegram_init_data` was reversed HMAC secret derivation in the isolated GOLD Collector: the implementation used the bot token as the HMAC key instead of using `WebAppData` as the key and the bot token as the message, per Telegram's official validation specification.
- Corrected `miniapp/gold-collector/src/telegram-alerts.js`; corrected the unit-test signer and added Telegram's published validation vector with its full user object.
- Read-only token identity preflight passed for `@ZolotoAnalitiiikBot` in run #51672789967. Collector validation passed in #51672930614.
- The Worker correction still requires the guarded Collector redeployment. The static Mini App frontend is unchanged; no Pages publication is needed.
- After deploy, user must opt in again from Telegram. Confirm D1 subscription before describing notifications as active.
- Paper engine remains false; real orders disabled; no FadeHost/main changes.

- Guarded deployment authorization: the user had explicitly approved deployment of the isolated GOLD Collector Worker and its one-minute Cron. This documentation commit carries the approved deploy marker so the corrected HMAC implementation is deployed; it does not change Pages, D1 schema, paper-engine setting, or production bot.


## Telegram alert quality gate — 2026-12-25
- Review found that the forecast-only cycle passed both SIGNAL and OBSERVATION forecasts to the Telegram outbox. That could create unnecessary notifications for forecasts whose entry was blocked by stale quotes, missing contract metadata, or other execution gates.
- Updated enqueueForecastAlert to enqueue only forecasts with status SIGNAL. Observation forecasts remain available in the Mini App/API and D1 research history but do not produce Telegram push messages.
- Added a regression test proving that OBSERVATION creates no outbox write and SIGNAL enqueues only for enabled subscribers.
- Collector validation passed on exact commit 2eaed06dcc3173bbc31a06985f367fdbf0445998, run #51674115217: https://github.com/danil0555/gold-bot/actions/runs/51674115217
- This is a Worker-source change only. It does not alter D1 schema, subscriptions, forecast strategy, Cron cadence, Mini App pages, paper engine, or real trading.
- The user previously authorized isolated GOLD Collector deployment and Cron. This marker triggers that already-approved deployment path after validation. It rechecks already-applied migrations, deploys the isolated Worker and confirms health; it does not activate the paper engine.


## Current Mini App and notification checkpoint — 2026-12-25
- User confirmed GOLD Telegram notifications are now working. The authenticated subscription was independently confirmed enabled in read-only D1 audit; delivery is limited to qualified SIGNAL forecasts. OBSERVATION forecasts are intentionally not sent.
- Added a small server-forecast UI improvement in miniapp/gold/gold.js: each server forecast now displays its raw signed technical score as an explicitly labelled 'уклон' (not a probability), and known no-entry reasons are translated into Russian explanations. This does not change model weights, entry thresholds, forecast generation, or delivery.
- Source commit: 76f3279a09ef3cc5c93723d104a640f4acce6132.
- Mini App browser/security validation #51675780371 completed SUCCESS: Chromium and mobile WebKit smoke tests, syntax/unit checks, live market-proxy smoke test, and static/API/security checks all passed. https://github.com/danil0555/gold-bot/actions/runs/51675780371
- Static preview artifact build #51675780418 completed successfully: https://github.com/danil0555/gold-bot/actions/runs/51675780418. The guarded Pages publication workflow was skipped; the new UI change is not yet live on the public site.
- Updated miniapp/README.md to remove stale publication and notification statements.
- Strategy policy: do not tune the production forecast weights or the 0.30 conviction gate against the current short sample. Next step is to gather a larger chronological dataset and evaluate candidate multi-timeframe/volume filters as separate challengers with fee/slippage sensitivity and no look-ahead.
- No D1 migrations, Worker redeploy, Pages publication, paper-engine activation, FadeHost/main changes, secret changes, or real exchange orders were performed in this UI iteration.


## Telegram opt-out reliability fix — source only
- Unsubscribe now disables the subscription and marks all queued PENDING/RETRY/SENDING messages for that user as DEAD with reason subscription_disabled; delivery claims also require enabled=1.
- Uses only existing D1 columns and statuses; no migration is needed.
- UI shows a clear instruction to fully close and reopen Telegram Mini App when initData expires (HTTP 401). The authentication age limit remains unchanged.
- Regression tests were added. Latest source is not deployed: Worker deployment and Pages publication remain behind their separate explicit approval gates.


## Approved isolated Collector deployment — Telegram opt-out fix
- User explicitly approved deploying the corrected GOLD Collector Worker after successful validation.
- Deploy marker authorizes only the isolated `gold-scalper-shadow-collector` Worker and its existing one-minute Cron. The workflow rechecks already-applied D1 migrations; no new migration is expected.
- Paper engine remains `false`; real exchange orders remain disabled. No FadeHost/main changes.


## Approved static Mini App publication — Telegram opt-out UI fix
- User explicitly approved publication of the Mini App frontend fix after validation.
- Publish only the static Mini App shell and GOLD SCALPER module through the isolated static Pages workflow. No read-only market proxy redeploy is needed for this UI-only change.
- The artifact excludes Worker and Collector source. Paper engine remains disabled and real exchange orders remain disabled.


## Telegram opt-out fix deployed and static UI published — 2026-12-25
- Collector Worker deploy #51679315876 SUCCESS; D1 migration check found no pending migrations; health check passed; existing one-minute Cron retained. Paper engine remains false.
- Static-only Pages publication #51679349548 SUCCESS: https://danil0555.github.io/gold-bot/. Build verified active GOLD contract and fresh M1 data; only Mini App shell and GOLD module were published.
- Opt-out disables the subscription and terminalizes queued PENDING/RETRY/SENDING rows as DEAD; delivery claim requires enabled=1. No schema migration.
- UI explains expired Telegram initData with a reopen instruction; auth freshness policy unchanged.
- Research-only offline M5/volume challenger added; no production strategy changes. Integrated validation #51679521254 was still running at checkpoint.


## Protected personal-signals client — 2026-12-30
- The main branch already contains a protected read-only API in `scripts/signal_api.py`. It validates Telegram WebApp `initData` server-side, scopes signal reads through confirmed `telegram_outbox` deliveries, and opens SQLite in read-only/query-only mode.
- The API listener remains disabled by default (`ENABLE_SIGNAL_API=false`). The Mini App client now has a separate default-off feature gate: `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`.
- When disabled, the client makes no personal-signal requests. When enabled, it requires signed `Telegram.WebApp.initData` and sends it only in the `X-Telegram-Init-Data` header to the fixed Worker API route. It does not use `initDataUnsafe` or persist the initData.
- The client supports active/history lists and `before_id` pagination. Results remain labelled `NOT_TRACKED`; legacy `signals.result` is not treated as verified TP/SL or PnL.
- Production activation is not part of this release: do not set `personalSignalsEnabled=true`, configure Worker `FADEHOST_API_ORIGIN`, or enable `ENABLE_SIGNAL_API` until the user separately approves the FadeHost listener activation and the required runtime restart/redeploy.
- This slice did not change FadeHost settings, bot runtime, production DB, Worker bindings/deployment, Pages publication, BotFather URL, strategy, risk, or order endpoints.
- Exact implementation checkpoint and validation state: `planned_tasks/miniapp-personal-signals-client-2026-12-30.md`. Actions #52633792795 was pending at the last check; no browser-test pass is claimed.

## Current protected personal-signals client checkpoint — 2026-12-30 (supersedes older pending-backend notes)
- The protected read-only backend now exists in `main` at `scripts/signal_api.py`; the Mini App client is prepared on `research/telegram-mini-app`.
- The client is default-off via `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`. With the flag off, it does not call the personal API. With the flag on, it requires signed `Telegram.WebApp.initData` and sends it only in `X-Telegram-Init-Data` on GET requests. It does not use or persist `initDataUnsafe`.
- The API validates Telegram initData server-side, scopes signal reads to confirmed sent outbox deliveries for that user, opens SQLite read-only/query-only, and returns legacy outcomes as `NOT_TRACKED`.
- Exact-head validation #52636514379 passed on `51b7e383681485a66c27a19f02b2a59565e4eccd`; Chromium and mobile WebKit for GOLD SCALPER and Mini App, syntax, live public market proxy, public BingX WebSocket, static/API/security checks and isolated Render preview/API shutdown verification all passed.
- Static artifact build #52636692665 succeeded, but its publish job was skipped. Combined Mini App publication and collector deploy workflows were also skipped by safety guards. This client is not thereby published.
- **Production activation remains blocked pending separate explicit approval and host preflight.** The source binds aiohttp to `0.0.0.0:$PORT` (default 8080) in the existing aiogram process. Listener startup errors are logged and swallowed so the Telegram bot can continue; therefore bot process health alone is not proof that the API is listening.
- Not yet verified against the actual FadeHost service: injected `PORT` behavior, listener exposure/routing, port conflicts, and incremental memory/CPU impact. Before activation, verify these and prepare exact env/restart/rollback steps.
- Keep `ENABLE_SIGNAL_API=false`, keep `FADEHOST_API_ORIGIN` unset in the production Worker, and keep the client feature flag false. Do not restart/redeploy FadeHost, deploy the Worker, or publish Pages for this feature without separate approval.
- Detailed implementation, validation and activation preflight: `planned_tasks/miniapp-personal-signals-client-2026-12-30.md`; self-audit: `chat_history/2026-12-30-assistant-self-audit.md`.

## Signal tab concurrency regression — 2026-12-30
- A delayed-response regression was added for switching from Active to History while the Active request is still in flight.
- The client now captures the request's tab state, discards stale responses after a tab switch, queues the latest selected tab until the current request settles, and resets pagination when switching tabs.
- Exact-head Actions #52639579426 completed SUCCESS on `dbf828e16c909bafbbdda64ebc4653535e131c38`; Mini App Chromium and mobile WebKit both passed this scenario. All remaining validation steps passed too.
- Static artifact build #52639579459 succeeded; publication was skipped. Production Mini App/Worker deployment and Collector deployment remained skipped.
- Research branch comparison is currently 1,651 commits ahead / 289 behind `main`; do not merge the whole branch. Any eventual main integration must use a clean branch from current main and a reviewed file-only import.
- Production feature gates remain off; FadeHost listener, Worker origin, Pages site and bot runtime remain unchanged.
