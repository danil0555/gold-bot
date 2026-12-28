# 2026-12-27 — Mini App validation and integrated-screen audit checkpoint

## Repository / release boundary
- Repository: `danil0555/gold-bot`.
- Active draft PR: #348 — https://github.com/danil0555/gold-bot/pull/348
- Branch: `feature/unified-miniapp-shell-20261227`; base: `research/telegram-mini-app`.
- Exact application HEAD reviewed: `05470610c368a1822a85293a7c5b42329d914ccd`.
- PR remains OPEN, Draft, unmerged. No production Pages publish, no FadeHost/main bot/database changes, no Paper Engine activation, no real orders.

## Validation reconciliation
- Mini App prototype validation run #52133632371: SUCCESS.
  - Chromium GOLD SCALPER multi-market smoke: SUCCESS.
  - Mobile WebKit GOLD SCALPER multi-market smoke: SUCCESS.
  - Chromium isolated Mini App fixtures: SUCCESS.
  - Mobile WebKit isolated Mini App fixtures: SUCCESS.
  - Frontend/Worker JavaScript syntax: SUCCESS.
  - Static assets, API contract and security boundaries: SUCCESS.
  - Isolated Render preview build/API shutdown: SUCCESS.
  - Live read-only proxy smoke was SKIPPED in this pull_request run due workflow condition.
- Push validation run #52133628405: SUCCESS, including live read-only market proxy smoke.
- Read-only API validation run #52133632380: SUCCESS (confirmed in prior checkpoint).
- Static preview build run #52133632390: build/artifact validation SUCCESS; Pages publish job SKIPPED.
- Cloudflare Workers Builds bot posted a separate failed preview status for Worker `gold-scalper-shadow-collector` on commit `0547061`, with deployment state `Not deployed`. This is not a failure of Mini App browser CI and no Worker deployment occurred. Root cause not yet diagnosed; inspect Cloudflare build details before deciding whether it affects this UI PR. Do not alter collector or D1 as part of Mini App work without a clearly relevant diagnosis.

## Code audit observations
- Root shell `miniapp/app.js` validates ticker observation age (30s), candle observation age and schema, clears old market/chart/depth context on symbol changes, and suppresses stale quotes rather than showing demo values.
- Root chart calculates structure from closed candles and has explicit retry/error states.
- Gold sub-app `miniapp/gold/gold.js` keeps GOLD model forecasts restricted to the exact GOLD contract. For SOL/SUI/ETH, forecast stream explicitly says crypto forecasts are not issued and does not transfer GOLD model results.
- GOLD entry-check now fails closed if server PAPER_API is absent; the workflow asserts this exact guard in the isolated Render preview.
- GOLD sub-app navigation is generated as Market / Forecasts / Statistics tabs with tab roles and selected-state semantics.
- Root learning panel is explicitly a local-device hourly momentum baseline in SIM mode, not Strategy B, not strategy win rate and not profit probability; exports carry the same caveat.
- Session event-study report is lazy-loaded and validates expected period/data schema before displaying metrics; missing/invalid report fails closed.
- The user-facing app has a unified market switcher and separate GOLD SCALPER screen. The GOLD model does not silently bleed into crypto.

## Remaining work
1. Continue targeted audit of root navigation/Signals/More/settings/control, Telegram initData boundaries, market refresh lifecycle and the remaining GOLD screen states.
2. Diagnose the separate Cloudflare preview failure only from exact build diagnostics; do not deploy the Worker or mutate D1 as a troubleshooting shortcut.
3. After audit changes, rerun browser, read-only API, push and static preview workflows against the exact new PR HEAD.
4. Keep PR #348 Draft/unmerged and production Pages publish skipped until the integrated app is complete, inspected on actual iPhone/Telegram, and the user explicitly approves release.
