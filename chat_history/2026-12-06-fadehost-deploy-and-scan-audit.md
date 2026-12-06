# FadeHost deployment and live scan audit — 2026-12-06

## Deployment confirmation
The user-provided FadeHost WebArchive for service `gold-bot` contains the runtime line:

```text
[runtime] deployed 3f5c599319b72bfce5c8c758a52d47ccaab59742 Fix: show one final TP in Telegram signals
```

This confirms the PR #145 production commit is deployed on the captured server instance. It supersedes the earlier checkpoint saying the FadeHost SHA was unverified.

Startup evidence in the same archive:
- Python 3.13.18; aiogram 3.32.0.
- Bot v10.2.2 started; real order placement disabled.
- SQLite initialization completed; pre-migration backup: `backups/trading_bot_v9_pre_migration_20261206_161011.db`.
- BingX contract rules refreshed for 1,345 symbols.
- BingX WebSocket subscription acknowledgements: 14/14.

## Live scan evidence
Five full scans (#1–#5) completed, each checked 14/14 symbols and accepted zero signals. Durations were 116.2s, 19.0s, 70.7s, 19.0s and 22.2s. Scan #6 was still in progress at the end of the captured archive; do not count it as completed.

The dominant rejection classes were:
1. Multi-timeframe directional agreement not satisfied.
2. Price too far from EMA20 or market regime classified as exhaustion.

Representative diagnostics repeatedly show 15m bullish, while the 1H bullish condition and 4H non-bearish BUY condition are not met; SELL is also blocked because 15m is not bearish. This is consistent with a short-term rebound against bearish higher-timeframe context. It does not establish a scanner/API outage.

C_BREAKOUT_RETEST, D_IMPULSE and E_OVERHEAT_REVERSAL were disabled and each reported checked=0. Thus the logs only show Strategy B's rejection decisions, not a full evaluation of all strategy hypotheses.

## Code-level interpretation
The deployed production `build_signal_b()` is a strict trend-continuation strategy. Beyond ADX/ATR/extension filters, it requires higher-timeframe direction and non-opposition, 15m alignment, 5m EMA/MACD/RSI confirmation, 1m momentum, a 15m BOS/sweep, VWAP alignment, sufficient volume, raw score and net-RR/quality thresholds.

Do not relax those gates based on five scans. Instead, quantify near-miss candidates and their forward outcomes using point-in-time historical data and realistic costs. Evaluate reversal/impulse hypotheses separately in shadow mode across LONG/SHORT, symbols and market regimes. Keep production Strategy B frozen and keep C/D/E disabled until independently validated.

## Limitations and safety
- This is one captured runtime window, not a multi-day sample or profitability test.
- The archive confirms the deployed Git SHA but does not independently show a Telegram signal screenshot; visual confirmation of the settings/signal text remains unverified.
- No production code, DB schema, strategy logic, risk/leverage, SL/TP calculation or exchange behavior changed during this audit.
- The complete immutable Decision Ledger is not yet integrated into production; PRs #142–#144 remain research-only drafts.
