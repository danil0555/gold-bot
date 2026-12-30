# 2026-12-30 — Chat №22: PR #355 source audit continuation

## Request
User asked to continue the GOLD BOT Mini App integration work.

## Repository/PR state
- Reviewed PR #355 and its 82 changed files using GitHub changed-file list and per-file patches/source ranges.
- PR #355 remains open, Draft, unmerged; base main SHA `2016119cde006a1c92afed1d93270e7edcd1cc63`.
- Branch `integration/miniapp-clean-main-20261230`; current head at audit start `e8688f06670eef35415adabe1ae3f8d104801025`. This session's documentation commits advance it; no runtime source was changed.
- No PR review comments or review threads were present.

## Areas reviewed
- Four Mini App/Collector validation workflows, Worker source/tests, Collector Worker routes, Telegram auth/outbox, execution freshness validator, forecast cycle, D1 Wrangler config, Mini App GOLD HTML/JS and API contract.
- Workflow permissions are read-only; checkout credentials are not persisted; the browser validation assembles a non-production static artifact and checks local HTML, JS module and CSS references.
- Market Worker uses a fixed BingX upstream, strict symbol/timeframe allowlists, GET-only public routes, exact APP_ORIGIN check, cache/cooldown behavior and fail-closed timestamp/contract checks.
- Collector Telegram subscribe/unsubscribe routes validate signed Telegram initData server-side using the bot-token secret and a 10-minute age window; user ID is derived from signed data. Outbox only queues SIGNAL rows for enabled subscriptions, checks expiry and validates fresh market data before sending.
- Scheduled Collector separates forecast generation/delivery from optional paper execution. Paper execution remains default-off in Wrangler config.
- /api/entry-check does not submit orders; it loads a forecast and calls a read-only validator. It is intentionally callable without Telegram auth because it returns a public-data entry check.

## New review finding — public entry-check abuse surface
- `POST /api/entry-check` has no authentication or request throttling.
- One request calls `validateForecastForDelivery()`, which reads schedule, server time, funding/premium index, depth and bookTicker from BingX, including a deliberate 1.2-second delay before the final quote request. Repeated public calls could consume Worker time, D1 reads and BingX request quota.
- Wildcard CORS does not protect the endpoint from non-browser clients and is not an abuse control.
- This is an availability/quota risk, not an account/order authorization bypass: the route uses public data and contains no exchange order operation.
- Created a planned remediation document: `planned_tasks/gold-collector-entry-check-abuse-controls-and-static-cache-busting-2026-12-30.md`. It proposes provider-supported edge rate limiting, freshness-bounded caching, client Retry-After handling and deterministic tests. No code change or production configuration change was made.

## Additional pre-release cache finding
- `miniapp/gold/index.html` currently references `gold.css?v=unified-shell-20261227-6` and `gold.js?v=unified-shell-20261227-5`.
- These manually maintained tokens are not content hashes and the JS token is older. This does not prove a live stale-cache incident, but the release should make asset identity content-derived or bump a unified release version whenever assets change. Added this to the same planned task.
- No Pages publication or cache behavior test was performed.

## Safety boundary
No code/runtime changes, Worker deployment, D1 migration/write, Cloudflare account audit, FadeHost activation, bot restart, Telegram subscription change, real exchange order, strategy/risk change or Pages publication occurred. The stale main-branch Collector deployment workflow remains blocked pending read-only provider audit and migration reconciliation.

## CI evidence
Five PR workflows were inspected earlier and all passed on synthetic merge candidate `07694285f86c623a11214023509b3c54217c62d2` (PR head `827f267...` merged with base `2016119...`). They are not direct checks of branch HEAD. Subsequent commits changed documentation/history only. Do not describe those five runs as exact-head tests of current PR head.

## Next
Resolve the entry-check edge abuse-control design and implement it with deterministic tests on the integration branch, after checking current Cloudflare Rate Limiting/Workers binding semantics. Keep Draft; no deployment or publication.
