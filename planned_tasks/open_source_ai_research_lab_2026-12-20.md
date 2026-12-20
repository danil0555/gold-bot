# Open-source AI and quantitative research lab for Gold Bot
Date: 2026-12-20
Status: research plan; read-only; no production strategy or execution changes.

## Objective
Use mature open-source projects and bounded AI agents to accelerate Gold Bot research and engineering. The goal is not to add an LLM that guesses LONG/SHORT. The goal is a reproducible pipeline that proposes hypotheses, tests them under realistic costs, rejects weak results, and helps maintain code safely.

## Current Gold Bot baseline (repository inspection)
- Runtime dependencies remain deliberately small: aiogram, aiohttp, numpy, pandas, python-dotenv. No ML training framework is installed in the production dependency set.
- Existing research code already has cross-sectional market research, purged chronological walk-forward folds, portfolio-constrained replay, rule-based benchmarks, execution-cost modeling, microstructure capture/event studies/holdout, and a separate event-driven market core.
- The production bot is constrained by a small FadeHost instance; model training, broad parameter search, news parsing and LLM agents must run in finite GitHub Actions jobs or a separate research worker, never in the bot process.
- Strategy A is frozen as a control; Strategy B remains the current research strategy. Add-ons remain disabled. REAL_TRADING_ENABLED=False.
- Existing 180d/365d results are not sufficiently robust to promote a new model: the stronger 24h result had only 2/9 passing folds; the 4h portfolio replay was negative after costs. Do not paper over this by tuning against the same test data.

## Open-source projects assessed

### 1. Freqtrade / FreqAI — strongest ML design reference
Links:
- https://github.com/freqtrade/freqtrade
- https://www.freqtrade.io/en/latest/freqai/
What is useful:
- supervised ML predictions from engineered features and explicit future labels;
- periodic retraining, normalization, outlier filtering, dimensionality reduction;
- backtests that emulate retraining windows and dry-run forward validation.
Why not transplant the full bot:
- Gold Bot already has its own BingX USDT-M data, strategy, signal format and Telegram runtime. Replacing it with Freqtrade would be a large rewrite and could change execution semantics.
- FreqAI's example model is explicitly a demo, not a production-ready profitable strategy.
Decision: borrow the FreqAI research pattern, not its live bot. Build a separate research-only model adapter using our existing causal feature panel and purged folds. First compare LightGBM/HistGradientBoosting baselines; only then test more complex models.

### 2. VectorBT — fast hypothesis screening
Links:
- https://github.com/polakowo/vectorbt
- https://vectorbt.dev/
Useful for vectorized indicator/signal experiments and fast multi-parameter/multi-asset screening. It can accelerate exploration but its community edition uses Apache 2.0 with Commons Clause; review restrictions carefully before bundling/distributing it. Some advanced functionality is paid VectorBT PRO.
Decision: benchmark on a disposable research branch against our existing portfolio_replay. Do not replace the canonical event/portfolio replay until fills, timing, costs, funding, position constraints and results match on controlled fixtures.

### 3. Optuna — controlled hyperparameter search
Links:
- https://github.com/optuna/optuna
- https://optuna.org/
Useful samplers, pruning, multi-objective optimization, reproducible study history and parallel trials.
Main danger: it can efficiently overfit if allowed to search the entire strategy on the same historical window.
Decision: adopt only after the evaluation protocol is frozen. Search a small, pre-registered parameter space inside training folds only; choose by robust net expectancy/ drawdown/coverage constraints; keep validation for selection and untouched chronological test folds for final reporting. Store all trials and dataset/code hashes. No automatic promotion.

### 4. NautilusTrader — event-driven simulation reference
Links:
- https://github.com/nautechsystems/nautilus_trader
- https://nautilustrader.io/docs/
Useful for deterministic event-driven backtesting, tick/trade/order-book data, sandbox execution and a shared research/live architecture.
Why not now: it is a substantial Rust-native trading engine, with adapter and model-mapping effort. Gold Bot has a deliberately inert event-driven core already; the immediate bottleneck is independent evidence and data coverage, not engine throughput.
Decision: use its architecture and test concepts as a reference. Re-evaluate only if our event-level replay becomes a real bottleneck or we need multi-venue execution simulation. No migration now.

### 5. FinRL / FinRL-X — reinforcement-learning research
Links:
- https://github.com/AI4Finance-Foundation/FinRL
- https://github.com/AI4Finance-Foundation/FinRL-Trading
Useful as research examples for market environments, RL agents, portfolio decisions and modular quantitative pipelines.
Why not now: RL is especially sensitive to simulator realism, reward design, leakage, non-stationarity and transaction-cost assumptions. Our current independent evidence and execution capture are not yet sufficient to train a defensible RL agent. The original FinRL repository describes itself as research/education; FinRL-X is a larger platform.
Decision: defer RL. First establish reliable trade/quote data, fill/cost simulation, walk-forward baselines and paper forward tests.

### 6. TradingAgents — multi-agent market research pattern
Link: https://github.com/cartermalinowski/TradingAgents
Useful role separation: technical analyst, sentiment/news analyst, researcher, trader synthesis and risk reviewer.
Limitations: LLM discussion is not a calibrated probability model; outputs can be inconsistent, expensive and sensitive to prompts/data. It is not evidence of profitable crypto futures signals and its example data/domain assumptions need adaptation.
Decision: reuse the role pattern for offline research reports only. Agents can summarize market context and propose testable hypotheses; deterministic code must calculate indicators, fees, labels, PnL and acceptance gates. LLMs cannot send Telegram signals or alter parameters.

### 7. OpenHands / SWE-agent — coding automation
Links:
- https://github.com/OpenHands/OpenHands
- https://github.com/SWE-agent/SWE-agent
Useful for bounded GitHub issues: inspect repository, propose patch, run tests and open a PR. OpenHands supports multiple coding-agent backends and scheduled automations.
Risks: repository secrets, prompt injection in issues/docs, excessive permissions and unreviewed changes.
Decision: retain GitHub Actions + current Gemini read-only audit as the first safe layer. Pilot a coding agent only in a sandbox/fork with read-only production secrets, restricted GitHub token, no direct pushes to main, no merge permission, and mandatory CI + human PR review. Never grant exchange credentials.

## Recommended Gold Bot agent team (staged, not a swarm with write access)
1. Data-quality auditor: detects gaps, duplicate/out-of-order trades, bad timestamps, stale feeds, symbol metadata changes and cost-data gaps. Deterministic checks first; LLM summarizes only.
2. Quant hypothesis researcher: proposes a small number of falsifiable ideas from literature/data. Every idea is converted to a pre-registered test before seeing the holdout.
3. Adversarial quant reviewer: tries to falsify the result, checks lookahead, survivorship, multiple testing, regime concentration, cluster count, fees, spread, slippage, funding, latency and random/control baselines.
4. Backtest runner: executes only allowlisted scripts in ephemeral GitHub Actions runners, with CPU/time/memory limits and artifact provenance.
5. Code/test agent: prepares isolated branches and PRs; no merge or deploy rights.
6. Security reviewer: audits dependency changes, workflow permissions, secrets exposure and supply-chain risk.

Agents should communicate through versioned JSON/Markdown artifacts and GitHub Actions artifacts, not by sharing an unbounded chat history. Each report must include repository commit SHA, dataset hash/time range, script/config hash, model version, random seed, assumptions, test folds, costs, and artifact URL.

## Strategy research acceptance gates
- Freeze the hypothesis and primary metric before running test data.
- Split chronologically; purge labels across boundaries; no random row split for time series.
- Fit feature transforms, thresholds, model selection and hyperparameters using training/validation only.
- Keep a final untouched holdout and compare with simple pre-registered rule and random-rank controls.
- Model executable entries at the next available event/bar, not at the signal close.
- Include verified exchange fees plus spread, slippage, funding and latency sensitivity; publish a cost range, not a single optimistic assumption.
- Report net expectancy, profit factor, drawdown, trade count, turnover, exposure, cluster/day count, fold consistency, regime/symbol breakdown and uncertainty intervals.
- Require forward paper evidence before any strategy promotion. No threshold may be relaxed solely to increase signal count.
- A model that is not better than simple baselines after costs is rejected, regardless of AI sophistication.

## Implementation order
Phase A — immediate, low-cost:
1. Keep production dependency set unchanged.
2. Add a research-only dependency file and optional CI job for Optuna/VectorBT experiments; pin versions and run in ephemeral GitHub runners.
3. Add a reproducible experiment manifest and result schema; link artifacts to code/data hashes.
4. Add an adversarial report step to the existing nightly research workflow. It can flag issues and suggest experiments but cannot write strategy code or merge PRs.
5. Finish independent multi-day microstructure captures and chronological holdout before using execution-flow features in models.

Phase B — ML experiment:
1. Build a research-only FreqAI-inspired adapter over existing feature panels.
2. Compare simple baselines (logistic regression, HistGradientBoosting/LightGBM if already available in runner) before neural nets.
3. Evaluate one model class at a time using identical folds/costs/control runs.
4. Test Optuna only inside train folds and log all trials.
5. Publish no model to live bot; show candidate results in the Mini App Strategy Lab as research-only.

Phase C — agent automation:
1. Pilot one read-only data auditor and one adversarial quant reviewer.
2. Add a sandboxed coding agent for small issues after workflow permission audit.
3. Require PRs, CI, provenance, and explicit approval for any research-branch merge; production main remains protected.
4. Do not enable unattended strategy promotion, exchange trading, or database migrations.

## Explicit non-goals / safety boundaries
- No real BingX orders; REAL_TRADING_ENABLED remains False.
- No exchange API key is supplied to any agent.
- No direct edits to main.py, production risk settings, strategy A/B, production database or FadeHost as part of this research.
- No large framework dependency in the 256 MB bot runtime.
- No claims that a strategy is profitable from a backtest alone.
- No paid service, API billing, VM or hosting purchase without separate user approval.

## Sources
- FreqAI docs: https://www.freqtrade.io/en/latest/freqai/
- Freqtrade backtest caveats: https://www.freqtrade.io/en/stable/strategy-101/
- VectorBT docs and license: https://vectorbt.dev/ ; https://github.com/polakowo/vectorbt
- Optuna: https://github.com/optuna/optuna ; https://optuna.org/
- NautilusTrader architecture: https://github.com/nautechsystems/nautilus_trader
- FinRL: https://github.com/AI4Finance-Foundation/FinRL
- FinRL-X: https://github.com/AI4Finance-Foundation/FinRL-Trading
- TradingAgents: https://github.com/cartermalinowski/TradingAgents
- OpenHands: https://github.com/OpenHands/OpenHands
- SWE-agent: https://github.com/SWE-agent/SWE-agent
