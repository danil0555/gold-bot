# 2026-12-27 — Crypto order-book integrity follow-up

## Scope and baseline
- Continued the integrated Mini App audit in PR #348, branch `feature/unified-miniapp-shell-20261227`, base `research/telegram-mini-app`.
- Reconciled PR state before editing: OPEN, Draft=true, merged=false. Prior HEAD: `d55dc08842632ac608aefdeedecb07b51e54549b`.
- Reviewed the five-tab navigation mapping, market switcher, selected-market rendering, chart cache clearing, in-flight chart/depth symbol guards, depth freshness handling and the existing browser fixtures.
- Navigation maps the five primary tabs to Overview, Signals, Chart, Flow/Analytics and More. Secondary views are routed behind More. GOLD routes to the dedicated GOLD SCALPER page; crypto selections remain on the crypto app. Market selection clears previous-symbol chart/depth/context state and discards stale in-flight symbol responses.

## Defect found and corrected
- Crypto order-book loading previously checked only that bid/ask were arrays and the snapshot timestamp was fresh. It did not require a minimum number of valid levels or reject crossed/locked best quotes.
- A malformed but fresh payload could therefore be marked as a successful BingX snapshot and could render a misleading spread/mid-price context.
- `miniapp/app.js` now requires at least five bid and five ask levels, validates every level as a positive finite price and quantity, and requires best bid < best ask before rendering.
- Invalid payloads use the existing fail-closed error path, which clears depth rows, spread, midpoint, totals and freshness state.
- `miniapp/browser-smoke.mjs` now injects a crossed order book, asserts the UI rejects it and clears derived values, then restores a valid snapshot and asserts recovery.

## Commits
- App validation: `afc4abb335481ec84791a40f848dd89823507727`.
- Browser regression fixture: `0c8626642db13a3f81141c83f4fbb3f2342c1308`.
- Verified both modifications are present together at exact PR HEAD `0c8626642db13a3f81141c83f4fbb3f2342c1308`.

## Validation at checkpoint
- PR read-only API validation #52135718799: SUCCESS (syntax + Worker tests).
- Push Mini App prototype validation #52135713329: IN_PROGRESS at checkpoint; browser dependencies were installing. The workflow includes Chromium and mobile WebKit GOLD smoke, isolated Mini App fixtures, JS syntax, live read-only market proxy smoke, API/security boundaries and isolated Render preview.
- Static preview workflow for prior HEAD #52135509681: build SUCCESS; publish job SKIPPED. No Pages publication.
- Earlier PR prototype validation on prior HEAD #d55dc08842632ac608aefdeedecb07b51e54549b completed SUCCESS; read-only API SUCCESS; static build SUCCESS/publish SKIPPED.
- Do not claim the new crossed-book browser regression has passed until run #52135713329 completes.

## Safety and release state
- PR #348 remains OPEN/DRAFT/UNMERGED. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database changes, Telegram activation, Paper Engine activation, exchange account access or real orders.
- The separate Cloudflare preview failure for `gold-scalper-shadow-collector` remains outside this Mini App fix and was not investigated through deployment.

## Next
1. Reconcile run #52135713329 to completion and verify Chromium + mobile WebKit crossed-book rejection/recovery.
2. Reconcile PR API run #52135718799 and static preview for the exact latest HEAD.
3. Continue the targeted audit of Signals, More/settings/control, Telegram initData boundaries and mobile layout; fix only evidenced functional defects and add regression coverage.
