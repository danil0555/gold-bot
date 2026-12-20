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
