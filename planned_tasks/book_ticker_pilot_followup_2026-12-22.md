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


---

## Session log — 2026-12-22 09:22 Europe/Moscow

- Research branch: `research/book-ticker-pilot-4h`.
- Exact capture commit: `25e6de78625ebba7d4dae365f1651fb0a09676a5`.
- Four-hour capture workflow: [run #50986771802](https://github.com/danil0555/gold-bot/actions/runs/50986771802).
- State at 09:22 MSK: syntax job Success; `collect-book-ticker-pilot` still In Progress; execution-data job Skipped. No artifact published yet. Job-log download returned BlobNotFound while the job was still active; this is not evidence of collector failure.
- Exact-head preflight validation run #50986570792 passed: 239 deterministic tests and 5 EVAA source-audit tests, plus compile/import-safety checks.
- No new capture was started; the active four-hour run is the only pilot.
- No production code, database, strategy, risk, Worker, Pages deployment or orders were changed.

### Important interpretation limits identified before artifact analysis

1. `ws_kline_stats.accepted` counts syntactically accepted updates, including active/unpersisted bars. It is not a count of stored closed candles.
2. `rest_kline_stats.saved` counts successful upsert operations on every poll, not unique minute rows. Use distinct `(symbol, minute_ts)` row counts from SQLite for coverage.
3. REST polls request only the latest five 1m bars every 60 seconds. This should bridge ordinary poll jitter, but a prolonged outage or process stall longer than that lookback can leave unrecovered gaps. Verify actual contiguous timestamps; do not infer completeness from poll counts.
4. WS and REST candle sources remain separate. Compare overlap only after normalizing timestamp semantics; do not blend them.
5. The 4h run has not yet produced an artifact, so no new data-quality conclusion can be made.

### Next step

Wait for run #50986771802 to finish, download its SQLite artifact, run integrity and per-symbol coverage checks (unique closed minute buckets, gaps, duplicates, timestamp bounds, WS/REST overlap and OHLCV mismatches), then record actual figures and a go/no-go conclusion. Do not start a replacement capture before that analysis.


### Artifact analysis — second capture attempt (2026-12-22)

- Run #50986771802 ended **Cancelled**, not Success. Collector data spans 06:06:04–06:22:14 UTC (about 16 minutes); the Actions log reports `The operation was canceled` at 06:23:33 UTC and does not identify who/what initiated cancellation.
- Artifact `bingx-book-ticker-pilot-4h.zip` was nevertheless finalized: ID `17517798926`, 141,191 bytes. SQLite file is readable.
- Counts: bookTicker 2,581 rows; minute_features 48; derivatives_snapshots 18; REST closed candles 58; WS minute_candles 0.
- BookTicker per symbol: BTC 970, ETH 970, SOL 641 buckets.
- REST candles: BTC 19, ETH 19, SOL 20 unique rows; all 58 are marked closed. This demonstrates that the REST fallback can save closed bars, but the sample is too short to establish continuous coverage.
- WS kline health snapshots showed accepted counts BTC 2,325, ETH 2,276, SOL 1,054, with zero rejected. Yet the persisted WS `minute_candles` table remained empty. First-message diagnostics showed no `t` open-time field and a minute-aligned `T`; the collector buffered these updates awaiting the next minute. Raw T progression was not stored, so the exact reason for zero persisted WS rows remains unresolved. The cancellation also prevented a normal final collector summary.
- REST returned BingX application error **100410** ("Too many requests, please retry later") for BTC and ETH during the first poll, with intermittent BTC/ETH errors later. The shared gate spaces requests by 1.05s but has no adaptive cooldown for application-level 100410. Other public-data workflows sharing the hosted runner/IP may contribute; this is only a hypothesis.
- Do not call this a four-hour capture or use it for strategy conclusions.

### Required changes before another long capture

1. Add shared adaptive cooldown for application error 100410. After the first rate-limit response, abort the remaining symbol requests in that polling cycle rather than immediately repeating the failing request for every symbol.
2. Add per-symbol WS kline diagnostics: last T, minute-alignment, distinct timestamp count, pending-buffer count, persisted row count, and close/flush reason. Do not log full raw payloads.
3. Add deterministic tests for cooldown propagation across the shared REST gate and for minute-aligned T-only updates persisting after the next minute is observed.
4. Only then run one new four-hour capture. Do not start parallel duplicate collectors; judge data completeness from SQLite coverage, not workflow status alone.

No production code, DB, strategy, risk, FadeHost, or real-trading setting was changed. Mini App validation #51009432780 is separate and does not resolve this collector issue.


### Regression cycle — 2026-12-22

- Validation run #51011127954 reached the deterministic suite: **242 passed, 1 failed**. The sole failure was an existing exact-dictionary assertion for WS kline stats, because the new diagnostic fields expanded the stats record. This exposed a test-contract mismatch, not a production runtime failure.
- Corrected the existing test to assert the stable required fields plus timestamp diagnostics. Also corrected malformed WS timestamp handling so an invalid update does not erase the last valid T timestamp.
- The intermediate run #51011796570 was cancelled by a subsequent push before tests completed. Do not treat it as a pass.
- Final code/test head at this note: see branch head. Run the exact-head CI before starting another capture.


### Final preflight validation — 2026-12-22

- Current branch head before capture trigger: `2abbf4b899e8fff3ca3c70a5c1413221c4febe50`.
- GitHub Actions run #51011847725 completed successfully on this head.
- Python compile and runtime import safety checks passed; real orders and add-on strategies remain OFF.
- Deterministic suite: **243 passed**. EVAA source-audit tests: **5 passed**. One non-blocking scikit-learn deprecation warning.
- The prior run #51011812875 was cancelled during dependency installation; it is superseded by the successful run above.
- Triggering exactly one new four-hour public-data capture after this validated head. It remains research-only; no production branch, DB, strategy, risk settings, deployment or order path is changed.
- Required post-run audit: SQLite integrity, per-symbol bookTicker continuity/gaps, closed REST candle unique-minute coverage, WS T progression and persisted rows, REST rate-limit events/cooldown behavior, and final collector summary. A successful Actions status alone is not a data-quality pass.
