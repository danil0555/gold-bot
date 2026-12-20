# Nightly automation and first verified collection — 2026-12-20

## Confirmed automation state

- GitHub Actions workflow: `.github/workflows/nightly-research.yml` on `main`.
- Bootstrap commit: `19eb3275ba0ae5baecacf96c75279c134a93f4cf`.
- Schedule: daily at 23:17, timezone `Europe/Berlin`; manual dispatch is also available.
- Workflow checks out `research/execution-data-collector`, not production `main.py`.
- It verifies `REAL_TRADING_ENABLED is False` and `ENABLE_ADDON_STRATEGIES is False`.
- First run: [Actions #50555527681](https://github.com/danil0555/gold-bot/actions/runs/50555527681), completed successfully.
- Test result: 62 passed, 1 warning, in 1.42s. Warning is a scikit-learn FutureWarning about the LogisticRegression `C` parameter; no test failed.
- Artifact: [gold-bot-nightly-execution-data #17336554366](https://github.com/danil0555/gold-bot/actions/runs/50555527681/artifacts/17336554366), 415,434 bytes, retention through 2027-01-02 23:47:52 UTC.

## First collection findings

- Collection window: 24 hours, 1-minute data.
- Universe: exactly 14 symbols: BTC, ETH, BNB, SOL, XRP, DOGE, ADA, AVAX, LINK, LTC, TRX, DOT, BCH, SUI (USDT contracts).
- Every symbol has 1,440 mark-price bars and 1,440 contract-price bars.
- All mark and contract coverage values are 100%; zero missing bars; zero timestamp mismatches.
- Funding history: 3 settled records per symbol, 42 total.
- Manifest created at 2026-12-19T23:46:59.894974Z.
- The collector's explicit limitations remain: OHLC is not tick-by-tick execution; spread, queue position, slippage, account-specific fees, margin tier and liquidation rules are not inferred. Same-minute stop/target collisions must be treated stop-first in downstream replay.

## Automation currently active in ChatGPT

- Task: `Gold Bot ночной аудит`.
- ID: `6b27175ae9a881918c8785d7060e2aba`.
- Status verified active; thread mode `existing_chat`.
- Schedule: daily 08:00 `Europe/Berlin`, next run 2026-12-21 08:00 +01:00.
- Scope: inspect latest Actions run and artifacts, audit data quality and tests, research agents/tools, record evidence in research notes. It must not change production, merge, deploy, touch SQLite or enable trading.

## Agent/tool research and adoption decision

1. **GitHub Agentic Workflows** — best candidate for a later bounded experiment. Workflows are authored as Markdown and compiled to GitHub Actions; supports several model engines. Use read-only repository permissions and narrow safe outputs only. It still requires a configured model provider/account and can incur inference and Actions costs. Do not enable until model access, spending limit and exact permission boundary are confirmed. Review current releases and security advisories before pinning; do not install a retired/vulnerable release.
2. **Copilot cloud agent** — potentially useful for asynchronous issue-to-PR work, but requires eligible Copilot access. Keep it limited to research branches and Draft PRs; no merge or deployment permission.
3. **OpenHands Agent Canvas** — broad multi-agent orchestration with schedules and webhooks, but requires a persistent host and model credentials. Not suitable for the 256 MB FadeHost production service; laptop/server setup remains deferred.
4. **mini-SWE-agent** — lightweight issue-to-fix research candidate; still needs an LLM backend and strict sandboxing. Prefer isolated, one-task PR attempts, not unattended production edits.
5. **Qodo PR-Agent** — useful as an additional PR review layer, but requires a model provider/API key and adds inference cost. Do not expose production secrets.
6. **actionlint + zizmor** — deterministic workflow lint/security checks; higher-priority next step than installing an autonomous code agent. Run in CI with reviewed, pinned versions and initially report findings without broad auto-fixes.

## Next engineering steps

- Add deterministic GitHub Actions lint/security checks for workflow YAML and action permissions; review all findings before changing existing workflows.
- Add dependency audit in report-only mode first; triage false positives and transitive dependencies before making it blocking.
- Build a replay over the new mark/contract/funding dataset with fee/funding timing and conservative stop-first handling. Keep execution assumptions explicit and run multiple cost scenarios.
- Do not interpret one day of data as strategy validation. Accumulate a larger sample and compare market regimes.
- Do not deploy agents, merge PRs, change FadeHost/SQLite/production logic, alter strategy/risk settings, or enable real orders without a separate explicit approval.


## Rolling archive improvement — 2026-12-20

A limitation was identified in the first nightly design: independent 24-hour artifacts with 14-day retention do not themselves create a continuous multi-week history. To avoid losing the ability to evaluate execution costs over longer windows, a rolling archive prototype was added on the research branch.

- New module: `scripts/merge_execution_data.py`.
- New tests: `tests/test_merge_execution_data.py` (5 cases: overlap precedence, deduplication, historical gap reporting, duplicate-key rejection, and 90-day retention cap).
- Research CI run: [Actions #50617662775](https://github.com/danil0555/gold-bot/actions/runs/50617662775), syntax job succeeded. The test log reports 213 passed in the main deterministic suite and 5 passed in the EVAA helper suite; the archive tests are included in the 213.
- Merger keeps a rolling maximum 90-day window, prefers the newest capture on overlapping timestamps, deduplicates funding by symbol/time, records gaps rather than fabricating candles, and writes a cumulative manifest.
- Nightly workflow integration commit on `main`: `34cc5926b9b733f3cbb122224389f136385076b3`. It reads the previous successful run's artifact using read-only Actions permission, seeds from the previous daily capture if no cumulative archive exists, and uploads a 90-day cumulative artifact.
- Integration run: [Actions #50617776235](https://github.com/danil0555/gold-bot/actions/runs/50617776235), queued at the time this note was written. Do not claim the archive workflow integration is validated until this run completes and the cumulative artifact is inspected.

This archive remains research-only. It does not create fills or execution truth from OHLCV; it only preserves public market history for later replay and cost sensitivity.


## First cumulative archive integration — verified

- Integrated nightly workflow commit: `34cc5926b9b733f3cbb122224389f136385076b3`.
- Successful run: [Actions #50617776235](https://github.com/danil0555/gold-bot/actions/runs/50617776235).
- Cumulative artifact: [gold-bot-cumulative-execution-data #17363135731](https://github.com/danil0555/gold-bot/actions/runs/50617776235/artifacts/17363135731), 604,362 bytes, retained until 2027-03-20.
- Daily source artifact: [gold-bot-nightly-execution-data #17362472777](https://github.com/danil0555/gold-bot/actions/runs/50617776235/artifacts/17362472777).
- Archive manifest verified directly from the downloaded ZIP:
  - 14 symbols.
  - 29,834 mark-price rows and 29,834 contract-price rows.
  - 70 settled funding records.
  - 2,131 one-minute observations per symbol in this first merged window (approximately 35.5 hours; the two 24-hour captures overlapped).
  - 100% observed coverage between each symbol's first and last timestamps; zero missing minute bars in both price datasets.
  - 10,486 overlapping rows per price dataset were deduplicated; zero overlap values changed.
  - No duplicate symbol/timestamp keys.
- The previous input was a daily artifact, so `previous_archive_created_utc` is null for this initial seed. The next successful run should download the cumulative artifact and extend it.
- This confirms rolling archive creation and upload, not yet a full 90-day history. Continue checking every subsequent merge for gaps and duplicate conflicts.


## Gemini read-only auditor — first execution and report-capture fix (2026-12-20)

- PR #202 was merged into `main` at merge commit `f4b50e699894791850f7a05d4604421ab44130f6`. The workflow `.github/workflows/gemini-readonly-audit.yml` is active with daily schedule 08:20 Europe/Berlin and manual dispatch.
- The first Gemini run failed on the configured model's zero Free Tier quota (HTTP 429); the workflow was changed to `gemini-3.5-flash-lite`.
- Runs [#50623741653](https://github.com/danil0555/gold-bot/actions/runs/50623741653) and [#50624379482](https://github.com/danil0555/gold-bot/actions/runs/50624379482) completed successfully. Their job logs confirm the API secret was available, Gemini CLI installed as 0.74.1, and the Gemini step exited successfully.
- Important observability gap found: the action's `upload_artifacts` input was explicitly false. The action's composite output `summary` was not surfaced by a dedicated repository step, so the assistant could verify execution success but could not retrieve and inspect the complete report from the job logs. Do not equate a green job with a reviewed audit report.
- Fixed on `main`: commit `eae744fd4280adc105e3d981f8b7327ba7a2ff67` adds an explicit report-publishing step using the action's documented `summary` output and fails the job if that output is empty. Gemini CLI version pinned to `0.74.1` (the version observed in the successful run).
- Follow-up commit `54542e660638431d6c1e55d2a6d3021e415a8f9a` enables the action's output artifact upload so stdout/stderr can be recovered for troubleshooting and independent review.
- These workflow commits have not yet been manually dispatched and verified end-to-end. Next owner action: run [Gemini Read-only Audit](https://github.com/danil0555/gold-bot/actions/workflows/gemini-readonly-audit.yml) via **Run workflow**. Expected verification: run summary contains a non-empty audit report; output artifact `gemini-output` is attached; no repository files were changed by the agent.
- Security hardening PR #201 remains open as Draft and unmerged: [PR #201](https://github.com/danil0555/gold-bot/pull/201). Do not merge automatically. Its branch checks previously passed actionlint, zizmor high-severity policy, and Python validation, but main still has broader mutable-action and environment-boundary findings.
- No production code, trading configuration, strategy, risk, database, or live-order setting was changed by this Gemini workflow work.


## Gemini report verified and delivery reliability audit — 2026-12-20

### Gemini report capture — now end-to-end verified
- Manual run [#50624922319](https://github.com/danil0555/gold-bot/actions/runs/50624922319) completed successfully.
- The Publish Gemini audit report step produced a non-empty report and the gemini-output artifact was attached. This closes the earlier observability gap; a green Gemini action alone is no longer being treated as reviewed output.
- The report raised signal-delivery reliability, WebSocket reconnect continuity, and memory use. Each claim was checked against current main.py rather than accepted at face value.

### Independent code verification
- save_signal() inserts the signal row and its created audit event inside one SQLite transaction. Existing tests in tests/test_signal_audit_atomicity.py inject an event-insert failure and assert that both writes roll back.
- After scan_market() returns accepted signals, background_scan() calls broadcast_signal(). That function queries currently active users, sends sequentially via Telegram, catches exceptions and logs failure counts. There is no durable per-recipient delivery record or retry queue. A process restart after signal persistence but before/during sending can therefore leave a signal without a notification; transient send failures are logged but not retried.
- The same broadcast_signal() path is called after each accepted signal, so any future queue design must preserve current signal formatting and active-user eligibility semantics.
- WebSocket reconnect handling explicitly discards in-flight partial minutes and clears WS-derived closed-candle diagnostics. Strategy B currently uses REST kline frames as authoritative; a regression test asserts that even a fresh, contiguous WS 1m frame does not replace REST 1m input. This makes the auditor's broad WS continuity warning overstated for Strategy B's present decision path, though WS diagnostic observability still merits review.
- Memory claim is also too broad: REST kline limit is 300, Strategy B requires 205 rows, WS frame buffer is capped at 300 per symbol, and trade-ID dedupe is capped at 5,000 IDs per symbol. These are bounded structures. This does not substitute for measuring actual process RSS on FadeHost; no reliable production RSS measurement was available in this audit.
- No production code, schema, trading strategy, risk parameter, deployment, or real-order setting was changed during this verification.

### Transactional Telegram outbox — proposed isolated design, not implemented
1. Add one outbox row per (signal_id, user_id) in the same SQLite transaction that inserts the signal and created event. Use a unique constraint on (signal_id, user_id) to prevent duplicate queue rows.
2. Snapshot the recipient set at signal creation using the same users.is_active=1 rule and left join to user_risk_profiles. Preserve existing balance-dependent signal_text() rendering; decide explicitly whether a later balance update should affect a queued message (recommended: snapshot balance in the outbox so retry content is stable).
3. A single background dispatcher reads due pending rows, sends through the existing Telegram bot, and marks success with sent_at. Transient network errors and Telegram 5xx/429 should use bounded exponential backoff and Telegram retry_after when available. Permanent recipient errors (e.g. bot blocked) should be recorded as terminal for that delivery, not retried forever.
4. Use bounded attempts, a maximum queue age aligned with the signal's 8-minute TTL, and a final expired/terminal status. Never send an expired signal merely because a retry became due late.
5. Keep audit history for attempts without logging Telegram tokens or full private message payloads. Add deterministic tests for transaction rollback, unique recipient rows, restart recovery, 429 retry timing, permanent failures, TTL expiry, and concurrent dispatcher safety.
6. Important delivery guarantee: Telegram send plus SQLite status update cannot be made exactly-once atomically. A crash after Telegram accepts a message but before SQLite marks it sent can produce a duplicate on retry. The honest guarantee is durable at-least-once delivery with a narrow duplicate window, not exactly once.
7. Migration must follow the existing backup-and-verify preflight in init_db(). This design must first be implemented and tested on a research branch with temporary databases; do not touch FadeHost live SQLite or production main.py until a separate explicit approval.

### Security PR #201 current status
- Rechecked [PR #201](https://github.com/danil0555/gold-bot/pull/201): open, Draft, unmerged, and currently reported mergeable by GitHub.
- Its earlier Python validation and high-severity zizmor policy checks passed on the PR head. Do not merge automatically. The Cloudflare environment gate still requires repository-owner configuration and review before any merge.


## Telegram outbox prototype — isolated research branch

- Created branch `research/telegram-outbox-prototype`, based on the research documentation branch; production `main` and FadeHost remain untouched.
- Added `scripts/telegram_outbox.py` with SQLite outbox primitives only: unique `(signal_id, user_id)` rows, stable JSON payload snapshot, foreign keys to existing `signals` and `users`, atomic claim with `BEGIN IMMEDIATE`, lease token protection, crash-expired lease recovery, retry-after/exponential backoff, terminal failures, signal-TTL expiry, and bot-token-shaped exception redaction.
- Added `tests/test_telegram_outbox.py`. Local isolated pytest result: **9 passed**. Coverage includes idempotent enqueue, stable payload, lease ownership, expired-signal rejection, 429 retry-after, TTL-aware retry, stale lease recovery, permanent failure, rollback with signal transaction, and token redaction.
- This is a prototype, not an integrated dispatcher: it does not change `main.py`, create/alter production tables, send Telegram messages, or perform a DB migration. `claim_next()` expects a dedicated connection with no active transaction; status updates are committed by the caller. The next research step is CI validation and a careful review of lease duration/network timeout behavior before considering integration.
- Delivery semantics remain at-least-once. A crash after Telegram accepts a message but before `mark_sent()` commits can cause a duplicate; exactly-once cannot be guaranteed with Telegram + SQLite alone.
