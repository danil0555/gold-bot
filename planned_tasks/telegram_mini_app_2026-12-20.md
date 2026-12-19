# Telegram Mini App — implementation plan (2026-12-20)

## Current checkpoint
- Isolated branch: `research/telegram-mini-app`.
- Static mobile-first prototype exists under `miniapp/`.
- Screens: overview, chart, bot status snapshot, sample signals, 14-symbol watchlist, local preference toggles.
- All displayed market prices/signals are explicitly demo placeholders.
- Chart timeframe controls and market watchlist are local interactions only.
- Validation workflow: `.github/workflows/miniapp-validation.yml`.
- CI runs #50543413125 and #50543428907 completed successfully.
- No production branch, FadeHost deployment, bot runtime, database, strategy, API credentials or order execution changed.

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
- GitHub Pages can serve static files, but cannot provide private runtime secrets or a dynamic API.
- Any public frontend must remain demo-only until a separately authenticated read-only API is ready.
- Do not put Telegram bot token, BingX API secrets, DB files or raw user identifiers in frontend code, GitHub Pages artifacts, or public repository files.
- Keep production on FadeHost unchanged. Do not assume its current DB path or environment settings without evidence.
- Do not configure BotFather Mini App URL until an HTTPS deployment has been tested and approved.

## Next engineering tasks
1. Add automated checks for links, required screen sections, no secret literals, and JavaScript syntax.
2. Decide static preview hosting (GitHub Pages) separately from production integration; Pages publication is a public release and should be treated as such.
3. Design a minimal API contract and threat model before writing backend code.
4. Inspect the existing DB schema for signal/status fields using read-only methods before choosing API queries.
5. Benchmark memory/CPU impact before selecting any host or adding a web listener.
6. Add Telegram launch integration only after HTTPS, auth, CORS/origin, rate limiting, and error states are verified.

## Safety invariants
- Do not merge this branch or deploy to FadeHost without explicit approval.
- Never enable real orders.
- Do not alter Strategy A/B logic, risk settings, DB schema or main.py as part of the visual prototype.
- Demo data must remain clearly labeled until live sources are verified.

## Update: market data integration experiment (2026-12-20)
- Frontend now supports a configurable read-only market API URL via the empty `gold-bot-market-api` meta tag. It does not call BingX directly from the browser by default.
- When a verified API URL is configured, the frontend expects `{source, observed_at, items:[{symbol,last_price,change_24h_pct}]}`, displays live status and refreshes every 60 seconds. If no URL is configured or a request fails, it clearly stays in demo mode.
- Official BingX docs confirm `GET /openApi/swap/v2/quote/ticker` is a public endpoint for 24-hour ticker data. However, the GitHub Actions runner received HTTP 403 from BingX. This proves only that the runner's egress was denied; it does not prove browser CORS behavior or that Cloudflare egress will also be denied.
- Therefore direct browser access was removed as the default. Added an un-deployed Cloudflare Worker draft under `miniapp/worker/`:
  - strict single-origin CORS allowlist configured by `APP_ORIGIN`;
  - hard allowlist of the bot's 14 symbols;
  - no credentials, no account routes, no order routes, no arbitrary upstream URL;
  - 10-second edge cache and 8-second upstream timeout;
  - sanitized upstream failure responses.
- Worker is not deployed; upstream access from Cloudflare is unverified. Frontend API URL remains blank until an HTTPS frontend origin and Worker deployment have been reviewed.
- CI workflow was updated to validate frontend and Worker syntax/security boundaries without assuming GitHub runner access to BingX. Previous live-endpoint smoke attempt failed at HTTP 403 and is not counted as a product test.
- No FadeHost production changes, no Telegram bot changes, no DB changes, no trading-strategy/risk changes, no real orders.

- Added isolated Worker unit tests for exact CORS origin, 14-symbol allowlist, normalized cache hit, invalid symbol rejection, and upstream HTTP 403 handling.
- Latest CI run #50543875269 succeeded: https://github.com/danil0555/gold-bot/actions/runs/50543875269. The worker tests and static checks passed.
- Frontend API URL remains intentionally blank; no live quote is currently shown as live. The Worker has not been deployed and its BingX upstream connectivity remains unverified.

## UI data-integrity hardening
- Frontend now refuses partial ticker payloads: all 14 configured symbols must be present before displaying LIVE.
- On a failed refresh after a successful fetch, last known quotes are marked STALE with their last successful timestamp; they are not silently presented as current or replaced with demo values.
- If no successful live fetch has happened, the screen remains explicitly DEMO. API base URL remains blank until the Worker is actually deployed and verified.
- CI check initially caught a stale assertion that still expected the word CORS in frontend JS after switching to a proxy. The assertion was corrected to check strict 14-symbol completeness and stale-state behavior. Validation for commit b32bed2f0c45909499ffd5f40efe6d8baa4d2046 is queued as run #50544066766.

## Hosting and Telegram launch research
- Telegram's official Mini Apps documentation supports launching through the bot menu button; it can be configured by @BotFather using `/setmenubutton` or Bot Settings → Menu Button. This is the intended final user-side step after HTTPS hosting is verified.
- Cloudflare Workers Free currently includes 100,000 requests/day across Worker scripts and a 10 ms CPU budget per invocation. A 60-second polling cadence for a single active client is negligible against the request quota, but actual usage and rate limits must still be monitored.
- Hosting is not yet activated. Static frontend origin must be selected and published first; then set the exact APP_ORIGIN on the Worker and test CORS from the real origin. Do not send the user to BotFather before a working HTTPS URL exists.
- User action is expected only for account-side hosting authorization/deployment and final BotFather menu-button configuration; do not ask for API keys or bot tokens in chat.

## Security hardening and publication staging (2026-12-20)
- Worker now accepts only the complete canonical 14-symbol watchlist. This prevents arbitrary subsets from creating many cache keys; all clients share one canonical cached market snapshot.
- Worker tests cover fixed-universe enforcement, CORS allowlist, normalized cache hit, invalid subset rejection, upstream 403 handling, OPTIONS preflight, and non-GET rejection. The earlier failure in run #50544228359 was a test-fixture cache race; the isolated fix passed in run #50544235693.
- Telegram WebApp bridge is now loaded before app.js. The app calls `Telegram.WebApp.ready()` and `expand()` when inside Telegram, and sets its header/background colors. It does not trust or send `initData`; authenticated personal data is still blocked until a backend verifies the HMAC and freshness.
- Latest full validation run #50544269349 succeeded, including Worker unit tests, frontend syntax, Telegram bridge checks, and static security assertions.
- Added a manual-only GitHub Pages workflow `.github/workflows/miniapp-pages.yml`. It only runs from `research/telegram-mini-app` and only publishes when the explicit boolean `confirm_publication` is checked (default false). The artifact copies only `index.html`, `styles.css`, and `app.js`; Worker source and internal docs are excluded.
- GitHub Pages publishing is public. Do not trigger it without explicit user approval. One-time repository setting required: Settings → Pages → Source → GitHub Actions. Exact links and instructions are in `miniapp/DEPLOYMENT.md`.
- After approval and successful Pages deployment, verify the HTTPS URL. Only then set the exact APP_ORIGIN on the Worker, deploy and test Worker egress/CORS. Only after that should BotFather's menu button be configured.
- No production bot changes, no DB changes, no real trading, no secret keys or personal data exposed.

## Public publication approved by user (2026-12-20)
- User explicitly approved public publication of the demo-only static Mini App.
- Publication workflow remains restricted to branch `research/telegram-mini-app`, and copies only `index.html`, `styles.css`, `app.js` into the Pages artifact.
- A one-time push trigger is permitted only when the commit message contains `[publish-approved-miniapp]`; ordinary commits cannot publish.
- The latest validation run #50544340919 failed only because a static assertion expected the guide to mention its own filename. The assertion has been corrected; next CI run must pass before publication status is accepted.

- Publication attempt is initiated by the explicitly approved commit marker. If Pages is not enabled for this repository, the GitHub Pages deployment action will report that prerequisite; no deployment URL will be claimed until the action succeeds.

- First approved Pages deployment attempt #50544723836 reached `configure-pages` but failed because Pages is not enabled for this repository (GitHub API returned Not Found). Updated workflow to try enabling Pages automatically; this requires repository administration permission. No public URL exists yet.

- Retry note: Pages workflow now uses configure-pages enablement=true; awaiting a push-triggered deployment attempt with explicit approval marker.

- Second approved publication attempt #50544762739 confirmed that GitHub Actions token has Pages: write but cannot create the Pages site: GitHub returned `Resource not accessible by integration`. This requires one repository-owner setting in Settings → Pages → Source → GitHub Actions. No deployment occurred and no public URL exists. Instructions for iPhone added to `miniapp/DEPLOYMENT.md`.
