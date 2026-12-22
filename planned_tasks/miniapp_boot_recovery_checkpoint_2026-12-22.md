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


## User-reported partial functionality and next recovery pass — 2026-12-22

User report: only the order book appears; charts, strategy logic, and search for price setups do not work.

### Confirmed architecture gap
- The Worker source has public read-only routes for ticker, depth, and klines. The current exact-head live smoke test confirms all three routes: 14 tickers, 20×20 BTC depth, and 120 BTC 15m candles.
- The Mini App does not have a signals/status API route. The existing `miniapp/API_CONTRACT.md` explicitly describes `GET /api/v1/signals` as proposed/future, not implemented.
- The frontend journal correctly labels the bot signal feed as not connected. The overview's generic Strategy B label must not be interpreted as a live connection.
- Read-only inspection of production `main.py` shows the bot's `background_scan()` calls `scan_market(strategy_version=STRATEGY_B, enqueue_broadcast=True)` on its configured cycle when eligible active subscribers exist; `save_signal()` writes signal rows and lifecycle events into SQLite. The Mini App has no authorized route to that data.
- Therefore, the missing signal/search logic is an integration gap, not evidence that the bot's Strategy B has stopped running. Do not infer the live FadeHost scan status or DB contents from source code.

### Chart diagnostics change
- Commit `97110ac5d4953aa909eb36fdce794cd92c9c8865`: added readable chart API error classification and retry control wiring.
- Commit `2ea0a728c88fb6f9738738f376b644d8633c3db2`: added the retry button to HTML and refreshed CSS/JS cache keys. Exact-head validation run [50981552330](https://github.com/danil0555/gold-bot/actions/runs/50981552330) passed syntax, Worker tests, live proxy smoke tests, static assets, API and security checks.
- The intermediate validation for the first JS-only commit failed because HTML had not yet received the button; exact logs were inspected. The follow-up full commit contains the button and passed.
- Commit `222f6aeb3733637cfa463bff3f11ed764c29d1b5`: made retry-button listener null-safe so sequential Pages asset publication cannot break startup if HTML and JS deploy in separate workflow runs. Validation run [50981653323](https://github.com/danil0555/gold-bot/actions/runs/50981653323) was queued at checkpoint time.
- Pages publication for full chart diagnostic commit [50981552274](https://github.com/danil0555/gold-bot/actions/runs/50981552274) was in progress; publication for null-safe follow-up [50981652235](https://github.com/danil0555/gold-bot/actions/runs/50981652235) was pending. Do not claim the latest safe revision is live until the second publish run succeeds.

### Next work and guardrails
1. Verify [50981653323](https://github.com/danil0555/gold-bot/actions/runs/50981653323) and [50981652235](https://github.com/danil0555/gold-bot/actions/runs/50981652235) finish successfully.
2. Reopen Mini App and inspect the now-visible chart error message / retry behavior. If chart still fails, use the displayed error category to isolate proxy vs BingX vs WebView.
3. Design a private, read-only signal snapshot path: bot publishes a minimal allowlisted payload; Worker verifies HMAC/timestamp/version and owner allowlist; D1 stores only signal projection and scan heartbeat; Mini App authenticates Telegram initData and reads that projection. Add replay, stale-data, auth, schema, and rate-limit tests before any production integration.
4. This publisher requires a change to the production bot process and a secure secret/configuration addition. Keep it as a research prototype until the owner explicitly approves the exact production change. Never copy the SQLite DB to the public frontend or expose bot token/user tables.
5. Keep real trading disabled; no changes to Strategy B filters, risk configuration, production DB, main.py, FadeHost, or main branch without explicit approval.


### Follow-up after renewed user report — 2026-12-22

User again reports that only the order book works; chart and all other panels remain unavailable.

- Latest Pages publication run [50981652235](https://github.com/danil0555/gold-bot/actions/runs/50981652235): **completed successfully** on commit `222f6aeb3733637cfa463bff3f11ed764c29d1b5`.
- Exact-head validation run [50981653323](https://github.com/danil0555/gold-bot/actions/runs/50981653323): **completed successfully**. Steps include JS syntax, Worker tests, live deployed read-only proxy smoke test, and static/API/security assertions.
- Worker source confirms the three routes exist: `/api/v1/ticker`, `/api/v1/depth`, `/api/v1/klines`. The app uses the same configured Worker base URL for all three.
- Frontend chart loader only runs when the chart tab is active; selecting the chart tab should invoke it. Its failure handler now writes a specific error class into `#chart-detail` and exposes the retry button.
- Important limitation: successful CI proves the deployed proxy endpoints and static publication, not that Telegram iOS WebView executes and renders the page correctly. Do not equate smoke tests with device validation.
- Signal feed remains unimplemented: `/api/v1/signals` is only a proposed contract. The local Learning panel is not the Strategy B signal feed and does not search the bot's real signal table.

#### Next diagnostic/fix pass
1. Inspect actual published HTML/JS cache keys and deployed Worker route responses with the exact GitHub Pages Origin; distinguish a browser/WebView CORS/runtime issue from a BingX klines route failure.
2. Add visible status/error reporting for ticker requests (currently failures are swallowed into generic stale labels) and a single diagnostics panel that reports each subsystem independently: proxy, ticker, klines, depth, signal feed.
3. Add a lightweight browser runtime test (real DOM + fetch stubs) covering tab activation, chart request, SVG render, ticker render, and retry click. Existing Node syntax and Worker tests do not exercise frontend DOM behavior.
4. Keep production signal publishing blocked pending explicit approval. Do not modify production bot, DB, FadeHost, strategies, or risk configuration.


### Browser runtime diagnosis — 2026-12-22 (continued)

- Added a Playwright/Chromium runtime test in commits `f05920921c2bf9c9869603a82e5accd60c9a61a8`, `e747fb9667efd4c3c6fb6aa190b788ffe4356815`, `0832fdce1b2a57657e29ef482f3926f87539cb92`, and diagnostic hardening in `d9abd0b075a421a1d6badfc1bfda6898c608c528`.
- First browser run [50982410009](https://github.com/danil0555/gold-bot/actions/runs/50982410009) timed out waiting for ticker status; its fixture initially lacked an explicit CORS response header.
- After adding fixture CORS, run [50982509382](https://github.com/danil0555/gold-bot/actions/runs/50982509382) still failed at ticker startup. The next diagnostic revision exposed the real browser exception.
- Run [50982702857](https://github.com/danil0555/gold-bot/actions/runs/50982702857), commit `d9abd0b075a421a1d6badfc1bfda6898c608c528`, failed with exact runtime error: `quoteIsFresh is not defined`. The app.js file called this function in `renderMarkets()`, `renderTicker()`, and `renderCandles()`, but did not define it. The exception occurred before any Worker API requests (`apiRequests=[]`), explaining why the UI remained at “ПОДКЛЮЧЕНИЕ…” and why the proxy smoke test alone was misleading.
- Fixed in commit `d579c0fb76aadfd030219fbab24351e8eedc312e`: added `quoteIsFresh()` that requires a valid `lastLiveAt`, `quoteWasFresh`, and quote age no greater than 30 seconds. This matches the existing stale-quote transition in `updateDataQuality()`; it does not fabricate data.
- Exact-head browser validation run [50982878062](https://github.com/danil0555/gold-bot/actions/runs/50982878062) is running at checkpoint update time. It must pass the Chromium ticker, chart candle render, order-book rows, learning tab, and no-page-error assertions before any publication decision.
- No UI code from this fix has been published yet. Do not ask the user to reopen Mini App until validation passes and a corresponding Pages publish succeeds.
- This fix restores market-data UI boot only. It does not implement the missing real Strategy B signal feed or make the local hourly-momentum learning journal into bot signals.


## Follow-up iOS WebKit and direct-origin validation — 2026-12-22

- User reports that Telegram iPhone still shows: quotes unavailable, interface unresponsive, proxy works, order book stale. Treat this as an unresolved production symptom; prior successful Chromium fixture test did not establish iOS correctness.
- Browser harness expanded in commit e3750816f78e01f7cd635516912361dd86fdb210 to run Chromium and mobile WebKit, both with fixtures and with the live Worker data. Validation run #50983687114 succeeded. Both engines rendered the live ticker (BTC fixture-free value shown in log: $44,917.6), 121 candle bodies, and 10 bid rows, with no JS page errors or console errors. This was still an intercepted proxy request: Playwright fetched the Worker response in Node and injected an allow-origin header, so it did NOT prove native browser CORS.
- Corrected the harness in commit 26fe3c5ba48e7297709ba015cd441efbb029ef3d: LIVE_PROXY mode now opens the actual published GitHub Pages URL and leaves Worker requests completely un-intercepted, so native Chromium/WebKit CORS and the deployed page bundle are tested. New validation run #50984093036 is in progress at checkpoint time; job #157398855676 is installing Chromium/WebKit. Do not claim direct-origin test success until the corresponding live-browser steps pass.
- Earlier publication of app logic/cache key is successful: run #50982982762, commit dd7752c6acea945c50c5f0967a5191a15a921008. Later commits e3750816... and 26fe3c5... modify test harness/workflow only and were intentionally not published.
- Next: inspect run #50984093036 step results. If native direct-origin browser request fails, diagnose exact request/response/CORS or deployed-page loading failure before changing frontend. If it passes, next investigate Telegram-specific WebView conditions (SDK init, visibility/resume, iOS network restrictions/cache) and capture client diagnostics. No main branch, FadeHost, DB, strategy, risk, or trading changes.


### Direct-origin mobile WebKit validation completed — 2026-12-22

- Validation run [50984093036](https://github.com/danil0555/gold-bot/actions/runs/50984093036) completed successfully; job #157398855676 passed every step.
- Crucially, LIVE_PROXY browser tests navigate to the published GitHub Pages site and do not install a Playwright route interceptor. Both direct-origin Chromium and mobile WebKit runs passed with `proxyMode: "live"`, real Worker URLs in `apiRequests`, no page errors, and no console errors.
- Mobile WebKit rendered live BingX BTC ticker (example at test time: $44,828.9), 121 candle bodies, 10 bid rows, and chart status `ДАННЫЕ · BINGX`. Direct request paths included ticker, 15m klines, depth, and 1h klines.
- Independent live Worker smoke test passed: 14 tickers, 20 bid/20 ask levels, 120 klines, source BingX. Static/API/security assertions and Worker unit tests also passed.
- This materially reduces the likelihood of a general Pages-origin CORS failure or generic WebKit incompatibility. It does NOT prove Telegram's embedded iOS WebView behavior, Telegram lifecycle handling, cached assets on the user's device, or network conditions on that device.
- Current frontend diagnostics remain insufficient: `loadLiveMarket()` catches errors and only changes generic stale labels; `getJson()` records a timestamp but does not expose the failure category; no explicit `visibilitychange` / `pageshow` resume recovery is present in the inspected app code. Chart errors are more specific, but overview/ticker failures are not.
- Next implementation should be limited to the research branch: add a compact Russian diagnostics view for independent ticker/chart/depth/proxy status, safe error categories (timeout, network/CORS, HTTP status, invalid payload), last-success timestamps, and iOS/Telegram resume refresh handling. Never display Telegram initData, secrets, or user identifiers. Add DOM/runtime tests for these cases, update cache-busting keys, validate, and only then consider a user-approved Pages publication. Do not touch production bot, DB, FadeHost, strategies, risk, or trading.
