# 2026-12-30 — Chat №23: correction and full-file re-audit

## Request
User asked to continue work on Mini App PR #355.

## Correction to Chat №22
The previous audit's findings that /api/entry-check was unauthenticated/unthrottled and that JS/CSS cache keys were stale were incorrect. A full-file re-read of the current integration branch showed the safeguards already exist. The earlier Chat №22 report/plan must be read with this correction.

## Verified source
- Worker route requires D1, bot-token secret and both rate-limit bindings; missing configuration fails closed (503).
- Signed Telegram initData is HMAC/freshness-validated before user ID is used.
- Per-user limiter: 1 per 10 seconds; shared per-Cloudflare-location limiter: 3 per 10 seconds.
- Both limit checks happen before forecast DB access and BingX requests. Rejections return 429 with Retry-After 10.
- Mini App sends initData and handles 401 and 429, including disabling the button until Retry-After.
- Deterministic Worker test covers unauthenticated request rejection before BingX, successful authorized request, user and shared-location limiter rejection before BingX, and missing rate-limit bindings failing closed.
- API contract test checks client payload, server auth, both bindings and default-off paper engine.
- GOLD HTML uses matching release token gold-release-20261230-1 for JS and CSS; contract test asserts both.
- Cloudflare official docs confirm wrangler.toml binding syntax and periods 10/60. Important limitation: rate-limit binding counters are approximate and per Cloudflare location, not strict global. The repository README already documents this. Durable Objects are the documented strict global alternative, but no current evidence justifies introducing one.

## Plan correction
Created planned_tasks/gold-collector-entry-check-abuse-controls-and-static-cache-busting-2026-12-30.md as superseded-by-existing-implementation; no duplicate implementation work is required.

## Workbench prevention rule
Added a review rule: before recording a security/cache finding, re-fetch the complete current file at the exact branch/ref, inspect all call sites and tests, and distinguish source-level implementation from deployed configuration. Never infer absence from a partial range or stale source snapshot.

## Safety
No runtime code, Wrangler config, Cloudflare Worker, D1, Pages, FadeHost, Telegram subscription, bot DB, strategy, risk or order state was changed. PR #355 remains Draft/open/unmerged.