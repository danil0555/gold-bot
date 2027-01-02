# GOLD Collector entry-check hardening and static cache identity

**Status:** Implemented in integration branch; validation in progress. Not deployed.  
**Date:** 2026-12-30

## Risk identified

The public `POST /api/entry-check` route originally accepted anonymous calls without a rate limit. A successful validation performs several BingX public REST reads (trading schedule, server time, premium index, depth and bookTicker), D1 reads and a deliberate 1.2-second wait before the final quote. Repeated calls could consume Worker capacity and upstream request quota. This was an availability/quota risk, not an account authorization bypass or order-submission route.

## Changes implemented

- The Mini App now includes signed Telegram WebApp `initData` in entry-check POST bodies.
- Collector Worker validates `initData` server-side using the `GOLD_TELEGRAM_BOT_TOKEN` secret and freshness validation. It derives the limiter identity from the verified Telegram user ID; no browser-supplied user ID is trusted.
- Requests without valid signed data return HTTP 401 before D1/BingX work.
- Missing Telegram secret or rate-limit bindings return HTTP 503 (fail closed).
- Cloudflare Rate Limiting bindings:
  - `ENTRY_CHECK_USER_LIMITER`: 1 request / 10 seconds per verified Telegram user.
  - `ENTRY_CHECK_LOCATION_LIMITER`: 3 requests / 10 seconds per Cloudflare location, shared across callers in that location.
- Rejected requests return HTTP 429 and `Retry-After: 10`; the response explicitly exposes this header through CORS, and the client displays the wait and temporarily disables the button.
- Deterministic tests cover unauthenticated rejection, user/location throttling and no BingX upstream requests after rejection.
- CI runs Wrangler 4.36.0 `deploy --dry-run` to validate the Worker config and bindings without deploying.
- Removed the unsupported empty `[previews]` table discovered by Wrangler dry-run.
- Bumped GOLD CSS and JS cache tokens together to `gold-release-20261230-1`; contract test checks both.

## Cloudflare Rate Limiting limitations

Official docs: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

- Wrangler 4.36.0 or later is required; the CI dry-run pins 4.36.0.
- The API permits 10- or 60-second periods and positive integer namespace IDs.
- Counters are approximate and local to each Cloudflare location; they synchronize in the background. Requests may exceed a configured threshold.
- Cloudflare discourages IP-only keys because mobile carrier NAT and privacy proxies can group unrelated users. The per-user key therefore uses verified Telegram user ID.
- The location limiter is a coarse shared availability guard, not a strict global quota. A strict global limit for shared upstream credentials would require a Durable Object; this has not been introduced.

## Validation status

- Collector syntax, route/API contract, forecast/freshness, Telegram auth/outbox, D1 store/schema, Wrangler dry-run and default-off assertions passed on the updated source validation #52725077213 SUCCESS. This includes the renamed per-location limiter and CORS Retry-After exposure.
- Earlier implementation validation #52724595898 and PR validation #52724602189 also passed the same Collector checks before the final naming/CORS refinement.
- GET-only external smoke #52724812988 SUCCESS: `/health` and `/api/forecasts` responded; 311 forecasts, Paper Engine false, Telegram delivery secret configured. No D1 writes or subscription changes. This tests the currently deployed service, not the new branch code.
- The next GET-only external smoke #52725077238 FAILED because `/api/forecasts` returned HTTP 503 `forecast_history_unavailable`. This is an intermittent provider-side response from the currently deployed service; no code was deployed between these smoke checks. Do not retry repeatedly. Active Worker/D1 provenance and intermittent forecast-read availability remain operational blockers.
- Wrangler dry-run initially exposed an existing empty unsupported `[previews]` table; it was removed. Updated dry-run passed without that warning in #52725077213.
- Full Mini App browser suite #52725077188 is running on the updated client and asset version. Earlier run #52724899227 was cancelled after Chromium browser smoke started; the current rerun has not yet completed.

## Release boundary

No Pages publication, Worker deployment, D1 migration/write, Telegram subscription change, FadeHost activation, bot restart, real order or strategy/risk change occurred. Keep PR #355 Draft. The existing main deployment workflow remains blocked pending read-only Cloudflare/D1 audit and migration reconciliation.
