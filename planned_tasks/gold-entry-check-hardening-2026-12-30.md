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
- Rejected requests return HTTP 429 and `Retry-After: 10`; client displays the wait and temporarily disables the button.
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

- Collector syntax, route/API contract, forecast/freshness, Telegram auth/outbox, D1 store/schema and Wrangler dry-run have passed on the first implementation push validation; see run #52724595898.
- A PR validation run also passed those same Collector steps; see #52724602189.
- Latest GET-only external smoke #52724812988 SUCCESS: `/health` and `/api/forecasts` responded; 311 forecasts, Paper Engine false, Telegram delivery secret configured. GET-only, no D1 writes or subscription changes. This tests the currently deployed service, not the new branch code.
- A later Wrangler dry-run exposed an existing empty unsupported `[previews]` table; it was removed. A new dry-run after that correction is pending.
- Full Mini App browser suite on the new client changes was cancelled during Playwright installation before browser steps; a workflow path update now makes Collector source changes trigger the browser suite. The rerun is pending.

## Release boundary

No Pages publication, Worker deployment, D1 migration/write, Telegram subscription change, FadeHost activation, bot restart, real order or strategy/risk change occurred. Keep PR #355 Draft. The existing main deployment workflow remains blocked pending read-only Cloudflare/D1 audit and migration reconciliation.
