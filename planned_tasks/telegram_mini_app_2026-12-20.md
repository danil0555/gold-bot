# Telegram Mini App — implementation plan (2026-12-20)

## Current checkpoint
- Isolated branch: `research/telegram-mini-app`.
- Static mobile-first prototype exists under `miniapp/`.
- Screens: overview, chart, bot status snapshot, sample signals, 14-symbol watchlist, local preference toggles.
- All displayed market prices/signals are explicitly demo placeholders.
- Chart timeframe controls and market watchlist are local interactions only.
- Validation workflow: `.github/workflows/miniapp-validation.yml`.
- CI runs #50543413125, #50543428907, #50543525841 and #50544269349 completed successfully.
- No production branch runtime, FadeHost deployment, bot database, strategy, API credentials or order execution changed.

## Architecture decision
Do not add a web server to production `main.py` yet. It currently starts aiogram long polling and owns the shared HTTP session/background loops; an embedded web listener would increase operational coupling and memory pressure on the 256 MB FadeHost tier. Do not expose SQLite directly to a static client.

Recommended staged design:
1. Static HTTPS frontend hosted separately from the Telegram polling bot.
2. A small read-only API service with Telegram WebApp `initData` signature verification on the server. Never trust user ID or initDataUnsafe from the browser alone.
3. API responses limited to public market snapshots, persisted signal history, bot health/last scan and sanitized strategy diagnostics.
4. Explicit freshness timestamps and stale-data status; no fabricated live prices.
5. Preferences only after authenticated identity and persistence are designed.
6. No trade/order endpoints. Real trading remains disabled.

## Hosting and security constraints
- GitHub Pages serves static files only; it cannot provide private runtime secrets or a dynamic API.
- Any public frontend must remain demo-only until a separately authenticated read-only API is ready.
- Do not put Telegram bot token, BingX API secrets, DB files or raw user identifiers in frontend code, GitHub Pages artifacts, or public repository files.
- Keep production on FadeHost unchanged. Do not assume its current DB path or environment settings without evidence.
- Do not configure BotFather Mini App URL until an HTTPS deployment has been tested and approved.

## Market data integration experiment
- Frontend supports a configurable read-only market API URL via the empty `gold-bot-market-api` meta tag. It does not call BingX directly from the browser by default.
- When a verified API URL is configured, the frontend expects `{source, observed_at, items:[{symbol,last_price,change_24h_pct}]}`, displays live status and refreshes every 60 seconds. If no URL is configured or a request fails, it clearly stays in demo mode.
- Official BingX docs confirm `GET /openApi/swap/v2/quote/ticker` is a public endpoint for 24-hour ticker data. GitHub Actions runner received HTTP 403 from BingX. This proves only that runner egress was denied; browser CORS and Cloudflare egress remain unverified.
- Added an undeployed Cloudflare Worker draft under `miniapp/worker/`: strict single-origin CORS via `APP_ORIGIN`, canonical 14-symbol allowlist, no credentials/account/order routes/arbitrary upstream URL, 10-second edge cache, 8-second upstream timeout, sanitized errors.
- Worker is not deployed; upstream access from Cloudflare is unverified. Frontend API URL remains blank until Worker deployment and verification.

## UI data-integrity hardening
- Frontend refuses partial ticker payloads: all 14 configured symbols must be present before displaying LIVE.
- On failed refresh after a successful fetch, last known quotes are marked STALE with their last successful timestamp.
- If no successful live fetch has happened, screen remains explicitly DEMO.
- Telegram WebApp bridge is loaded before app.js. App calls `Telegram.WebApp.ready()` and `expand()` when inside Telegram and sets header/background colors. It does not trust or send `initData`; authenticated personal data is blocked until a backend verifies HMAC and freshness.
- Worker tests cover fixed-universe enforcement, CORS allowlist, normalized cache hit, invalid subset rejection, upstream 403 handling, OPTIONS preflight, and non-GET rejection.
- No production bot changes, DB changes, real trading, secret keys or personal data exposed.

## Public publication approved and completed (2026-12-20)
- User explicitly approved public publication of the demo-only static Mini App.
- Added a manual-only Pages workflow at `.github/workflows/static.yml` on `main`. It can publish only after the user manually dispatches it and checks the explicit `confirm_publication` boolean.
- The workflow checks out `research/telegram-mini-app` and copies only `miniapp/index.html`, `miniapp/styles.css`, and `miniapp/app.js` into `_site`. It does not publish Worker source or internal docs.
- Commit adding the workflow: `180800c0af445b83da8439f152c8d9dadf6cb797`.
- GitHub Actions run #50545629628 completed with conclusion `success`; all six substantive steps succeeded: checkout, configure Pages, assemble frontend-only artifact, upload artifact, deploy Pages. Run URL: https://github.com/danil0555/gold-bot/actions/runs/50545629628.
- Expected GitHub Pages project origin is `https://danil0555.github.io/gold-bot/`. The Actions deployment succeeded, but a separate HTTP fetch of the URL could not be completed from the current verification environment; treat the deployment as successful at the Actions level, with external browser reachability still to be checked.
- The prior attempts #50544723836, #50544762739 and #50544785849 failed before this successful workflow because Pages was not enabled / Actions lacked admin permission to create the Pages site. The successful run resolves the publishing workflow path.
- Next: verify the project URL in a normal browser; then configure `APP_ORIGIN` on the Worker, deploy and test upstream access/CORS. Worker deployment still requires access to the user's Cloudflare account. Do not configure BotFather until both static site and Worker are verified.
- No FadeHost production changes, no bot runtime or DB changes, no strategy/risk changes, no real orders.


## Browser confirmation and Worker origin correction (2026-12-20)
- User supplied the rendered GitHub Pages Mini App screen, confirming the published page loads in their browser. This confirms frontend reachability from the user's device; it does not make the demo chart, sample signals, prices or bot status live.
- Identified the exact CORS origin requirement: `APP_ORIGIN` must be `https://danil0555.github.io` (scheme + host only), not the full project URL with `/gold-bot/`. Browser `Origin` headers do not include URL paths.
- Updated `miniapp/DEPLOYMENT.md`, `miniapp/worker/README.md` and `miniapp/worker/wrangler.toml` to encode the exact origin. The Worker remains undeployed; no Cloudflare credentials or account connection are available, and upstream egress from Cloudflare remains unverified.


## Manual Cloudflare Worker deployment workflow
- Added `.github/workflows/miniapp-worker-deploy.yml` on `research/telegram-mini-app`.
- It is `workflow_dispatch` only, defaults its confirmation checkbox to false, refuses to run from any other branch, validates the Worker source/tests, and deploys only `miniapp/worker/` using the official Wrangler GitHub Action.
- It requires repository Actions secrets named `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Neither value is stored in source code or printed by the workflow.
- No Cloudflare credentials are currently configured or verified. The workflow has not been dispatched and no Worker deployment has been performed.
- Creating a new Worker generally requires Cloudflare Workers product `Admin` permission; editing/deploying an already-created Worker can use `Editor` scoped to that Worker. Use the narrowest account/Worker scope possible. See Cloudflare authorization docs.


## Hosting and account decision research (2026-12-20)
- User likely does not have a Cloudflare account yet; do not assume one exists and do not deploy anything until account authorization is available.
- Official Cloudflare docs currently list Workers Free at 100,000 requests/day and 10 ms CPU per HTTP request. A single client polling every 60 seconds is about 1,440 requests/day before cache effects; adequate for a small pilot, but aggregate usage must be monitored. Sources: https://developers.cloudflare.com/workers/platform/limits/ and https://www.cloudflare.com/plans/developer-platform-pricing/.
- Cloudflare's official Wrangler GitHub Action v4 supports deployment from GitHub Actions with API token/account ID stored as GitHub Secrets. Source: https://github.com/cloudflare/wrangler-action.
- Cloudflare authorization docs state that creating a new Worker requires Workers Admin; for a pre-created Worker, per-Worker Editor scope can narrow subsequent deploy access. Source: https://developers.cloudflare.com/workers/authorization/workers/.
- GitHub Pages terms restrict use as free hosting for a site primarily providing commercial SaaS or facilitating commercial transactions. Keep the current Pages deployment as a demo/preview only; reassess hosting before operational/commercial launch. Source: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits.
- Mini App CI validation #50546779249 succeeded after adding manual Worker deployment workflow and static security assertions. Worker remains undeployed; no Cloudflare credentials or account were supplied.


## Status update — 2026-12-20: market proxy deployment completed
- Cloudflare Worker deploy workflow run #50553546521, attempt 2, completed successfully: https://github.com/danil0555/gold-bot/actions/runs/50553546521.
- The deployed Worker is `https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev`; Wrangler deployment step succeeded. Repository Worker tests passed.
- Frontend API meta URL now points to `https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev/api/v1/ticker`.
- Mini App validation passed after updating the static assertion to expect the configured proxy URL (run #50553740384).
- The Pages workflow did not publish on the API configuration commit because its push trigger requires the explicit `[publish-approved-miniapp]` marker. The user had already explicitly approved public publication. This documentation commit carries that marker to trigger the previously approved publication.
- Next: verify Pages deploy success and exact URL; then test the live Worker endpoint with the Pages Origin and confirm 14 symbols. Until browser CORS and successful ticker load are verified, do not claim live prices. Chart, sample signals, bot state and settings remain demo/static.
- No FadeHost production, database, bot strategy, risk, or order changes. Real orders remain disabled.


## Verified integration checkpoint — 2026-12-20
- Pages publication from main completed successfully in run #50554250523. Public URL: https://danil0555.github.io/gold-bot/.
- The main publishing workflow checks out research/telegram-mini-app and copies only miniapp/index.html, miniapp/styles.css, and miniapp/app.js; it does not publish Worker source or internal docs.
- Live market proxy smoke test run #50554338101 completed successfully. It sent the exact Pages Origin to the deployed Worker, received HTTP success and matching CORS header, and validated all 14 symbol quotes. Log: Live proxy OK: 14 symbols; source=BingX public USDⓢ-M ticker.
- Therefore the public market-data path is verified from GitHub Actions through Cloudflare Worker to BingX. Remaining unverified: actual rendering/data refresh in Telegram iOS WebView and BotFather menu-button configuration.
- The Mini App is still a read-only market dashboard prototype. Ticker/watchlist can show live market data; chart, sample signals, bot state and settings remain demo/static. No authenticated API for personal signal history or account data exists.
- User action still required once: configure BotFather menu button to open the public Pages URL. No production bot, DB, strategy, risk, or order code changed. Real orders remain disabled.


## Authoritative checkpoint — Telegram launch confirmed (2026-12-20)

This section supersedes earlier pending setup notes above where they conflict.

- User completed BotFather `/setmenubutton` for `@ZolotoAnalitiiikBot` and confirmed: the Mini App opens inside Telegram.
- Public URL: https://danil0555.github.io/gold-bot/
- Cloudflare Worker deployed: https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev
- Live public ticker smoke test #50554338101 passed: exact CORS origin, HTTP success, all 14 approved symbols and numeric price/change fields; output `Live proxy OK: 14 symbols`.
- The Mini App frontend is configured to request the Worker every 60 seconds and only display LIVE after all 14 symbols validate. User confirms the Telegram launch path; CI confirms the public ticker proxy path. These are separate checks.
- Current live scope is market ticker/watchlist only. Chart, sample LONG/SHORT signal cards, bot status and settings remain demo/static. Personal Strategy B signals and signal history are not connected.
- No Telegram initData verification backend exists yet. The API contract is still proposed, not implemented.
- No production main.py, FadeHost, DB, strategy, risk, or order changes. Real orders remain disabled.

## Next phase — secure read-only signals API (not yet implemented)

Before writing or deploying an API:
1. Inspect FadeHost's actual process/port behavior and resource constraints. Current production bot runs aiogram long polling and local SQLite; do not assume another host can read its DB.
2. Compare a minimal aiohttp listener in the existing process against a signed outbound snapshot relay to Cloudflare storage. Assess 256 MB memory, availability, consistency, auth, secrets and failure modes before selecting.
3. Require server-side validation of raw Telegram WebApp initData (HMAC, auth_date age limit, constant-time comparison); never trust initDataUnsafe.
4. Return only an explicit read-only allowlist of signal fields and sanitized bot health. Never expose users, risk profiles, settings, credentials, DB paths or order endpoints.
5. Implement fixture-based tests and review the threat model before any deployment.

The Worker CORS rule is only a browser-origin restriction, not authentication. It must not be used to protect personal signals. Keep all personal-data API routes absent until proper auth is implemented.
