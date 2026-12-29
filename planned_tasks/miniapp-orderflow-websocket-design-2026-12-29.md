# Mini App selected-symbol trade WebSocket design — 2026-12-29

## Status
Research/design only. No WebSocket client or live stream is implemented by this note. The REST recent-trades route in Draft PR #351 remains the current feature and fallback. No Worker deployment or Pages publication.

## Official protocol verified
Sources:
- BingX-API official USDT-M swap WebSocket skill: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/SKILL.md
- BingX-API official swap WebSocket API reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- Shared connection/GZIP/Ping-Pong rules: https://github.com/BingX-API/api-ai-skills/blob/main/skills/references/websocket.md
- BingX WebSocket FAQ: https://bingx.com/en/support/articles/18616973128975

Verified contract:
- Public USDT-M market endpoint: `wss://open-api-swap.bingx.com/swap-market`; no API key, signature or account Listen Key.
- One selected symbol uses `{SYMBOL}@trade`, e.g. `BTC-USDT@trade`.
- Subscribe/unsubscribe request uses a unique string `id`, `reqType` = `sub` / `unsub`, and `dataType` = channel name.
- All server messages are GZIP compressed binary frames. Set `binaryType = "arraybuffer"`, decompress before parsing, and answer decompressed `Ping` immediately with plain-text `Pong`.
- Subscription acknowledgement is identified by `code: 0` and matching `dataType`.
- A trade message has `data` as an array; process every element. Fields: `t` (string trade ID), `T` (millisecond trade timestamp), `s` (symbol), `p` (price string), `q` (quantity string), `m` (boolean buyer-is-maker).
- Preserve `t` as an exact string. Official examples use IDs larger than JavaScript's safe integer range; never pass `t` through Number/parseInt.
- Maker-side mapping: `m=true` means buyer maker and seller taker/aggressor (SELL); `m=false` means buyer taker/aggressor (BUY).
- Published limits: up to 600 connections/IP, 200 topics/connection and 300 upstream requests per 10 seconds per connection. A single selected-symbol subscription uses one topic and one subscribe request per connection.

## Proposed client architecture
1. Keep PR #351's REST endpoint as bootstrap and fallback. Do not combine REST snapshot rows with WebSocket rows until an exact cross-endpoint trade-ID equivalence is independently proven; replace the displayed window when source changes.
2. Connect only while the Flow tab is active, the document is visible, the browser is online and the selected symbol is in the existing allowlist. One connection, one topic, one selected symbol. Close on tab exit, page hide, offline or symbol change.
3. Validate the selected symbol against the fixed `marketRows` allowlist before constructing `dataType`; do not interpolate arbitrary user input.
4. Accept trade frames only after a successful acknowledgement for the active connection epoch and matching `dataType`. Ignore every frame from an older socket/epoch or prior symbol.
5. Process each element in each `data` array. Validate string `t`, matching `s`, finite positive `p` / `q`, positive millisecond `T`, boolean `m`, and a bounded event-age/future-skew window.
6. Deduplicate by the exact composite key `symbol + ":" + t` (string only). Keep a bounded rolling buffer (initial proposal: 1,000 trades) and a bounded ID set (initial proposal: 5,000 IDs); do not claim sequence completeness or gap detection because the documented trade channel does not define a contiguous sequence guarantee.
7. For WS records, quote turnover is only an estimate `p × q` because the documented trade payload has no `quoteQty`. Prefix the displayed turnover with an approximation marker and label it as estimated. REST `quoteQty` remains the more direct quote-notional field. Never mix the two silently.
8. Keep the REST snapshot visible until the first valid WS trade arrives. On first WS data, replace the REST window with the bounded current-connection WS window. On disconnect/reconnect, reset the WS window and use REST fallback until the new socket has acknowledged and produced valid trades.
9. Connection states: CONNECTING → SUBSCRIBING → LIVE; failures transition to REST_FALLBACK / RECONNECTING. Use one reconnect timer with exponential backoff plus jitter (initial 1s, cap 30s); no reconnect while hidden, inactive or offline.
10. Reply to GZIP Ping/Pong without blocking the message queue. Serialize decompression/JSON processing so asynchronous frame decompression cannot reorder events.
11. Connection liveness and market activity are separate: Ping/Pong keeps the socket alive; last-trade age controls data freshness. A connected socket with no new trades is not automatically a broken connection.
12. Prefer native `DecompressionStream("gzip")` to avoid a new CDN/runtime dependency, but gate it with feature detection and verify in Chromium plus mobile WebKit. If unsupported, remain on REST fallback; do not silently parse compressed bytes. If Telegram iOS WebView compatibility fails, evaluate a pinned vendored decompressor rather than a third-party CDN.

## Required regression tests before enabling
- GZIP binary frame decode in Chromium and mobile WebKit.
- Compressed Ping receives plain-text Pong.
- Exact subscription channel and acknowledgement validation.
- Multiple trades in one frame are all processed.
- Large string trade ID (greater than 2^53) is preserved exactly.
- `m=true` / `m=false` aggressor mapping.
- Duplicate `t` does not double count; malformed/unknown fields are rejected.
- Delayed prior-symbol frame cannot overwrite the selected symbol after a switch.
- Disconnect, reconnect backoff, acknowledgement timeout and connection-epoch invalidation.
- Hidden tab / inactive Flow tab closes the socket and does not reconnect.
- Unsupported GZIP decompression or WebSocket failure falls back to REST without fabricated values.
- WS estimate is visibly marked approximate and is never combined with REST `quoteQty` without an explicit conversion rule.

## Acceptance and release boundary
- One active public market socket at most; no private/account API and no trading endpoints.
- REST fallback remains usable when WebSocket is blocked or unsupported.
- No claim of complete CVD, complete market coverage or predictive edge.
- No new dependency unless WebKit compatibility requires a pinned vendored decompressor.
- Implement on a separate stacked feature branch / Draft PR after PR #351's REST slice is reviewed. No merge, Worker deploy, Pages publish, D1 mutation or secret change without separate approval.
