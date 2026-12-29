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
- Exact current code head: `b3706bac8e70eee87d0e9b1683759b221cd13516`.
- Mini App prototype validation run #52633792795 was still in progress at the last check, on the Playwright Chromium/WebKit installation step. Do not claim browser validation passed until the run completes.
- Earlier workflow parse failure #52633635735 had zero jobs because a Python assertion was accidentally unindented in the YAML block; indentation was corrected in commit `3cb99d7fcf16e10d75ce226f5a570c88c319755b`.
- Prior production release and Worker deployment remain unchanged.

## Next
1. Wait for exact-head browser validation #52633792795 and inspect any failed step logs.
2. Fix client/test issues rather than weakening assertions.
3. Keep the feature disabled in the published site until the user explicitly authorizes production API enablement and the necessary FadeHost restart.
