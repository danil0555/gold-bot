# Mini App selected-symbol public trade WebSocket — implementation checkpoint
Date: 2026-12-29

## Scope and safety boundary
This checkpoint continues the main Telegram Mini App Trading Terminal work. It is separate from the GOLD SCALPER shadow/research product and does not modify the main Telegram bot runtime.

The feature is read-only public market data:
- No private/account API, API keys, order placement or trade execution.
- No changes to `main.py`, production DB/schema, FadeHost runtime, Strategy A/B, risk parameters or real-trading controls.
- No Cloudflare Worker deployment, GitHub Pages publication, secret changes or production release.

## Branch and pull requests
- Parent REST Flow PR #351: https://github.com/danil0555/gold-bot/pull/351, branch `feature/miniapp-trade-flow-20261229`, still Draft/unmerged.
- Child WebSocket PR #352: https://github.com/danil0555/gold-bot/pull/352, branch `feature/miniapp-trade-ws-20261229`, base is the parent PR branch, still Draft/unmerged.
- Initial tested application head: `5910e05bbaafab4c5f83d67a14dc0ca1ed2dafdb`.
- Follow-up transport regression head: `c27f5ae3703f2e401204f8fe74f1016e664c6c46`.
- PR #352 is stacked: review the REST parent before merging the WebSocket child.

## Implementation
1. `miniapp/trade-ws.js`
   - Connects to the public BingX USDT-M endpoint `wss://open-api-swap.bingx.com/swap-market`.
   - Subscribes to one selected `{SYMBOL}@trade` topic.
   - Decompresses GZIP binary frames with native browser `DecompressionStream`; handles compressed Ping and replies with plain-text Pong.
   - Validates the matching subscription acknowledgement and trade fields.
   - Preserves trade IDs as exact strings; deduplicates by symbol + ID.
   - Processes every trade in a frame, uses a bounded rolling trade window and bounded ID set, and reconnects with exponential backoff plus jitter.
   - Resets the current-connection window on reconnect and invalidates stale socket epochs.
2. `miniapp/app.js`
   - Starts the stream only for the selected symbol while Flow tab, document visibility and online state permit it.
   - Stops the client on tab exit, page hide, offline or symbol change.
   - Keeps the REST snapshot as fallback when WS is unavailable, stale or reconnecting.
   - Replaces REST rows with the current WS window only after valid WS trades arrive.
   - Uses exact REST `quoteQty`; WebSocket quote turnover is estimated as `price × quantity` and marked with `≈`. Sources are never silently combined.
3. `miniapp/index.html`
   - Loads `trade-ws.js` before `app.js` and documents the estimate/coverage boundary.
4. `miniapp/browser-smoke.mjs`
   - Exercises compressed frames, subscription ack, Ping/Pong, multi-trade frames, large string IDs, dedupe, symbol-switch race, malformed-frame REST fallback/reconnect state and hidden-state shutdown.
5. `miniapp/trade-ws-live-smoke.mjs` and `.github/workflows/miniapp-public-ws-smoke.yml`
   - Perform a credential-free live connection to the public BingX endpoint from GitHub Actions; no orders or private endpoints.
6. Static asset workflows and validation now include `trade-ws.js`; the static artifact input is checked without publishing.

## Validation evidence
- Mini App prototype validation run #52420656973 — SUCCESS on exact head `5910e05bbaafab4c5f83d67a14dc0ca1ed2dafdb`.
  - GOLD SCALPER Chromium and mobile WebKit browser smoke — PASS.
  - Mini App Chromium and mobile WebKit browser smoke — PASS.
  - Frontend and Worker JavaScript syntax — PASS.
  - Static Mini App artifact inputs without publishing — PASS.
  - Existing deployed read-only market proxy live smoke — PASS.
  - Static assets, API contract and security boundaries — PASS.
  - Isolated Render preview build and API shutdown check — PASS.
- Follow-up browser validation run #52462982359 — SUCCESS on `c27f5ae3703f2e401204f8fe74f1016e664c6c46`.
  - GOLD SCALPER Chromium/mobile WebKit and Mini App Chromium/mobile WebKit — PASS.
  - Frontend/Worker syntax, static artifact input checks, live existing read-only market proxy, API/security boundaries, and isolated Render preview build/shutdown — PASS.
  - New regression explicitly closes the mocked server-side WebSocket with code 1011, requires a new connection and matching subscription acknowledgement, then verifies a fresh trade window. This is stronger than the earlier malformed-frame-only reconnect simulation, but is still a controlled browser transport test, not a real iPhone network interruption.
- Live public BingX WebSocket smoke run #52420657025 — SUCCESS on the same exact head.
  - Endpoint: `wss://open-api-swap.bingx.com/swap-market`.
  - Channel: `BTC-USDT@trade`.
  - Matching subscription acknowledgement received and one valid public BTC trade received.
  - No API credentials, private account data or orders.
  - No server Ping was observed in the short post-trade window (`pongCount=0)); the browser fixture verifies compressed Ping/plain-text Pong behavior.

## Limitations and honest interpretation
- The browser suite uses a Playwright mocked WebSocket route. It validates browser GZIP parsing and UI behavior in Chromium/mobile WebKit but does not prove the real BingX handshake from a Telegram WebView origin.
- The browser suite now explicitly simulates a server-initiated WebSocket close (code 1011), verifies a new connection, subscription acknowledgement and fresh trade window. A real network-drop/reconnect cycle on a physical iPhone/Telegram WebView is still not verified.
- The live WebSocket smoke is from a GitHub Actions runner, not the Telegram iOS WebView.
- The unsupported-`DecompressionStream` fallback is implemented as REST fallback but is not explicitly covered by a dedicated browser regression in this checkpoint.
- The REST `/api/v1/trades` fallback route belongs to parent PR #351 and is not deployed to the production Worker.
- No full CVD, complete market coverage, sequence completeness or predictive edge is claimed.

## Next steps
1. Keep PR #351 and PR #352 Draft/unmerged. The follow-up transport regression run #52462982359 passed on code head `c27f5ae3703f2e401204f8fe74f1016e664c6c46`; documentation updates still require their own exact-head checks.
2. Review the parent REST Flow PR #351 before considering the child WebSocket PR #352.
3. Before any release, obtain separate approval for a preview and verify live WebSocket + REST fallback inside Telegram iOS WebView, including a real network-drop/reconnect.
4. Continue the Mini App roadmap with public OI/funding/basis endpoint research, then the non-operational Strategy workspace and authenticated read-only Journal design. Do not publish Pages or deploy the Worker without separate approval.
