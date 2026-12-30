# GOLD Collector public entry-check abuse control and Mini App cache identity

**Status:** REVIEW FINDING — no code change made yet  
**Date:** 2026-12-30  
**Scope:** public API abuse resistance and static asset cache correctness. No Worker deployment, D1 mutation, Telegram operation or Pages publication.

## Finding A — unauthenticated, expensive public entry-check

The Collector Worker exposes `POST /api/entry-check` without authentication or request throttling. The handler validates a caller-supplied forecast ID and optional notional, reads the forecast from D1, then calls `validateForecastForDelivery()`.

That validator performs multiple BingX public REST reads (contract metadata from D1, schedule, server time, premium index, depth, then bookTicker) and deliberately waits 1.2 seconds before the final bookTicker to respect upstream request cadence. One request can therefore trigger several upstream requests and occupy a Worker invocation for seconds. A caller can repeat requests for the same forecast or enumerate forecast IDs. The route is useful to the Mini App, but its current public exposure creates avoidable D1/upstream quota and availability risk.

The Worker currently returns wildcard CORS for this endpoint. CORS is not authentication and does not stop non-browser clients; simply narrowing CORS would not solve direct abuse.

### Proposed remediation

1. Preserve the read-only, no-order behavior and the route contract.
2. Add an explicit Cloudflare rate-limit binding/policy for `/api/entry-check` (per client IP, conservative burst and sustained limits), or another provider-supported edge control. Do not rely solely on an in-memory Map in a horizontally scaled Worker.
3. Add a short-lived, bounded idempotency/cache strategy keyed by forecast ID and normalized notional, but do not reuse a successful validation beyond the strict quote freshness window. A cached negative/unavailable result must not be presented as a fresh validation.
4. Ensure the Mini App surfaces HTTP 429 and `Retry-After` without retry loops.
5. Add deterministic tests for rate-limit rejection, bounded request body, malformed IDs/notional, and no upstream calls after throttling.
6. Verify rate-limit binding semantics and deployment requirements against current Cloudflare docs before authoring Wrangler config. No production config changes without approval.

## Finding B — static JS cache key is not clearly content-derived

`miniapp/gold/index.html` currently references:
- `gold.css?v=unified-shell-20261227-6`
- `gold.js?v=unified-shell-20261227-5`

The version tokens are manually authored and do not identify a source SHA or content hash. The JS token is older than the CSS token. This is not proof of a currently cached stale file, but after a Pages publication a browser/WebView could retain an earlier `gold.js` response if its URL is unchanged.

### Proposed remediation

1. Before release, make asset URLs content-addressed (build-generated hash) or bump a single release version for every changed HTML/CSS/JS asset.
2. Extend the static artifact test to assert that the JS/CSS references match the assembled artifact version/hash.
3. Validate cold and warm cache behavior on a real mobile Telegram WebView after separately approved publication.

## Acceptance criteria

- Edge rate limiting is configured for entry-check and proven with deterministic tests; rate-limit policy and expected limits are documented.
- Normal Mini App entry-check works within the chosen limits and does not create automatic retry storms.
- Successful quote validation is never cached longer than the strict freshness budget.
- JS/CSS cache identity changes whenever their content changes.
- No real orders, private account API, D1 schema/data changes, Telegram subscriptions or production deployment are introduced by this remediation.
