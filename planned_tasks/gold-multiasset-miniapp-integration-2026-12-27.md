# Planned task — finish multi-market Mini App integration (2026-12-27)

## Priority

Finish integrating existing research into the working Mini App before collecting any more market data.

## Current implementation

PR #347: https://github.com/danil0555/gold-bot/pull/347  
Branch: `feature/gold-multiasset-miniapp-ui-20261227`  
Base: `research/telegram-mini-app`  
Cloudflare Worker Production branch: `feature/gold-scalper-module`

GOLD / SOL / SUI / ETH selector is implemented. GOLD forecast, Telegram, model-bias and virtual-ledger panels remain GOLD-only. Crypto uses public candles and order-book snapshots only. Shared past-only detector shows compression, impulse, breakout and failed-breakout observations independently for LONG and SHORT. No crypto forecasts, trade authorization, hard filters or PnL claims.

## Exact-head validation

Code head `a334e37d1c13df7a15719d4099abe08dcc0010f6`:

- Browser + root Mini App + live read-only proxy smoke #52093730380: SUCCESS (Chromium + mobile WebKit).
- API/security #52093732213: SUCCESS.
- Static Pages artifact build #52093732312: SUCCESS; publish SKIPPED.
- GOLD shadow collector validation #52093732224: SUCCESS; no capture job run.
- Synthetic detector tests cover all four event families, both reversal directions, zero volume and M1 gaps.

## Remaining work

1. Reconcile the asynchronous Cloudflare Worker build check. It is not a successful deployment. Its Wrangler config has an empty `[previews]` block despite a production D1 binding; official Cloudflare docs require Preview-safe resource bindings. The actual build log is inaccessible, so the cause remains unconfirmed.
2. Do not bind a Preview to production D1. Creating a separate remote Preview database, applying migrations, or changing Cloudflare settings requires separate explicit approval.
3. Keep the existing 90-day M1 archive and two forward-capture sessions as the current evidence. Do not trigger new captures.
4. Ask for explicit approval before merging PR #347 into the research Mini App branch. Ask separately before Pages publication or any Worker/D1 deployment.

## Acceptance

- Chromium and mobile WebKit tests pass for GOLD → SOL → SUI → ETH → GOLD.
- Delayed response races cannot cross-contaminate market views.
- Crypto shows public observations only; all GOLD-specific forecast/Telegram/ledger panels are hidden.
- Event discovery remains broad, past-only and independent of LONG/SHORT; gaps are not synthesized and volume does not filter candidates.
- No production deployment or market-data collection is triggered.
