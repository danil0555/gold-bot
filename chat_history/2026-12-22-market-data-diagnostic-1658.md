# Gold Bot — часовая диагностика и 7-дневный сбор

Дата: 2026-12-22, 16:58 МСК.

## Часовая диагностика
- Run [51061566036](https://github.com/danil0555/gold-bot/actions/runs/51061566036) success; artifact ID 17552998789.
- SQLite read-only: integrity_check ok, foreign_key_check empty. 9,435 BookTicker buckets; 60 WS candles per symbol; 63 REST candles per symbol; 20 derivatives snapshots per symbol.
- BookTicker: BTC 3,599/3,600 (99.97%), ETH 3,599/3,600 (99.97%), SOL 2,237/3,600 (62.14%). SOL has 846 gaps >1.5s, max 6s; BTC/ETH max 1s. Latency p50/p95/p99/max: BTC 127/249/316/495 ms, ETH 127/253/313/429 ms, SOL 127/261/312/488 ms.
- Seven REST 100410 rate-limit events. OHLCV structural checks found no invalid prices/ranges/negative or zero volume. In 59 overlapping minute keys, exact WS/REST OHLCV matches: BTC 49, ETH 55, SOL 58. Keep sources separate pending reconciliation.
- 20 derivatives snapshots per symbol, ~180s spacing, with mark price and funding present; not a 1m mark-price or settlement history.
- Status LIMITED; no profitability or strategy conclusions.

## 7-day execution-data pilot
- Last 7d 14-symbol pilot #50543008064 predates cumulative archive #51065231756. Branch Actions audit found no active pilot after that archive.
- One marker-only documentation commit 543a7af17d52933b8fb64625c0c7ffec8c027cd4 launched existing collector workflow. Run [51076103572](https://github.com/danil0555/gold-bot/actions/runs/51076103572) was in progress at 16:58 Moscow. Do not start a duplicate. After success, inspect artifact coverage/timestamps/SQLite and BingX constraints; incomplete history must remain LIMITED.

## CI and safety
- PR #268 merged as 9d4cbe51df7165c0a6639ae0aa41a747df4c74ad; action SHA pins: setup-python v6.1.0 83679a892e2d95755f2dac6acb0bfd1e9ac5d548, upload-artifact v7.0.1 043fb46d1a93c77aae656e7c1c64a875d1fc6a0a; global market-data concurrency and marker-gated push trigger verified from merged workflow. No duplicate PR #268 or #260.
- No production main.py, DB, strategy, risk, secrets, FadeHost, deployment or order changes.

Follow-up checkpoint at 17:00 Moscow: run #51076103572 syntax passed; collector step active, artifact upload pending. The same-chat one-time follow-up is scheduled for 17:20 Moscow. PR #268 exact-head CI #51072549830 passed; merged workflow pins, global concurrency and marker gate verified.


## Follow-up checkpoint — 17:16 МСК
- Rechecked [run #51076103572](https://github.com/danil0555/gold-bot/actions/runs/51076103572), branch `research/execution-data-collector`, commit `543a7af17d52933b8fb64625c0c7ffec8c027cd4`.
- Overall run remains `in_progress`. Syntax job 157708873190 is success; collector job 157709376624 is still collecting 7-day public BingX data; artifact upload has not started. No artifact available for audit.
- No duplicate, cancellation or rerun. Existing same-chat one-time follow-up remains at 17:20 МСК. Full-history status is not yet established.
