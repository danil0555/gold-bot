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

## Live bounded probe result — run 46620755687
- Manually dispatched on `main` SHA `5999f421297c61316df0b38534a0958977d0859f`; completed successfully. Artifact ID `15473081453`, retained until 2026-12-08.
- Exact ZIP independently inspected. BTC-USDT; 12.0-second WS capture; 59 WS trades; 1,000 IDs in each REST response; exactly 3 REST requests.
- All 59 WS `t` values appeared in the first REST `id` page (59/59). REST latest-page order was `mixed`.
- WS cursor `771208080` was found in the REST response requested with `fromId=771208080`, at index 989 of 1,000. `ws_cursor_exact_id_returned=true` matches the serialized `rest_from_ws_cursor_ids` list.
- First REST cursor `771207084` was not found in the later response requested with that cursor; `first_rest_cursor_inclusive_observed=false` also matches the serialized list. The response windows differ because the market continued moving between requests.
- Offline invariant checks all passed: both cursor flags match exact membership in their corresponding arrays; all 59 WS IDs are included in the initial REST page; REST request count is within the 3-request cap.
- Correction: a prior assistant-side inspection incorrectly reported that the WS cursor was absent from the returned array. The original ZIP is internally consistent; no probe-code bug was found and no code fix is warranted.

## Next steps
1. Keep WS diagnostic-only and Strategy B REST-authoritative; do not implement reconnect backfill from this single sample.
2. If useful, repeat a bounded probe in another time window/symbol to test reproducibility of namespace and cursor behavior.
3. Use the PR #104 helper against a bounded WS/REST closed-1m overlap; compare provider `@kline_1m` to REST if a low-load capture is available.

## Safety
- Public endpoints only; no API keys, private account endpoints, production DB, Telegram messages, real orders, strategy changes or deployment.
- No FadeHost redeploy/restart. Last known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`, not re-verified.


## Archive follow-up
- PR #109 merged as `87fd18db4eaa4290788fc49703049d8d1e18da18`; exact-head Python validation run `46630869248` (run #847) passed. Documentation-only; production code unchanged.
