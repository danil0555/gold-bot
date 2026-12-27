# Planned task — finish multi-market Mini App integration (2026-12-27)

## Priority

Complete integration in the existing Mini App before collecting any additional market data.

## Current implementation

PR #347: https://github.com/danil0555/gold-bot/pull/347  
Branch: `feature/gold-multiasset-miniapp-ui-20261227`  
Base: `research/telegram-mini-app`  
Cloudflare Production branch remains `feature/gold-scalper-module`; do not commit to it or deploy without explicit approval.

GOLD / SOL / SUI / ETH selector is implemented. GOLD-specific contract verification, forecast history, Telegram alerts, model-bias panel and virtual ledger remain isolated. Crypto uses existing public read-only klines and depth routes; GOLD forecasts are not transferred. A shared past-only M1 event detector now feeds a separate observation panel for both LONG and SHORT movement events. It only uses closed candles and the latest contiguous segment; missing bars are not filled and volume is diagnostic, not a filter.

## Current validated state\n\n- Exact code head: `68c76e34b0381d54c8f9e63ff74310261a29256f`.\n- Prototype validation #52082592155 and duplicate #52082587689: SUCCESS (Chromium + mobile WebKit, rapid-switch race, event stream, root browser smoke).\n- API validation #52082592061: SUCCESS, including synthetic LONG/SHORT detector tests.\n- GOLD shadow collector validation #52082592086: SUCCESS.\n- Static artifact build #52082592115: SUCCESS; detector module included, publish skipped.\n\n## Next steps

1. Exact-head validation is green on `5599a3078b4895b71dbd231fc2863e238470e383`: prototype (Chromium + WebKit), API and static artifact build all passed. Keep the final checks green as the branch evolves.
2. Keep the dedicated Chromium + mobile WebKit browser smoke green, including delayed SOL → SUI response race, both LONG/SHORT event families, and event panel placement inside the Market tab. Request-generation guards protect contract, candles, depth and quote responses.
3. Keep the existing 90-day M1 archive and two forward-capture sessions as the current evidence. Do not trigger new capture sessions.
4. Investigate the Cloudflare preview failure separately. The Worker has a production D1 binding and an empty `[previews]` block; do not make a preview use production D1. The dashboard check says `Not deployed`; actual root cause remains unconfirmed.
4. After validation, ask the user for explicit approval before merge or Pages publication. Never deploy the Worker, change D1, or touch Production as part of this task.

## Current validated state\n\n- Exact head: `5599a3078b4895b71dbd231fc2863e238470e383`.\n- Prototype validation #52081277796 and duplicate #52081285193: SUCCESS.\n- API validation #52081285160: SUCCESS.\n- Static artifact build #52081285130: SUCCESS; publish skipped, no deployment.\n\n## Acceptance\n\n- M1 event panel shows only closed-candle, past-only movement observations; it does not claim win probability, executable fills or PnL.\n- LONG and SHORT observations remain independent; missing M1 intervals are never synthesized and zero volume does not suppress price events.

- Chromium and mobile WebKit market-switch tests pass.
- Existing Worker tests and static integration contract test pass.
- GOLD behavior remains unchanged when GOLD is selected.
- Crypto displays only public market observations and descriptive analysis, not a purported probability, signal, fill or PnL.
- No production deployment or market-data collection is triggered.
