# 2026-12-07 22:04 Moscow — continuation and code-level memory audit

## Continuity
- User explicitly asked to continue from the prior chat and emphasized the FadeHost 256 MB RAM cap. Relevant prior decisions and milestones are preserved in BOT_CONTEXT_LATEST.md, BOT_CONTEXT.md and chat_history/INDEX.md; this is a continuity summary, not a verbatim transcript of every earlier message.
- PR #149 writer head b9297722e78ce368b83c0871c73a40754ed0c297 remains open/Draft and research-only. Exact-head PR CI #1275/run 47879752388 completed successfully. It passed compile/import/safe-default, deterministic strategy/research tests, writer tests, EVAA helpers, public BingX spot–perpetual smoke and 180-day read-only spot–perpetual backtest. Optional futures, microstructure and walk-forward research stages were skipped. Do not infer strategy edge.
- PR #141 docs head 2d6e8914fce343553ef520c14bfaa98f13f94e3d passed exact-head PR CI run 47893350364. PR remains open/Draft.
- Production main and captured FadeHost deployment remain at 3f5c599319b72bfce5c8c758a52d47ccaab59742. No production code, runtime DB, Strategy B, add-ons, risk/leverage, or deployment changed. No Redeploy.

## Additional source-level memory findings (read-only audit of production main.py at 3f5c599)
- Current constants: 14 symbols, five timeframes (1m/5m/15m/1h/4h), KLINE_LIMIT=300, MIN_CANDLE_ROWS=205; candle cache key is (market,symbol,interval).
- The cache can therefore hold up to 70 DataFrames. With seven 64-bit columns and 300 rows each, raw numeric payload is approximately 1.18 MB total (70 × 300 × 7 × 8 bytes), excluding pandas object/index overhead. This rough estimate is not a measurement, but it makes the 70 cached candle frames alone an implausible explanation for a 207 MB process reading.
- On cache hits, _is_cached_frame_fresh returns cached.copy(); on REST refresh get_klines stores df.copy() in the cache while returning the original df. Strategy B then creates enriched per-timeframe frames/intermediate Series. These copies may create transient peaks, but their contribution to RSS has not been measured.
- WebSocket retains at most 300 closed 1m rows per symbol and 5,000 trade IDs per symbol. _append_closed_ws_candle currently builds a one-row DataFrame and pd.concat's it with the existing buffer on each closed minute. This is bounded churn/copying, not evidence of an unbounded leak.
- No tracemalloc/resource/psutil memory telemetry was found by repository code search. Dashboard 207/256 MB is a point-in-time platform reading; it does not identify Python RSS, peak RSS, native allocations, another process, or a leak.
- Therefore do not blindly shrink KLINE_LIMIT, lower the 205-row history minimum, delete WS provenance buffers, call gc.collect() on a timer, or rewrite DataFrame operations before measuring. Those actions could affect indicator warm-up, data continuity or CPU without materially reducing the process footprint.
- Preferred next step is a minimal, access-controlled, read-only RSS diagnostic using Linux /proc/self/status (VmRSS and VmHWM), with no new dependency, no DB writes and no Strategy B changes. Before implementing, confirm whether the bot's Telegram admin command surface is the least invasive way to collect one sample at startup, after a full scan and after WS reconnect. Keep output restricted to ALLOWED_DIAG_USER_IDS. Alternatively, obtain platform process metrics if FadeHost exposes them.
- Keep news/LLM/ML research outside the 256 MB runtime. No torch/transformers/model weights or bulk historical data on FadeHost. If measured steady/peak RSS remains unsafe after evidence-backed low-risk changes, upgrade RAM rather than use fragile memory hacks.

## Next gates
1. Keep PR #149 Draft pending an independent review/acceptance of the SQLite threat model, WAL/durability assumptions and JSONL+manifest crash semantics. Application-level append-only triggers/hashes are not forensic tamper-proof against direct filesystem access; two-file export is not crash-atomic as a pair.
2. Keep PR #141 Draft; exact-head CI for 2d6e891 passed, but do not merge merely to call the documentation work done.
3. Design and test the minimal RSS diagnostic separately. Do not ask the user to redeploy until a production PR is merged and the exact target SHA is stated.
