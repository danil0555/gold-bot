# Entry-check abuse controls and asset cache identity — audit correction

**Status: SUPERSEDED BY EXISTING IMPLEMENTATION — no additional code change required from this plan.**
**Date:** 2026-12-30

The initial Chat №22 review note incorrectly described POST /api/entry-check as unauthenticated/unthrottled and the GOLD asset cache tokens as manually stale. A subsequent full-file audit of the current integration branch disproved both statements.

## Verified current implementation

- miniapp/gold-collector/src/index.js requires GOLD_RESEARCH_DB, GOLD_TELEGRAM_BOT_TOKEN, ENTRY_CHECK_USER_LIMITER and ENTRY_CHECK_LOCATION_LIMITER; absent bindings fail closed with HTTP 503.
- The route parses a bounded request body, validates signed Telegram initData and freshness, then rate-limits the verified Telegram user and shared per-location capacity before reading the forecast or making any BingX calls.
- User limit: 1 check per 10 seconds. Shared per-location limit: 3 checks per 10 seconds.
- Rejections return HTTP 429 and Retry-After: 10.
- miniapp/gold/gold.js includes signed tg.initData, explicitly handles HTTP 401 and 429, and disables the retry button until the Retry-After delay elapses.
- miniapp/gold-collector/test.mjs exercises missing auth (401 before upstream calls), allowed checks, per-user and per-location limiter rejection (429 before BingX calls), and missing limiter bindings (503).
- test-miniapp-api-contract.mjs checks the client/server contract, auth, limiter bindings and default-off paper engine.
- wrangler.toml declares both Cloudflare Rate Limiting bindings.
- Cloudflare official documentation confirms the TOML binding shape and supported 10/60-second periods. It also warns that these limits are approximate and local to each Cloudflare location, not a strict global quota. The repository README already documents this limitation. A strict global quota would require a Durable Object; this is not currently justified for the read-only entry-check endpoint.
- miniapp/gold/index.html uses the same release token gold-release-20261230-1 for gold.css and gold.js; the contract test asserts both.

## Decision

Do not duplicate authentication, rate limiting, 429 handling or cache-token changes. Treat the current controls as existing safeguards. Keep the Cloudflare location-local/approximate behavior documented; if abuse or upstream quota pressure is observed, reassess whether a strict Durable Object limiter is warranted.

## Evidence boundary

This is source and deterministic-test verification only. It does not prove that the deployed Cloudflare Worker has these bindings/configuration or that production Pages serves these assets. No deployment, D1 mutation or publication was performed.