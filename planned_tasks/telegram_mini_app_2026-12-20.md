# Telegram Mini App — implementation plan (2026-12-20)

## Current checkpoint
- Isolated branch: `research/telegram-mini-app`.
- Static mobile-first prototype exists under `miniapp/`.
- Screens: overview, chart, bot status snapshot, sample signals, 14-symbol watchlist, local preference toggles.
- All displayed market prices/signals are explicitly demo placeholders.
- Chart timeframe controls and market watchlist are local interactions only.
- Validation workflow: `.github/workflows/miniapp-validation.yml`.
- CI runs #50543413125 and #50543428907 completed successfully.
- No production branch, FadeHost deployment, bot runtime, database, strategy, API credentials or order execution changed.

## Architecture decision
Do not add a web server to production `main.py` yet. It currently starts aiogram long polling and owns the shared HTTP session/background loops; an embedded web listener would increase operational coupling and memory pressure on the 256 MB FadeHost tier. Do not expose SQLite directly to a static client.

Recommended staged design:
1. Static HTTPS frontend hosted separately from the Telegram polling bot.
2. A small read-only API service with Telegram WebApp `initData` signature verification on the server. Never trust user ID or initDataUnsafe from the browser alone.
3. API responses limited to public market snapshots, persisted signal history, bot health/last scan and sanitized strategy diagnostics.
4. Explicit freshness timestamps and stale-data status; no fabricated live prices.
5. Preferences only after authenticated identity and persistence are designed.
6. No trade/order endpoints. Real trading remains disabled.

## Hosting and security constraints
- GitHub Pages can serve static files, but cannot provide private runtime secrets or a dynamic API.
- Any public frontend must remain demo-only until a separately authenticated read-only API is ready.
- Do not put Telegram bot token, BingX API secrets, DB files or raw user identifiers in frontend code, GitHub Pages artifacts, or public repository files.
- Keep production on FadeHost unchanged. Do not assume its current DB path or environment settings without evidence.
- Do not configure BotFather Mini App URL until an HTTPS deployment has been tested and approved.

## Next engineering tasks
1. Add automated checks for links, required screen sections, no secret literals, and JavaScript syntax.
2. Decide static preview hosting (GitHub Pages) separately from production integration; Pages publication is a public release and should be treated as such.
3. Design a minimal API contract and threat model before writing backend code.
4. Inspect the existing DB schema for signal/status fields using read-only methods before choosing API queries.
5. Benchmark memory/CPU impact before selecting any host or adding a web listener.
6. Add Telegram launch integration only after HTTPS, auth, CORS/origin, rate limiting, and error states are verified.

## Safety invariants
- Do not merge this branch or deploy to FadeHost without explicit approval.
- Never enable real orders.
- Do not alter Strategy A/B logic, risk settings, DB schema or main.py as part of the visual prototype.
- Demo data must remain clearly labeled until live sources are verified.
