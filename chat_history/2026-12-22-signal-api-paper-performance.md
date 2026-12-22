# 2026-12-22 — protected Mini App feed and hypothetical signal-performance pipeline

## User request
Continue project work while the four-hour public market-data pilot runs. The user also requested hypothetical performance in percentages: what the balance might have earned or lost if all delivered signals had been traded.

## Research branch and PR
- Branch: `research/signal-api-readonly-2026-12-22`
- Draft PR #252: https://github.com/danil0555/gold-bot/pull/252
- Latest verified branch head at time of this note: `768ceb31cf84eaf1297afaba46a57c773bd2c017` (documentation-only follow-up after the code/test head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1)).
- PR remains Draft. No merge, production deployment, FadeHost restart, production DB migration/write, strategy/risk change, or real trading change.

## Protected read-only Mini App API
- `scripts/signal_api.py` starts an aiohttp read-only API alongside Telegram polling in the research branch.
- Telegram Mini App `initData` is validated server-side with HMAC and freshness checks; user identity comes only from signed Telegram data.
- SQLite opens read-only; queries are parameterized; the personal feed is scoped through `telegram_outbox`.
- Only outbox rows with `status='sent'` and non-null `sent_at` are exposed. Pending, inflight, failed, expired, and sent-without-timestamp rows are excluded from list, detail, and event history.
- API exposes `delivered_at` from outbox `sent_at` so downstream outcome timing begins after acknowledged Telegram delivery.
- Legacy `signals.result` is suppressed and returned as `NOT_TRACKED`; it is not a verified outcome source.
- Dedicated protected-API CI passed on code head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1`; latest API-specific run `51059061184` passed. Tests cover HMAC tampering/staleness, recipient isolation, inactive users, origin checks, no-store, delivery timestamp, and exclusion of pending/failed/inflight/unacknowledged deliveries.

## Hypothetical outcome and portfolio research
- `scripts/paper_signal_outcomes.py` resolves delivered market-entry signals using the next complete 1m candle after Telegram delivery.
- It respects expiry and 0.5R entry drift; uses the displayed final TP and SL; handles stop gaps; excludes same-candle TP/SL ambiguity, internal candle gaps, duplicate candles, unsupported level-entry mode, and right-censored history.
- Maximum evaluation horizon is 240 one-minute bars. Open/right-censored outcomes are not forced into wins or losses.
- Production expiry timestamps are UTC-naive text from `utc_text()`; parser accepts that exact format as UTC and rejects ambiguous naive ISO timestamps.
- Signal-time fee/spread/slippage estimates are retained for context only. A portfolio-ready outcome requires explicit sourced round-trip fees, spread, slippage, and funding. Missing funding means no net return and no trade passed to portfolio aggregation.
- `scripts/paper_portfolio.py` compounds risk on realized equity; defaults to 100 USDT, 1% risk and 5x leverage; reserves margin; allows one open position per symbol and caps global concurrency; rejects excessive aggregate risk, gap-through-stop outcomes worse than -1R, and unmodelled liquidation losses. It reports expectancy, average win/loss, profit factor, max losing streak, monthly returns and realized drawdown. With no verified trades, PnL/return/drawdown are null rather than falsely showing 0%.
- Dedicated paper-portfolio/outcome CI passed: 30 deterministic tests on the latest code branch before the documentation-only follow-up. Full Python validation run `51059061299` passed on code head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1`; later documentation-only commit `768ceb...` has its own full validation run pending/in progress at the time of this note.
- Existing research-only Decision Ledger v2 tools on `research/market-walkforward-regimes` were reviewed; reuse them rather than creating a duplicate decision ledger.

## Source-audit limitation
- Current production `signals.result` has no verified TP/SL writer.
- Current `signal_events` records creation/expiry, not TP/SL close outcomes.
- Therefore historical production performance percentages cannot be reconstructed reliably from legacy fields. New outcomes must be captured prospectively, with a separately approved outcome writer before any production DB writes.

## Four-hour market-data pilot
- Workflow run: https://github.com/danil0555/gold-bot/actions/runs/51013211483
- Branch `research/book-ticker-pilot-4h`, head `c0322a91bde80582a6288437addc5108ae61c9dc`.
- Started 2026-12-22 08:40:55 UTC (11:40:55 Moscow); planned four-hour capture window ends around 15:40:55 Moscow.
- At the time of this note, the collector step was still in progress and no artifact had been uploaded. Do not treat the run as complete until upload succeeds and the SQLite artifact passes `scripts/capture_quality_audit.py` from `research/capture-quality-gate`.
- The collector covers public BTC/ETH/SOL market data only; the separate execution-data job was skipped. No strategy profitability conclusion can be drawn from this pilot.

## Next actions
1. Poll run `51013211483`; when complete, download the artifact and run the capture-quality audit. Inspect coverage, gaps, source mix and provenance before any event study.
2. Let the latest full CI complete; keep PR #252 Draft and research-only.
3. Continue outcome/funding source integration without writing production DB or deploying the API.
4. Only after separately approved production outcome capture can the Mini App show actual prospective performance statistics.
