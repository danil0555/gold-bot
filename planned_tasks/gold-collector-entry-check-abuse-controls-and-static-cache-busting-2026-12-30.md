# Entry-check abuse controls and asset cache identity — superseded plan

**Status: SUPERSEDED BY EXISTING IMPLEMENTATION — no additional code change required.**  
**Date:** 2026-12-30

The original Chat №22 review proposed authentication/rate limiting and cache-token remediation. Chat №23 performed a full-file review of the current integration branch and corrected those findings: the controls were already implemented. Chat №25 rechecked the relevant source/CI; the plan remains superseded.

## Verified implementation

- `miniapp/gold-collector/src/index.js` requires `GOLD_RESEARCH_DB`, `GOLD_TELEGRAM_BOT_TOKEN`, `ENTRY_CHECK_USER_LIMITER` and `ENTRY_CHECK_LOCATION_LIMITER`; missing bindings fail closed with HTTP 503.
- `POST /api/entry-check` validates signed Telegram WebApp `initData` and freshness before using the verified Telegram user ID for rate limiting.
- Per-user limit: 1 check / 10 seconds. Shared per-Cloudflare-location limit: 3 checks / 10 seconds.
- Rejections return HTTP 429 with `Retry-After: 10`; the Mini App handles 401/429 and disables retry during the wait.
- Worker tests cover unauthenticated rejection before upstream calls, user/location throttling before BingX calls, and fail-closed missing bindings.
- `miniapp/gold-collector/test-miniapp-api-contract.mjs` checks the client/server route, signed auth, limiters and default-off Paper Engine.
- `miniapp/gold-collector/wrangler.toml` declares both Cloudflare Rate Limiting bindings.
- `miniapp/gold/index.html` uses the same `gold-release-20261230-1` asset token for JS and CSS; the contract test asserts this.

## Rate-limit semantics

Cloudflare's limits are approximate and local to each Cloudflare location, not a strict global quota. A strict global limit would require a Durable Object; no current evidence justifies that added complexity for this read-only entry-check route.

## Authoritative implementation record

See `planned_tasks/gold-entry-check-hardening-2026-12-30.md` and `chat_history/2026-12-30-chat-23-audit-correction.md`.

## Evidence boundary

This is source and deterministic-test verification. It does not prove that the deployed Cloudflare Worker has the bindings or that production Pages serves the current assets. No Cloudflare deployment, D1 mutation or Pages publication is authorized by this plan.
