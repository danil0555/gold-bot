# 2026-12-27 — Mini App mobile viewport and accessible navigation audit

## Baseline verification
- Previous hidden-refresh guard commit `0e6341dc20a02fae91e3f85c546fefcaeae9b315`: PR browser validation #52138036552 SUCCESS; Chromium and mobile WebKit GOLD and Mini App fixtures SUCCESS; API/security and isolated Render preview SUCCESS. PR-event live proxy check was skipped by condition. Read-only API #52138036519 SUCCESS; static preview #52138036568 SUCCESS.
- PR #348 remains OPEN/DRAFT/unmerged.

## Responsive audit and test expansion
- Reviewed responsive CSS for 320–430px layouts, safe-area padding, fixed five-item bottom navigation, horizontally scrollable market selector, chart controls, context metrics, and narrow-screen typography.
- Expanded `miniapp/browser-smoke.mjs` to test viewport widths 320, 360, 375, 390, and 430px, asserting no document/body horizontal overflow, exactly five primary navigation items/columns, and a valid horizontally scrollable market selector.
- Regression test commit: `9f33f8007b03867a78748849a0df4c94827c2c01`.

## Accessibility improvement
- Selected primary navigation now exposes `aria-current="page"` and updates it on navigation, including secondary views routed through “Ещё”.
- Global market switcher buttons expose `aria-pressed` for the currently selected crypto market.
- Initial HTML state includes the correct selected values for BTC and Главная.
- Browser smoke now asserts the initial and dynamically updated accessible states.
- App commit: `96dca26c2fe3e1db10b2a9c9b8ac700c981085c4`.
- Initial HTML commit: `4f46e0b9241432bb0d465551403e956e3fa211f5`.
- Combined browser regression commit / code+test head: `ea1fc07c17781f59af74931d44de211bd038be3f`.

## CI status for code/test head
- PR prototype validation #52139668983: IN_PROGRESS at checkpoint; job #161225417696 had completed checkout/setup-node and was installing Chromium/WebKit. The new viewport and ARIA assertions have not yet been confirmed PASS.
- PR read-only API validation #52139669034: IN_PROGRESS at checkpoint.
- Static preview #52139669030: PENDING at checkpoint.
- Do not infer success from the previous head's green checks. No PASS is claimed for the new viewport/ARIA tests until these exact-head workflows finish.

## Safety
- PR #348 remains OPEN/DRAFT/unmerged. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, Paper Engine activation, account connection or exchange order.
- GOLD SCALPER and crypto remain separate modules/logic.

## Next
1. Reconcile exact-head workflow runs and investigate any failing viewport width or ARIA assertion.
2. Continue Telegram WebView-specific review: safe-area behavior, app resume, deep links, keyboard/focus behavior, and fullscreen fallback.
3. Continue empty/error-state and inactive-tab network review.
