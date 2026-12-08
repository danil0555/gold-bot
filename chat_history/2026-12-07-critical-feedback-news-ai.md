# 2026-12-07 — critical feedback rule and news AI proposal

## User direction
The user explicitly instructed that the assistant must not automatically agree with their proposals. They are not a trading-systems specialist and offer ideas for evaluation. Independently assess each idea; say clearly when it is unsuitable, duplicative, premature or harmful, with reasons and safer alternatives. Separate hypotheses, external research, engineering inference and measured results.

## Competitive benchmark
Reviewed official Freqtrade and Hummingbot documentation and public repositories, plus Jesse and NautilusTrader as architecture references. Borrow small mechanisms only:
- Freqtrade: pairlist/spread/age filters, protections, dry-run, backtesting and reporting.
- Hummingbot: modular connectors, reusable strategy/executor components and explicit execution lifecycle.
- Jesse: multi-symbol/timeframe research and backtest workflow.
- NautilusTrader: event-driven architecture and realistic order lifecycle/backtesting, but likely too heavy for 256 MB FadeHost.
Also reviewed public AI/news examples cryptocurrency.cv, cryptoagent and crypto-signal-desk. Their existence demonstrates implementation patterns, not validated profitability or reliability.

## News and AI recommendation
A small, isolated news-context module is feasible without changing the trading core:
1. Free-first RSS/Atom ingestion from a small publisher allowlist and official project/exchange announcements.
2. Persist URL, publisher, original publication time, first-seen time, asset, category, excerpt, content hash and source metadata. Deduplicate and avoid look-ahead.
3. Deterministic event taxonomy and lightweight lexical sentiment first.
4. Optional hosted LLM only for new/deduplicated high-impact items; structured output with evidence, polarity, impact, confidence, horizon, uncertainty and exact source URL. Permit UNKNOWN.
5. Supply compact numeric candle/indicator/market context from existing BingX data; do not make chart screenshots a dependency.
6. Initial output is advisory Telegram context only: supportive/contradictory/neutral/stale/unknown. It must not change Strategy B acceptance or veto signals.
7. Run asynchronously outside the hot scan loop, bounded queue, cached results, timeouts, retry-after and deterministic fallback. If news/model unavailable, bot works unchanged.
8. Evaluate B vs B+news on identical point-in-time cohorts, chronological/purged holdouts, realistic fees/spread/slippage/funding and independent dates.

## Free / hosting constraints
- RSS ingestion can be free but each publisher's terms, rate limits and uptime apply. Paid CryptoPanic API is not required for a first experiment.
- Groq publishes quota limits by model; free quotas can change and 429 handling is required.
- Gemini API free tier exists for selected models; Google's Free-tier data-use terms differ from paid tiers. Do not send secrets, account data or private trading history.
- Local LLM inside FadeHost's 256 MB free instance is not realistic. Do not install Ollama or a transformer there. A low-volume hosted inference API is the practical optional path, but no provider is guaranteed permanently free.
- Store API key only as environment secret; never commit or print it. Add strict request/token budgets and a no-LLM fallback.

## Important existing work / avoid duplication
- PR #12 already proposes a research-only prediction-quality layer with causal returns, volatility/regime features, BTC benchmark, backward-only OI/funding context, training-only calibration and held-out Brier evaluation. It is not production integrated and does not include news. Audit/reconcile it before creating another overlapping prediction/AI layer.
- Existing Decision Ledger v2 PRs #144 -> #148 -> #149 remain Draft and have outstanding type/integrity review comments. Finish these dependencies and exact-head CI before production instrumentation.
- News proposal is design/research only; no code or production runtime changes were made in this turn.

## Repository continuity changes
- Updated BOT_CONTEXT_LATEST.md and chat_history/INDEX.md on docs branch `docs/2026-12-04-pr140-capture-audit-checkpoint`.
- Context commit: `585338326e1754a4977a95d5a8f52689bfaeed4b`.
- Index commit: `8013292fe7ae5c7a971c00b4c65091d326b969d0`.
- PR #141 remains Draft; require fresh exact-head CI and review before merge.
- Production main and FadeHost remain at `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy needed.

## External references
- Freqtrade: https://github.com/freqtrade/freqtrade ; https://github.com/freqtrade/freqtrade/blob/develop/docs/index.md
- Hummingbot: https://github.com/hummingbot/hummingbot ; https://hummingbot.org/docs/
- Crypto news API example: https://github.com/nirholas/cryptocurrency.cv
- Multi-agent news/sentiment example: https://github.com/ifranchini/cryptoagent
- Signal desk example: https://github.com/GayanthaHashan/crypto-signal-desk
- CryptoPanic API plans: https://cryptopanic.com/developers/api/plans/
- Groq rate limits: https://console.groq.com/docs/rate-limits
- Gemini billing/data tiers: https://ai.google.dev/gemini-api/docs/billing

## Resume
1. Inspect latest PR #144/#148/#149 code, comments and exact-head CI.
2. Audit PR #12 and decide whether to rebase/reconcile or close it; avoid duplicating its prediction layer.
3. Build a minimal RSS-only news collector design/fixture plan in a separate research branch only after the current ledger dependency is stable.
4. No production change, deployment, API key setup or user action required at this stage.
