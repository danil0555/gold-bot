# 2026-12-31 — чат №38: corrected replay verification and macro data sources

## Exact-head CI
- PR #360: https://github.com/danil0555/gold-bot/pull/360
- Head SHA `f130a68e29e7ad3f8632f0a94a86e49661f3257f`, base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Research workflow #52960601423: SUCCESS.
- Python validation #52960601417: SUCCESS; 35 completed steps, zero failed/cancelled steps.
- PR #360 remains Draft/open/unmerged. PR #359 remains Draft/open/unmerged. PR #360 currently targets main and its diff includes the forward-window fix as well as normalized evaluator; do not merge #359/#360 without deciding merge ordering. No production changes.

## Independent corrected replay verification
- Downloaded existing artifact #18318026137. SHA-256 `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`.
- Replayed all 15 symbols locally using a separate implementation of the frozen v2 detector and corrected normalized-outcome window. Reconstructed raw event counts and per-family totals match the archived summary for 15/15 symbols exactly.
- The corrected timestamp mapping is: trigger candle closes at `detectedAt`; that timestamp maps to the next candle's `open_time`; the outcome window is exactly that next candle plus four following complete M1 bars. Volatility baseline is the median of 20 true ranges ending on the last bar strictly before the trigger candle. No windows cross data gaps.
- The independent corrected replay reproduces the normalized metrics in the chat №37 report. Thus the table's reported values are confirmed by a separate local implementation after the time-index fix, not merely by CI.
- The 90-day range is 2026-10-02 08:34 UTC to 2026-12-31 08:34 UTC (end exclusive). First 60 days end 2026-12-01 08:34 UTC. XRP, BNB and LINK each have one 1,440-minute gap; their segments are evaluated separately.

### Reconfirmed all-symbol outcomes (five post-signal M1 bars)
Percentages are overlapping candidate excursions, not wins. A candidate can hit both favorable and adverse thresholds.

| Instrument | LONG n | LONG favorable ≥1 ATR | LONG adverse ≥1 ATR | LONG median signed close ATR | SHORT n | SHORT favorable ≥1 ATR | SHORT adverse ≥1 ATR | SHORT median signed close ATR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| GOLD | 16,367 | 61.9% | 60.8% | 0.000 | 15,835 | 61.5% | 60.8% | 0.000 |
| BTC | 16,619 | 57.9% | 60.6% | -0.140 | 17,745 | 57.8% | 60.4% | -0.093 |
| ETH | 15,075 | 56.8% | 60.1% | -0.185 | 15,785 | 55.9% | 59.9% | -0.098 |
| SOL | 16,362 | 56.7% | 59.4% | -0.120 | 17,040 | 55.8% | 59.3% | -0.048 |
| XRP | 15,984 | 55.7% | 60.3% | -0.182 | 16,536 | 55.4% | 59.6% | -0.125 |
| DOGE | 14,667 | 55.4% | 60.6% | -0.182 | 14,724 | 55.6% | 60.7% | -0.133 |
| SUI | 15,197 | 56.1% | 59.1% | -0.143 | 15,750 | 55.7% | 58.6% | 0.000 |
| AVAX | 15,544 | 56.6% | 60.0% | -0.143 | 15,997 | 56.4% | 58.5% | 0.000 |
| ADA | 8,760 | 46.6% | 66.2% | -0.182 | 8,840 | 45.8% | 66.4% | -0.222 |
| BCH | 19,408 | 58.0% | 60.7% | -0.138 | 19,563 | 57.5% | 58.6% | -0.045 |
| BNB | 21,768 | 60.0% | 60.9% | -0.083 | 21,932 | 59.6% | 60.7% | -0.039 |
| DOT | 16,945 | 57.4% | 59.7% | -0.167 | 17,445 | 56.1% | 58.8% | 0.000 |
| LINK | 16,525 | 56.5% | 59.5% | -0.143 | 16,775 | 56.4% | 58.6% | 0.000 |
| LTC | 15,230 | 56.1% | 60.1% | 0.000 | 15,352 | 55.5% | 60.1% | 0.000 |
| TRX | 22,419 | 66.5% | 66.0% | 0.000 | 21,850 | 64.3% | 65.9% | 0.000 |

### First 60 days vs last 30 days
- GOLD LONG favorable 62.9% → 59.9%, adverse 61.1% → 60.4%, median signed close 0.000 → 0.000 ATR. GOLD SHORT favorable 62.6% → 59.4%, adverse 61.1% → 60.4%, median signed close 0.000 → 0.000 ATR.
- BTC LONG favorable 58.7% → 56.0%, adverse 60.6% → 60.6%, median signed close -0.139 → -0.142 ATR. BTC SHORT favorable 58.9% → 54.8%, adverse 60.5% → 60.0%, median signed close -0.053 → -0.166 ATR.
- BNB LONG favorable 60.6% → 58.4%, adverse 60.9% → 60.9%, median signed close -0.058 → -0.132 ATR. BNB SHORT favorable 60.7% → 56.8%, adverse 60.9% → 60.2%, median signed close 0.000 → -0.130 ATR.

### GOLD event families
- IMPULSE_EXPANSION: 12,276 candidates; favorable >=1 ATR 67.3%, adverse >=1 ATR 63.3%, median signed close +0.025 ATR.
- RANGE_BREAKOUT: 11,453; favorable 60.3%, adverse 61.5%, median signed close -0.024 ATR.
- FAILED_BREAKOUT_REVERSAL: 6,595; favorable 56.8%, adverse 58.0%, median signed close -0.024 ATR.
- PRE_BREAKOUT_COMPRESSION: 1,878; favorable 50.7%, adverse 50.9%, median signed close 0.000 ATR.
- Impulse remains the best descriptive event family, but adverse excursion is almost as common as favorable excursion. Not an entry edge.

## Macro data source audit
### Intraday US Treasury yields
- Official US Treasury feed is daily, not intraday. Treasury says its yield curve is generally available by 6 PM ET each trading day; XML feed returns daily observations. Do not interpolate daily rates to M1/M5. Official sources: https://home.treasury.gov/treasury-daily-interest-rate-xml-feed and https://home.treasury.gov/policy-issues/treasury-borrowing/interest-rate-statistics/treasury-yield-curve-methodology
- A potentially useful source is London Strategic Edge's intraday bond-yield dataset: US10Y at 1m, 5m, 15m, 30m, 1h and 4h. Free personal-use plan allows 10 years of history, 60 API calls/minute, but requires account creation and a self-issued API key. It is the provider's own produced market series, not an official Treasury feed. Personal research/model training allowed; redistribution or use in a public product requires a separate licence. No account or API key was created, and no data was fetched. Docs: https://www.londonstrategicedge.com/docs/intraday-bond-yields/ and https://www.londonstrategicedge.com/faq/; licence: https://londonstrategicedge.com/licence/
### DXY
- Candl Replay advertises historical DXY and major FX pairs at 1m–1w in UTC, free CSV downloads, no sign-up. It says DXY is calculated from six currency pairs using the ICE formula and assembled from third-party sources. It explicitly has no live quotes API. Its 1m download is limited to one month per file; its page gives differing statements about free historical depth, so 90-day availability needs confirmation before use. Personal research is allowed; do not redistribute raw data. Docs: https://candlreplay.com/free-forex-data/ and https://candlreplay.com/?tab=data
- ICE describes DXY as a six-currency geometric index calculated intraday from spot bid/offer midpoints; official real-time/history delivery is a commercial data service. https://developer.ice.com/fixed-income-data-services/catalog/ice-data-indices-currency-indices
### BingX derivatives context
- BingX docs expose public market data for klines, recent trades, order books, open interest statistics and funding. New liquidation/open-interest/long-short-ratio endpoints are latest snapshots only and require signature; they do not supply historical replay. Do not treat snapshots as a 90-day event-history source. Official docs: https://developers.bingx.com/ and BingX announcement https://bingxservice.zendesk.com/hc/en-001/articles/18417651640079-BingX-Launches-Liquidation-Map-and-Trading-Data-with-Full-Support-on-App-Web-and-API
- No external credentials were created; no API key, Worker, D1, or runtime was changed.

## Decision and next step
- Corrected 15-asset replay is reproducible and confirms the existing report values. No convincing positive directional edge; retain research-only status.
- Best candidate for intraday yield context is London Strategic Edge Free API, but it requires the user to create an account/key. Best no-sign-up historical DXY candidate is Candl CSV, but 90-day M1 retrieval and its terms/data provenance need verification.
- Next: if avoiding user-created API keys remains the priority, test whether the Candl DXY M1 CSV can supply the full 90-day window and compare it with GOLD on event days and matched controls. For US10Y intraday data, no verified no-key free source was found. Do not substitute daily Treasury rates.
- No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost or exchange changes. No PR merge or deployment.


### Additional DXY proxy candidate rejected
- Dukascopy's `DOLLAR.IDX/USD` is explicitly its own CFD, not exchange-traded ICE DXY. Its instrument page lists ticks/s1 and hourly/daily bars, while M1/M5/M15/M30 bars are marked not published. It is therefore not the preferred source for a clean 90-day M1 DXY benchmark; no data was downloaded. Source: https://www.dukascopy-node.app/instrument/dollaridxusd and Dukascopy support confirmation that Dollar.IDX is its own CFD: https://www.dukascopy.com/swiss/english/forex/jforex/forum/viewtopic.php?f=65&t=57091
- The Dukascopy site terms also restrict automated collection and redistribution; do not use the downloader for this project unless the relevant permissions and terms are confirmed. Source: https://www.dukascopy.com/swiss/english/legal-pages/terms-of-use/
