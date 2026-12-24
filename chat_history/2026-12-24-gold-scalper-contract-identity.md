# GOLD SCALPER — contract identity and risk-rule reconciliation (2026-12-24)


### GOLD(XAU) product identity and Commodity Perpetual rule reconciliation — 2026-12-24

Official-source cross-check strengthened the identity chain for the research contract:
- BingX's 2026-01-13 maintenance-margin notice explicitly names `NCCOGOLD2USDUSDT` (without the API separator hyphen) and states that an adjustment applies to newly opened positions while existing positions retain their prior rate.
- BingX's 2026-02-09 TradFi rename notice says the displayed underlying name `GOLD` becomes `GOLD(XAU)` effective 2026-02-10 and explicitly says this is a display-name change only, not a trading change.
- The current official trading page is `/en/tradfi/perpetual/GOLD(XAU)-USDT`; the independently captured public contracts endpoint reports API symbol `NCCOGOLD2USD-USDT`, asset `NCCOGOLD2USD`, contract_id `101773`.

Assessment: the alias chain from the exact maintenance-notice symbol to the renamed GOLD(XAU) display name and the API symbol is HIGH-CONFIDENCE. However, the public trading page does not expose contract_id 101773 in its fetched content, and the rename notice does not print the API symbol. Keep the final page-to-contract_id join labelled NOT_DIRECTLY_CROSS_LINKED until a public response or official source contains both identifiers together. Do not describe the mapping as fully proven at the contract-ID level.

The official Commodity Perpetual article applies to the commodity product family and states: no opening/closing or new/modified orders during non-trading sessions (cancellations allowed); funding may continue during closure; the MMR increases by 2.5% relative (example 1.000% to 1.025%) in the five minutes before close and affects existing positions; dynamic maximum leverage for new positions may also change before close. It says the GOLD/SILVER first-five-minute 20x TP cap was removed effective 2026-01-16. Apply these as required product-family replay rules only after the remaining historical session/effective-parameter evidence is obtained. The ×1.025 uplift is multiplicative, not +2.5 percentage points.

Funding documentation conflict: the Commodity Perpetual FAQ describes the generic positive/negative payer convention, while BingX's Fee Schedule section 1.3.4 states that long/short funding values may differ for non-Crypto markets including commodities. Since this contract is identified as nonCryptoCommodity, retain BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS until a contract-specific GOLD settlement rule or authoritative realized settlement records resolve the conflict. Do not infer cashflows from the generic sign statement alone.

No numerical GOLD maintenance-margin tier table or maintenance-amount schedule was recovered. The authenticated `maintMarginRatio` endpoint remains uncalled; no credentials were used. Current/forward tradingSchedule is not a historical session archive. Liquidation remains NOT_SIMULATED.

Sources:
- https://bingxservice.zendesk.com/hc/fa/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingx.com/ru/support/articles/15132815911951
- https://bingx.com/en/tradfi/perpetual/GOLD(XAU)-USDT
- https://bingx.com/en/support/articles/14044674770447
- https://bingx.com/en/support/articles/360027240173


### GOLD(XAU) 24/7 schedule qualification — 2026-12-24 follow-up

The updated BingX TradFi FAQ (displayed as updated 2026-08-03; article note says updated 2026-04-01) explicitly lists GOLD (XAU) among instruments enabled for 24/7 trading, while warning that temporary suspensions can still occur due to unstable market data sources or holidays. It directs users to Info → Trading hours for the latest schedule. This is stronger and more product-specific than generic commodity-futures descriptions of weekly market hours. Do not assign a routine weekly closure to GOLD(XAU) by analogy with other commodities; model it as 24/7 with possible exceptional, time-bounded suspensions unless a historical schedule proves otherwise.

The same FAQ describes TradFi funding as settled every 4–8 hours and gives the usual positive-long-pays / negative-short-pays convention. However, the separate Fee Schedule non-crypto section says long/short funding values may differ for commodities. Preserve this source conflict: the generic FAQ does not by itself establish the actual historical LONG/SHORT cashflow for this exact contract. Use observed settled event timestamps; do not hardcode a cadence or infer amounts/direction until GOLD-specific terms or realized settlement records resolve the discrepancy.

The FAQ also describes time-dependent restrictions near weekly market boundaries and event-driven leverage reductions for new positions. Because GOLD(XAU) is listed as 24/7, do not assume those weekly close windows occur for this product. They may matter only during an actual exceptional suspension/market-close event if BingX applies the commodity rule there; historical trigger timestamps and contract-specific applicability are not yet available. The five-minute pre-close ×1.025 MMR rule remains a conditional rule, not a continuously active uplift.

Source: https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs
