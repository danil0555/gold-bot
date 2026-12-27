# Multi-market GOLD SCALPER Mini App integration — 2026-12-27

## Decision

Stop expanding market-data collection. Reuse the existing 90-day M1 archive and already-deployed public BingX market proxy. Integrate SOL and SUI as observation markets, ETH as a control, and retain GOLD as the existing control.

## Implementation

- Added market selector: GOLD, SOL, SUI, ETH.
- GOLD keeps its verified `/api/v1/gold/*` contract, quote, forecast, Telegram and virtual-ledger paths.
- SOL/SUI/ETH use existing read-only `/api/v1/klines` and `/api/v1/depth` endpoints. No new Worker endpoint or collector was added.
- Crypto Bid/Ask is explicitly a public order-book snapshot, not an executable fill; snapshots older than 10 seconds are rejected.
- Crypto has no transferred GOLD forecasts. GOLD-only forecast cards, Telegram controls, model-bias card and virtual ledger are hidden while a crypto market is selected.
- Added request-generation guards for contract, candles, depth and quote fetches. Old responses from a previously selected market cannot overwrite the current selection.
- Extracted the frozen past-only M1 movement detector into a shared pure module used by both the Mini App and research collector.
- Added observation-only events for pre-breakout compression, impulse expansion, range breakout and failed-breakout reversal. It uses closed M1 bars, prior-only baselines, independent LONG/SHORT events and the latest contiguous segment. Missing minutes are never filled; volume is diagnostic only.
- Events are not forecasts, trade entries, probabilities, execution approvals or PnL. The UI does not hard-filter candidates.
- Static Pages artifact includes only the detector runtime module, not Worker/collector source or test files.

## Validation

- PR: https://github.com/danil0555/gold-bot/pull/347
- Branch: `feature/gold-multiasset-miniapp-ui-20261227`
- Exact tested code head: `a334e37d1c13df7a15719d4099abe08dcc0010f6`.
- Prototype/browser run #52093730380: SUCCESS. Chromium and mobile WebKit passed the dedicated multi-market test and the existing root Mini App smoke test; the live read-only market-proxy smoke test and static/security checks also passed.
- API/security run #52093732213: SUCCESS.
- Static artifact build run #52093732312: SUCCESS; the publication job was SKIPPED. This is not a Pages deployment.
- GOLD shadow collector validation run #52093732224: SUCCESS; no collection job was started.
- Synthetic detector tests cover compression, impulse, breakout, failed-breakout in both directions, zero-volume diagnostic handling, and fail-closed behavior on M1 gaps.
- The exact-head browser test verifies GOLD → SOL → SUI → ETH, crypto-only observations, GOLD-only panels hidden on crypto, and a delayed SOL response not overwriting the newer SUI selection.
- The separate Cloudflare Workers Builds check for this Worker is asynchronous and has repeatedly failed with status `Not deployed` on earlier commits. For head `a334e37`, the Cloudflare check later completed `failure` (build ID `fb6294d7-6d54-448d-a927-53df87d01484`); Cloudflare reports no deployment URL. The failure reason is not exposed in the GitHub check. Do not treat this as a successful Worker preview or production deployment.
- The Worker config `miniapp/gold-collector/wrangler.toml` contains a production D1 binding and an empty `[previews]` block. Cloudflare's current documentation says Preview settings do not inherit production bindings and D1 Previews must bind to a Preview-safe database. This is a concrete configuration gap, but the inaccessible build log means it is not confirmed as the build's root cause. Official docs: https://developers.cloudflare.com/workers/previews/configuration/ and https://developers.cloudflare.com/workers/previews/resources/.
- Do not point Preview at production D1, create or migrate a remote D1 database, or change Cloudflare settings without separate explicit approval.

## Safety / deployment boundary

- Cloudflare Worker Production branch confirmed by user: `feature/gold-scalper-module`.
- PR branch: `feature/gold-multiasset-miniapp-ui-20261227`; PR base: `research/telegram-mini-app`.
- PR #347 remains Draft and unmerged.
- No Pages publication, Worker deployment, D1 access/migration/write, secrets, Cron, Telegram, FadeHost, Paper Engine, real trading or production-branch changes.
- No additional market-data collection was triggered. The recurring capture automation remains disabled.

## Next step

Only after all validation is complete, request separate explicit approval to merge the Draft PR into `research/telegram-mini-app). Pages publication and Worker/D1 Preview remediation remain separate decisions. The live Mini App has not yet changed.
