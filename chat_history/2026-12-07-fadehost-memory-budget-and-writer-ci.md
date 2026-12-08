# 2026-12-07 — FadeHost memory budget and writer CI completion

## FadeHost runtime observation supplied by user
- User screenshot at approximately 20:49 Moscow shows `gold-bot` running on FadeHost Free, 256 MB RAM, displayed usage 207/256 MB (~80.9%), leaving about 49 MB; dashboard warns “near memory limit”. Disk shown as 0.5/3 GB.
- Screenshot displays deployed short SHA `3f5c599`, matching verified production main / FadeHost SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- Do not press Restart or Redeploy merely to address memory. No production code change has been merged since this deployed SHA.
- Treat 207 MB as a dashboard observation at that moment, not a measured idle baseline or a proven leak. Need repeated measurements across idle, active scan and reconnect to distinguish steady-state footprint from peak/transient growth.

## Production code memory audit (read-only)
- `requirements.txt` currently installs aiogram, aiohttp, numpy, pandas and python-dotenv; `main.py` imports both numpy and pandas at startup. Do not remove or replace pandas/numpy without a full compatibility/performance test: Strategy B indicators rely on pandas operations and numpy finite checks.
- Production constants: 14 symbols, five timeframes, `KLINE_LIMIT=300`, `MIN_CANDLE_ROWS=205`, WebSocket buffer limit 300.
- Global `candle_cache` stores a DataFrame for each (market,symbol,timeframe); cache hits return `cached.copy()`; fresh fetch stores `df.copy()`. Candidate construction then creates enriched DataFrame copies for all five timeframes and several rolling/intermediate Series.
- WebSocket diagnostic state is bounded in important places: each symbol keeps at most 5,000 trade IDs; closed WS candle frames are tailed to 300 rows; current-minute state is one dict per symbol. Reconnect clears current-minute and closed-frame buffers while retaining bounded dedupe history.
- Potential optimization targets, not yet changed: avoid repeated full DataFrame concatenation when appending each closed WS candle; reduce duplicate DataFrame copies where ownership/lifetime is proven; profile cache and candidate-building peak memory. Do not lower candle history below the 205-row indicator minimum or weaken continuity checks without proving Strategy B parity.
- Current code does not establish that caches are the sole or dominant source of the 207 MB footprint. No memory profiler or time-series telemetry was available from the screenshot.

## Memory-constrained engineering policy
1. Keep all news/LLM/ML research outside the FadeHost bot process (GitHub Actions or another isolated research runner). No local model weights, torch/transformers, chart-image model, extra collector or large historical dataset in the 256 MB runtime.
2. Keep production dependencies lean; no new heavy dependency without a measured memory budget and demonstrated incremental value.
3. Before any production memory patch, add baseline/peak measurement around startup, full 14-symbol scan, WebSocket reconnect and sustained operation; report RSS and available headroom. Test with exact production Python/dependency versions.
4. Any optimization must preserve Strategy B outputs, scan completeness, WS diagnostic semantics, DB behavior and signal delivery. Require regression tests and before/after peak-RSS comparison.
5. If measured peak remains too close to 256 MB after low-risk optimizations, recommend a plan with more RAM rather than relying on fragile garbage-collection tricks. Keep live trading orders disabled.

## Decision Ledger v2 writer exact-head CI update
- PR #149 remains Draft, research-only: https://github.com/danil0555/gold-bot/pull/149
- Head `b9297722e78ce368b83c0871c73a40754ed0c297`; base research branch `eb8bdacf0b49ef50da182ce86b80cc66cbea3c39`; writer-only diff remains two files.
- Exact-head PR workflow run `47879752388` completed with conclusion `success`. The workflow job passed. Conditional optional market-research stages were skipped; this is not evidence of strategy edge or profitability.
- PR #149 remains unmerged and must not be deployed to FadeHost. It is not imported by `main.py` and uses no production DB.
- PR #141 documentation branch exact-head workflow run `47880100197` also completed successfully on docs head `f1726b485fe087977f5a97be3cc3ce8e1a35da90`.

## Production safety checkpoint
- Production main and FadeHost remain at `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No production code, DB/schema, Strategy B filters, C/D/E activation, risk/leverage/SL/TP, Telegram/BingX behavior, or deployment changed.
- No Redeploy is required. User should not update the server until a separately reviewed production PR is merged and an exact target SHA is stated.

## Standing instructions reaffirmed
- Challenge ideas; do not agree by default.
- Minimize manual work; do not ask user to edit code or use a terminal.
- Update continuity archives at milestones.
- For every bot continuation, state exactly what user must do, when to write back and the exact Moscow time.
