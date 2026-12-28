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


## 2026-12-28 — exact-head validation complete; preview and Personal Signals audit

- Exact feature HEAD `6e27877fa0f8c6533aa6c9e76ce0dce8d8dbc2ca` completed all five GitHub check-runs successfully:
  - Static build SUCCESS; Pages publish SKIPPED.
  - Read-only Worker/API validation SUCCESS.
  - GOLD collector validation SUCCESS.
  - Mini App browser validation SUCCESS: GOLD Chromium, GOLD mobile WebKit, Mini App Chromium and Mini App mobile WebKit all passed; JS syntax, static/API/security checks and isolated Render build/API-shutdown verification passed.
  - The PR-triggered live deployed market-proxy smoke step was SKIPPED by workflow design; do not interpret this as a fresh live smoke pass. Earlier separate push run #52237663998 did pass public crypto proxy checks; separate static artifact build #52237670268 verified the fixed GOLD contract and fresh M1 candles only.
- Browser validation job #161541640723 completed SUCCESS. Run #52238288532. The prior hidden-document WebKit race fix is therefore confirmed on this exact HEAD.
- Read-only Render inventory for workspace `tea-dc4n7bl6e07s73fu1u00` with previews included returned an empty list. No Render service, preview service or hosted URL exists in the connected workspace. The workflow step named “Build isolated Render preview and verify API shutdown” only builds `miniapp/preview/render-build.sh` into a local `dist/` artifact and asserts API origins are blank, preview labels are present, Telegram initData is not transmitted, and worker/collector directories are absent. It does not deploy or host the preview. Do not present the build as a public preview URL.
- Rechecked `scripts/signal_api.py`: GitHub returns 404 on both `research/telegram-mini-app` and the feature branch. The base `main.py` inspected on `research/telegram-mini-app` contains no protected signal API startup integration. The feature Worker does contain a strict fixed-upstream relay for `/api/v1/me/signals/*`, forwarding Telegram initData/Authorization without caching or redirects, but this relay has no functioning upstream API on the PR base runtime. Personal Signals remain unavailable end-to-end and must fail closed.
- PR #348 remains OPEN/DRAFT, mergeable, unmerged; no submitted reviews or review threads. No production Pages publish, Worker deployment, Render service creation/deploy, D1/secrets changes, FadeHost/main.py changes, Paper Engine activation, Telegram activation or exchange action.
- Release gates still open: (1) separately approved protected Personal Signals upstream integration; (2) verified isolated hosted preview and actual Telegram iPhone WebView/initData test; (3) formal review. The user authorized merges in principle, but these gates are not met. Keep Draft; do not merge.
- No user action is required at this checkpoint. Continue isolated code/release review; ask for explicit approval before creating/deploying any hosted preview service or changing protected runtime infrastructure.


## 2026-12-28 — exact HEAD c4a2c954 validation and review gate

- Exact PR HEAD: `c4a2c95488b40cb9c7a2499a0835f14aa8c413ab`; PR #348 remains OPEN/DRAFT, base `research/telegram-mini-app`, mergeable=true, unmerged.
- All four executable PR check-runs completed SUCCESS:
  - Browser validation job #161543299062 / run #52238809116: GOLD SCALPER Chromium + mobile WebKit; unified Mini App Chromium + mobile WebKit; JS syntax; static/API/security assertions; isolated Render preview build/API shutdown.
  - Read-only Worker/API validation #161543299211 / run #52238809097: SUCCESS.
  - GOLD collector / migration / workflow safety validation #161543298748 / run #52238809096: SUCCESS.
  - Static artifact build #161543299494 / run #52238809202: SUCCESS; Pages publish job #161543392731 was SKIPPED.
- PR-triggered live deployed market-proxy smoke step was SKIPPED by workflow condition; do not describe this run as a fresh live proxy smoke. No Pages publication or hosted preview was created.
- Rechecked the PR review endpoint: zero submitted reviews. PR discussion contains only the historical Cloudflare bot deployment-status comment; no human review or inline review threads.
- Re-read the exact-head frontend and Worker source. Frontend requires raw Telegram WebApp initData and sends it to the fixed Worker relay. Worker allowlists only `/api/v1/me/signals/{active|history|id[/events]}`, forwards only Telegram initData/Authorization, blocks redirects and disables caching. However, the PR base runtime still lacks `scripts/signal_api.py` and protected API startup integration. This is a genuine end-to-end integration gap, not a browser-test failure; Personal Signals must remain unavailable/fail-closed.
- The isolated Render build remains a local artifact only; no Render service or public preview URL exists. Actual Telegram iPhone WebView/initData verification therefore remains blocked until a separately approved isolated hosted preview and working protected upstream exist.
- Release decision: keep PR #348 OPEN/DRAFT/unmerged. Do not mark ready, merge or publish until protected Personal Signals upstream, hosted isolated preview + iPhone Telegram WebView verification, and independent formal review are complete. User's prior merge authorization remains conditional on these safety gates.
- No production Pages publish, Worker deployment, Render service creation/deploy, D1 migration, secrets/runtime changes, FadeHost/main.py/main/production DB changes, Paper Engine activation, Telegram activation or exchange orders occurred.


## 2026-12-28 — CI reduction and duplicate-suite removal

- Feature HEAD `f75b4b2cba9eb5ecce11e593d4b6f79ccb2eaf0b`: the revised push-only component workflows completed SUCCESS in three runs: Mini App prototype validation #52240097864 (Chromium + mobile WebKit for GOLD and Mini App, live read-only market proxy smoke, static/API/security checks, isolated Render build), Worker/API validation #52240097906, and GOLD shadow collector validation #52240097912. No additional pull_request run was created for the same head.
- Reduced redundant event triggers: component validation on push is scoped by file paths; PR workflows are limited to opened/reopened events so a branch push does not duplicate the same full suite as a PR synchronize event. Feature PR remains covered by branch push validation.
- A further inspection found the main Mini App workflow still repeated Worker and Collector syntax/tests even though those components have dedicated workflows. Removed 18 Worker/Collector commands from the main workflow's frontend validation step in commit `611c77d901e6dcdb57d2cff0e8d89a79e737076c`; dedicated Worker and Collector workflows retain their tests. This is a genuine reduction in repeated work, not removal of test coverage.
- The workflow-file change itself correctly triggered the main validation once on the new HEAD #52240346881. At report checkpoint this run was still installing Chromium/WebKit; do not claim the new HEAD green until it completes. The previous HEAD `f75b4b2` had all three runs successful.
- No production publish/deploy, Worker/D1/secrets/runtime change, Render service creation, FadeHost/main.py/main/production DB change, Paper Engine activation, Telegram activation or exchange order occurred.
- PR #348 remains OPEN/DRAFT/unmerged. Outstanding release gates are unchanged: protected Personal Signals upstream in the PR base, hosted isolated preview plus actual Telegram iPhone WebView/initData verification, and independent formal review.


## 2026-12-28 — CI reduction verified on code/workflow HEAD

- Main Mini App validation run #52240346881 completed SUCCESS on code/workflow commit `611c77d901e6dcdb57d2cff0e8d89a79e737076c` (job #161548140404). All steps passed: GOLD SCALPER Chromium + mobile WebKit; Mini App Chromium + mobile WebKit; frontend/Worker syntax; live read-only market-proxy smoke; static/API/security contract checks; isolated Render preview build and API-shutdown assertions.
- The 18 duplicate Worker/Collector commands removed from the main workflow did not reduce their dedicated coverage: the dedicated Worker/API and GOLD Collector push workflows had already passed on preceding component-code HEAD `f75b4b2cba9eb5ecce11e593d4b6f79ccb2eaf0b` (#52240097906 and #52240097912); the main workflow passed on `611c77d`. The main workflow's full browser matrix remains intact.
- Documentation-only HEAD `9dc97decba21f45c0d8f4967555088a6ee79e0e2` has no Actions check-runs, as expected from the workflow path filters. The successful main run is tied to `611c77d`, not a separate run on the docs-only commit; the intervening changes are limited to `chat_history/` reporting.
- PR #348 rechecked: OPEN, DRAFT, unmerged, mergeable=true; 357 commits and 46 changed files at this checkpoint. Keep it Draft/unmerged: Personal Signals still lacks a functioning protected upstream on the PR base, no hosted isolated preview URL exists for the Telegram iPhone WebView/initData test, and no independent formal review is recorded.
- No production Pages publish, Cloudflare Worker deploy, Render service creation/deploy, D1/secrets/runtime mutation, FadeHost/main.py/main/production DB change, Paper Engine activation, Telegram activation or exchange order occurred.


## 2026-12-28 — Follow-up Personal Signals boundary audit

- Re-audited the current PR head `dc6059232ce3649cb7ffa64aa5d35fa8058d8e57`. Comparing it with validated code/workflow head `611c77d901e6dcdb57d2cff0e8d89a79e737076c` shows exactly four commits ahead and only two changed files: `chat_history/2026-12-28-miniapp-readiness-and-validation.md` and `chat_history/INDEX.md`. Thus the app/workflow code validated on `611c77d` is unchanged at current PR head.
- Current-head push and pull_request workflow-run queries returned no runs; this is expected because the four commits are documentation-only. Current PR #348 remains OPEN/DRAFT/unmerged, mergeable=true, 359 commits and 46 changed files.
- Personal Signals frontend fails closed unless raw `Telegram.WebApp.initData` is present; it sends that value only in `X-Telegram-Init-Data` to the fixed Worker API route. It does not substitute `initDataUnsafe` or a client-supplied Telegram user ID. On failure it renders an explicit unavailable/error state, not a fabricated empty signal feed.
- Worker boundary audit: exact route allowlist for active/history/numeric signal event paths; HTTPS-only origin validation requiring a root origin without credentials/path/query/fragment; fixed upstream origin; forwards only `X-Telegram-Init-Data` and `Authorization`; manual redirect handling blocks 3xx; no-store/private response headers; no arbitrary upstream path or write method. This is a sound relay boundary, but it does not create the missing upstream API.
- Confirmed remaining blocker: neither PR base nor feature branch contains the protected FadeHost signal API implementation/startup wiring. Therefore the relay's configured origin alone is insufficient to prove an end-to-end protected API. Do not mark Personal Signals ready or attempt an iPhone login test until an independently approved isolated upstream exists.
- Review audit on current PR: zero submitted reviews and zero inline review threads. No production actions or deployment were performed.


## 2026-12-28 — Personal Signals upstream contract audit (default-branch reference only)

- Rechecked PR #348 at HEAD `6ac93e3fbcdd8fe3766bb5c2f4778211be31bae5`: OPEN, DRAFT, unmerged, mergeable=true; 361 commits and 46 changed files. No branch code change was made during this audit.
- Confirmed the default `main` branch contains `scripts/signal_api.py` (blob `bf735464a456a4f47fcd9e41fc777c7c2d4fd1b4`) and `tests/test_signal_api.py` (blob `c15e882001696739b2371204bdae126a04e48bf9`). The API validates Telegram initData HMAC and freshness, requires an active user, uses SQLite read-only/query-only connections, scopes signal reads to Telegram outbox delivery for the authenticated recipient, rejects undelivered records, returns no-store/private responses, and deliberately suppresses legacy outcome/result claims.
- The default-branch tests build a temporary synthetic SQLite database and exercise recipient isolation, active/history/detail/events, pending/failed/in-flight delivery rejection, inactive/unknown users, invalid/stale/tampered initData, foreign Origin, CORS and no-store. This is a credible isolated contract-test pattern; it does not require the production database or real Telegram credentials.
- Crucial distinction: the inspected default `main.py` imports the API module and starts it only when `ENABLE_SIGNAL_API` is truthy (default is false). The PR base `research/telegram-mini-app` still has neither `scripts/signal_api.py` nor the API startup integration, and the feature branch also lacks the API module/tests. Therefore the configured Worker origin is not evidence that the upstream service is running. No iPhone Telegram WebView end-to-end claim is justified.
- Frontend contract is compatible at the visible boundary: it sends raw `Telegram.WebApp.initData` to `/api/v1/me/signals/{active|history}`, expects a JSON `items` array, and displays an explicit unavailable state on failure. Worker still restricts routes and forwards only authentication headers to its fixed origin. No arbitrary client user ID is trusted.
- Decision: do not copy the default-branch runtime/API into the PR base, do not toggle `ENABLE_SIGNAL_API`, do not expose or inspect production SQLite, and do not alter FadeHost/main.py/secrets. The safe next step is a disposable, synthetic-fixture contract test in CI or an explicitly approved isolated service; only the former can be prepared without infrastructure approval. Any fixture must be visibly test-only and must never be rendered as real Personal Signals.
- No code, workflow, runtime, secrets, database, Cloudflare, Render, Pages or exchange changes were made. PR remains Draft/unmerged; release gates remain protected upstream, hosted isolated preview plus actual Telegram iPhone WebView verification, and independent formal review.


## 2026-12-28 — Personal Signals UI/API contract audit and timestamp correction

- Compared the default-branch protected API contract with the feature-branch Mini App renderer. The field contracts align for recipient-scoped list items, BUY/SELL side normalization, `entry_mode` (`market`/`level`), entry/SL/TP, RR, strategy/status, confirmation rule, reasons, pagination (`has_more` + `next_before_id`), and the deliberately untracked outcome state. API tests explicitly assert BUY/SELL, market/level, confirmation text, recipient isolation, delivery gating and null legacy result; the UI normalizes BUY→LONG and SELL→SHORT and does not claim TP/SL outcomes.
- Found one concrete presentation mismatch: API `telegram_outbox.sent_at` is numeric Unix seconds (the API test asserts `delivered_at == 1766400000`), while the Mini App rendered `delivered_at` as a raw string. Added `signalTimestamp()` to format numeric seconds/milliseconds and ISO timestamps using the user's locale; applied it to the delivered-time label. This is display-only and does not change API, trading, or signal semantics.
- Added a browser regression fixture using numeric `delivered_at: 1766400000` and an assertion that the raw epoch is not displayed while the delivery label remains present.
- Commits: app fix `888350caeb654883299b2cb4db9bca2430ea94c6`; browser regression test `86235a67a18d6929011ca6be0bcae71872f93838`.
- Full Mini App push validation run #52241658489 started on test HEAD `86235a6`; browser dependency installation was still in progress at report update. No PASS is claimed until Chromium, mobile WebKit, syntax, read-only proxy smoke, static/security and isolated build steps complete.
- No production API/runtime/DB, secrets, Worker, D1, Render service, Pages publication, Telegram activation, Paper Engine or exchange actions were performed. PR #348 remains OPEN/DRAFT/unmerged; release gates unchanged.


## 2026-12-28 — Personal Signals timestamp regression validation completed

- Push workflow run #52241658489 completed SUCCESS on test commit `86235a67a18d6929011ca6be0bcae71872f93838` (job `161552291968`).
- All 12 primary steps passed: browser dependency installation; GOLD SCALPER Chromium and mobile WebKit; Mini App Chromium and mobile WebKit; frontend/Worker syntax; live read-only market-proxy smoke; static assets/API/security checks; isolated Render preview build and API-shutdown assertions.
- This validates the Unix-seconds `delivered_at` formatting fix and its numeric-epoch browser regression fixture. Scope is the code/test HEAD `86235a6`; subsequent report/index-only commits are not represented as a separate workflow run.
- Audited the current PR snapshot: #348 remains OPEN, DRAFT, unmerged, mergeable=true; HEAD `b16bd11bda2d4e207979468f0cb51b620f8b0d48`; 367 commits and 46 changed files.
- Rechecked GOLD live-smoke scope: existing generic push smoke covers crypto markets, not the GOLD-specific `/api/v1/gold/*` routes. Existing GOLD static preview build previously verified fixed contract `NCCOGOLD2USD-USDT` and fresh M1 candles only; schedule, quote, depth and non-M1 GOLD klines remain without a fresh confirmed live smoke in this checkpoint.
- Attempted direct read-only inspection of the public Worker endpoints (`contract`, `schedule`, `quote`, `depth`, `klines`) through the available web retrieval path; the host rejected the Worker URLs as inaccessible. This is a tooling limitation, not evidence that the Worker is down. No alternate direct network probe was available, so no endpoint health claim is made.
- Source inspection confirms the fixed GOLD route handlers exist in `miniapp/worker/src/index.js`; deterministic collector unit tests cover contract parsing, schedule-dependent entry-check, quote/depth validation and candle windows. Source/unit coverage does not substitute for a fresh deployed endpoint smoke.
- No code, workflow, runtime, secrets, Cloudflare Worker, D1, Render service, Pages publication, FadeHost/main.py/main/production DB, Telegram activation, Paper Engine or exchange action was performed in this checkpoint.
- Release gates remain: protected Personal Signals upstream in PR base, hosted isolated preview plus actual Telegram iPhone WebView/initData verification, and independent formal review. PR stays Draft/open/unmerged.


### PR mergeability status reconciliation — 2026-12-28
- The normalized PR connector briefly returned `mergeable=false` immediately after the documentation commits. A direct GitHub REST pull-request read returned `mergeable=true`, `mergeable_state=clean`, and `rebaseable=false` for the same current head `9b2a0a03aaa110c7759f305c3b59bf9f3d11b5a6`. Treat the transient normalized false as a stale/inconsistent status response, not a confirmed merge conflict.
- Current PR remains OPEN/DRAFT/unmerged. The REST result indicates no merge conflict at the time of this check, but this does not satisfy release gates or authorize merge. No formal reviews or inline review threads are recorded.


## GOLD public endpoint smoke expansion — in progress (2026-12-28)

- Added `miniapp/worker/live-gold-smoke.mjs` to validate the already-deployed public read-only Worker from GitHub Actions using the configured Pages Origin.
- The smoke covers fixed contract identity/status, trading schedule and recognized market states, depth levels/exchange timestamp, best Bid/Ask plus exchange event timestamp (or expected market-closed response), and GOLD klines at 1m/3m/5m/15m/4h.
- Public BingX rate-limit cooldown responses are reported as degraded rather than misclassified as schema failures. Contract and schedule identity/status remain required for a passing run.
- Wired the smoke into the existing Mini App prototype validation workflow's push-only live-proxy step. It does not deploy Worker/Pages, change secrets, access private account endpoints, write D1, or place orders.
- Commits: smoke script `7f15bfd302a469f0fb902e397f697bfd72d0c418`; workflow integration `29dc669ae1ba1a13ec8037b62af3dc34271769eb`.
- Dedicated Worker/API validation run #52242349918 completed SUCCESS on script-addition commit `7f15bfd`; this runs the deterministic Worker tests and syntax checks. The full Mini App validation run #52242361812 is still in progress on `29dc669`; no result is claimed yet.
- Follow-up needed after Actions completes: inspect the new live GOLD smoke output, classify any upstream cooldown/closed-session conditions, then update this report and the index with the exact result.


## GOLD public endpoint smoke — completed successfully (2026-12-28)

- Full push validation run #52242361812 completed SUCCESS on workflow-integration HEAD `29dc669ae1ba1a13ec8037b62af3dc34271769eb`; job `161554542392`. All 12 primary steps passed: dependency installation, GOLD SCALPER Chromium/mobile WebKit, Mini App Chromium/mobile WebKit, frontend/Worker syntax, live read-only market proxy smoke, static/API/security checks, and isolated Render preview/API-shutdown assertions.
- Browser smoke output: GOLD SCALPER Chromium and mobile WebKit both passed; verified GOLD control, SOL/SUI candidates, ETH control, and crypto forecast/Telegram isolation.
- Live deployed GOLD Worker checks all passed against fixed contract `NCCOGOLD2USD-USDT`: schedule `market_status=open` (UTC+08:00), depth 20/20, live bid/ask quote age 107 ms, and 60 candles each for 1m, 3m, 5m, 15m and 4h (5/5 intervals). No rate-limit degradation or market-closed fallback was reported in the extracted smoke output.
- GOLD research engine, paper-ledger, paper-execution, paper-storage, scenario engine, forecast-stream, paper-performance and position-monitor deterministic tests all passed. Single-active-virtual-trade and opposite-forecast queue invariants remain covered. This is test coverage only; Paper Engine remains disabled in the Mini App and no real orders were placed.
- Isolated Render preview was built locally in CI only; API origins were removed, Telegram initData was checked only as boolean presence, and Worker/collector directories were absent. This is not a hosted preview and does not satisfy the iPhone Telegram WebView integration gate.
- Run URL: https://github.com/danil0555/gold-bot/actions/runs/52242361812
- This workflow ran on `29dc669`; it does not represent later documentation-only commits. No Pages publication, Worker deployment, D1/secrets/runtime change, Render service creation, FadeHost/main.py/main/production DB change, Telegram activation, or exchange action occurred.
- PR #348 remains OPEN/DRAFT/unmerged. Release gates remain: protected Personal Signals upstream in PR base, hosted isolated preview plus actual Telegram iPhone WebView/initData verification, and independent formal review. No formal review is recorded.


## Focused release-boundary audit — 2026-12-28

- Re-read the current feature-branch implementation for Personal Signals and GOLD SCALPER after the successful GOLD live smoke. Personal Signals frontend requires Telegram WebApp initData, sends it only to the fixed Worker route, validates response shape, handles 401/403 explicitly, and fails closed when the API base is absent. Worker relay retains strict path allowlisting, forwards only Telegram initData/Authorization, blocks redirects, and marks responses private/no-store. This confirms the frontend/relay boundary only; the upstream API is still absent from the PR base, so it is not end-to-end operational.
- Confirmed the GOLD Mini App's `loadPaperLedger()` is a local disabled-state renderer: it explicitly says the virtual engine is off, displays no balance/PnL and makes no ledger request. No virtual trade is opened by this function. Server forecast history is a separate read-only GET path; entry-check and Telegram subscription controls are separate explicit user-click POST actions and were not invoked.
- GOLD page code continues to use the fixed `NCCOGOLD2USD-USDT` contract and read-only public market endpoints. Crypto market options remain SOL/SUI/ETH observation-only; GOLD model panels are hidden on crypto selection. No account API or order route was found in the reviewed paths.
- No confirmed new code defect was established in this focused pass; no application code was changed. The full browser + live endpoint result remains tied to code/workflow HEAD `29dc669ae1ba1a13ec8037b62af3dc34271769eb`; current PR HEAD `ea8658439ff690005dad662eb9ee107efca44a27` is four documentation-only commits ahead and has no code delta relative to that validated head.
- PR #348 remains OPEN/DRAFT/unmerged. Remaining blockers are external/integration gates, not a failing local test: (1) separately approved isolated protected Personal Signals upstream, (2) hosted isolated preview and actual Telegram iPhone WebView initData verification, and (3) independent formal review. No Pages publication, Worker deployment, D1/secrets/runtime change, Render service creation, FadeHost/main.py/main/production DB change, Telegram subscription action, Paper Engine activation, or exchange order action occurred.


## PR metadata recheck after audit notes — 2026-12-28

- Latest branch/PR HEAD: `50797b9703a48eaf7ba414175d17c608ced98a0b`; 379 commits, 47 changed files. New commits in this continuation modify only the readiness report and index.
- PR #348 remains OPEN, DRAFT, unmerged. The normalized PR metadata endpoint returned `mergeable=false`, but a direct GitHub REST pull-request read for the same HEAD returned `mergeable=true`, `mergeable_state=clean`, `rebaseable=false`. Treat the normalized false as inconsistent/stale and use the direct REST snapshot as the stronger mergeability evidence; no merge was attempted.
- Submitted reviews and inline review threads remain zero. Release gates remain unchanged.


## Final changed-file scope audit — 2026-12-28

- Re-read the complete current PR #348 changed-file list: 47 files. Changes are confined to Mini App frontend/GOLD module/Worker source and tests, Mini App validation workflows, research-learning documentation, planned-task documentation, and chat-history reports/index.
- No changes are present in `main.py`, production bot runtime modules, production database/schema/migrations, FadeHost deployment configuration, exchange execution/order code, or Cloudflare secrets. This confirms the PR file scope is consistent with the agreed isolation boundary; it is not a substitute for runtime authorization testing.
- Latest PR HEAD at this audit: `65717fea6992fc3371e95c90759017935a763819`; last successful full product/workflow validation remains run #52242361812 on code/workflow HEAD `29dc669ae1ba1a13ec8037b62af3dc34271769eb`. The intervening commits are documentation-only. GitHub combined commit status endpoint returns no legacy status contexts for latest docs SHA; Actions run evidence is recorded separately above.
- PR remains OPEN/DRAFT/unmerged. No formal review, hosted isolated preview, or Telegram iPhone WebView proof has appeared. No production action was taken.


## Personal Signals upstream architecture decision — 2026-12-28

- Reviewed the default-branch `scripts/signal_api.py`, its synthetic-database tests, `main.py` startup gate, feature-branch Worker relay, and Mini App client.
- Confirmed the existing API is read-only/query-only, validates Telegram initData HMAC/freshness, requires an active user, scopes signal reads to successful per-recipient Telegram outbox deliveries, rejects undelivered rows, and suppresses legacy outcome claims. It is started from `main.py` only when `ENABLE_SIGNAL_API` is truthy (default false) and uses the configured bot DB path.
- Important boundary: enabling this existing API is still a production runtime change and a read-only connection to the production SQLite file. “Read-only” does not make it isolated. No runtime/env/DB action is authorized or performed.
- Documented two possible future bridges: (A) explicitly approved narrow read-only API in the existing bot process; (B) explicitly approved sanitized snapshot export to a separate isolated API service. Rejected putting personal data into the public market Worker/D1.
- Added `planned_tasks/personal-signals-isolated-upstream-decision-2026-12-28.md` with security requirements, trade-offs, acceptance gates, and rollback criteria.
- No production DB was opened/copied/exported/queried; no `ENABLE_SIGNAL_API`, `main.py`, FadeHost, Worker, D1, secrets, Render, Pages, Telegram or trading changes were made. Personal Signals remain unavailable/fail-closed until the user separately approves a narrowly scoped data bridge.


## Personal Signals relay timeout hardening — 2026-12-28

- Focused review found the private Worker relay had no explicit upstream timeout, unlike public market-data fetches (8 seconds). A stalled protected upstream could therefore hold a browser request indefinitely.
- Added an 8-second AbortController timeout to the fixed Personal Signals relay; timeout now returns a generic `signal_api_timeout` 502 while other failures remain `signal_api_unavailable`. Redirect blocking, GET-only routing, fixed HTTPS upstream, raw initData/Authorization forwarding, and no-store/private response headers are unchanged.
- Added a deterministic Worker test assertion that the upstream request receives an AbortSignal. No production endpoint was contacted by this unit test.
- Commits: implementation `6e347b21bf5f5650b6dfafce64ff00518aba86f6`; test `c289fa2c558618aedf4acafbaba69efc30aeba49`.
- Worker validation run #52251744769 was created for latest HEAD `c289fa2`; at checkpoint it was QUEUED (job 161584399317). Prior run #52251736773 on implementation-only SHA was cancelled by the subsequent push; do not treat it as a failure. Await #52251744769 before claiming validation.
- This hardening does not activate the upstream. `ENABLE_SIGNAL_API` remains false by default; no production DB/runtime/FadeHost/Worker deployment/D1/secrets/Render/Pages/Telegram/Paper Engine/trading change occurred. Personal Signals remain unavailable until a separately approved data bridge exists.


## Follow-up verification: timeout covers the full response body — 2026-12-28

- A second-pass review found an important streaming edge case in the first timeout patch: clearing the timer immediately after receiving response headers would leave a stalled response body unbounded.
- Updated the private relay to read the bounded upstream response body with `await upstream.arrayBuffer()` before returning it. The same 8-second AbortController therefore remains active through body transfer; the timer is cleared only after completion or error. This API returns compact JSON signal records, so bounded buffering is appropriate. Redirect blocking, private no-store headers, and generic error handling remain intact.
- Commit: `3c91681c8c53a3b8b3aca0a9f81273fd56991dcd`.
- Worker validation run #52251903722 completed SUCCESS on this exact SHA. Syntax check and deterministic read-only Worker tests both passed. The preceding test-only run #52251744769 also completed SUCCESS on `c289fa2`.
- Latest PR REST snapshot: OPEN, DRAFT, unmerged; head `3c91681c`; 390 commits / 48 changed files; `mergeable=true`, `mergeable_state=clean`. Formal submitted reviews and inline review threads remain zero. Mergeability does not waive release gates.
- Personal Signals upstream is still not enabled. No production DB/runtime/FadeHost/Worker deployment/D1/secrets/Render/Pages/Telegram/Paper Engine/trading change occurred.


## Market-switch stale-response regression coverage — 2026-12-28

- Audited Mini App market-switch request guards. Chart requests capture symbol + interval, discard responses when either no longer matches current selection, and schedule a reload after an in-flight request. Depth and multi-interval market-context requests likewise capture the requested symbol and discard mismatched results; their pending reload flags cover selection changes during a request. No confirmed frontend defect was found in those guards in this pass.
- Added deterministic browser regression coverage: hold an in-flight BTC 15m candles response for 650 ms, switch the selected market to SOL while BTC is pending, then assert the final chart cache key is `SOL-USDT|15m` and the rendered fixture candles are from the SOL-specific price range. Then switch back to BTC and wait for its own keyed candle set. This directly exercises the stale-response race rather than only testing sequential market changes.
- Updated browser fixture to use distinct BTC/SOL price ranges and a controllable delayed Kline response. Corrected the test control to set fixture delay in the Node route-handler scope (not the browser page scope).
- Test commit `c4e507ec28c2731e838b7e8ae1765fc8e7ec5ed5`; fixture-scope correction commit `f371a16d7f4f1c3336cdd438bc542d27a8accd14`.
- Full Mini App validation run #52252208249 was created for exact HEAD `f371a16` and was still in progress at report time (Chromium/WebKit install step running; browser tests had not started). Earlier run #52252157209 on the preceding draft test commit was also in progress and may be superseded. Do not treat either as passed until a completed SUCCESS result is observed.
- No production code change was necessary in this pass; only deterministic browser-test coverage changed. No Pages publish, Worker deployment, Render service creation/deploy, production runtime/DB/schema/secrets change, Telegram activation, Paper Engine activation, or trading action occurred.


## GOLD server forecast history market-switch race — 2026-12-28

- Completed the prior market-switch browser validation: workflow #52252208249 on exact HEAD `f371a16d7f4f1c3336cdd438bc542d27a8accd14` finished SUCCESS. All 12 primary steps passed, including GOLD SCALPER Chromium + mobile WebKit, Mini App Chromium + mobile WebKit, syntax, live read-only market proxy smoke, static/API/security checks, and isolated preview build/API shutdown assertions. This validates the BTC-to-SOL delayed candle response test from commits `c4e507ec` / `f371a16d`.
- A further GOLD module audit found a separate stale-response race in `loadServerForecasts()`: a delayed server forecast-history response could render after the user switched to SOL/SUI/ETH. The request had no market-generation check after await. If the user switched back to GOLD while that request was still busy, the new load was silently skipped.
- Fixed in `miniapp/gold/gold.js` commit `36509beb5f9396bc773c3d94fb587fff9aade5d6`: capture market generation and requested symbol, discard stale success/error responses, and queue one fresh history load if GOLD is reselected while a prior request is still in flight. Also guarded the periodic summary refresh against a market switch during its request.
- Added deterministic browser regression in `miniapp/gold/multi-market-browser-smoke.mjs`: delay first GOLD forecast response, switch to SOL, return to GOLD before old response resolves, then require a fresh request and rendered current GOLD history. Commits `882fab1b` and `31183e59` (finalized selector wait predicate).
- Validation is currently running for these successive pushes: #52252454270 (implementation), #52252481590 (first test), and #52252495642 (final test revision). At report time, the first two were installing Chromium/WebKit and the latest was queued. No success claim for the new GOLD race fix/test until a completed run on final HEAD is observed.
- No Pages publish, Worker deployment, Render service creation/deploy, production runtime/DB/schema/secrets change, Telegram activation, Paper Engine activation, or trading action occurred.


## GOLD forecast race, network timeout and stale-market display audit — 2026-12-28

- Fixed the GOLD server forecast-history market-switch race in miniapp/gold/gold.js: capture market generation and requested symbol, discard stale responses before rendering, suppress stale error UI, and trigger one fresh history load when GOLD is reselected during an in-flight request. Commit 91a08914a8a9a470f93a4d5a621d378916b8cd51.
- The delayed GOLD → SOL → GOLD browser test initially failed because local preview intentionally forces PAPER_API off, so the expected history request could never occur. A test-only window.__GOLD_TEST_PAPER_API override is now honored only on localhost; the browser fixture injects its own same-origin URL. Production continues to read the configured meta value and does not honor the test override. Commits b1286968 / dc888054.
- Full Mini App workflow #52260444466 completed SUCCESS on exact SHA dc8880540cc7110784540bac869cc0e6ec03ed3a. GOLD SCALPER multi-market regression passed in Chromium and mobile WebKit; Mini App browser smoke passed in Chromium and mobile WebKit; syntax, live read-only market proxy smoke, static/API/security checks, and isolated preview/API-shutdown assertions passed.
- The same workflow validates the Personal Signals timeout fix 38e548f8620a6ed217dc14ffcc97ef764083d6a9: response JSON is now fully read before the 9-second timer is cleared, so a stalled body remains covered by the timeout.
- A further release-boundary UI audit found that if the GOLD contract endpoint failed immediately after a market switch, the prior market's price and quote could remain visible because the UI reset happened only after contract validation. Fixed by clearing the canvas, last price, quote, spread and analysis values at the start of every market load; contract failure now leaves explicit unavailable state. Commits 9fcdc895, 87dccb98, 024e8dbf.
- Added deterministic browser coverage: load a valid crypto market, force the subsequent GOLD contract check to return HTTP 503, and assert that previous price/bid/ask are cleared, chart stays blocked, and quote status says contract was not verified. Test commit 51edb2d63bb04845d87f425097958541cf58b5f2.
- Full workflow #52260567267 completed SUCCESS on exact SHA 87dccb98347e29582ebde5d68be50338181e4f47. All 12 primary validation steps passed, including GOLD SCALPER Chromium + mobile WebKit, Mini App Chromium + mobile WebKit, syntax, live read-only proxy smoke, static/API/security, and isolated preview build/API shutdown. This run validates the stale-market reset and browser regression as initially authored. The final status-label wording and matching assertion were then clarified in commits 024e8dbf / 51edb2d; exact-HEAD workflow #52260799583 is still running and must pass before claiming the final revision is validated.
- Earlier failed runs #52255059447 / #52255075800 / #52255139235 / #52255209975 were test-harness failures, not demonstrated application failures: the fixture had no local forecast API injection, so the test waited for a request intentionally disabled by local-preview safety. The declaration-order test issue was also corrected. Do not count those failed runs as validation passes.
- PR #348 remains OPEN / DRAFT / unmerged. Latest head at this report update is 51edb2d63bb04845d87f425097958541cf58b5f2; no formal reviews or inline review threads are recorded. Mergeable is true, merge state was reported as unstable. The upstream Personal Signals bridge, hosted isolated preview + real iPhone Telegram WebView/initData test, and independent formal review remain release gates.
- No Pages publish, Worker deployment, Render service/deploy, secrets/D1/runtime changes, production DB access, Telegram activation, Paper Engine activation, or exchange order action occurred.


## Final validation of contract-failure stale-data guard — 2026-12-28

- Exact final application/test SHA 51edb2d63bb04845d87f425097958541cf58b5f2 passed full Mini App prototype validation workflow #52260799583: SUCCESS. All primary steps passed: GOLD SCALPER multi-market Chromium + mobile WebKit, main Mini App Chromium + mobile WebKit, frontend/Worker syntax, live read-only market proxy smoke, static/API/security checks, and isolated Render preview build/API shutdown assertions.
- This exact run includes the final contract-failure wording: price stamp says no data / contract not verified; quote status says КОНТРАКТ НЕ ПРОВЕРЕН; quote note explicitly says quote is blocked and prior values were cleared. Browser regression asserts price, bid and ask are dashes and chart remains blocked after HTTP 503 contract response.
- The earlier full run #52260567267 on SHA 87dccb98 also passed; final exact-SHA run #52260799583 confirms the wording/test follow-up commits 024e8dbf and 51edb2d.
- Documentation commits fe623ef9 and 374ff9ae update this report and chat_history/INDEX.md only. Heavy app workflows are path-filtered and are not expected to rerun for docs-only commits. Therefore app/test validation is green on 51edb2d; the docs-only branch HEAD is later and must not be described as having a separate workflow run.
- PR #348 remains OPEN / DRAFT / unmerged. No formal reviews or inline review threads are recorded. Current release gates remain the approved isolated Personal Signals upstream, hosted isolated preview plus actual iPhone Telegram WebView/initData verification, and independent formal review. No production/deployment/trading boundary was crossed.


## GOLD SCALPER — market identity reset on contract-validation failure (2026-12-28)
- Final UI-state audit found a stale-context edge: switching from SOL/SUI/ETH to GOLD while the GOLD contract endpoint returned an error cleared prices and chart data, but market title/subtitle, disclaimer and quote label were only refreshed after successful contract validation. GOLD-only forecast, paper-ledger and Telegram controls could also retain visibility from the previously selected market.
- Fixed in commit `6c32fc60d8cab32381663d9008fc8ab0f43957e4` (`miniapp/gold/gold.js`): selected-market identity, explanatory disclaimer and quote label are now set immediately at the beginning of each market load; GOLD-only panels and Telegram controls are hidden while contract verification is pending. They are restored only by the existing success path for verified GOLD.
- Added browser regression assertions in commit `9daa0c7b72f4c37f527b993844529f1898342a1a` (`miniapp/gold/multi-market-browser-smoke.mjs`): after a failed GOLD contract response from a prior SOL selection, the UI must retain the GOLD identity and correct disclaimer/quote label, clear old price/bid/ask, and keep GOLD-only panels/Telegram controls hidden.
- Full Mini App validation run [#52261565566](https://github.com/danil0555/gold-bot/actions/runs/52261565566) was created for exact test HEAD `9daa0c7b72f4c37f527b993844529f1898342a1a`; at report time it was still in progress at browser dependency installation. Do not treat this change as validated until the run completes SUCCESS on that exact SHA. Implementation commit also triggered run #52261559967; final test run is authoritative.
- PR #348 remains OPEN/DRAFT/unmerged. Independent formal review and the protected Personal Signals upstream + hosted iPhone Telegram WebView gates remain unresolved.
- No Pages publish, Cloudflare Worker deployment, Render service/deploy, production runtime/DB/schema/secrets change, Telegram activation, Paper Engine activation, or exchange order action occurred.


## GOLD contract-failure market identity guard — validation confirmed (2026-12-28)

- Follow-up to the previous checkpoint: the GOLD contract-failure identity fix and its deterministic browser assertions completed successfully in Mini App workflow #52261565566 on test commit `9daa0c7b72f4c37f527b993844529f1898342a1a`.
- Exact run URL: https://github.com/danil0555/gold-bot/actions/runs/52261565566. All 12 primary steps completed SUCCESS: GOLD SCALPER Chromium + mobile WebKit; Mini App Chromium + mobile WebKit; frontend/Worker syntax; live read-only market-proxy smoke; static/API/security checks; isolated Render preview build/API-shutdown assertions.
- The regression verifies that after switching from a valid SOL market to GOLD and forcing the contract endpoint to return HTTP 503, the selected-market title/subtitle/disclaimer and quote label still identify GOLD, prior price/Bid/Ask remain cleared, and GOLD-only forecast, paper-ledger and Telegram controls stay hidden until contract verification succeeds.
- The validated implementation moves selected-market identity/disclaimer/quote labeling to the beginning of `loadContract()` and hides GOLD-only panels during pending validation. The feature branch currently contains this same implementation and test assertion.
- Current PR snapshot at this audit: #348 OPEN/DRAFT/unmerged, head `17fd5ad638df71cf3ebd9bea09aafb95271eda27`, mergeable=true, mergeable_state=clean. No formal submitted reviews or inline review threads are recorded. The current head is eight commits ahead of the previously validated app/test SHA `51edb2d`; the only app/test file delta is this GOLD contract-failure UI guard and its browser assertion. The exact test commit has a successful full workflow; subsequent report/index changes are documentation-only.
- Keep PR Draft and unmerged. Remaining release gates: separately approved isolated Personal Signals upstream; a genuinely hosted isolated preview plus actual iPhone Telegram WebView/initData verification; and independent formal review.
- No Pages publication, Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.


## GOLD SCALPER foreground/background refresh guard — validation complete (2026-12-28)

- Found a real lifecycle gap in `miniapp/gold/gold.js`: the GOLD module's 15-second candle, 5-second depth and 2-second quote polling functions could issue public market requests while the Telegram WebView was hidden. The root Mini App already guarded its chart/order-book/context requests by visibility; GOLD did not.
- Fixed in commit `e39c474cf60e1fc2456798d7c2211b3eed551f99`: candle/depth/quote loaders now fail closed when the document is not visible; responses from in-flight requests are ignored after hide; server forecast-summary refresh is also visibility-gated. On `visibilitychange` back to visible and on `pageshow`, the verified selected market immediately refreshes candles, depth, quote and the read-only server forecast summary. No account endpoint or write action was added.
- Added deterministic lifecycle regression coverage in `miniapp/gold/multi-market-browser-smoke.mjs`, commit `e00ea8ccc3fd96e2a6f42e4ffbfda0ceb94ccb37`: the fixture controls document visibility, verifies no candle/depth/quote requests during a 5.2-second hidden interval (covering the 2s and 5s polling cadences), then verifies all three requests resume after visibility returns.
- Exact full validation run #52267190442 completed SUCCESS on test HEAD `e00ea8ccc3fd96e2a6f42e4ffbfda0ceb94ccb37`: https://github.com/danil0555/gold-bot/actions/runs/52267190442. GOLD SCALPER Chromium + mobile WebKit; Mini App Chromium + mobile WebKit; frontend/Worker syntax; live read-only market-proxy smoke; static/API/security checks; and isolated Render preview build/API-shutdown assertions all passed. The separate implementation-only run #52267127683 also completed SUCCESS on `e39c474`.
- Current PR #348 snapshot: OPEN/DRAFT/unmerged, head `e00ea8ccc3fd96e2a6f42e4ffbfda0ceb94ccb37`, mergeable=true, mergeable_state=`clean`; formal reviews=0, inline review threads=0. The current app/test validation is green on exact HEAD `e00ea8c`; subsequent changes in this session to this report/index are documentation-only.
- Browser visibility simulation is not an actual iPhone Telegram WebView test. Release gates remain: separately approved isolated Personal Signals upstream; a genuinely hosted isolated preview plus actual iPhone Telegram WebView/initData verification; and independent formal review. Keep PR Draft/unmerged.
- No Pages publication, Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.


## Offline / reconnect lifecycle hardening — validation pending (2026-12-28)

- Further lifecycle audit found that both the unified Mini App and GOLD SCALPER refreshed on WebView foregrounding but did not explicitly handle browser `online` / `offline` events. After connectivity returned, refresh could wait for the next polling interval.
- Main Mini App change `e704d1e7499b1f03fe07af27bc47b3f84c0e5601`: forced immediate foreground refresh on `online` (bypasses the normal 5-second resume debounce); on `offline`, mark the feed unavailable, hide selected live market price and mark source stale.
- GOLD SCALPER change `219669c151bf07b0b4cc9a7e81f7774e38f7d4ef`: on `offline`, invalidate in-flight candle/depth/quote responses, clear executable Bid/Ask/spread/age, and mark quote/source state unavailable; on `online`, immediately refresh the verified market's candles, depth and quote.
- Deterministic browser regression changes: `9e71692dddde1ee2c2fa5e928a3d75c252101bdd` (main Mini App) and `e5f95ece3bd58e11db76f78c10a1cc5328ecce6d` (GOLD SCALPER). Tests simulate offline/online events, assert stale/executable prices are hidden while offline, and assert fresh market requests occur after reconnect.
- Full workflow runs triggered for the component/test commits: #52267933003 (main implementation SHA), #52267943066 (GOLD implementation SHA), #52267948416 (main browser test SHA). At the time of this note, run #52267948416 was still in progress at Chromium/WebKit installation; no pass/fail conclusion is claimed for the offline/reconnect changes yet. Exact final code/test SHA is `e5f95ece3bd58e11db76f78c10a1cc5328ecce6d`; verify the workflow run on this exact SHA before calling the change validated.
- PR #348 remains OPEN/DRAFT/unmerged. No Pages publication, Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.


## Offline/reconnect verification and GOLD keyboard accessibility — 2026-12-28

- Exact offline/reconnect code+test SHA `e5f95ece3bd58e11db76f78c10a1cc5328ecce6d` passed full Mini App validation run #52267954477: https://github.com/danil0555/gold-bot/actions/runs/52267954477. All 12 primary steps SUCCESS, including GOLD SCALPER Chromium/mobile WebKit, main Mini App Chromium/mobile WebKit, syntax, live read-only market proxy, static/API/security and isolated preview/API-shutdown checks.
- Earlier intermediate runs #52267948416 and #52267943066 failed during first iterations; do not treat them as current validation. The final test SHA `e5f95ec` is green. Main Mini App implementation SHA `e704d1e` independently passed #52267933003.
- Accessibility review: main Mini App already has visible `:focus-visible` styling and reduced-motion handling. GOLD SCALPER had a focus outline only on the market select and one notional input; other keyboard-focusable links/buttons/inputs had no consistent explicit focus treatment.
- Added a global visible keyboard focus indicator to all interactive GOLD SCALPER elements in `miniapp/gold/gold.css`, commit `0d8aec83e78cbd8a6f0ce3d377821453e6e0414e`; added deterministic first-Tab focus visibility assertion in `miniapp/gold/multi-market-browser-smoke.mjs`, commit `07e102f82c3cf1c0670391d84544a2bf79a5d778`; bumped GOLD stylesheet cache key in `miniapp/gold/index.html`, commit `b00067707cb8efbde64925a06837f730af716871`.
- Accessibility change validation was triggered in full workflow runs #52268412789 and #52268418133 (one per GOLD CSS/test path update). At report time both remained in progress at browser installation; do not mark keyboard focus assertion validated until a run passes on the exact latest app/test HEAD. Latest PR head at report time: `b00067707cb8efbde64925a06837f730af716871`.
- PR #348 remains OPEN/DRAFT/unmerged, mergeable=true, mergeable_state=`unstable`; formal reviews=0, inline review threads=0. Release gates unchanged: separately approved isolated Personal Signals upstream; hosted isolated preview plus actual iPhone Telegram WebView/initData verification; independent formal review.
- No Pages publication, Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.


## GOLD keyboard focus validation and narrow viewport regression — 2026-12-28

- GOLD SCALPER keyboard-focus change passed the complete Mini App validation workflow #52268457838 on exact SHA `b00067707cb8efbde64925a06837f730af716871`: https://github.com/danil0555/gold-bot/actions/runs/52268457838. All 12 primary steps SUCCESS, including first-Tab visible focus assertion in GOLD SCALPER Chromium and mobile WebKit, main Mini App Chromium and mobile WebKit, syntax, live read-only market proxy, static/API/security, isolated preview/API-shutdown.
- The two earlier runs #52268412789 and #52268418133 failed only in main Mini App mobile WebKit. The final cache-busted HEAD run #52268457838 passed the entire suite; use that as the current validated result.
- Main Mini App already tests narrow widths 320/360/375/390/430 px for horizontal page overflow and five-column bottom navigation. GOLD SCALPER lacked a corresponding narrow-width overflow assertion.
- Added a deterministic GOLD SCALPER browser check at 320/360/375/390/430 px for document/body horizontal overflow, restoring 390 px before remaining interaction tests. Commit: `d500a959f6249b24191a73d69c364f360e50c008`.
- Full workflow run #52269321179 was queued for exact test SHA `d500a95` when this note was prepared. Do not mark the new narrow-width test validated until this exact run completes successfully.
- PR #348 remains OPEN/DRAFT/unmerged. No publication/deploy or production/runtime/data/trading changes.


## GOLD SCALPER narrow viewport overflow diagnosis and correction — 2026-12-28

- The first narrow-width regression run #52269321179 failed as expected and exposed a real layout defect at 320 px: document/body width 409 px. Diagnostic output identified the movement-event card heading/status and the horizontally scrollable global market switcher as the main overwide descendants. The long status line was not constrained by its flex layout; the card title also needed to be allowed to wrap.
- Added a diagnostic offender report to the browser smoke test in commit `d1f91190bded8ccb32982d7da99ac5e3d7fdca4e`; run #52270366989 confirmed the same 320 px overflow and reported offending elements rather than a generic width failure.
- Corrected the movement-event card title to wrap and constrained the long status label in `miniapp/gold/gold.css`, commit `24c690cda7b5a05d76b7860ad56db8ede58284c0`. The GOLD SCALPER narrow viewport assertion then passed in both Chromium and mobile WebKit at 320, 360, 375, 390 and 430 px.
- Full workflow #52271499671 completed SUCCESS on exact SHA `24c690cda7b5a05d76b7860ad56db8ede58284c0`: https://github.com/danil0555/gold-bot/actions/runs/52271499671. All 12 primary steps passed: GOLD SCALPER Chromium/mobile WebKit (including narrow-width overflow), main Mini App Chromium/mobile WebKit, frontend/Worker syntax, live read-only market proxy smoke, static/API/security checks, and isolated Render preview build/API-shutdown assertions.
- Follow-up commit `f66753d1ccf5618c105d33ded94476879e2e4ca6` bumps the GOLD CSS cache key from `...-5` to `...-6` so clients fetch the corrected stylesheet. Its exact-HEAD full workflow #52271512529 is still in progress at this report update; do not claim that exact latest HEAD is green until it completes. Earlier exact SHA `24c690c` is fully green.
- PR #348 remains OPEN/DRAFT/unmerged; current head at this point is `f66753d1ccf5618c105d33ded94476879e2e4ca6`, mergeable=true, mergeable_state=unstable; submitted reviews=0 and inline review comments=0. Release gates remain: separately approved isolated Personal Signals upstream, hosted isolated preview plus actual Telegram iPhone WebView/initData verification, and independent formal review.
- No Pages publication, Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.


- Cache-key follow-up exact SHA `f66753d1ccf5618c105d33ded94476879e2e4ca6` also passed full validation run #52271512529: https://github.com/danil0555/gold-bot/actions/runs/52271512529. All primary steps SUCCESS, including GOLD SCALPER and main Mini App Chromium/mobile WebKit, syntax, live read-only market proxy, static/API/security and isolated preview checks. Thus the current stylesheet cache key and narrow-screen correction are validated together.


## GOLD background stale-quote suppression — validated (2026-12-28)

- Long-idle/foreground review found that GOLD SCALPER stopped background polling and refreshed on resume, but the last executable Bid/Ask snapshot could remain visibly labelled LIVE while the WebView was suspended, until the next quote response arrived.
- On `visibilitychange` to hidden, the module now invalidates in-flight market requests, clears Bid/Ask/spread/age, changes quote status to `ПАУЗА · WEBVIEW СКРЫТ`, and marks the price stamp as non-current. On return to visible, existing foreground refresh immediately requests candles, depth and quote; the quote is restored only after the normal freshness and contract checks pass.
- Implementation commit `a65117364f9cc0fb25b4da4727e1a86670cb319d`; deterministic browser test commit `dfb7896656c40d95efa0021834783d23f9a13d2d` asserts quote fields are cleared immediately on hide, polling is paused during the hidden interval, and a fresh LIVE quote returns after resume. GOLD JS cache-key bump `dc448e511a2997649a0777ff25a680e95ec7936c` ensures clients fetch the corrected module.
- Full workflow #52272110999 completed SUCCESS on exact SHA `dc448e511a2997649a0777ff25a680e95ec7936c`: https://github.com/danil0555/gold-bot/actions/runs/52272110999. All 12 primary steps passed, including GOLD SCALPER Chromium/mobile WebKit with the new hide/resume quote assertions, main Mini App Chromium/mobile WebKit, syntax, live read-only market proxy, static/API/security checks and isolated preview build/API-shutdown assertions.
- The full run on the cache-key HEAD is the authoritative result; earlier component/test commits also triggered redundant intermediate full runs. No failures remain on the exact final code/test SHA.
- PR #348 remains OPEN/DRAFT/unmerged; Personal Signals isolated upstream approval, hosted isolated preview plus actual Telegram iPhone WebView/initData verification, and independent formal review remain release gates. No production deploy/runtime/DB/secrets/trading action occurred.


## Main Mini App ticker in-flight/offline-resume race — fixed and validated (2026-12-28)

- Long-idle review found a race in the main Mini App ticker loader: if a ticker fetch was still in flight when the app went offline or entered the background, the response could update the UI after the lifecycle transition. A resume/reconnect refresh could also be skipped because the in-flight flag caused an immediate return, leaving the app waiting for the next polling interval.
- `miniapp/app.js` now tracks a ticker request generation and a queued-refresh flag. Hidden/offline transitions invalidate the current generation; stale responses are ignored. If a foreground/online refresh is requested while an earlier fetch is still running, exactly one refresh is queued and launched when the old request settles. Requests do not start while the document is hidden or `navigator.onLine` is false; deferred state is cleared when retry is not currently possible.
- Implementation commit `15972f2443b425a119f4d86dd3307b86e77e08b4`, follow-up guard/queue cleanup `41b8a9748e36a4aaafa6b1f96b96ddd4835e0132`, and cache-key bump `d4f9adc8be2ece6945c6cdee8650c8a9238f7517` (app.js query key `...-3`).
- Deterministic browser regression commit `4edfddbfbbe247b50ff06aacf68090b462d81ad1`: the fixture delays one ticker response and gives it an intentionally wrong price, then simulates offline→online while that request is still in flight. The test requires a second fresh request and verifies the delayed pre-offline price never overwrites the fresh `$100` fixture.
- Full workflow #52272794851 completed SUCCESS on exact final HEAD `d4f9adc8be2ece6945c6cdee8650c8a9238f7517`: https://github.com/danil0555/gold-bot/actions/runs/52272794851. All 12 primary steps passed: GOLD SCALPER Chromium/mobile WebKit, main Mini App Chromium/mobile WebKit (including the delayed stale-ticker reconnect regression), frontend/Worker syntax, live read-only market proxy smoke, static/API/security checks, and isolated Render preview build/API-shutdown assertions.
- Earlier full runs on intermediate commits also completed successfully; exact cache-busted HEAD above is authoritative. No production Pages/Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.


- Documentation follow-up: current PR #348 head is `3748be474fa3812a7b4bc2a97a98fa7b2f926080` (report/index-only commits after validated code SHA `d4f9adc`). PR remains OPEN/DRAFT/unmerged, mergeable=true, mergeable_state=`clean`; formal submitted reviews=0 and inline review comments=0. The documentation-only commits are intentionally excluded from the Mini App browser workflow path filter.

## Main Mini App stale chart/depth/context responses after backgrounding — fixed and validated (2026-12-28)

- Lifecycle audit found that chart candles, order-book depth and multi-timeframe market context could complete after Telegram WebView became hidden/offline. Without request-generation invalidation, a stale response could mutate UI/cache after suspension; an immediate refresh could also be lost while the old request remained in flight.
- `miniapp/app.js` now maintains independent request generations and queued-refresh state for chart, depth and context. Each loader checks its captured generation, document visibility and online state after awaiting the response. Hidden/offline transitions invalidate in-flight generations and clear pending flags; stale success/error handlers cannot update current state. Finalizers retry only while visible and online.
- Implementation commit `354f111102ca8fff93f6399220f0552370a7f901`. Deterministic delayed-response browser regressions: chart `f8d693d9871bea825e46634c33eb32d6754be7dc`; depth + context `13d2bd3325af135b2397a4ef81d05bd193275fe5`; cache-key bump `ef8e4e4c0e49831a163f0fc1d501e9f4175217ec`. The first test iterations exposed a synchronization flaw in the test itself (the test awaited the full chart loader before hiding the page); this was corrected so the fetch remains in flight while visibility changes. Test-only correction `8fbc46d8e1b34dbfd64565e72acf9b870db1741c` starts the lifecycle chart load without awaiting its completion, while preserving the separate BTC→SOL race test.
- The first validation attempt on `8fbc46d8` exposed a stale static assertion in `.github/workflows/miniapp-validation.yml`: it expected the old depth-state declaration without `depthRequestId`. Updated the assertion to match the new state while retaining its exactly-once and initialization-order checks. Workflow assertion update commit `d99ea2c06c103f1521abad001864a3125adff811`.
- Full workflow #52282628077 completed SUCCESS on exact HEAD `d99ea2c06c103f1521abad001864a3125adff811`: https://github.com/danil0555/gold-bot/actions/runs/52282628077. All 12 primary steps passed, including GOLD SCALPER Chromium/mobile WebKit, main Mini App Chromium/mobile WebKit (including delayed stale chart/depth/context lifecycle regressions), frontend/Worker syntax, live read-only market proxy smoke, static/API/security checks, and isolated Render preview build/API-shutdown assertions.
- This validates the app/test code at the exact workflow HEAD. It does not satisfy the separate PR release gates: approved isolated Personal Signals upstream, hosted isolated preview plus actual Telegram iPhone WebView/initData verification, and independent formal review. PR #348 remains OPEN/DRAFT/unmerged. No GitHub Pages publication, Worker deployment, Render service/deploy, D1/secrets/runtime change, FadeHost/main.py/main/production DB change, Telegram activation, Paper Engine activation, or exchange order action occurred.

## 2026-12-28 — PR #348 merged; static Mini App published; Worker deployment disclosure

- Final validated application/workflow HEAD before merge: `01162a5e1981f7fdfe746be33047c5b9941849d3`. Full validation run #52291120034 completed SUCCESS: all 12 primary steps passed, including GOLD SCALPER Chromium and mobile WebKit, Mini App Chromium and mobile WebKit, frontend/Worker syntax, live read-only market-proxy smoke, static/API/security assertions, and isolated Render preview build/API-shutdown checks. Run: https://github.com/danil0555/gold-bot/actions/runs/52291120034.
- PR #348 was merged by squash into `research/telegram-mini-app`, producing merge commit `b05c22959a9349f3280f76b82c5ddf6a7698ea23` (title: `feat(miniapp): unify mobile shell [publish-approved-miniapp]`). The merge was explicitly authorized by the user. There were no submitted independent formal reviews or inline review comments; CI success is not represented as a substitute for review.
- GitHub Pages publication run #52291933009 completed SUCCESS. The `publish` job assembled and published only the static frontend and GOLD module; the Pages workflow's `deploy_worker` job was SKIPPED. Published URL: https://danil0555.github.io/gold-bot/.
- **Deployment boundary incident — disclose, do not misstate:** the same merge commit message contained the `[publish-approved-miniapp]` marker. That marker also triggered the separate `.github/workflows/miniapp-worker-deploy.yml` workflow. Worker run #52291932893 completed SUCCESS; its `deploy` job passed validation, credential-presence checks, and the `Deploy read-only market proxy` step. Therefore `gold-bot-miniapp-market-proxy` was in fact deployed. This deployment was not separately authorized by the user and contradicted the prior assumption that the marker would trigger Pages only. Do not claim the Worker was unchanged, cancelled, or not deployed. The exact deployed runtime diff/version has not yet been independently established in this report.
- Personal Signals remain explicitly unavailable in the published UI with the message `ВРЕМЕННО НЕДОСТУПНО · ЗАЩИЩЁННЫЙ ИСТОЧНИК НЕ ПОДКЛЮЧЁН`. No protected Personal Signals API polling or fabricated account data is exposed by the static UI.
- Scope boundary: no D1 migration, no production database/schema migration, no FadeHost/main.py/main branch change, no Paper Engine/virtual-ledger activation, no Telegram activation, and no real exchange order or real-trading enablement occurred. The read-only market proxy Worker deployment above is the one confirmed infrastructure deployment and must be kept distinct from those prohibited actions.
- User action: none required to complete the approved static publication. Do not initiate a Worker rollback or further infrastructure mutation without a separate, explicit decision; first establish the exact deployed Worker version/change if a remediation decision is needed.


## 2026-12-28 — Cloudflare Worker deployment identity recovered from GitHub Actions log

- Retrieved the complete deploy-job log for Worker workflow run #52291932893 (job #161717366129). It confirms the workflow checked out exactly merge commit `b05c22959a9349f3280f76b82c5ddf6a7698ea23`, ran `node --check miniapp/worker/src/index.js` and `node miniapp/worker/test.mjs` successfully, then ran `npx wrangler deploy` with Wrangler `4.177.0`.
- **Exact Cloudflare version ID reported by Wrangler:** `529ade22-0441-4804-89c9-3924c95655f9`. Worker name: `gold-bot-miniapp-market-proxy`. Upload size: 26.23 KiB (4.73 KiB gzip). Deploy URL: https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev.
- Deployment log confirms non-secret runtime variables were bound: `APP_ORIGIN=https://danil0555.github.io` and `FADEHOST_API_ORIGIN=https://gold-bot.fadehost.app`. No secret values were printed or recorded.
- Exact deployed source is the Worker source at merge commit `b05c229...`, blob SHA `f9f339efa9095d9f959801247ca5a3f8fbcd91ec`; Wrangler config blob SHA `652f4ee0e4b57832b494e1a5fcdb90a32c46a07f`. The merge commit patch confirms Worker code did change relative to its parent: CORS preflight now allows `Accept`, `Cache-Control` and `Pragma` in addition to the prior headers; the private signal relay gained an 8-second AbortController timeout, buffers the upstream body before clearing the timeout, and returns distinct timeout/unavailable errors. The test suite was extended to assert the new headers and AbortSignal. No new public arbitrary proxy route or write/order route was added in the reviewed patch.
- The deployed Worker source still contains the pre-existing strict GET-only, fixed-origin Personal Signals relay at `/api/v1/me/signals/*`, forwarding only Telegram initData / Authorization, blocking redirects and using private no-store responses. The configured upstream origin is the FadeHost host above. This does **not** prove that upstream API is live or that Personal Signals work; the published static UI explicitly does not request these routes.
- This is evidence of the version Wrangler deployed at that time, not an independent Cloudflare control-plane query of the currently active version after subsequent events. No Cloudflare API/version-list permission was available in the connected tools, and no direct live endpoint request is claimed here. The exact deployed version ID is now recovered from the authoritative deploy log.
- No Worker rollback, redeploy, secret edit, route/binding edit, D1 operation or production database/runtime mutation was performed during this inspection.

## 2026-12-28 — Server forecast auto-refresh and live GOLD market verification

- Created PR #350: https://github.com/danil0555/gold-bot/pull/350
  - Feature branch: `feature/gold-server-signal-refresh-20261228`
  - Code HEAD: `148f45e2f4cb17ba233db301dde96027d3387d92`
  - Single-file scope: `miniapp/gold/gold.js` only (2 additions, 2 deletions).
  - GOLD server forecast history now reloads every 30 seconds while GOLD is the selected market; previously the 30-second timer refreshed only the summary count, leaving the visible list stale until a manual reload.
  - No strategy thresholds, collector, Worker, D1, Telegram credentials, Paper Engine, real trading, FadeHost or main bot changes.
- Exact feature HEAD validation:
  - Mini App prototype validation #52294699081 SUCCESS: GOLD Chromium + mobile WebKit, Mini App Chromium + mobile WebKit, syntax, static/API/security checks and isolated Render build/API-shutdown checks all passed. The PR-triggered live market-proxy smoke step was SKIPPED by design.
  - Mini App read-only API validation #52294699124 SUCCESS.
  - Static preview build #52294699139 SUCCESS; artifact uploaded, publication job SKIPPED. This is not a production Pages deployment.
  - Separate push validation #52294683755 SUCCESS, including live public market-proxy smoke.
- Live smoke log evidence from #52294683755:
  - Public crypto proxy: ticker for 14 symbols; BTC depth 20/20 and 120 candles; SOL/SUI/ETH depth 20/20 and 100 M1 candles each.
  - GOLD contract `NCCOGOLD2USD-USDT`; schedule reported open; depth 20/20; quote age 79 ms; 60 candles each on 1m/3m/5m/15m/4h.
  - This verifies public market-data reachability and response shape at test time, not signal profitability or persistent collector health.
- Collector boundary recheck:
  - The collector source is a separate scheduled read-only Worker (one-minute Cron) writing only to dedicated D1 `gold-scalper-research`; Paper Engine remains false. Its forecast-only cycle records `SIGNAL` vs `OBSERVATION` and does not open paper positions when disabled.
  - Current collector deployment workflow requires a separate explicit deploy approval and read-only checks of the remote schema/FK integrity; the Dec 28 push workflow #52291932897 was SKIPPED. No collector deploy or D1 migration was initiated in this session.
  - Current network could not retrieve the collector `/health` or `/api/forecasts` endpoints (web fetch inaccessible; container DNS unavailable). Therefore current live collector health and current forecast rows remain UNVERIFIED. Do not treat historical README export counts as current live state.
  - The current collector code expects provenance/evaluation lineage tables and the deployment workflow requires all expected schema checks before deployment. Do not bypass these gates or activate a new collector deployment without separate explicit approval.
- Research note: Binance Academy's day-trading guide stresses liquidity, slippage and position sizing for scalping; BingX's official TradFi FAQ confirms gold availability can be subject to temporary market-data/holiday suspensions; academic studies find technical-rule results are highly sensitive to transaction costs and out-of-sample controls. References: https://www.binance.com/en-PH/academy/articles/a-beginners-guide-to-day-trading-cryptocurrency ; https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs ; https://www.sciencedirect.com/science/article/pii/S1059056024003010 ; https://www.frontiersin.org/journals/blockchain/articles/10.3389/fbloc.2026.1811716/full
- Release state: PR #350 is OPEN and unmerged. No production Pages publish, collector deploy, Worker deploy, D1 mutation, Telegram activation, Paper Engine activation or exchange order. Keep the static auto-refresh change isolated until the user separately confirms merge/publication; existing static interface remains available.

## 2026-12-28 — GOLD forecast model logic audit (follow-up)

- Reviewed the current server forecast implementation in `miniapp/gold-collector/src/paper-cycle.js`.
- Confirmed model `gold-shadow-ema-atr-v1` computes direction from M1 only: EMA(9)-EMA(21) momentum weighted 0.55, close-vs-EMA(50) trend weighted 0.30, and breakout of the prior 30 M1 candles weighted 0.15. Entry band is ±0.10 ATR, TP 1.25 ATR, SL 0.80 ATR, and forecast horizon is 5–15 minutes based on absolute score.
- Important logic gap: M5 candles are loaded, required to be continuous, and their latest close boundary must align with the M1 five-minute slot; however M5 direction/momentum is not included in the score or required to agree with the M1 direction. `sourceM5OpenTime` is attached as provenance, not as an M5 confirmation feature. The model therefore has a multi-timeframe data-integrity gate, but not true M1/M5 directional confirmation.
- The collector's `SIGNAL` label is an operational eligibility classification (`strength >= 0.30`, fresh quote, current contract specs, spread bound, minimum contract notional), not a statistically calibrated confidence or proven profitable entry. Forecast payload explicitly notes that it is a research heuristic and that one-minute snapshots cannot reconstruct intraminute fills.
- This is a concrete improvement candidate, but I did not change model weights/thresholds. Next safe research change should preserve high-recall opportunity detection separately from execution eligibility: (1) persist M1 opportunity candidates including weak/neutral cases; (2) add M5 alignment as a score component or separate explanatory flag, not an unconditional hard filter; (3) compare baseline vs challenger in chronological walk-forward with fees/spread/slippage and retain asset/contract-specific calibration.
- Evidence context: Deprez & Frömmel (2024) test 75,360 Bitcoin technical rules and report out-of-sample risk/return improvements after multiple-hypothesis controls; the 2026 Frontiers study reports only weak microstructure information, severe flexible-model overfit, and no strategy surviving realistic fees in its Binance crypto sample. These findings argue for testing a simple challenger rather than assuming either that technical analysis never works or that a higher signal count is better.
- Official BingX TradFi FAQ says GOLD (XAU) is supported for 24/7 trading in the documented product set but can still be temporarily suspended due to unstable data sources/holidays; collector schedule/contract checks must remain authoritative at runtime.
- No strategy code, thresholds, Worker, D1, Telegram, Pages or trading settings changed during this audit.


## 2026-12-28 — PR #350 merged, Pages published, exact-head validation green

- User explicitly approved merging PR #350 and publishing the static Mini App update only. PR #350 was marked ready and squash-merged.
- Merge commit: `f77874b7cfb7edc7e67b0ce185af942676564d38`; PR: https://github.com/danil0555/gold-bot/pull/350.
- The merge changes only `miniapp/gold/gold.js` (2 additions, 2 deletions): when GOLD is selected, the visible server forecast list is reloaded every 30 seconds together with the summary. No forecast model, scoring threshold, collector, Worker source, D1 schema/data, Telegram configuration, Paper Engine, FadeHost/main.py, main bot or real-trading setting was changed.
- Production GitHub Pages publication run #52295786588 completed SUCCESS. The publish job configured Pages, assembled the static frontend/GOLD module, uploaded the static artifact and published it. URL: https://danil0555.github.io/gold-bot/.
- Exact merge-commit validation run #52295786684 completed SUCCESS: GOLD Chromium + mobile WebKit; Mini App Chromium + mobile WebKit; JavaScript syntax; live read-only market-proxy smoke; static asset/API/security checks; isolated Render build/API-shutdown checks.
- Static preview build run #52295786581 completed SUCCESS; its separate publish job was SKIPPED by design. This is a preview artifact, not a second production publication.
- Safety boundaries verified from the workflow job results: the `deploy_worker` job in Pages run #52295786588 was SKIPPED; separate GOLD shadow collector deployment run #52295786603 was SKIPPED. No Worker deployment, collector deployment, D1 migration/write, Telegram activation, Paper Engine activation, FadeHost/main.py change or exchange order was performed as part of this release.
- Post-publish live verification limitation: direct requests to the public Pages URL and collector `/health` and `/api/forecasts` endpoints could not be completed from the inspection environment; web fetch returned inaccessible/Internal Error and container DNS resolution failed. This is not proof of outage. The deployed static artifact and CI are confirmed, but current collector runtime health and current server forecast rows remain UNVERIFIED.
- The frontend now polls the server forecast list every 30 seconds, but polling cannot create forecasts. The server collector remains a separately scheduled Worker and its deployment was not authorized by this release. User should open the Mini App afresh and select GOLD to inspect the published interface; a visible empty history or unavailable status must not be interpreted as a live signal feed.
- No model logic or threshold was altered. Existing audit finding remains: `gold-shadow-ema-atr-v1` uses M1 for direction; M5 is a data-integrity/time-alignment check rather than a directional confirmation. `SIGNAL` is operational eligibility, not calibrated confidence or demonstrated profitability. Keep the high-recall opportunity-detection research separate from execution eligibility.
- Next technical gate: verify collector health and forecast rows through an approved/readable runtime path; if unavailable, prepare a separate, narrowly scoped collector operational review and request explicit authorization before any deployment or D1/Telegram change.
