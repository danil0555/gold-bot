# Autonomous research automation — 2026-12-20

## Objective
Keep gold-bot research moving while the user is offline, without touching production trading behavior or requiring a laptop.

## Automation created

### GitHub Actions: Nightly Gold Bot Research Loop
- Workflow: `.github/workflows/nightly-research.yml` on default branch `main`.
- Commit enabling first run: `19eb3275ba0ae5baecacf96c75279c134a93f4cf`.
- Workflow page: https://github.com/danil0555/gold-bot/actions/workflows/nightly-research.yml
- Schedule: daily at 23:17, timezone `Europe/Berlin`; also manual dispatch; first bootstrap run triggered by the workflow-file push.
- The workflow checks out only `research/execution-data-collector`, installs research/test dependencies, verifies `REAL_TRADING_ENABLED is False` and add-on strategies are disabled, runs focused research regression tests, then collects 24 hours of public 1m BingX mark price, contract price and settled funding for the 14 core symbols.
- Uses public endpoints only; no API credentials or account endpoints.
- Shared request pacing is 0.8 req/sec. The collector fails closed on incomplete or duplicate minute data.
- Post-collection validation requires exactly 14 symbols, 100% mark and contract coverage, zero missing bars and zero mark/contract timestamp mismatches.
- Uploads a compressed dataset + manifest artifact with 14-day retention.
- No deploy, PR merge, production edits, DB access, private endpoints or order placement.

### First bootstrap run
- Run #50555527681: https://github.com/danil0555/gold-bot/actions/runs/50555527681
- Latest verified state: dependency installation and all six focused regression test modules passed. The 24-hour 14-symbol public BingX collection is currently in progress; coverage validation and artifact upload are still pending. Do not treat this as success until the run completes and the artifact manifest is inspected.
- Job ID: `155993972315`.

### ChatGPT recurring review task
- Task: `Gold Bot ночной аудит`
- Automation ID: `6b27175ae9a881918c8785d7060e2aba`
- Daily flexible morning schedule starting 2026-12-21 at 08:00 `Europe/Berlin`, runs in the existing conversation.
- It is instructed to inspect the latest nightly run and artifacts, continue independent safe research, document facts, and avoid production changes, merges, deployments, strategy/risk edits, secrets, and real orders.
- Creation was verified via Automations peek; active and next run reported as 2026-12-21 08:00+01:00.

## Tool landscape review and decision

### Adopt now
1. GitHub Actions scheduled deterministic workflows: ephemeral hosted runner, repo-native logs/artifacts, no always-on FadeHost process and no laptop requirement.
2. ChatGPT recurring task for morning review and research continuity in the existing chat.
3. Existing Python tests and public BingX collector as first measurable unattended task.

### Candidate for later controlled pilot
- OpenHands Agent Canvas (MIT, https://github.com/OpenHands/OpenHands): supports scheduled/event automations, GitHub integrations and multiple agent backends. It needs a separately provisioned agent server/runtime and an LLM provider. It is not suitable to install in the 256 MB FadeHost bot container. A separate VM/cloud service and budget/credentials would be needed. No deployment authorized.
- mini-SWE-agent (MIT, https://github.com/SWE-agent/SWE-agent): upstream README now recommends mini-SWE-agent over the older SWE-agent. Useful for isolated issue-to-PR experiments with an LLM API key and sandbox. Not installed; no model key/budget is configured.
- Qodo PR-Agent (Apache-2.0, https://github.com/qodo-ai/pr-agent): can review PRs and suggest fixes, but needs an LLM provider key and introduces external code/model processing. Consider only after deciding provider, budget, data policy and read-only review permissions.
- OpenHands GitHub Action resolver: the old standalone resolver repo is archived; current resolver moved into OpenHands monorepo. Do not copy stale archived setup.

### Next security/quality tools to evaluate
- actionlint: static validation for GitHub Actions YAML and expressions.
- zizmor: GitHub Actions security linter (permissions, untrusted inputs, unsafe patterns).
- pip-audit: Python dependency vulnerability audit.
- Bandit: Python security linting.
Add tools one at a time and pin versions/actions to reviewed SHAs. Keep CI read-only unless a workflow explicitly requires writes.

## Important limits
- A scheduled GitHub Action runs finite jobs; it is not a persistent agent that reasons continuously.
- The morning ChatGPT task is a separate scheduled review, not an always-on server process. It depends on the automation service and GitHub connection.
- No current automation is allowed to merge to `main`, change Strategy B, modify risk parameters, deploy to FadeHost/Cloudflare, access production SQLite, or place trades.
- Real orders stay disabled.
- The market-data artifact is research data, not evidence of profitable strategy performance.

## Next steps after first run
1. Verify run #50555527681 conclusion and download the artifact.
2. Inspect manifest coverage, funding records, timestamp alignment and any BingX 100410/rate-limit events.
3. Build the first deterministic replay/diagnostic using mark vs contract candles, actual funding timestamps and fee scenarios; do not infer tick fills from OHLC.
4. Add actionlint/zizmor and dependency audit only after verifying the nightly workflow itself.
5. Evaluate one narrow issue-to-PR coding-agent pilot in a disposable research branch only after the user chooses a model-provider budget. No production access.


## New finding: GitHub Agentic Workflows (gh-aw)

Official GitHub Agentic Workflows documentation and repository were reviewed after the initial deterministic automation was created.

- Source: https://github.com/github/gh-aw
- Docs: https://github.github.com/gh-aw/
- Source workflows are Markdown files with YAML frontmatter; `gh aw compile` generates a locked GitHub Actions YAML workflow. It supports Copilot, Claude Code, OpenAI Codex, Gemini and Pi engines.
- Official project guidance: use ordinary GitHub Actions for deterministic tests, builds, data collection and reproducible scripts; use agentic workflows for interpretation/reasoning such as CI failure investigation, issue triage, documentation maintenance, dependency analysis and repository reports.
- The agent job is read-only/sandboxed by default; write requests should go through narrowly declared `safe-outputs` in a separate permission-controlled job. This is a better pattern than giving an LLM a write-enabled repository token.
- Agentic workflows require an authenticated AI engine and have inference costs in addition to Actions minutes. GitHub docs describe AI Credits and engine-specific billing. The current repo connection does not prove that the user's account has Copilot access or any configured Claude/Codex/Gemini engine secret. Do not assume it is free.
- The gh-aw repository README warns that versions >=0.83.3 and <0.85.4 were retired due to a security vulnerability. Any future installation must pin a reviewed fixed version and validate generated lock workflows.
- Security research from GitHub explains the importance of keeping secrets outside the agent runtime because prompt injection can attempt to exfiltrate environment variables and credentials. Do not expose Cloudflare deploy secrets or Telegram/BingX secrets to the agent.

### Recommended staged adoption
1. Keep the newly created nightly deterministic workflow as the active base.
2. Next add an agentic *read-only* daily CI investigator/research reporter using GitHub Agentic Workflows, only after confirming an available AI engine and budget.
3. Allow only safe outputs such as one bounded report issue or a Draft PR on a research branch. Do not grant direct contents:write, secrets, deployments, Actions write, or merge capabilities to the agent runtime.
4. Initially disable all code modification outputs. After several successful read-only runs, consider Draft PR creation with maximum one PR per run and required human review.
5. Never let the agent autonomously change strategy/risk settings, production files, FadeHost, Cloudflare Worker deployments, database schema or order execution.

### Copilot Cloud Agent
- Official GitHub docs describe asynchronous issue-to-PR work and repository custom instructions. Third-party coding agents require paid Copilot plans; the default Copilot engine itself requires a Copilot plan.
- Added `.github/copilot-instructions.md` on both `main` and `research/execution-data-collector` to encode the project's safety and research rules. This does not start an agent or imply that Copilot is enabled.
- Current instructions commits: main `59df3381c366946103d1b0b5d56040375c860ca3`; research `5dc66551f4fd1b08eff45122c6c6455ca47ca05a`.



## Follow-up verification — 2026-12-20 19:36 Europe/Berlin

### Nightly 14-symbol collector — first run fully verified
- Run [#50555527681](https://github.com/danil0555/gold-bot/actions/runs/50555527681) completed with conclusion `success`.
- Artifact [gold-bot-nightly-execution-data #17336554366](https://github.com/danil0555/gold-bot/actions/runs/50555527681/artifacts/17336554366) downloaded and inspected directly from its ZIP, not inferred from the green workflow.
- Collection window: 2026-12-18 23:46 UTC to 2026-12-19 23:46 UTC (24h).
- Exactly 14 configured core symbols; each has 1,440 mark-price 1m bars and 1,440 contract-price 1m bars.
- Totals: 20,160 mark rows, 20,160 contract rows, 42 funding records.
- All 14 symbols: 100% mark coverage, 100% contract coverage, zero missing bars, zero duplicate timestamp keys, zero mark/contract timestamp mismatches.
- Manifest and CSV row counts agree. This validates the first unattended 14-symbol daily capture. It is not a long history and does not establish strategy performance or executable fills.
- Next: verify the next scheduled daily capture is appended to the rolling archive without gaps, duplicate conflicts or unexpected timestamp changes. Do not trigger another heavy capture merely to repeat this successful first run.

### Collector branch CI history
- The earlier collector-specific runs #50526190833 (failure) and #50539566543 (cancelled) remain historical failures/cancellations; they must not be rewritten as passing.
- Later commits moved the branch forward and the current daily collector workflow has passed with the strict manifest checks described above. The successful nightly artifact is the current evidence for complete 14-symbol coverage.

### Nested Optuna PR #216 — tests pass; performance validation still pending
- Open PR [#216](https://github.com/danil0555/gold-bot/pull/216), head `research/nested-optuna-walkforward`, base `research/execution-data-collector`; do not merge.
- PR validation run [#50653145945](https://github.com/danil0555/gold-bot/actions/runs/50653145945) completed successfully.
- Its log explicitly shows the focused research pytest command, including `tests/test_nested_optuna_tuning.py`: 218 passed, 1 warning; separate EVAA helper suite: 5 passed.
- The PR run's execution-data collection job was skipped. This is a test pass, not a 365-day outer walk-forward experiment and not evidence that tuned HGB beats the fixed baseline.
- Code review: inner split is chronological and purges the prediction horizon; imputation/model fit occur only on inner-train; threshold is fixed at 0.58 during tuning; 72h UTC cluster means are weighted equally; outer validation still selects the threshold and outer test remains the final untouched scoring block.
- Important limitations to retain: minimum four 72h clusters is only a coarse guard against pseudo-replication; correlated symbols within each block remain correlated; 20 TPE trials still create selection pressure. The outer fold test must be run and compared with the fixed HGB baseline across all folds and cost scenarios. If the nested model does not beat the fixed baseline consistently, reject it.
- No production code, strategy settings, DB, deployment or live orders changed.

### Updated open research: GitHub Agentic Workflows
- Fresh official docs reviewed on 2026-12-20: [v1.4.8 release notes](https://github.github.io/gh-aw/blog/2026-12-05-release-notes-v1-4-8/), [safe outputs](https://github.github.com/gh-aw/reference/safe-outputs/), [FAQ/security](https://github.github.com/gh-aw/reference/faq/).
- Current docs describe read-only agent jobs, separate permission-controlled safe-output jobs, sanitization and optional threat detection. Safe outputs are not equivalent to granting the agent direct write permission; direct write permissions/custom jobs create separate trust boundaries.
- Release notes dated Dec 14 mention v1.4.9 as a pre-release; do not assume it is a stable pin. Earlier retired-version warning remains relevant: pin and review a known fixed release and generated lock workflow before any pilot.
- Recommendation unchanged: keep deterministic Actions for collection/tests; defer agentic workflow until an engine and budget are explicitly known. Never expose Telegram, BingX, Cloudflare or production credentials to an agent.

### Research-method update: control cumulative model-selection bias
- Reviewed Bailey, Borwein, López de Prado & Zhu, *The Probability of Backtest Overfitting* (2015 revised paper; https://www.davidhbailey.com/dhbpapers/backtest-prob.pdf) and Optuna reproducibility guidance (https://optuna.readthedocs.io/en/stable/faq.html).
- The current nested Optuna module records its 20 inner trials per fold, uses a fixed sampler seed and sequential n_jobs=1, which supports repeatability. This does not account for the full historical number of strategies, feature sets, thresholds, horizons and manual experiments already tried across separate research branches.
- New methodological risk: even a clean outer test can gradually become part of the researcher's feedback loop when results are repeatedly inspected and designs are changed. The project needs a durable experiment registry (experiment ID, parent commit, data window/hash, universe, target horizon, feature set, parameter search space, number of trials, cost assumptions, selection decision and whether the test period has been viewed).
- Before promoting any model selected from a large family, evaluate a PBO/CSCV-style selection-bias diagnostic on a matrix of synchronous, comparable out-of-sample block returns. Do not apply CSCV blindly to raw overlapping labels or incomparable model samples; first create aligned block-level PnL and preserve a final untouched chronological holdout.
- This is a research-method recommendation, not a result showing that the current HGB is overfit. The fixed HGB baseline remains the comparator; no Optuna candidate has passed outer walk-forward performance validation yet.
- Next priority order: (1) let the rolling 14-symbol archive accumulate; (2) implement an experiment registry and immutable data/parameter provenance; (3) run one bounded nested tuning experiment only after verifying the exact outer walk-forward workload and runtime; (4) report per-fold and per-regime deltas against fixed HGB at 12/20/30 bps; (5) only then consider PBO/CSCV on aligned candidate returns.