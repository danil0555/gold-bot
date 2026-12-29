# Mini App selected-symbol trade WebSocket design — 2026-12-29

## Status
Implemented in stacked Draft PR #352: https://github.com/danil0555/gold-bot/pull/352, branch `feature/miniapp-trade-ws-20261229`, based on the REST Flow branch for Draft PR #351.

- Tested code head: `5910e05bbaafab4c5f83d67a14dc0ca1ed2dafdb`.
- Exact-head Mini App prototype validation #52420656973: SUCCESS on `5910e05bbaafab4c5f83d67a14dc0ca1ed2dafdb`, including Chromium and mobile WebKit browser suites, syntax, static asset checks, read-only proxy smoke, API/security checks and isolated preview/shutdown validation.
- Exact-head live public BingX WebSocket smoke #52420657025: SUCCESS from a GitHub Actions runner; subscribed to `BTC-USDT@trade`, received the matching acknowledgement and a valid public trade. No credentials or orders were used.
- The live smoke observed no server Ping in its short post-trade window (`pongCount=0)); compressed Ping/Pong handling is covered by the deterministic browser fixture.
- Browser tests use a mocked WebSocket route. Reconnect state handling is exercised by a deterministic simulated close callback after a malformed GZIP frame; a real network-drop/reconnect cycle is not yet verified.
- A live WebSocket handshake inside the published Telegram iOS WebView remains unverified because Pages has not been published. The REST fallback route is part of parent PR #351 and is not deployed to the production Worker.
- No Worker deployment, Pages publication, D1 mutation, secret change or production backend modification.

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

## Implemented client architecture — Draft PR #352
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

## Regression coverage and remaining live validation
Completed browser regression coverage (Chromium and mobile WebKit):
- GZIP binary frame decode; compressed Ping receives plain-text Pong.
- Exact subscription channel and acknowledgement validation.
- Multiple trades in one frame are all processed.
- Large string trade ID (greater than 2^53) is preserved exactly.
- `m=true` / `m=false` aggressor mapping.
- Duplicate `t` does not double count; malformed GZIP frame triggers REST fallback and reconnect-state handling.
- Delayed prior-symbol frame cannot overwrite the selected symbol after a switch.
- Flow tab / document visibility / offline lifecycle stops the client and prevents reconnect while hidden.
- WS estimate is visibly marked approximate and is never combined with REST `quoteQty`.

Live protocol check:
- Separate GitHub Actions smoke connects to the actual public BingX endpoint, verifies the matching subscription acknowledgement and receives at least one valid BTC trade. The live smoke is not a browser-origin or Telegram WebView test.
- No Ping was observed in the live smoke's short post-trade window; the Ping/Pong path is verified by the browser fixture.

Remaining before release:
- Verify a live browser-origin WebSocket connection and a real network-drop/reconnect inside Telegram iOS WebView after an explicitly approved preview.
- Exercise the unsupported-`DecompressionStream` path explicitly; code falls back to REST, but this path is not a completed browser regression in this checkpoint.

## Acceptance and release boundary
- One active public market socket at most; no private/account API and no trading endpoints.
- REST fallback remains usable when WebSocket is blocked or unsupported.
- No claim of complete CVD, complete market coverage or predictive edge.
- No new dependency unless WebKit compatibility requires a pinned vendored decompressor.
- Implementation is in stacked Draft PR #352, based on the REST Flow branch for PR #351. Keep both Draft/unmerged until reviewed; the parent REST Worker route must be approved and deployed before the REST fallback is available in production.
- No merge, Worker deployment, Pages publication, D1 mutation or secret change without separate approval.
