# GOLD SCALPER session — 2026-12-25

## Telegram authentication and delivery
- Guarded GOLD Collector deployment completed successfully: run #51673072601, commit ea3947d0a159dc6cf47aa8a16eef05a3befbe445. All deployment steps passed, including remote migration check, isolated Worker deploy and /health check. D1 migrations were already applied; no new schema change was introduced.
- The deployed initData verifier now derives the Telegram WebApp secret with HMAC-SHA256(key="WebAppData", message=botToken), then validates the sorted data-check string. Telegram's published test vector and the configured bot identity preflight passed.
- User subsequently reported the Mini App was behaving normally but no alerts had arrived yet. Do not equate absence of messages with delivery failure: forecasts are generated on five-minute closed-candle boundaries and only qualified SIGNAL forecasts should notify.

## Alert quality improvement
- Review found enqueueForecastAlert accepted both SIGNAL and OBSERVATION forecasts. That could send low-value "entry blocked" notifications even though the user expects actionable alerts.
- Updated miniapp/gold-collector/src/telegram-alerts.js to enqueue only status=SIGNAL. OBSERVATION forecasts remain stored and accessible in the Mini App/API but never generate Telegram push notifications.
- Added regression coverage in test/telegram-alerts.test.js: OBSERVATION performs no outbox write; SIGNAL enqueues for enabled subscriptions.
- Source commit: 8ebc8f1d6d408bb96b66e2bf1f063cfecfd55bca.
- Test commit: 2eaed06dcc3173bbc31a06985f367fdbf0445998.
- Exact-head Collector validation passed: run #51674115217 — https://github.com/danil0555/gold-bot/actions/runs/51674115217.
- Deploy marker commit: 36e5ccf8e37db737636c19dee323042830d486f4. The already-approved isolated Worker/Cron deploy path was triggered; check its Actions run before claiming deployment.

## Safety and scope
- GOLD_PAPER_ENGINE_ENABLED remains false. No paper ledger writes/activation, real exchange orders, FadeHost/main production changes, secret changes, D1 migration changes or Pages publication were performed.
- No unsolicited Telegram test message was sent.
- Subscription activation must be verified via read-only D1 audit before claiming notifications are active.

## Next steps
1. Poll the deploy run triggered by 36e5ccf8; require success and health check.
2. Run/inspect read-only D1 audit: enabled subscription row, outbox states, latest forecast and Cron collection freshness.
3. If user opted in, confirm subscription without disclosing Telegram user identifiers.
4. Continue research-only signal-quality work: collect enough clean observations, report signal frequency and rejection reasons, then run chronological out-of-sample replay with fees/slippage sensitivity. Do not tune thresholds against the same sample used for evaluation.


## Post-deploy read-only audit — run #51674300584
- Signal-only Worker deploy #51674175890 succeeded. Worker version ID: cb1dcb4c-1481-49f6-af22-c6e17f60f7a3; one-minute Cron remains configured. Health endpoint reports `scheduled-read-only-forecast`, paper engine false, Telegram delivery configured.
- D1 migrations list: no migrations to apply. Read-only audit passed: https://github.com/danil0555/gold-bot/actions/runs/51674300584
- Subscription is confirmed: 1 row, enabled_count=1. No Telegram outbox rows exist yet. The latest stored forecast timestamp (1798149300000) is earlier than the subscription update timestamp (1798149356435), so no eligible post-opt-in forecast has yet been queued; no test message was sent.
- At audit time: 1,952 collection_runs, 1,240 M1 candles, 278 M5 candles, 838 quote snapshots, 6 stored forecasts. Latest M1/quote timestamps were fresh relative to the audit. Since the latest Worker deployment, 1 collection run completed successfully and 0 failed.
- Historical failures include 665 old writes against a nonexistent `contract_specs_seen` column (last seen before the current deployment) and 103 BingX `100410` rate-limit responses. These are historical totals; the post-deploy sample currently has no failures.
- Current user action is complete; wait for the next forecast generated after opt-in. Verify outbox/SENT status in a later read-only audit before saying a notification has been delivered.


## Forecast-quality audit extension — run #51674480273
- Extended the read-only D1 audit with a recent-forecast detail query (forecast ID/time, side, status/reason, score and model version); no schema or runtime changes.
- Audit snapshot at 22:00:47Z: six forecasts in D1, all six status SIGNAL and LONG; absolute composite scores ranged from 0.3338 to 0.5425. This is a short sample only, not a quality or profitability conclusion.
- Subscription remains enabled (1/1). Outbox remains empty. Latest forecast was created at 21:55Z, before opt-in at 21:55:56Z; at audit time the 22:00Z candle boundary had not yet been collected (latest M1 open was 21:58Z), so no post-opt-in forecast had been evaluated yet.
- Since the signal-only Worker deployment, collection has 2 successful runs and 0 failures. Latest M1/quote data continued advancing; latest M5 close still 21:50Z at this snapshot.
- Historical failure totals unchanged; none occurred in the post-deploy sample. Await the next Cron run and five-minute forecast boundary before concluding whether a post-opt-in alert is enqueued.


## First post-opt-in forecast — run #51674652610
- Follow-up read-only audit completed successfully: https://github.com/danil0555/gold-bot/actions/runs/51674652610
- The first forecast created after opt-in is gold-1798149600000 at 22:00Z: SHORT, status OBSERVATION, reason LOW_CONVICTION, score -0.2887. It correctly did not enter the Telegram outbox because only SIGNAL forecasts are eligible for push delivery.
- Subscription remains enabled (1 row, enabled_count=1); outbox remains empty. No notification has been sent yet, and no test message was sent.
- Collector continues normally: 3 successful runs since deployment, 0 failures; totals now 1,954 collection runs, 1,242 M1 candles, 279 M5 candles, 840 quotes and 7 forecasts.
- This confirms the no-message state is currently expected behavior, not an authentication or delivery failure. Wait for a future forecast to pass the conviction and execution filters.


## User confirmation and Mini App explainability improvement — 2026-12-25
- User confirmed: Telegram notifications are now working.
- Frontend source commit 76f3279a09ef3cc5c93723d104a640f4acce6132 updates the server forecast history: displays the signed technical score as 'уклон' (explicitly not a probability) and translates known observation/no-entry reasons into concise Russian explanations. No strategy threshold or Worker behavior changed.
- Mini App browser validation #51675780371 was still running at the last check: https://github.com/danil0555/gold-bot/actions/runs/51675780371
- Static preview artifact build #51675780418 passed: https://github.com/danil0555/gold-bot/actions/runs/51675780418. The guarded publication workflow skipped, so this UI change has not been published to Pages.
- README and deployment docs refreshed to remove stale statements.


## Validation completion
- Mini App prototype validation #51675780371 completed SUCCESS on UI commit 76f3279a09ef3cc5c93723d104a640f4acce6132: Chromium smoke test passed, mobile WebKit smoke test passed, JS syntax/unit checks passed, live market-proxy smoke test passed, static asset/API/security checks passed. https://github.com/danil0555/gold-bot/actions/runs/51675780371
- Static preview artifact build #51675780418 completed SUCCESS. Pages publication remained skipped by the explicit gate; no new public deployment occurred.


## Telegram opt-out hardening — 2026-12-25
- User reported that the Mini App's “Отключить уведомления” control stopped working.
- Code-path review confirmed the endpoint existed and authenticated initData, but opt-out only set the subscription row to disabled. Previously queued PENDING/RETRY/SENDING outbox rows were left eligible for delivery, so a user could continue receiving queued messages after opting out.
- Worker source now batches two D1 updates: disable the user's subscription and move their queued outbox rows to the existing terminal status DEAD with last_error=subscription_disabled. No schema migration or new status was introduced.
- Delivery claim SQL now includes an EXISTS check requiring the recipient's subscription to remain enabled, preventing a queued row from being claimed after opt-out.
- Mini App now explains HTTP 401 caused by expired Telegram initData: fully close the Mini App and reopen it from the bot to obtain a fresh Telegram session. Authentication age limits were not weakened.
- Added regression coverage in miniapp/gold-collector/test.mjs for atomic opt-out queue cancellation and the enabled-subscription delivery guard.
- Commits: 6c885841e3b265e7c40fe5cc401bbf7168d817d6 (initial queue fix); d58a9360768a64aaf3246e4222d5a2e5ef8252ff (align SQL with existing D1 schema); dc58f78e394c307962455cb340c8f8699cac5a4d (expired-session UI explanation); 084d932063c7bad732fadbd92d3a4b3131b77afa (regression tests); f9c7e736395e13ab9754a9b0f66a6f0596669b34 (cache-bust version).
- Validation for SHA 084d932 is running: Mini App #51679012235 and Collector validation #51679012218. The subsequent asset-version commit f9c7e73 triggers another validation cycle.
- Not deployed: Worker and Pages remain unchanged until their separate guarded approvals. No D1 migrations, paper-engine activation, FadeHost/main changes, secret changes or real exchange orders.


## Opt-out fix deployed and Mini App republished — 2026-12-25
- User explicitly approved both the isolated Worker deployment and static Mini App publication after validation.
- Collector deploy run #51679315876 completed SUCCESS at SHA 9697d6fc046dbfa2ebb840b8e90b78e5333846d5. Collector source/test validation, credential presence checks, D1 migration check (no pending migrations), Worker deploy and /health check all passed. Existing one-minute Cron remains configured. Paper engine remains false.
- Static Pages publication run #51679349548 completed SUCCESS at SHA f9ac88b21c183781a745756657f15037f01a7d32. Build verified the active GOLD contract and fresh M1 data, assembled only the static Mini App and GOLD SCALPER module, uploaded the artifact, and published it. URL: https://danil0555.github.io/gold-bot/.
- Frontend fix includes a user-readable message for HTTP 401 caused by expired Telegram initData; users must fully close and reopen the Mini App to refresh Telegram session data. No authentication-age policy was weakened.
- Backend opt-out disables the subscription and marks queued PENDING/RETRY/SENDING rows DEAD with last_error=subscription_disabled. Delivery claim SQL independently requires enabled subscription. Uses existing D1 schema/status; no migration.
- User should test the updated button from a freshly opened Telegram Mini App. A send already in flight at the exact moment of opt-out cannot be recalled; all not-yet-claimed queue entries are cancelled/blocked.

## Offline M5 + volume strategy challenger — 2026-12-25
- Added `miniapp/gold-collector/strategy-challenger.mjs` as a research-only offline challenger; it imports the incumbent forecast builder but does not change it.
- Challenger requires continuous closed M1 and M5 candles at a five-minute boundary, incumbent conviction >= 0.30, M5 EMA9/EMA21 direction aligned with the incumbent, current closed M1 volume >= 0.80x the median of the prior 20 closed M1 bars, and M1 ATR14/close <= 0.0040. Parameters are explicitly experimental and not production settings.
- All inputs are filtered to candles fully closed at the requested decision boundary; future rows are excluded. Missing/gapped M1 or M5 windows fail closed. No interpolation or look-ahead.
- Added `test-strategy-challenger.mjs`: aligned synthetic trend acceptance, future-row invariance, missing M5 rejection, low-relative-volume rejection and boundary validation.
- Added the challenger test to Mini App validation and the isolated Collector deploy preflight. Mini App validation #51679521254 on SHA 83d0ec1b1fbfff4f74d73153f1c2860a1654c5cd is running; earlier Collector validation runs #51679499911 and #51679503537 passed before the test was wired into the main validation workflow.
- No historical replay results yet: the new module is a decision filter only. Do not infer profitability or alter production weights/threshold from synthetic tests. Next research task is to export provenance-preserving real M1/M5/quote data and run chronological out-of-sample comparison with fees/slippage sensitivity.
- No paper engine activation, D1 migration, Worker redeploy for challenger code, FadeHost/main changes, secret changes or real exchange orders.
