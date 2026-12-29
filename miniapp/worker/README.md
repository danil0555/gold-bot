# Read-only market proxy (Cloudflare Worker)

The Worker `gold-bot-miniapp-market-proxy` is deployed at:

`https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev`

Last recorded deployment in the repository history: version `e05dd88c-3a9f-424f-87f1-c1331b583e8f` (GitHub Actions run #50553546521, attempt 2). This is a historical deployment record, not proof that this is the currently active Cloudflare version; the live version has not been re-queried in this review.

## Security / behavior
- Public BingX market data only. No BingX credentials, Telegram bot token, account endpoints, or order endpoints.
- Strict single-origin CORS allowlist via `APP_ORIGIN=https://danil0555.github.io`; requests without the exact Origin are rejected.
- Only the bot's exact 14-symbol watchlist is accepted.
- Normalizes symbol lists before caching; edge cache TTL is 10 seconds.
- Upstream timeout is 8 seconds; upstream failures return sanitized 502 responses.
- BingX business code `100410` and HTTP `418/429` trigger a 30-second per-request edge-cache cooldown (`503` + `Retry-After`). During cooldown, the Worker does not repeatedly call BingX and never serves stale market data as current.
- Depth snapshots require the BingX exchange event timestamp (`data.T`). Missing/invalid timestamps return 502; the Worker never substitutes its own clock for missing exchange time.
- No arbitrary URL proxying and no user-controlled upstream host.
- This is not a user-authentication endpoint and must not be used for personal bot data or signals.

## Verification status
- Worker source syntax and unit tests passed in the deployment workflow.
- Wrangler reported successful upload and deployment.
- A live end-to-end request from a browser with the Pages Origin has not yet been verified. GitHub runner egress to BingX previously returned HTTP 403; Cloudflare Worker egress must be confirmed separately.
- The frontend API URL is configured to this Worker in `miniapp/index.html`; Pages publication and browser CORS/live-data checks remain pending.

## Deployment automation
- Manual-only GitHub Actions workflow: `.github/workflows/miniapp-worker-deploy.yml`.
- It requires explicit `confirm_worker_deploy` and runs only from `research/telegram-mini-app`.
- Repository secrets are `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; values are never printed or committed.


## Latest live verification (2026-12-20)
GitHub Actions run #50554338101 successfully called the deployed Worker using the exact Pages Origin. It received all 14 approved symbols, validated positive finite last prices and finite 24h change values, and confirmed the Access-Control-Allow-Origin response. Log: Live proxy OK: 14 symbols; source=BingX public USDⓢ-M ticker.

This confirms the deployed Worker can retrieve current public BingX ticker data from the CI runner and return it with the configured CORS origin. Telegram WebView/browser rendering and BotFather menu-button configuration remain separate, not-yet-verified steps.


## Public recent-trades feed — 2026-12-29
- Added a GET-only, allowlisted `/api/v1/trades?symbol=BTC-USDT&limit=100` route for the Mini App's read-only market-flow panel.
- Upstream: `GET /openApi/swap/v2/quote/trades`; no API key or signature. Current response schema uses `fillId`, `price`, `qty`, `quoteQty`, `time`, and `isBuyerMaker`. The Worker deliberately does not rely on the older `id` / `buyerMaker` field names.
- `isBuyerMaker=true` means the buyer is maker and seller is taker (aggressor); `false` means buyer is taker. The API response is normalized to `aggressor_side=SELL|BUY`.
- Cache TTL remains 10 seconds. Requested limit is bounded to 50/100/250/500, but the upstream may ignore the requested count; the UI describes this as a recent returned-record window, not a complete trade history or full-market CVD.
- UI freshness gate: latest exchange trade must be no more than 60 seconds old. Missing, malformed, or stale data is shown as unavailable; no synthetic values are substituted.
- Regression tests cover schema, aggressor-side mapping, invalid rows, symbol/limit allowlists, and cache reuse. No WebSocket collector, persistent tape, trade execution, or order endpoint is added.
- Reference: [BingX-API official swap market API reference](https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md).
- Integration status: the new route exists only on Draft PR #351's feature branch. The currently deployed Worker and published Pages do not yet include this endpoint; successful branch CI is not evidence that the live endpoint is available.


## 2026-12-22 execution-readiness integration
- The Mini App Control tab consumes the depth snapshot timestamp to show FRESH / DEGRADED / UNRELIABLE status.
- Worker PR #242 added fail-closed timestamp validation and a regression test; merged as `ed453fcbc1c0f59299952e03c04cc093be59ffad`.
- PR #242 prototype validation and Worker/API tests passed. Deployment is still separate from merge and requires the guarded Cloudflare workflow.


## Rate-limit protection update — 2026-12-22
- PR #243 merged as `92fcf6c68564c1bd8937fa6cbce412632b0bcbcd`.
- Worker tests cover BingX `100410`, HTTP `429`, cooldown caching, and no repeated upstream calls. Both Mini App and Worker/API PR validations passed.
- Redeploy the read-only Worker and publish the frontend after this merge using the existing approved workflow marker.


## Public market-data research boundary — 2026-12-28
The current BingX public USDT-M WebSocket reference documents trade records with string trade ID `t`, trade timestamp `T`, price `p`, quantity `q`, and buyer-maker flag `m`; it also documents stream-native `@incrDepth` initialization/recovery using an `action=all` snapshot and consecutive `lastUpdateId` values. These streams are **not consumed by this Worker**. The Worker remains a REST read-only market proxy. Do not infer live Delta/CVD or a synchronized local order book from its ticker, REST depth, or OHLCV responses. Any future stream collector must be separately designed, empirically audited, and tested for GZIP/Ping-Pong, duplicates, gaps, reconnect invalidation, and timestamp semantics before its outputs can affect signals.

Reference reviewed: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md (checked 2026-12-28).
