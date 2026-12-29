# Mini App protected personal-signals client — 2026-12-30

## Work completed
- Recovered the existing backend contract from main: `scripts/signal_api.py` already validates Telegram WebApp initData HMAC/freshness, derives user_id from signed data, checks active users, performs SQLite reads with `mode=ro` and `PRAGMA query_only=ON`, and filters signal rows by recipient-scoped confirmed delivery in `telegram_outbox`.
- Confirmed the API listener remains opt-in: `ENABLE_SIGNAL_API=false` by default. The Worker already contains a fixed HTTPS upstream forwarding route for `/api/v1/me/signals/*`; its `FADEHOST_API_ORIGIN` binding is not confirmed as configured.
- Added a default-off client gate in `miniapp/app.js`: `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`.
- When the gate is disabled, no personal signal request is sent. When enabled, the client requires signed `Telegram.WebApp.initData`, sends it only in `X-Telegram-Init-Data` on GET requests, and never reads `initDataUnsafe`.
- Added active/history list handling, page size 20, `before_id` pagination, no-store fetches, 401/403/unavailable UI states, and explicit disclosure that outcomes remain untracked.
- Added browser fixture coverage for default-off/no-request, enabled without initData/no-request, enabled authenticated GET, active/history rendering, pagination and turning the gate off again.
- Documented the activation boundary in `miniapp/DEPLOYMENT.md` and created `planned_tasks/miniapp-personal-signals-client-2026-12-30.md`.

## Commits
- `0c4ed8d07816e0b26f81069339d7abc0de9fefd1` — initial protected client.
- `8463ff7906aa824831d51a083d8b34bc122a48eb` — remove redundant pagination expression.
- `eb6660c1fe1a6235472f561fa3c00c55e9daf77a` — add opt-in client fixture coverage.
- `70381fd6b4158014b72bee5bbc31c63f57b8bfcd` — update static security assertion.
- `a16982cde3da7f9088f97566a02992bd59d2ba2c` — assert pagination by rendered rows.
- `3cb99d7fcf16e10d75ce226f5a570c88c319755b` — repair YAML block indentation after a zero-job workflow parse failure.
- `3c6c67b065d1bd3eaa8d1103a1dc8501289472ec` — align disabled-state fixture assertion.
- `9467525dd9945881f5d7b7a79585ba17fdfd6bd3` — reject fetch without initData in tests.
- `b3706bac8e70eee87d0e9b1683759b221cd13516` — correct test proxy path normalization.
- `adef68dc0fe5c4774237770419b5f8e1fd003f54` — return the browser fixture to the Signals tab before clicking the protected-signal controls.
- `58fd7961381a9bf7a1bcf2b5f98f8026dc6812c0` — planned-task note.
- `c76742e280006d57795ee3a29a2b601120b43df1` — deployment documentation.

## Validation
- Run #52633792795 completed with failure. Both GOLD SCALPER browser smoke tests passed in Chromium and mobile WebKit. Mini App Chromium failed at `miniapp/browser-smoke.mjs:513`: the test attempted to click `#signals-refresh` while the Strategy view was still active, so the button was present but not visible.
- Corrected the test sequence in commit `adef68dc0fe5c4774237770419b5f8e1fd003f54`: explicitly navigate back to the Journal/Signals tab and wait for the refresh control to become visible before exercising protected API cases. No forced click and no weakened assertion.
- Exact-head validation for `adef68dc0fe5c4774237770419b5f8e1fd003f54` started as Actions #52636046702. At the last check it was in progress; browser installation and the rerun results are not yet confirmed.
- Publication workflows #52636046718 and collector deploy #52636046684 were skipped by their safety guards. Static preview workflow #52636046686 was queued; this is not the production Pages publication.
- Do not claim the protected-client test suite passed until #52636046702 completes successfully.

## Safety boundary
- No FadeHost environment variables, API listener activation, runtime restart/redeploy, production DB access/write, Worker binding, Pages publication, BotFather URL, strategy/risk settings, or trading/order endpoint changed.
- `personalSignalsEnabled` remains absent/false by default. Do not enable it or set Worker `FADEHOST_API_ORIGIN` until the user separately approves enabling the FadeHost listener and its required restart/redeploy.
- Signal rows are not verified trades. Legacy `signals.result` is intentionally suppressed as `NOT_TRACKED`.

## Next
1. Inspect exact-head Actions #52636046702 and resolve any remaining browser failures.
2. Confirm Chromium and mobile WebKit plus all downstream security/API checks on the exact head.
3. Keep the feature default-off until production API activation is separately approved.
