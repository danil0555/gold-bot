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
