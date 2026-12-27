# 2026-12-27 — Unified Mini App navigation follow-up

## Approved implementation
The user approved the mobile preview design and requested continued work on the main Mini App.

## Current branch / PR
- Repository: `danil0555/gold-bot`
- Branch: `feature/unified-miniapp-shell-20261227`
- Draft PR: https://github.com/danil0555/gold-bot/pull/348
- Latest code HEAD at report time: `c0971c2a122079bf7276125fdbb86613b450f5a8`
- Base: `research/telegram-mini-app` at `c71532e65d90e8576f1a0d2daffea97daf744043`

## Implemented
- Five primary destinations in the root app: Главная, Сигналы, График, Аналитика, Ещё.
- Secondary research/strategy, learning, demo stats, control and settings remain reachable through Ещё.
- Global market selector on root app and GOLD route: GOLD, BTC, ETH, SOL, SUI, ВСЕ РЫНКИ.
- Root app accepts `?market=SOL-USDT` and `?tab=journal|more|chart|flow|overview` deep links, initializes market dropdown/title/selector consistently.
- GOLD route now has the same market selector and five-item bottom navigation. GOLD page's internal research tabs (market / forecasts / stats) are preserved. Chart and Analytics buttons navigate within the GOLD module; Home, Signals and More return to the root app's corresponding sections.
- Root and GOLD styles share the preview's midnight navy / warm gold design language.
- Crypto route in GOLD remains restricted to SOL/SUI/ETH public market observation; GOLD forecasts, Telegram controls and paper ledger stay GOLD-only.

## Browser test updates
- Updated `miniapp/browser-smoke.mjs` to navigate secondary Learning section through Ещё rather than obsolete direct bottom-nav entry.
- Added assertions for the GOLD shared five-item nav, GOLD market switcher, root market deep link and Signals deep link.
- Prior exact-head validation at `c1443db` failed only because the old browser test expected Learning as a primary bottom-nav item. GOLD multi-market Chromium/WebKit smoke had passed; API validation and static build passed. Test was updated to reflect approved five-tab UX.
- Browser smoke on code HEAD `8cd35e3` passed in Chromium and mobile WebKit, including the updated shared navigation assertions and deep links.
- Static/security validation then exposed an outdated assertion in `.github/workflows/miniapp-validation.yml`: it expected the old startup sequence without `syncAssetSwitcher()`. Updated the assertion to match the new intentional startup sequence. Latest validation for code HEAD `c0971c2` is running as #52105723455; do not treat it as green until complete.
- Static artifact build run #52105448027 was queued at report time. Static build does not itself publish; publish job is approval-gated and skipped for PR builds.

## Safety / untouched systems
- Read-only public market endpoints only. No account connection/private API/trading keys/orders/position management.
- No Worker deployment initiated by this work, no D1 migration, no Telegram subscription activation, no Paper Engine activation, no FadeHost/main.py/production DB changes.
- No merge and no production Pages publication. Changes remain in a draft PR.
- Do not merge or publish until exact latest HEAD checks pass and a separate explicit release decision is made.

## Next steps
1. Confirm all checks on exact latest HEAD `8cd35e3` complete; inspect and fix failures.
2. If tests pass, consider expanding browser coverage for all five primary tabs and market transitions across GOLD/BTC/ETH/SOL/SUI.
3. Continue visual integration of GOLD's content panels into the common information architecture without changing GOLD-specific forecast semantics or crypto isolation.
4. Only after validation, present the draft PR for review. Keep production publication separately gated.
