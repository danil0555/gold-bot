# Mini App readiness and validation — 2026-12-28

Repository: danil0555/gold-bot
Development PR: #348 — https://github.com/danil0555/gold-bot/pull/348
Branch: feature/unified-miniapp-shell-20261227
Current HEAD at checkpoint: b8e52cd2ccbc227f1480a8f9e44e53bedef734ea
PR state: OPEN / DRAFT; base `research/telegram-mini-app`; no merge or production publication.

## Work completed
- Re-read the current PR, integrated Mini App shell, GOLD module, Worker routes, README, release plan, browser smoke and current Actions state.
- Confirmed the unified shell contains the five-item primary mobile navigation (Overview, Signals, Chart, Analytics/Flow, More) with secondary Strategy/Learning/Control/Demo/Settings views, global market selector, market overview, chart, order book, multi-timeframe context, and separate GOLD module.
- Confirmed the UI remains read-only: real orders disabled; Paper Engine/virtual ledger explicitly disabled; control panel is not connected to live decisions.
- Confirmed personal signals are designed behind Telegram WebApp initData and a protected Worker relay. The no-initData negative test is present; live account-specific Telegram WebView verification remains a release gate.
- GOLD page uses public market proxy for contract/klines/quote/depth and a separate GOLD collector API origin for server forecast/ledger endpoints. The virtual paper ledger is intentionally off; server-side forecast persistence/Telegram delivery require separate operational verification before claiming those capabilities as live.

## CI findings and fixes
1. Live multi-timeframe smoke flake:
   - Previous live smoke requested exactly 50 SOL M5/M15/H1 rows, while the Worker removes malformed OHLCV rows and may return 49 valid rows (observed: HTTP 502, `insufficient_valid_klines`, received 49).
   - Changed the smoke to request 60 upstream rows while retaining the minimum of 50 valid rows. This preserves the quality threshold rather than weakening it.
   - Commit: `7562fcd5657ba99a0f19fcd1cbbd5b1050b58377`.
   - Push validation #52183871522 SUCCESS: Chromium + mobile WebKit, syntax, live public proxy smoke (including 5m/15m/1h), static/security checks and isolated preview/shutdown all passed.
2. CORS test-fixture failure:
   - PR browser validation exposed that the local mocked API server returned JSON without `Access-Control-Allow-Origin` / `Vary: Origin`; WebKit correctly rejected cross-port requests even though the fixture returned HTTP 200.
   - Added exact local-origin CORS headers to mocked JSON and 404 responses, plus an explicit assertion that observed ticker/signal fixture responses carry the exact allowed origin.
   - Static smoke guard added to require the buffered 60-row request and unchanged 50-valid-row threshold.
   - Commits: `c0c424c9e2573a2a3471889083cc64694284bdaa` (guard); `b8e52cd2ccbc227f1480a8f9e44e53bedef734ea` (fixture CORS correction).
   - Earlier PR browser run #52184034305 failed on missing fixture CORS headers; it is not evidence of a production Worker CORS failure.
   - Follow-up push run #52184243821 still failed in Mobile WebKit with access-control errors even though captured HTTP 200 responses carried the exact matching ACAO and Vary headers; no OPTIONS preflight was observed. This is consistent with the previously documented intermittent WebKit/Playwright fixture anomaly, not a confirmed production Worker CORS defect. The additional header assertion passed before the browser error.
   - Exact-head PR browser validation #52184247560 remained IN_PROGRESS at checkpoint. API validation #52184247620 SUCCESS. Static preview #52184247575 SUCCESS; publish job SKIPPED.
   - No exact-head browser PASS is claimed until #52184247560 completes successfully.

## Release gates still open
- Actual iPhone Telegram WebView visual pass (safe areas, navigation, deep links, resume, fullscreen, Telegram initData).
- Final live account-specific personal Signals verification through Telegram; do not expose FadeHost SQLite or user-specific data through public market proxy.
- Verify operational status of GOLD collector server forecast endpoints and Telegram alert opt-in separately; UI must not imply Paper Engine is running.
- PR #348 must remain Draft until final integrated review. No production Pages publish, merge, Worker deployment, D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change or exchange action without separate approval.

## User action
- No user action requested at this checkpoint. The iPhone/Telegram manual check will be requested only after exact-head automated browser validation is green, with a direct URL and step-by-step instructions.
