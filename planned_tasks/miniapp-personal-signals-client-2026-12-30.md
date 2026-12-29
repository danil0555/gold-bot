# Mini App protected personal-signals client — 2026-12-30

## Objective
Prepare the Telegram Mini App client for the already-implemented recipient-scoped, read-only signal API without enabling the API listener or changing production runtime settings.

## Confirmed backend contract
- Main branch already contains `scripts/signal_api.py` and dedicated tests.
- Listener startup is opt-in through `ENABLE_SIGNAL_API`; default is false.
- Telegram WebApp `initData` is validated server-side with HMAC and freshness checks. User ID is derived only from signed data.
- SQLite opens with `mode=ro` and `PRAGMA query_only=ON`.
- Signal visibility is recipient-scoped through `telegram_outbox.user_id`, `status='sent'`, and non-null `sent_at`.
- Legacy `signals.result` is suppressed and returned as `NOT_TRACKED`; the UI must not imply verified PnL.
- Cloudflare Worker has a fixed-origin, GET-only, no-cache forwarding route for `/api/v1/me/signals/*`; it forwards only `X-Telegram-Init-Data` / `Authorization` to a fixed HTTPS `FADEHOST_API_ORIGIN`. The origin binding is not confirmed as configured.

## Client slice implemented in research branch
- Added a disabled-by-default runtime feature gate: `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`.
- With the flag off, the Mini App makes no personal-signal requests and retains the explicit unavailable state.
- With the flag on, the client requires non-empty `Telegram.WebApp.initData`; it never reads `initDataUnsafe`.
- Sends the signed initData only in `X-Telegram-Init-Data` on GET requests to the same configured Worker API base.
- Added active/history rendering, bounded page size 20, `before_id` pagination, no-store fetches, 401/403/unavailable states, and explicit `NOT_TRACKED` result disclosure.
- No initData is stored in localStorage, query strings, or UI logs.
- Browser tests cover default-off/no-request, enabled-without-initData/no-request, enabled-authenticated fixture GET, active/history rendering, pagination and disabling again.

## Safety boundary
- Do not set `personalSignalsEnabled=true` or configure `FADEHOST_API_ORIGIN` until the user separately approves enabling the FadeHost listener and restarting/redeploying the bot runtime.
- Do not set `ENABLE_SIGNAL_API=true` in production as part of this research slice.
- No FadeHost environment variables, bot runtime, production DB, Worker binding, Pages publication, Telegram BotFather URL, strategy, risk, or order functionality changed.
- No merge or production deployment is authorized by this implementation note.

## Validation
- Initial exact-head run #52633792795 failed because the browser fixture clicked the Signals refresh control while Strategy was active. Corrected in commit `adef68dc0fe5c4774237770419b5f8e1fd003f54` by explicitly navigating to Signals and waiting for the active view and visible control.
- Run #52636046702 then passed both GOLD SCALPER browser tests and both Mini App browser tests, syntax, live public market proxy and BingX WebSocket checks, but failed the static security assertion because safe explanatory UI copy literally contained the forbidden identifier `initDataUnsafe`. The client did not access the unsafe property. Corrected the copy only in commit `51b7e383681485a66c27a19f02b2a59565e4eccd`.
- **Final exact-head validation: SUCCESS** — run [#52636514379](https://github.com/danil0555/gold-bot/actions/runs/52636514379) on `51b7e383681485a66c27a19f02b2a59565e4eccd`. All steps passed: GOLD SCALPER Chromium/mobile WebKit; Mini App Chromium/mobile WebKit; frontend/Worker syntax; deployed read-only market proxy; public BingX WebSocket protocol; static assets/API/security; isolated Render preview build and API shutdown verification.
- Static artifact build [#52636692665](https://github.com/danil0555/gold-bot/actions/runs/52636692665) succeeded and uploaded the artifact; the `publish` job was skipped. Combined Mini App publication and collector deployment workflows were skipped by safety guards.
- Documentation follow-ups: self-audit report `chat_history/2026-12-30-assistant-self-audit.md`; index updated. Latest docs commits: `747b085e81bce2b371ba38b624ddb89892382ed7` and `e499153790fe9766b4160cf4dc5fe4a00a2ce7aa`.

## Next
1. Keep this implementation on the research branch; do not merge or publish it without separate explicit approval.
2. Before any activation, prepare a precise activation review: confirm FadeHost port/listener compatibility and memory impact, Worker fixed HTTPS origin configuration, environment-variable/restart scope, and rollback plan. No production changes until separately approved.
3. Preserve the default-off client gate and `ENABLE_SIGNAL_API=false`; do not ask for or expose credentials in chat.

## Activation preflight — source-level findings (no production action)
Reviewed the current `main` source, not a local guess:
- `main.py` imports the API runner and calls it only when `ENABLE_SIGNAL_API` is truthy. The default remains false.
- The API binds to `0.0.0.0` and uses `PORT` when supplied, otherwise port `8080`.
- It runs inside the existing asyncio process alongside aiogram long polling; `on_shutdown` cleans up the aiohttp runner.
- Important failure behavior: startup catches listener exceptions, logs them, and allows the Telegram bot to continue. Therefore a healthy Telegram bot process alone does **not** prove the API listener is reachable. Activation verification must include an authenticated request through the Worker and a direct runtime/host health check where supported.
- The API uses the existing aiohttp dependency and read-only SQLite URI plus `PRAGMA query_only=ON`; no separate DB writer is introduced.
- Worker forwarding is GET-only, restricted to the three exact personal-signal route patterns, fixed HTTPS root origin, manual redirect blocking, no-store/private response headers, and forwards only the Telegram initData / Authorization headers.
- Unknown and not yet proven: whether the current FadeHost service exposes the injected `PORT` to the process, whether port 8080 is already occupied or routed, whether an additional listener is supported on the current plan, and actual incremental memory/CPU impact under load.
- Consequence: source validation is complete, but production activation is **not yet operationally cleared**. A separate approval request must include the exact FadeHost env change, port exposure check, restart impact, rollback procedure, post-restart API reachability/auth test, and confirmation that the bot's polling remains healthy. Do not activate based on CI success alone.

## Signal tab request race — follow-up 2026-12-30
- Additional review found a real client race: when the user switched Active/History while a request was in flight, `signalBusy` dropped the new request. The old response could then render under the newly selected tab and the status label could describe the wrong result.
- Fixed in `74e682a3c9c863e37e3aa68a77ab63af48143bcf`: capture the requested state, discard responses after a tab change, queue the latest requested state until the current request settles, reset pagination when switching tabs, and hide stale load-more state.
- Added a delayed-response regression in `dbf828e16c909bafbbdda64ebc4653535e131c38`: force a 400 ms active response, switch to History while it is pending, then assert History data is rendered and stale active IDs are absent.
- Exact-head Actions [#52639579426](https://github.com/danil0555/gold-bot/actions/runs/52639579426) completed **SUCCESS** on `dbf828e16c909bafbbdda64ebc4653535e131c38`. Both GOLD SCALPER browsers, Mini App Chromium and mobile WebKit (including the new race test), syntax, live read-only market proxy, public BingX WebSocket, static/API/security checks, and isolated Render preview/API shutdown all passed.
- Static preview artifact build [#52639579459](https://github.com/danil0555/gold-bot/actions/runs/52639579459) succeeded; its `publish` job was skipped. Combined Mini App/Worker publication [#52639579225] and collector deploy [#52639579333] were skipped by safety guards.
- Current compare `main...research/telegram-mini-app`: status `diverged`, 1,651 commits ahead and 289 behind; 300 changed-file records returned by the compare endpoint. `main` does not contain the `miniapp/` directory, while this branch contains the application and associated workflows/research files. Do not open a PR from this entire branch. Any future integration must start from current `main` and import only a reviewed, minimal Mini App file set with its required tests/workflows.
- No production Pages publication, Worker deployment, FadeHost env/listener change, runtime restart, DB change, or trading/order change was performed.

## Next
1. Keep the research branch isolated and default-off.
2. Continue reviewing Mini App client correctness and stale documentation; do not merge the divergent branch.
3. Before any activation, obtain separate approval for FadeHost listener enablement/restart and Worker origin configuration; validate port exposure, resource impact, reachability, and rollback.
