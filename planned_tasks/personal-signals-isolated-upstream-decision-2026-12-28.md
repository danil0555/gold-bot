# Personal Signals — isolated upstream integration decision

Date: 2026-12-28  
Scope: PR #348 / GOLD BOT Telegram Mini App  
Status: design-only; no runtime, database, secret, or deployment changes authorized.

## Decision

Do not implement a second signal API inside the public Cloudflare market-data Worker, and do not point that Worker at a new database or an unreviewed host. Personal Signals are recipient-specific records from the main bot. The existing Worker is only a constrained HTTPS relay; it cannot safely manufacture or infer those records.

The default `main` branch already contains a read-only API implementation in `scripts/signal_api.py` and tests in `tests/test_signal_api.py`. The API validates raw Telegram WebApp initData using the bot-token HMAC and a one-hour freshness window; requires an active user; opens SQLite in read-only URI mode and sets `PRAGMA query_only=ON`; scopes signals to rows in `telegram_outbox` delivered to the authenticated Telegram user; rejects pending/failed/in-flight/undated deliveries; exposes only GET routes for active/history/detail/events; suppresses legacy result strings and labels outcomes as not tracked; and sends private no-store headers with configured Origin enforcement.

The existing `main.py` startup imports this API but starts it only when `ENABLE_SIGNAL_API` is truthy; default is false. Its DB path is the bot's configured `DB_PATH` (normally `trading_bot_v9.db`). Thus, enabling the current API would be the shortest implementation path, but it would still be a production-runtime change and would make a narrowly scoped read-only connection to the production SQLite file. Both are outside the currently authorized work boundary.

The feature-branch Worker already has a fixed route allowlist and forwards only Telegram initData / Authorization to `FADEHOST_API_ORIGIN`, with redirects blocked and no-store responses. The Mini App client sends raw initData only when opened inside Telegram and fails closed if unavailable. The relay is structurally prepared, but the upstream is not operationally enabled in the PR base.

## Options and trade-offs

### Option A — enable the existing read-only API in the main bot process
- Reuse the already implemented HMAC, recipient-scope, query-only SQLite, GET-only API and synthetic tests.
- Requires a deliberate change to the main runtime configuration/startup and confirmation of the correct externally reachable service origin and port.
- The API reads the production DB file in read-only mode. Read-only is not equivalent to isolated: it still touches production data and requires explicit approval, resource/port review, and a rollback plan.
- Do not do this under the current no-production-runtime/no-production-DB-access constraints.

### Option B — isolated API service with a sanitized read-only snapshot
- Run a separately isolated API against a purpose-built snapshot containing only the minimum fields needed for recipient-scoped signal display and delivery provenance.
- Requires a controlled export/synchronization mechanism from the bot's data store, snapshot integrity/version/freshness metadata, secure transport/storage, retention limits, and a clear revocation path.
- This avoids a live DB connection from the API service, but it does not eliminate the need for an authorized data-export bridge. It also introduces replication lag and operational complexity.
- No export job, production DB read, new Render service, D1 database, or secret should be created without separate approval.

### Rejected — move Personal Signals into the public market Worker / public D1
- Public market Worker is intentionally anonymous and read-only for public market data.
- A public D1 binding or public endpoint is not an acceptable store for personal signal delivery data.
- Telegram HMAC validation at the edge alone does not grant safe access to the bot's SQLite file or establish data provenance.

## Required gates before any implementation

1. User explicitly chooses/approves the narrow production data bridge: Option A or Option B. Approval must name the allowed runtime/data operation; general approval to continue Mini App development is not enough.
2. Confirm exact service topology, reachable HTTPS origin, port/health check, and that no public route can reach SQLite directly.
3. Preserve raw initData validation server-side; never trust a client-supplied Telegram user ID.
4. Keep recipient scoping tied to successful Telegram outbox delivery; no user enumeration; no pending/failed/in-flight deliveries.
5. Keep all endpoints GET-only, bounded pagination, no-store/private, strict Origin/CORS, rate limits, request timeouts, redirect blocking at relay, and safe error messages without personal payload logging.
6. Add contract tests for HMAC tampering/expiry, inactive users, cross-recipient isolation, undelivered rows, pagination bounds, Origin, cache headers, service-unavailable behavior, and response schema.
7. Test with synthetic database fixtures first. Then test against an explicitly authorized isolated dataset. Only after that, validate actual Telegram iPhone WebView initData.
8. Define rollback: disable upstream/API route without affecting the Telegram bot; leave frontend fail-closed and visibly unavailable.

## Current implementation state

- No protected upstream is active in PR #348's base runtime.
- Worker relay and frontend are prepared but fail closed when upstream is unavailable.
- The default-branch API implementation/tests are useful prior art, not proof of deployment or authorization.
- No production DB was opened, copied, exported, migrated, or queried in this design pass.
- No `ENABLE_SIGNAL_API` change, main.py change, FadeHost change, Worker deployment, D1 mutation, secret change, Render service creation, or Pages publication occurred.

## Recommended next step

Keep Personal Signals unavailable in the Mini App until the user separately approves one of the two narrow data-bridge options. If no production-data bridge is approved, retain the current fail-closed behavior; do not substitute demo rows or an empty feed.


## Implementation hardening follow-up — 2026-12-28

The feature-branch Worker relay now applies an 8-second AbortController deadline through the complete response transfer: it awaits `upstream.arrayBuffer()` before returning and clearing the timer. This prevents a stalled streaming body from outliving the timeout. The deterministic Worker validation passed on commit `3c91681c8c53a3b8b3aca0a9f81273fd56991dcd` (run #52251903722). This does not enable or deploy the upstream.
