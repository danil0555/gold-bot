# Mini App API contract — draft

This document defines a future read-only contract. It is not implemented or connected to production.

## Design constraints
- API is read-only in version 1. No trade placement, order cancellation, leverage/risk changes, or DB writes.
- Browser must never receive the Telegram bot token, BingX private API credentials, filesystem paths, SQLite content, or raw user tables.
- Telegram Mini App identity must be verified server-side from the raw `Telegram.WebApp.initData` string using Telegram's documented HMAC validation. Never authorize from `initDataUnsafe` alone.
- Reject stale `auth_date`; use constant-time signature comparison; do not log raw initData or user identifiers.
- Exact HTTPS origin allowlist, strict input validation, response-size limits, rate limits, and explicit timeouts.
- Return `observed_at` and source metadata with all market values. A stale or missing value must be represented as stale/missing, never replaced with a demo number.
- Public signal feed should contain only deliberately selected signal fields. Do not expose `users`, `user_risk_profiles`, or `user_settings` in the public API.

## Proposed endpoints

### GET /api/v1/health
Returns service health and data-source availability only:
```json
{"status":"ok","api_version":"v1","observed_at":"ISO-8601"}
```
No internal filesystem paths, exception traces, secrets, or process environment.

### GET /api/v1/market?symbols=BTC-USDT,ETH-USDT
Returns latest validated public market snapshots:
```json
{"source":"BingX public market data","observed_at":"ISO-8601","stale":false,"items":[{"symbol":"BTC-USDT","last":0,"change_24h_pct":0}]}
```
The zeroes above are schema placeholders, not actual market values. The response implementation must omit unavailable fields rather than fill them.

### GET /api/v1/signals?since=ISO-8601&limit=50
Read-only projection from the existing `signals` table:
- id (opaque public signal identifier)
- created_at, updated_at
- market, symbol, side
- entry, sl, tp, rr, score
- status, result, strategy_version
- entry_mode, entry_zone_low, entry_zone_high, expires_at
- market_regime, net_rr, cancel_reason

Only return a documented allowlist. Exclude user identifiers, settings, internal debug fields, and raw SQL errors. Validate `limit` (1..100) and timestamps. Do not infer a fill or PnL from a signal status unless the stored data explicitly supports it.

### GET /api/v1/signals/{id}/events
Optional later endpoint. Project only signal lifecycle events from `signal_events`, with pagination and bounded result count. Keep event history read-only.

## Data mapping observations
The current `main.py` schema defines `signals`, `signal_events`, `market_candles`, `users`, `user_risk_profiles`, and `user_settings`. This is source-code schema evidence, not proof of the live FadeHost DB path or contents.
- `signals` has signal geometry and lifecycle fields, including entry mode and expiry.
- `signal_events` links lifecycle events to signal IDs.
- `market_candles` stores OHLCV by market, symbol, interval and open_time.
- User settings and risk profiles are private and are out of scope for the first Mini App version.

## Hosting decision still open
The bot currently uses aiogram long polling in `main.py`; it does not expose an HTTP application. Adding a listener to that process would change production runtime and memory behavior. A separate service also needs a secure data-sharing design; the FadeHost SQLite file cannot simply be assumed accessible from another host. Do not implement or deploy a backend until hosting, DB access, authentication, and resource constraints are proven.

## Acceptance criteria before Telegram launch
- Verified Telegram initData signature and auth-age tests.
- No secrets or personal data in frontend bundles.
- HTTPS, strict origin allowlist, rate limits, safe error responses.
- API contract tests against a read-only DB fixture.
- Stale-data and disconnected states visible in UI.
- No trading endpoints; real orders remain disabled.
- Production changes isolated behind explicit review and approval.


## Public BingX market-data source
The current official BingX swap API documents `GET /openApi/swap/v2/quote/ticker` on `https://open-api.bingx.com` as a public endpoint returning 24-hour price-change statistics and latest trade price. The official reference labels it public and says no signature is required. This is a candidate source for the watchlist; browser CORS behavior must still be tested before using direct frontend fetch. If CORS is not supported or reliable, proxy only this public data through a small cache with conservative polling. Never move private credentials into the browser.


## Architecture research update — 2026-12-20

The Mini App now launches inside Telegram and the public ticker proxy is verified. Personal bot data remains intentionally disconnected. The following is the preferred design candidate for a separate, read-only API; it is not deployed and does not authorize production changes.

### Recommended candidate: Worker + D1 + signed outbound snapshot

1. Keep the existing Cloudflare Worker as the public API edge. Add a D1 database binding for a deliberately small projection of bot state and signal history. Do not copy the FadeHost SQLite database or user tables.
2. The bot would send a compact, allowlisted snapshot outbound over HTTPS to a private ingestion route. Authenticate the bot-to-Worker request with a separate random HMAC secret, timestamp, and monotonic snapshot version. Reject stale/replayed payloads and never log secrets or raw initData.
3. The Worker validates Telegram Mini App `initData` before serving personal data. Telegram's official docs support HMAC validation with the bot token and third-party Ed25519 validation using Telegram's public key plus the bot ID. The latter is a candidate because it avoids placing the bot token in Cloudflare; it still does not replace authorization.
4. Enforce an explicit server-side Telegram user allowlist. A valid Telegram signature proves that Telegram issued the data; it does not prove that the user is allowed to see this bot's private signals.
5. Serve only a fixed response schema: bot data freshness, last successful scan timestamp, and a bounded list of signals with the approved public fields. No settings, risk profiles, account balances, raw DB rows, diagnostics containing secrets, or order endpoints.
6. Keep market ticker data on its existing public route. Keep personal signal API routes separate, authenticated, rate-limited, and fail-closed when data is stale or auth is invalid.

### Why D1 is a better candidate than KV for signal state

- Cloudflare's current D1 Free limits list 5 million rows read/day, 100,000 rows written/day, and 500 MB per database. A compact snapshot and one user's modest signal history should be comfortably below these quotas, subject to measured usage. Source: https://developers.cloudflare.com/d1/platform/pricing/ and https://developers.cloudflare.com/d1/platform/limits/.
- Workers KV Free lists 100,000 reads/day and 1,000 writes/day; KV is eventually consistent and can serve an older cached value for the cache TTL. That is less suitable as the authoritative source for current signal lifecycle state. Sources: https://developers.cloudflare.com/kv/platform/limits/ and https://developers.cloudflare.com/kv/reference/faq/.
- D1 is still a separate store: the bot must explicitly publish a sanitized snapshot. It does not magically share or synchronize the FadeHost SQLite file.
- A 60-second full snapshot would mean about 1,440 writes/day if implemented as one write each minute; D1's current free write allowance is substantially higher. Prefer change-driven publishing plus a low-frequency heartbeat and bounded retention. Measure actual rows written and read.

### Telegram authentication nuance

- Official Telegram docs require sending the raw `Telegram.WebApp.initData` string to the backend and validating its signature; `initDataUnsafe` is not an authorization source. Check `auth_date` freshness.
- Third-party Ed25519 validation is documented by Telegram and can avoid storing the bot token in the Worker. It verifies authenticity only. A separate owner allowlist is still mandatory.
- Never pass raw initData in query strings or logs. Send it in an Authorization header over HTTPS. Apply a short validity window, rate limiting, constant-time signature comparison where using HMAC, and generic auth failures.

### Preconditions before implementation

- Verify that the current Cloudflare token can create/manage a D1 database. The existing token was scoped to one Worker with Editor permissions; do not assume it has D1 database administration rights.
- Inspect the actual FadeHost deployment configuration and determine how a small outbound snapshot publisher can be added without increasing bot memory materially or blocking the event loop. No assumption that another service can access the SQLite file.
- Define and test the owner allowlist source. Do not infer it from `initDataUnsafe` or expose data to every Telegram user who can open the bot.
- Build the Worker routes and D1 schema on the research branch, with fake fixtures and replay/expiry tests. Do not add a publisher to production `main.py` until the user has reviewed and approved the exact change.
- Keep the existing public ticker endpoint working independently. If the private API fails, the market watchlist must continue to work and personal panels must show unavailable/stale rather than demo data.
