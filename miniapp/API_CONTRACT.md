# Mini App API contract — implemented paths and boundaries

This document describes code contracts present in the clean integration branch and main as reviewed on 2026-12-30. It does not claim that every route is deployed or reachable in production.

## 1. Public market Worker

Source: `miniapp/worker/src/index.js`.

- Public market endpoints use a fixed BingX public upstream and strict symbol/timeframe allowlists.
- Requests are GET-only (plus CORS OPTIONS), and the Worker checks the exact `APP_ORIGIN`.
- Public responses describe exchange market observations. They are not account balances, private fills, or user PnL.
- Public route cache behavior and rate-limit cooldowns are implemented in the Worker. Treat BingX 100410 / HTTP 418 / 429 cooldown as upstream degraded availability, not automatically as a Worker schema defect.
- The Worker must not become an arbitrary URL proxy or accept private account/order routes.

The exact public path set and input bounds are defined by Worker source and tests; update this document alongside any route contract change.

## 2. Protected personal signals — FadeHost API

Source: `scripts/signal_api.py` on main; tests: `tests/test_signal_api.py`.

### Authentication
- Accepts raw signed Telegram WebApp `initData` from `X-Telegram-Init-Data`; an `Authorization: tma ...` fallback is also implemented.
- Server validates Telegram HMAC and freshness (default maximum age: 3600 seconds).
- User ID is derived only from validated signed data.
- The user must exist and be active in the database; otherwise access is forbidden.
- Browser-provided user IDs or `initDataUnsafe` are not authorization inputs.

### Storage
- SQLite connection is read-only (`mode=ro`) with query-only enforcement.
- Signal rows are visible only through a matching `telegram_outbox` row for the authenticated user with `status='sent'` and non-null `sent_at`.
- Responses are `no-store, private`; CORS allows only the configured HTTPS origin.
- Legacy `signals.result` is deliberately suppressed. Responses return `result: null`, `outcome_status: NOT_TRACKED`, and `outcome_tracking: not_implemented`. Do not present this as measured TP/SL, fills or PnL.

### Routes
- `GET /health` — service health metadata only.
- `GET /api/v1/me/signals/active?limit=20&before_id=...` — recipient-scoped active signal page.
- `GET /api/v1/me/signals/history?limit=20&before_id=...` — recipient-scoped history page.
- `GET /api/v1/me/signals/{signal_id}` — detail for a signal delivered to the authenticated user.
- `GET /api/v1/me/signals/{signal_id}/events` — up to 200 ordered event records, only after ownership/delivery check.

List pagination clamps `limit` to 1..50 (default 20); `before_id` must be a positive integer. The Mini App client currently requests 20 per page.

### Activation
- Listener startup is opt-in through `ENABLE_SIGNAL_API`; default false.
- Listener binds `0.0.0.0:$PORT`, with default port 8080.
- Startup errors are logged without necessarily stopping the main bot. Bot process health alone is not proof that the API listener is available.
- Do not enable this listener, configure the Worker `FADEHOST_API_ORIGIN`, or restart/redeploy FadeHost without separate explicit approval and a documented host/port/resource/rollback preflight.

## 3. Worker protected-signal forwarding

Source: `miniapp/worker/src/index.js`.

- Worker allows only exact personal-signal route patterns and GET.
- It forwards only `X-Telegram-Init-Data` and optional `Authorization` to the fixed HTTPS root origin in `FADEHOST_API_ORIGIN`.
- It blocks redirects, uses no-store/private response headers and fails closed if the origin is absent or invalid.
- The Worker does not validate Telegram HMAC and does not choose the user ID. FadeHost is the authentication and recipient-scoping authority.
- The public market route family and protected personal route family are separate. Do not remove that separation.

## 4. Mini App client

Source: `miniapp/app.js`.

- Personal Signals client is enabled only when `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`.
- Default is disabled; while disabled, no personal-signal network request is made.
- When enabled, the client requires non-empty `Telegram.WebApp.initData` and sends it only in the `X-Telegram-Init-Data` request header.
- It does not persist initData in local storage or query strings.
- 401, 403 and unavailable API states are distinct; demo data must not replace missing protected data.
- Active/history switching must discard stale in-flight responses and preserve the latest requested tab; a delayed-response regression test covers this behavior.

## 5. GOLD module external dependencies

The GOLD page configures two distinct services:
- `gold-api`: the public market Worker, whose source is `miniapp/worker/src/index.js` in this branch. The GOLD client calls `/api/v1/gold/*` routes.
- `gold-paper-api`: the separate historical GOLD shadow collector Worker. The client calls `/api/forecasts`, `/api/entry-check` and POST alert operations on this origin.

The matching Worker source, Wrangler config and migrations 0001–0007 are now included in this clean integration branch, imported from reviewed research checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`. The Worker implements the forecast, entry-check and Telegram subscribe/unsubscribe routes used by the client. `POST /api/entry-check` requires signed Telegram WebApp `initData`, validates it server-side with the bot-token secret, then applies per-user and shared per-location Cloudflare Rate Limiting bindings before any D1/BingX work. The configured approximate limits are 1 request per 10 seconds per Telegram user and 3 requests per 10 seconds per Cloudflare location; the API may temporarily return HTTP 429 with `Retry-After: 10`. Cloudflare documents that these counters are approximate and local to each location, not a strict global quota. If bindings or the Telegram secret are absent, the route fails closed with HTTP 503. `test-miniapp-api-contract.mjs` checks route/method agreement, auth and binding presence; Collector behavior tests cover unauthenticated rejection and rate-limit short-circuiting. GET-only live smoke #52648351112 confirmed `/health` and `/api/forecasts` responded with 311 forecasts and Paper Engine disabled; it did not test POST routes, D1 writes or actual Telegram delivery. No Worker deployment or remote D1 migration was performed by this integration. Active Worker version, Cron continuity and current D1 integrity remain unverified.

## 6. Evidence and release distinction

A passing local fixture or CI test validates code behavior under that fixture. It does not prove:
- FadeHost listener is enabled;
- Worker production binding points to FadeHost;
- Pages contains the latest client;
- real user data can be retrieved;
- Telegram WebView/device behavior;
- signal outcomes or profitability.

These require separate, approved and independently verified operational steps.
