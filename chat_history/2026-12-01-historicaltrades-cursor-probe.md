# Bounded historicalTrades cursor probe — 2026-12-01

## Repository checkpoint
- PR #105 documentation archive merged as `fd70e76b1eefe76f776212dd8eccfcc620913915`; exact-head CI run `46600743985` passed.
- PR #106 merged as `7f4f9547d583ff8f48ea944ffcbee9a44ef77f12`.
- PR #106 exact-head Python validation run `46615919662` (run #844) passed on head `2867f356d9d3b0642218416e50a80064eb7208d2`; compile/import, existing deterministic groups and new probe tests passed. Optional research/backtest jobs were skipped by branch filters.
- Current `main.py` blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`; PR #106 did not change it.

## PR #106 contents
- `scripts/bingx_historical_trades_cursor_probe.py`: short public Swap WS `@trade` capture followed by at most three public REST `historicalTrades` requests for one symbol.
- REST request spacing is 1.1 seconds; REST limit is 10; WS capture is bounded to 5–30 seconds; IDs are preserved as strings.
- Reports observed REST ID ordering, exact WS/REST ID overlap, whether the supplied WS `fromId` is returned, and whether a REST-provided cursor appears in the response.
- `tests/test_bingx_historical_trades_cursor_probe.py`: offline tests for response parsing, large string IDs, ordering classification and GZIP WS payload decoding.
- `.github/workflows/bingx-historical-trades-cursor-probe.yml`: manual `workflow_dispatch` workflow with no secrets and a 7-day JSON artifact.
- An initial CI attempt caught a syntax error in the HTTP header block; corrected before final exact-head run #844. The passing run is the only validation to rely on.

## API contract and limits
- Official REST reference lists `/openApi/swap/v1/market/historicalTrades`, requires current millisecond `timestamp`, documents `fromId` as a starting trade ID, `id` as a string, maximum limit 100 and rate limit 1 request/second/IP.
- Official WS reference documents Swap `{symbol}@trade`, `t` as a string trade ID and `T` as event timestamp in milliseconds.
- Official docs do not guarantee that WS `t` and REST `id` share a namespace. A matching value is only an observed match; no match is inconclusive. A single sample does not establish retention, ordering guarantees or reconnect completeness.
- Sources: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md

## Next steps
1. Manually run GitHub Actions workflow `Bounded BingX historicalTrades cursor probe` using default BTC-USDT and 12 seconds.
2. Inspect the JSON artifact. Do not infer different ID namespaces solely from a no-match result.
3. Use the PR #104 helper against a bounded WS/REST closed-1m overlap; compare provider `@kline_1m` to REST if a low-load capture is available.
4. Keep WS diagnostic-only and Strategy B REST-authoritative. No reconnect backfill implementation from this experiment alone.

## Safety
- Public endpoints only; no API keys, private account endpoints, production DB, Telegram messages, real orders, strategy changes or deployment.
- No FadeHost redeploy/restart. Last known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`, not re-verified.
