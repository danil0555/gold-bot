# 2026-12-25 — Telegram Mini App initData authentication fix

## User report
The user reopened the GOLD Mini App inside Telegram and immediately tapped “ВКЛЮЧИТЬ TELEGRAM-УВЕДОМЛЕНИЯ”, but the server still returned `invalid_or_expired_telegram_init_data`.

## Root cause
- Reviewed `miniapp/gold-collector/src/telegram-alerts.js`.
- `verifyTelegramInitData` derived the Telegram WebApp HMAC secret with the arguments reversed: it used the bot token as the HMAC key and `WebAppData` as the message.
- Telegram's official Bot API specification requires HMAC-SHA-256 of the bot token using `WebAppData` as the key. The data-check-string is then HMACed with that derived secret.
- Existing unit-test helper repeated the same reversed algorithm, so it only proved that the faulty implementation agreed with its faulty test fixture.
- This directly explains the reported error. The user retry ruled out merely stale page/session state.

## Changes
- Corrected secret derivation in `miniapp/gold-collector/src/telegram-alerts.js` to HMAC(key=`WebAppData`, message=botToken).
- Corrected the unit-test signing helper.
- Added Telegram's published Bot API initData validation vector, including the complete user JSON fields (`language_code`, `is_premium`).
- Added a read-only GitHub Actions preflight that calls Telegram `getMe` without printing the secret and requires username `@ZolotoAnalitiiikBot`.

## Verification
- Read-only identity/D1/runtime audit #51672789967 succeeded:
  https://github.com/danil0555/gold-bot/actions/runs/51672789967
  - Cloudflare Worker token and target resource access verified.
  - Telegram `getMe` preflight succeeded and matched `@ZolotoAnalitiiikBot`.
  - Remote D1 migration list and schema checks succeeded; read-only only.
  - Runtime forecast endpoint and collector checks succeeded.
- Collector validation #51672930614 succeeded:
  https://github.com/danil0555/gold-bot/actions/runs/51672930614
  - Collector source, Telegram authentication tests (including official vector), migration safety, and deployment workflow guard tests passed.
- Relevant commits:
  - `8bb7aaad341d3eb94ab816560244e979317ecaa6` — add read-only bot-token identity preflight.
  - `31551be377f9b46c30ffeea748394e855acb43e6` — correct HMAC derivation.
  - `34515e9138cbaf210441fbcb88a7635bb10a4a52` — initial official-vector test (fixture refined in next commit).
  - `eb1f47b7ec5b5b1cb895f3900434375a6fd7b868` — full official Telegram fixture; collector validation passed.

## Deployment
- The correction is on `research/telegram-mini-app`.
- Deploy remains the isolated GOLD Collector Worker only, using the previously user-approved guarded workflow. D1 migrations 0003/0004 were already applied; deploy workflow rechecks migration state and should report no pending migrations.
- Do not publish Pages again; frontend was not changed.
- Preserve one-minute Cron. No FadeHost/main production changes.
- `GOLD_PAPER_ENGINE_ENABLED=false`; real exchange orders disabled.
- Do not send unsolicited test messages.

## Remaining confirmation
After the corrected Worker deployment and health check, ask the user to reopen GOLD SCALPER in Telegram and tap the opt-in button once. Then run the read-only D1 audit to confirm exactly one enabled subscription and an empty or expected outbox. Do not claim notifications are active until the subscription row is verified.
