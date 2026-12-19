# Gold Bot — repository instructions for AI coding agents

## Project and runtime boundaries
- This is a BingX USDT-M Futures Telegram signal bot. Production runs on FadeHost with a constrained free-tier runtime (approximately 256 MB RAM) and aiogram long polling.
- Production entrypoint is `main.py`; production data lives in a local SQLite database. Do not assume another host can read that file.
- The public Telegram Mini App is a separate static frontend. Its public market ticker proxy is a Cloudflare Worker. Personal bot signals are not yet connected to the Mini App.
- Keep the production bot lightweight. Heavy research belongs in GitHub Actions on hosted runners, not in the FadeHost process.
- Real order execution is disabled. Preserve `REAL_TRADING_ENABLED=False`.

## Mandatory safety rules
- Never enable real orders, add order-placement endpoints, or use private BingX trading/account APIs.
- Never change `main.py`, production DB schema/data, FadeHost configuration, deployment workflows, risk settings, strategy thresholds, or production secrets without an explicit user-approved task and a reviewed plan.
- Never merge a PR, push to production, deploy to FadeHost/Cloudflare, or alter live bot configuration autonomously.
- Never print, log, commit, or expose tokens, API keys, Telegram initData, user identifiers, balances, or private DB rows.
- Never expose SQLite, user tables, risk profiles, or settings through a public endpoint.
- Research branches may add tests, reports, read-only collectors, and isolated prototypes. Prefer Draft PRs and keep all changes reviewable.
- No changes to Strategy A baseline. Strategy B is the active strategy; add-on strategies remain disabled until separately validated.
- Do not infer strategy profitability from tiny samples, one market regime, signal-level statistics, or OHLC-only fill proxies. Use out-of-sample, walk-forward, costs, funding, slippage sensitivity, portfolio constraints, and no-lookahead checks.
- For any data collection, use public endpoints, conservative pacing, bounded retries, coverage validation, and explicit manifests. Stop on rate-limit/ban signals; do not rotate credentials or IPs to evade limits.

## Required engineering workflow
1. Read the relevant `BOT_CONTEXT_LATEST.md`, `planned_tasks/` notes, and source/tests before proposing changes.
2. State the hypothesis and the exact failure mode the change addresses.
3. Add deterministic regression tests before or alongside implementation.
4. Run focused tests, syntax/import checks, and safe-default assertions.
5. Inspect the complete diff for unintended production or strategy changes.
6. Record results, limitations, artifacts and next steps in `planned_tasks/`.
7. Report exact commit/run/artifact links. Distinguish confirmed facts from hypotheses.

## Strategy and signal invariants
- Strategy A is an immutable comparison baseline; verify it remains unchanged when relevant.
- Preserve the documented signal schema and concise Telegram format: first line 🔴 symbol for SHORT or 🟢 symbol for LONG, one TP, no trade-management chatter.
- Do not add a strategy, enable an add-on, or tune parameters merely to improve an in-sample metric.
- Any proposed strategy change must be tested with realistic costs, funding, conservative stop/target ordering, and independent portfolio replay.

## Mini App and API security
- Public market ticker data is separate from personal bot data.
- Browser CORS is not authentication.
- Before serving personal data, validate raw Telegram WebApp `initData` server-side, enforce freshness and an explicit authorized-user allowlist, and return a strict field allowlist.
- Do not trust `initDataUnsafe` for authorization.
- Do not add write/trading endpoints to the Mini App.

## Automation policy
- Prefer deterministic GitHub Actions for tests, public-data collection, linting and artifact creation.
- AI agents may investigate, write tests, and propose small changes on research branches only.
- Any agentic workflow must use read-only repository permissions by default and narrowly declared safe outputs. It must not be allowed to merge, deploy, access production secrets, or touch trading controls.
- Pin third-party Actions to reviewed immutable SHAs when practical. Keep concurrency, timeouts, artifact retention, and API pacing explicit.
