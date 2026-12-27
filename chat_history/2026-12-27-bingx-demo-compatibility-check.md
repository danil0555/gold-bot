# GOLD SCALPER — manual demo market compatibility and continuity checkpoint (2026-12-27)

## Product contract

Mini App remains read-only signal assistance. The user manually decides and places/manages all trades in BingX. No exchange order API, private account keys, automated position management or account integration is permitted. Forecast outcomes are distinct from the user's own demo PnL.

## New BingX documentation findings

- BingX's official Demo Trading guide describes VST demo funds and USDⓈ-M Perpetual demo trading. It does not explicitly state that every TradFi/Commodity Perpetual contract is available in demo mode.
- BingX has a dedicated TradFi perpetual market page for the exact internal symbol `NCCOGOLD2USD-USDT`: https://bingx.com/en/tradfi/perpetual/NCCOGOLD2USD-USDT . This confirms the public market page exists, not that demo orders are accepted.
- BingX's Commodity Perpetual guide (updated 2026-05-29) describes Gold, Silver, Brent, WTI and Natural Gas as USDT-margined Commodity Perpetual Futures, and says availability rolls out gradually by region. It lists restricted regions including UAE, Czech Republic, Indonesia, UK, Canada, USA, Hong Kong, Singapore, Cuba, North Korea, Middle East, Taiwan and Austria. Germany is not in that listed set, but actual account/product access must be checked in the user's own app; regional terms and restrictions can change.
- BingX TradFi Trading Guide (updated 2026-04-01) explains manual trading in the app, including choosing a TradFi commodity market and placing Long/Short orders. It does not establish that the specific Gold contract is exposed to VST demo mode.
- BingX's available copy-trading list (updated 2026-12-26) includes `NCCOGOLD2USD/USDT`; this only proves copy-trading pair listing and must not be used as evidence of demo-mode availability.
- Therefore: manual live-market product availability is supported by official documentation; exact demo-mode availability of this TradFi symbol remains unverified. Do not claim demo readiness until verified in the user's Demo Trading interface.

## Links

- Official BingX Demo Trading guide: https://bingx.com/ru/learn/article/how-to-use-demo-trading-on-bingx
- Exact TradFi Gold market page: https://bingx.com/en/tradfi/perpetual/NCCOGOLD2USD-USDT
- Official Commodity Perpetual guide: https://bingxservice.zendesk.com/hc/en-001/articles/14044674770447-Commodity-Perpetual-Supports-Commodity-Trading-Pairs-Like-Gold-and-Silver-Access-Popular-Global-Markets-All-in-One-Place
- Official TradFi app guide: https://bingx.com/en/support/articles/15673454829455/

## Repository / audit checkpoint

- Added manual-trading contract clarification document: `chat_history/2026-12-27-manual-trading-contract-clarification.md`.
- Updated `chat_history/INDEX.md` accordingly.
- Added a harmless comment to the read-only D1 audit workflow, commit `4f597c732c7ea14880df6e5e031b070f12a61ef2`, in an attempt to trigger a fresh push-based audit. The GitHub connector did not return a workflow run for that commit at checkpoint time. Therefore no new D1 audit result is claimed and no new collector uptime is asserted.
- The last confirmed D1 audit remains run #52096552711 (27/27 success; only two successful cycles after the collector deployment at that time). This is insufficient to establish sustained uptime or signal quality.
- The public Worker endpoints were not accessible through the available web reader in this checkpoint; no inference is made from that failure.
- No Pages publish, Worker deployment, D1 migration, new data capture, Paper Engine activation, Telegram opt-in, or trading action was performed.

## Next safe steps

1. Obtain a genuine read-only D1 continuity audit through GitHub Actions / Cloudflare once the workflow run is observable. Inspect latest successful/failed collection timestamps, capture provenance, quote age, M1/M5 continuity, forecast counts and outcomes.
2. Keep the collector read-only and Paper Engine disabled.
3. For the user's BingX app, the one necessary manual compatibility check is whether the exact `NCCOGOLD2USD/USDT` Gold TradFi contract is selectable while the account is visibly in Demo Trading / VST mode. Do not place an order to test compatibility unless the user chooses to do so; merely verify that the symbol and demo label are present.
4. Only after both signal display quality and demo-symbol availability are confirmed should we call the app ready for limited manual demo evaluation.
