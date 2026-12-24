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


### Maintenance-margin archive endpoint follow-up — 2026-12-24

Rechecked both official maintenance-margin announcements and followed their “previous values” links. The Jan 13 announcement explicitly names `NCCOGOLD2USDUSDT`; the May 19 announcement names `GOLD(XAU)`. Both state that existing positions retain their prior MMR schedule and only new positions in a symbol with no current open position take the updated schedule. Both describe the USDⓢ-M formula `notional × MMR − maintenance amount` and say the numeric maintenance amount is published on the maintenance-margin rules page.

The “previous values” links on both announcements currently resolve/redirect to the generic old-maintenance-margin page for `BTC-USDT`, not a GOLD-specific page. The fetched page text contains no GOLD tier table. This is now a reproducible official-link failure, not merely a failed search. Do not copy BTC tier values or use the generic CFD XAUUSD margin example as a substitute: that is a different product (CFD, not NCCOGOLD2USD-USDT Perpetual).

The 2026-08-03 updated TradFi FAQ explicitly lists GOLD(XAU) as 24/7, while warning that temporary suspensions may still occur. It says TradFi funding is settled every 4–8 hours and gives the generic positive-long-pays/negative-short-pays convention. Preserve the previously documented conflict with the separate Fee Schedule non-crypto clause that long/short funding values may differ for commodities. Therefore: use observed event timestamps; do not hardcode a 4h schedule or calculate directional funding cashflows from a single scalar rate until the exact contract settlement semantics are resolved.

The FAQ also describes generic pre-close restrictions for instruments with weekly sessions, but GOLD(XAU) is explicitly 24/7. Do not schedule routine weekly close windows for GOLD. Exceptional suspension/closure periods may still occur; only apply close-window MMR uplift or trading restrictions when an actual timestamped GOLD suspension/session boundary is evidenced. The separate 2026-09-30 TradFi risk-control notice gives temporary leverage limits for new positions (including GOLD XAU) in affected periods, but it does not provide historical event timestamps or the MMR tier table. It must not be used as a permanent leverage setting.

Additional negative finding: official generic CFD XAUUSD margin examples/tier values are explicitly CFD product data, denominated in USDx and with a different execution/margin model. They are not applicable to this USDⓢ-M Perpetual contract and must not enter replay.

Remaining hard blockers: (1) numeric GOLD effective-dated MMR tiers and maintenance amounts; (2) direct contract/page identity evidence for contract_id 101773; (3) timestamped exceptional suspension history and dynamic leverage events; (4) contract-specific long/short funding settlement semantics. Authenticated `maintMarginRatio` remains intentionally uncalled and no API credentials were accessed. Liquidation remains NOT_SIMULATED.

Official sources checked:
- https://bingxservice.zendesk.com/hc/nl/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingxservice.zendesk.com/hc/nl/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19
- https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingxservice.zendesk.com/hc/en-001/articles/17088838065807-CFD-Margin-Calculation


### GOLD(XAU) temporary TradFi risk controls — 2026-12-24 additional source audit

The official BingX notice “Explanation of TradFi Trading Risk Control Rules” dated 2026-09-30 documents temporary pre-open/pre-close restrictions and dynamic maximum-leverage reductions for newly opened positions. It states these controls apply to new positions and do not affect existing positions. The notice is internally inconsistent for GOLD(XAU): one table lists a temporary leverage limit of 200x, while a later table lists 50x. Treat both as conflicting publication data, not as a valid range or a selectable value. Neither value may be hardcoded as the contract's normal leverage, initial-margin rule, or historical event parameter. The notice does not supply historical timestamps for when the restrictions were active.

The current GOLD(XAU)-USDT trading page explicitly describes liquidation as requiring both Last Price and Mark Price to reach the liquidation line. Keep the v8 Mark Price overlap/touch annotations strictly diagnostic: they do not simulate this dual-price trigger, margin balance, close fees, or liquidation. A Last-only or Mark-only touch must not be represented as a confirmed liquidation.

The official API reference lists `GET /openApi/swap/v1/maintMarginRatio` for position/maintenance-margin tiers, but the currently published reference only describes a `tiers` array and does not document the inner tier schema. The endpoint remains outside the public unauthenticated evidence path; do not call it or request credentials as part of this research task. The numerical GOLD tier schedule and maintenance amounts remain unavailable from verified public evidence. Keep `NOT_SIMULATED_MARGIN_TIERS_AND_DUAL_PRICE_TRIGGER_RULES_UNAVAILABLE`.

Sources:
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT
- https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-trade/api-reference.md
- https://bingxservice.zendesk.com/hc/fa/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingxservice.zendesk.com/hc/de/articles/16169874822543-BingX-aktualisiert-die-Regeln-f%C3%BCr-die-Margin-Rate-zur-Aufrecherhaltung-f%C3%BCr-GOLD-XAU-bei-Perpetual-Futures-2026-05-19


### Risk-control notice interpretation correction — 2026-12-24

Correction to the preceding addendum: the two GOLD(XAU) temporary leverage values in BingX's 2026-09-30 TradFi risk-control notice are not contradictory values for the same event. They appear in separate sections with distinct triggers: 200x is listed for the pre-close restriction window; 50x is listed for major macroeconomic data releases/events. Both are temporary limits for affected periods and apply to newly opened positions; existing positions are explicitly unaffected. The notice does not provide historical activation timestamps or event-by-event duration. Preserve these as two distinct conditional rule classes, not as one ambiguous range and not as permanent leverage defaults. Actual trading-page parameters remain authoritative for a live event.

A separate 2026-03-02 notice lists `XAUT(GOLD)USDT` for a 200x maximum-leverage adjustment. This is a different displayed instrument label from `GOLD(XAU)` and is not sufficient evidence to apply that adjustment to `NCCOGOLD2USD-USDT` / contract_id 101773. Keep the identity join unresolved; do not merge symbols by the shared word GOLD.

The 2026-03-26/27 BingX notice specifically names `GOLD(XAU)` among products supporting 24/7 trading, while warning that unstable external price sources and holidays can still cause temporary closure or delayed opening. This supports the existing 24/7-with-exceptional-suspensions model, not an unconditional guarantee of continuous availability.

Sources:
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingxservice.zendesk.com/hc/en-001/articles/15334157632655-BingX-Will-Update-the-Tiered-Leverage-Limit-for-Some-Perpetual-Futures-Trading-Pairs
- https://bingxservice.zendesk.com/hc/en-001/articles/15593776879887-BingX-Supports-24-7-Trading-of-TradFi-Instruments-Including-Gold-and-Crude-Oil


### Public MMR table search — multilingual and current-rule cross-check — 2026-12-24

A further search across BingX English, German, Dutch, Vietnamese and Traditional Chinese public help-center results found the Jan 13 `NCCOGOLD2USDUSDT` and May 19 `GOLD(XAU)` MMR announcements, but no numeric GOLD tier thresholds, MMR percentages or maintenance amounts. The notices provide the formula and direct readers to the maintenance-margin rules page; the prior-values links still do not provide a GOLD table. BingX's generic leverage/margin article confirms the tiered formula but contains no GOLD-specific parameters. The generic TradFi FAQ's “up to 500x” category statement is expressly constrained by position size and margin tier; it is not the maximum leverage for every GOLD position or a historical parameter. Do not substitute generic FAQ maxima or the trading page's unauthenticated/placeholder display for effective-dated contract tiers.

A third-party DeFiLlama snapshot for `bingx:nccogold2usd-usdt` was found, but its Trading Parameters section shows no max leverage and no MMR tier schedule. Its market metrics/fee estimates are not authoritative BingX margin evidence and are not used in risk calculations.

Conclusion unchanged: no verified public numerical GOLD MMR tier/maintenance-amount dataset; liquidation remains NOT_SIMULATED. Sources:
- https://bingx.com/support/articles/22260528334617
- https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs
- https://bingxservice.zendesk.com/hc/nl/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingxservice.zendesk.com/hc/nl/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19
- https://defillama.com/rwa/perps/contract/bingx%3Anccogold2usd-usdt


### Public GOLD trading-page inspection — 2026-12-24

Inspected the public BingX GOLD(XAU)-USDT Perpetual trading page without logging in or accessing account APIs. The indexed/public page confirms the instrument label and explicitly states that liquidation requires both Last Price and Mark Price to reach the liquidation line. However, the publicly rendered/indexed content exposes market values as placeholders (for example Mark/Index Price and funding shown as “--”, maximum leverage as “0X”); it does not expose a usable MMR tier table, notional breakpoints or maintenance amounts. These placeholders are not contract parameters and must not be interpreted as zero leverage or zero risk. No tier values can be extracted from this page snapshot. The result does not change the existing NOT_SIMULATED liquidation gate.

Official page: https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT


### Official margin-table access boundary — 2026-12-24

A second official route audit established why the public MMR values remain unavailable. BingX's official 2020 Perpetual Futures Margin Trading Terms article explicitly says users must log in to view the detailed leverage/margin and funding-rate-history tables. The current public “Leverage and Margin” link resolves to a client-rendered `tradeInfo/swap-trade-info?type=swap-maintenance-margin` page whose static public response contains no rendered tier rows. The May 19 GOLD(XAU) MMR notice's “previous values” link was followed directly and resolves specifically to the BTC-USDT old-maintenance-margin route, not a GOLD route. This confirms that the public notice does not provide an unauthenticated GOLD history table.

This does not justify using login-only account data or authenticated endpoints. No account session, API key, or private endpoint was accessed. A user-visible manual export/screenshot from the ordinary BingX interface could provide a current snapshot, but it would not by itself recover historical effective-dated tier versions. Until both current and historical contract-specific tier data are evidenced, keep liquidation NOT_SIMULATED.

Sources: https://bingx.com/en/support/articles/360045900114-perpetualfuturesbingxmargintradingterms ; https://bingx.com/en/tradeInfo/swap-trade-info?type=swap-maintenance-margin ; https://bingx.com/en/tradeInfo/perpetual/old-maintenance-margin-ratio/BTC-USDT ; https://bingxservice.zendesk.com/hc/en-001/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19
