# 2026-12-27 — Mini App WebKit fixture isolation and CI follow-up

## Scope
Continued work on Draft PR #348 in `danil0555/gold-bot`, branch `feature/unified-miniapp-shell-20261227`. No merge, production Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, Paper Engine activation, account connection or exchange order was performed.

## WebKit investigation
- Diagnostic browser run #52140512800 failed in Mobile WebKit with CORS-style errors on public ticker and personal-signal requests. Captured responses were HTTP 200 and included an `Access-Control-Allow-Origin` value matching the test page origin; no OPTIONS preflight or failed-request event was captured. This did not establish a Worker allowlist defect.
- A later full browser run #52140613895 on the then-current PR head passed all browser steps, including GOLD Chromium/WebKit and Mini App Chromium/WebKit, confirming the failure was intermittent.
- Read-only API validation and static preview for code head `66906a360aae8ef3a5d16104e53f3e618967ad9c` passed as PR runs #52140928394 and #52140928378.
- Isolated browser fixtures were moved to a same-origin local API route in `miniapp/browser-smoke.mjs`; Worker CORS policy remains independently covered by Worker tests, and the plain-browser negative test still verifies personal signals are not requested without Telegram initData.
- First fixture-isolation commit `66906a3` failed at the GOLD route because only root HTML had its API base rewritten. Corrected to rewrite every served HTML file, including `gold/index.html`, in `aa226f4c157c60ce06d9f40036bdbad6413443dc`.
- On `aa226f4`, PR prototype validation #52141093425 passed, but the push-triggered run #52141089511 failed in Mini App Mobile WebKit. Logs show same-origin local ticker and personal-signal requests received HTTP 200 with matching ACAO, but WebKit still emitted access-control errors; no failed-request or OPTIONS event was captured. This remains an intermittent WebKit/Playwright fixture anomaly, not evidence of a production Worker CORS failure.
- The same source was then validated on the current PR HEAD (documentation-only commits after `aa226f4`): prototype validation #52141199520 SUCCESS. Both GOLD browser engines and both Mini App browser engines passed, including Mini App Chromium and Mobile WebKit; JS syntax, API/security boundary checks and isolated Render preview/API shutdown also passed.
- Exact current-head read-only API validation #52141199569 SUCCESS.
- Exact current-head static preview #52141199508 SUCCESS. This is build/preview validation only; no production Pages publish occurred.

## Current exact-head validation
- Branch/PR HEAD: `b02352e0ac7c1842b17bd581e797ed12a1a0f60c`.
- PR #348: OPEN, DRAFT, UNMERGED; base `research/telegram-mini-app`.
- PR prototype validation #52141199520: SUCCESS.
- PR read-only API validation #52141199569: SUCCESS.
- PR static preview #52141199508: SUCCESS.
- Earlier push-only failure #52141089511 is recorded above; it is superseded for release-gate purposes by the successful full PR validation at the current HEAD, but the intermittent Mobile WebKit fixture anomaly should remain visible in diagnostics.
- Static preview workflow did not publish production Pages. Do not merge or publish without explicit release approval.

## Additional WebView audit checkpoint
- HTML uses `viewport-fit=cover`; bottom navigation and shell padding account for `env(safe-area-inset-bottom)`.
- Five-column navigation is retained by final unified-shell CSS rule; legacy historical grid declarations remain earlier in the stylesheet but are overridden by the final rule and responsive browser assertions.
- Lifecycle refresh currently listens to `visibilitychange` and `pageshow`, and skips hidden-page refreshes. No explicit `Telegram.WebApp.viewportChanged`, `window.visualViewport`, `hashchange` or `popstate` handling was found in the inspected app code. This is a follow-up audit candidate, not yet classified as a confirmed user-facing defect.
- Fullscreen chart has native Fullscreen API and CSS fallback.

## Next
1. Continue targeted Telegram WebView viewport/keyboard/deep-link audit; inspect existing tab/market state transitions before adding handlers.
2. Continue empty/error-state review for Signals, Analytics, settings/security and all markets.
3. If a concrete lifecycle or navigation defect is confirmed, add a focused regression test and rerun CI.
4. Keep PR #348 Draft/Open/Unmerged; no production Pages publication, Worker deployment, D1/FadeHost/main bot changes or trading actions.
