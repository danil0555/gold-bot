# BookTicker pilot: REST/WS candle coverage follow-up

Дата: 2026-12-22 (Europe/Moscow)

## Scope and guardrails
- Research-only branch: `research/book-ticker-pilot-4h`.
- No production `main`, `main.py`, FadeHost, production DB/schema, Strategy A/B, risk settings or real orders changed.
- Public BingX market-data endpoints only. No account API or order endpoints.
- REST and WS candles are stored separately; no source blending or silent gap filling.

## Original capture artifact: confirmed failure of candle coverage
- Workflow run: https://github.com/danil0555/gold-bot/actions/runs/50695963071
- Artifact: `bingx-book-ticker-pilot-4h`, ID `17405162185`, SQLite size 6,276,306 bytes.
- Capture period: 2026-12-20 23:41:08 UTC to 2026-12-21 03:41:08 UTC (four hours).
- SQLite integrity/schema readable.

Observed rows:
| Table | BTC-USDT | ETH-USDT | SOL-USDT | Total |
|---|---:|---:|---:|---:|
| book_ticker_quotes | 14,392 | 14,393 | 8,321 | 37,106 |
| minute_features | 240 | 240 | 240 | 720 |
| derivatives_snapshots | 80 | 80 | 80 | 240 |
| minute_candles (WS) | 0 | 0 | 1 | 1 |

Quote coverage:
- BTC/ETH span the full ~14,398-second interval; gaps over one second: 3 and 2; maximum gap 6s each.
- SOL spans the same interval but has 3,506 gaps over one second and a maximum 7s gap; only 8,321 one-second buckets.
- All three minute_features tables have exactly 240 contiguous minute buckets.
- WS candle stream is not adequate for historical candle replay: only one SOL row, none for BTC/ETH.
- Collector job exited Success, demonstrating that process success did not imply data completeness.

## Research-only fix on this branch
- Script commit: `efa39ced1e34d5d458ca6938cd72a2c1debb5355`.
- Test commit / current head before pilot trigger: `b5827645257ddd9a00776f32d56f1d9e874adf64`.
- Added separate `rest_minute_candles` table for closed REST V3 1m candles.
- Added a shared serialized REST request gate used by kline and derivatives polling. Minimum interval is 1.05s, respecting BingX's documented 1 request/second per-IP rate limit.
- Added REST kline polling every 60s, storing only closed candles with a 2s grace.
- Added per-symbol WS kline received/accepted/rejected counters, periodic last-message-age events and end-of-run summaries.
- Added per-symbol REST poll/row/upsert/active/invalid/error summaries.
- WS and REST candle sources are never merged.

## Validation
- Exact-head GitHub Actions run: https://github.com/danil0555/gold-bot/actions/runs/50986570792
- Head SHA: `b5827645257ddd9a00776f32d56f1d9e874adf64`.
- Result: Success.
- Python compile passed.
- Runtime import safety assertions passed: real orders OFF, add-ons OFF, risk 2%, leverage 5 (CI assertions only; no config changed).
- Deterministic research suite: 239 passed.
- EVAA source-audit tests: 5 passed.
- One unrelated scikit-learn deprecation warning.

## Next evidence required
A new four-hour capture is triggered by the following commit's `[run-book-ticker-pilot]` marker. Do not start a duplicate while it is queued or running.
After completion, inspect the SQLite artifact and require:
1. `rest_minute_candles` contains a continuous closed 1m history per symbol.
2. WS kline received/accepted/rejected counts and last-message age reveal whether the WS stream actually updates.
3. Compare WS vs REST candle overlap and mismatches; keep sources separate.
4. Investigate SOL quote gaps separately; do not infer feed completeness from feature-row count.
5. Keep the pilot as research evidence only; do not merge or deploy based on collector success alone.

## References
- BingX Swap WebSocket K-line schema: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- BingX Swap REST K-line endpoint and rate limit: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
