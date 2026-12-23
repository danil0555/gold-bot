# GOLD SCALPER — chart stability and 4H release checkpoint

Date: 2026-12-24 (UTC+3)

## User request and scope
- User reported intermittent candle disappearance when switching chart timeframes (15m / 5m / 1m) and requested a 4-hour chart.
- User explicitly approved deployment of the isolated read-only market Worker so GOLD 4H could work on the published Mini App.
- Approval is limited to the public read-only market-data proxy. No real orders, private exchange account API, D1 migration, paper ledger activation, FadeHost or main-branch changes are authorized by this release.

## Changes already present on research/telegram-mini-app
- `miniapp/gold/gold.js`: monotonically increasing request IDs and selected-interval checks prevent stale/out-of-order candle responses from overwriting the currently selected chart; last successful candles remain visible on transient fetch errors; chart metadata identifies the last displayed interval and pending interval.
- `miniapp/gold/index.html`: adds the 4H selector and cache-bust version `gold-scalper-3`.
- `miniapp/worker/src/index.js`: GOLD read-only kline allowlist includes `4h`; request remains fixed to the configured GOLD contract and validates interval/limit.
- `miniapp/browser-smoke.mjs`: adds timeframe-switch sequence coverage (15m → 5m → 4h → 1m).
- Relevant implementation commits: `e1e606f0c8ce80bd54b11698f95ffc08480eea93`, `4934e3e2ff11757b17265393b56117dac6c3cc37`, `61abbb5fe446bbdd3ec3171915050ed300e8297a`, `1280f80736910fa07db129448548c44e884c3f79`.
- Pre-release journal/index commits: `55baae2331cc23c86b29319882b12ef6bbd9ef25`, `a2d9d74c841a8431defd83700c33ab56f9481b90`.

## Verified Actions
- Mini App prototype validation #51441362957: SUCCESS on SHA `1280f80736910fa07db129448548c44e884c3f79`. Chromium, mobile WebKit, JS syntax, live read-only proxy smoke and static/security checks all passed.
- Read-only Worker manual deployment #51443911511: SUCCESS on branch `research/telegram-mini-app`, SHA `a2d9d74c841a8431defd83700c33ab56f9481b90`. Source validation, Worker tests, Cloudflare credential presence checks and Wrangler deploy all passed.
- Static Pages build #51441414867: build SUCCESS, live configured GOLD contract and fresh M1 checks SUCCESS, static artifact uploaded. Its `publish` job was SKIPPED because the exact commit marker `[publish-approved-gold-preview]` was absent.
- Worker source confirms `GOLD_INTERVALS = ["1m","3m","5m","15m","4h"]`. The current runtime Worker deployment succeeded. Direct external HTTP verification of the specific GOLD 4H endpoint could not be completed from this agent environment (DNS/network resolution unavailable); do not claim a successful 4H candle response until checked from the published app or another network.
- The user had previously authorized static-only preview publication after successful validation. This checkpoint commit uses the workflow's required `[publish-approved-gold-preview]` marker to complete that already-authorized static-only publication. The workflow re-runs its live GOLD contract and fresh M1 checks before publishing.

## Deployment boundaries
- Only the read-only market Worker is deployed.
- No D1 migration, D1 writes, paper-ledger deployment, collector deployment, private BingX account API, real orders, main, FadeHost or production bot changes.
- Forecast stream remains browser-side and 1m-driven; chart display timeframe does not change forecast cadence or model timeframe.

## Resume point
1. Confirm the marker-triggered static Pages workflow build and publish jobs both finish SUCCESS.
2. Check the published `https://danil0555.github.io/gold-bot/gold/` page on mobile; select 4H and confirm candles render.
3. If 4H fails, inspect the browser network response and Worker logs before changing code. Do not infer success solely from the Wrangler deployment job.
4. Keep all trading execution disabled; no D1 migration or virtual-ledger activation without separate explicit approval.


## Follow-up — static Pages publication
- Marker-triggered static-only Pages workflow #51444270878 completed SUCCESS on commit `969d4cf14881e95e1184a9e18c9bd7a7a57fe239`. The live GOLD contract/fresh M1 preflight, static build, artifact upload and `actions/deploy-pages` step all passed. The published URL is `https://danil0555.github.io/gold-bot/gold/`.
- Index correction commit: `4c22929fb70850735c9432454fb73ba726e351f1`.
- Direct external HTTP validation of the 4H candle payload remains outstanding; deployment success alone is not proof of a successful 4H response in the user's browser.
