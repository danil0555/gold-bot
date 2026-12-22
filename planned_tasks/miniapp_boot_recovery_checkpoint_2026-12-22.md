# Mini App boot recovery checkpoint — 2026-12-22

## Scope and safety

- Work branch: `research/telegram-mini-app`.
- Public Mini App: https://danil0555.github.io/gold-bot/
- Read-only market proxy: https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev
- No changes to `main`, production bot, FadeHost, production DB, strategies, risk settings, or real trading.
- Mini App Pages publication was previously explicitly approved by the repository owner. Worker remains read-only.

## Corrected diagnosis from exact CI logs

Do not attribute the previous boot failure solely to a temporal-dead-zone issue. The exact failed Actions logs show these concrete JavaScript parse errors:

1. Run [50979199562](https://github.com/danil0555/gold-bot/actions/runs/50979199562), commit `1e65986554609f308d7ce4f15c26c9ab72bd25a4`: invalid declaration `async let depthRequestRunning=...` at app.js line 83.
2. Run [50979410328](https://github.com/danil0555/gold-bot/actions/runs/50979410328), commit `35673efb2697baea94adf6b4c1d53fd1a5267bea`: `await` used inside non-async `function loadOrderBook()` at app.js line 85.

Both errors prevent the entire app.js script from parsing, so startup code never executes. This is a more directly evidenced root cause than the earlier TDZ hypothesis.

## Latest deployed code state

- Branch head at checkpoint: `7ecb80e686b1ce17963fd1f3c062a0d527780d5f`.
- `miniapp/app.js`:
  - order-book state is initialized at line 5;
  - startup invocation is at line 68;
  - `async function loadOrderBook()` is at line 84.
- HTML cache key: `app.js?v=boot-guard-g`.
- Validation [50979460253](https://github.com/danil0555/gold-bot/actions/runs/50979460253): success.
  - JavaScript syntax and Worker tests passed.
  - Live Worker smoke test passed: 14/14 ticker symbols, BTC depth 20 bids/20 asks, 120 BTC 15m candles, correct CORS.
  - Static asset/API/security assertions passed.
- Pages publication [50979460173](https://github.com/danil0555/gold-bot/actions/runs/50979460173): success.
- Important limitation: CI validates the proxy and successful Pages deployment, but does not prove that the rendered UI works in the user's Telegram iOS WebView. Direct public URL verification from the current agent runtime was blocked by DNS resolution failure; do not claim a live browser/device smoke test.

## New regression guard

Commit `a7c09e0df18656bdfce0c59e06b72527591a3bf8` adds assertions to `.github/workflows/miniapp-validation.yml` to prevent recurrence:
- order-book state declaration occurs exactly once and before startup;
- `loadOrderBook` remains declared exactly once as `async function`;
- startup ordering is checked;
- non-async `function loadOrderBook()` is rejected.

A new validation run must complete successfully before considering this guard established.

## Next actions

1. Check the validation run triggered by commit `a7c09e0df18656bdfce0c59e06b72527591a3bf8` and inspect its exact job logs.
2. Once green, ask the owner to close/reopen Telegram Mini App and verify it gets beyond the 12-second watchdog. Do not ask for reinstall.
3. If it still fails, capture the exact visible message and use Telegram WebView/browser-level diagnostics; do not repeat cache-busting alone.
4. Add a true runtime/browser startup smoke test if a lightweight, maintainable harness can be used without large new dependencies.
5. After stable boot, continue the documented visual refresh: lightweight SVG/CSS analytic node, truthful four-step pipeline, reduced motion, Russian labels, iPhone layout.

## Automation

- Updated existing ChatGPT automation `Gold Bot автономный аудит` (ID `6b27175ae9a881918c8785d7060e2aba`) to prioritize Mini App boot validation, exact-head CI, runtime regression coverage, and research-branch-only fixes.
- It remains daily in the existing chat. The account plan does not support hourly scheduled automations; an hourly update was rejected by the scheduler.
- GitHub Actions already run validation on each push to the research branch; publication remains gated by the approved marker or explicit manual approval.


## Follow-up regression test result

- Test hardening commit: `fe485677d5a10f473f794158e8a65a587d0ab56d`.
- Exact-head validation run [50980227701](https://github.com/danil0555/gold-bot/actions/runs/50980227701): **success**.
- This run passed:
  - Node syntax checks for Mini App and Worker;
  - Worker unit tests;
  - live read-only Worker smoke tests (14 ticker symbols, BTC 20×20 depth, 120 15m candles, CORS);
  - regression assertions for order-book state initialization and async loader declaration;
  - DOM selector coverage: all 52 static ID selectors used by app.js exist in index.html;
  - existing API/security/static-asset assertions.
- Pages publish workflow was skipped for this test-only commit, as intended; the deployed frontend remains the previously approved build at `7ecb80e686b1ce17963fd1f3c062a0d527780d5f`.
- Two intermediate test-only commits failed because of defects in the newly added assertions themselves; exact logs were inspected and the assertions corrected. The final exact-head run is green.
- Remaining unverified item: actual rendering and startup inside the user's Telegram iOS WebView. GitHub Actions cannot prove that device-specific behavior, and direct URL access from this runtime failed DNS resolution.
