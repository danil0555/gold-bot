# 2026-12-31 — Chat №30: GOLD historical artifact audit for TimesFM

## Scope and safety
Continued the TimesFM data-readiness audit on the isolated integration branch. Read GitHub repository tree, Actions artifact inventory and selected research artifacts; downloaded and inspected public research artifacts locally. No workflow was dispatched, no public market-data backfill was run, no Cloudflare access/D1 query/write/migration, Worker deploy, Pages publication, FadeHost change, Telegram subscription/delivery mutation, bot DB/runtime, strategy/risk or exchange-order change occurred.

## Repository baseline
- Branch: `integration/miniapp-clean-main-20261230`.
- Starting HEAD: `d3a04267eae8406b35eca561e33e2541ca062c4c`.
- PR #355 remains Draft/open/unmerged.
- Repository tree contains no committed raw GOLD candle archive. The large `miniapp/session_open_event_study.json` is a multi-crypto 30m study, not GOLD 1m data.

## First artifact findings — event/crypto archives
- `gold-context-archive-replay`, artifact ID `17980710816`, from successful run #52120209381 on research branch `research/gold-profitability-logic-20261227`, SHA `4ee933ba569e290352fac6caee26ad3008ae4c44`: 487,734 source bars over 52 segments and 109,751 detector events. Expanded `GOLD.json` contains 109,669 event records across 2025-12-30 19:58 UTC to 2026-12-25 19:19 UTC, including event-time close, engineered context and overlapping MFE/MAE labels; the underlying continuous OHLCV bars are not included. It is not a valid consecutive 1m TimesFM input.
- `gold-multiasset-opportunity-screen-90d`, artifact ID `17942160057`: 129,600 1m candles each for SUI/DOGE/SOL/ETH only, no GOLD.
- `gold-bot-cumulative-execution-data`, artifact ID `18206395173`: 90-day rolling 1m contract/mark archives for 14 crypto symbols, no GOLD.
- `gold-multiasset-forward-capture-session-02`, artifact ID `17964068325`: SOL/SUI/ETH only.

## Raw GOLD 1m history discovered in a second artifact sweep
- Artifact `gold-extended-m1-history`, ID `17868128907`; successful read-only run [#51836199617](https://github.com/danil0555/gold-bot/actions/runs/51836199617), branch `research/gold-opportunity-discovery-20261225`, SHA `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`. Created 2026-12-25 19:38 UTC; retention expiry 2027-01-01 19:38:10 UTC.
- ZIP SHA-256: `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`. Expanded `history.json` SHA-256: `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`.
- Contract identity: `NCCOGOLD2USD-USDT`, display name `GOLD(XAU)-USDT`, status 1. Source: BingX public `/openApi/swap/v3/quote/klines`; 1m LAST_PRICE OHLCV.
- Range: 2025-12-30 19:26 UTC through 2026-12-25 19:25 UTC. 487,734 unique closed rows, 360 requested days, 360 pages, 9 empty pages, zero invalid rows. All timestamps are minute-aligned and strictly increasing; OHLCV numeric/range validation found zero invalid rows.
- Calendar span has 518,400 possible minute slots; 30,666 absent (94.0845% calendar coverage), represented by 51 gaps / 52 contiguous segments. The longest uninterrupted segment has 424,581 rows from 2026-03-05 23:05 UTC to 2026-12-25 19:25 UTC (about 295 days). All 51 gaps occur before 2026-03-05. Their pattern includes daily/weekend-sized closures and a few irregular shorter/longer gaps. Do not interpolate them or silently treat the entire 360-day file as one regular sequence. Why the gap pattern stops after 2026-03-05 remains to be verified against the contract's historical trading schedule.
- Independent overlapping checks:
  - 30-day BingX historical OHLCV artifact `17864067951`: 43,200 1m rows, zero gaps; all 43,200 OHLCV rows match the 360-day archive exactly.
  - 7-day artifact `17755777905`: 10,080 rows, zero gaps; all match exactly.
  - 28-day last/mark pair artifact `17787468816`: 40,320 last-price and 40,320 mark-price rows, zero missing; all 40,320 last-price rows match the 360-day archive exactly.
- The 30-day artifact also contains 5m (8,640 rows, no gaps), 15m (8,640 rows, no gaps) and 1h (8,197 rows, 50 gaps). The 28-day pair contains both LAST_PRICE and MARK_PRICE 1m candles, so mark-price comparison is available only for that shorter window.
- All historical rows are OHLCV only. There is no historical Bid/Ask, order book, fills, fees or slippage record. The dataset can support forecast-accuracy research, not executable PnL claims.

## Preliminary naive forecast baselines (not TimesFM results)
Used only the longest contiguous segment with chronological 80/20 split. Training portion ends 2026-10-27 20:08 UTC; holdout runs 2026-10-27 20:09 UTC through 2026-12-25 19:25 UTC. Forecast origins are spaced by horizon to avoid overlapping target windows. Error is log-return error in basis points:
- 5m last-value/zero-return baseline: 16,982 samples, MAE 5.2495 bps, RMSE 8.5166 bps.
- 5m 5m-drift extrapolation: 16,982 samples, MAE 7.6045 bps, RMSE 12.0708 bps.
- 10m last-value/zero-return baseline: 8,491 samples, MAE 7.4403 bps, RMSE 11.8459 bps.
- 10m 5m-drift extrapolation: 8,491 samples, MAE 13.3603 bps, RMSE 20.9982 bps.
These are forecast-error references only, not strategy results. Drift was worse than last-value on this holdout. TimesFM must beat these baselines out of sample before any value is claimed.

## Corrected conclusion
A raw 360-day GOLD 1m archive does exist in Actions artifacts, and the longest contiguous segment is large enough for an offline TimesFM 2.5 experiment. First research should use that uninterrupted segment, retain earlier segmented history only with explicit gap-aware handling, and pin the artifact/hash. The artifact expires 2027-01-01 19:38:10 UTC, so availability is time-limited unless preserved separately. The live Collector 503 remains a separate provider-state blocker for future live integration; it does not prevent offline historical research. No Cloudflare/D1 access or data backfill was needed.

## Documentation changes
- Updated `planned_tasks/timesfm-shadow-forecast-experiment-plan-2026-12-31.md` with artifact provenance, validation, gap analysis and baseline metrics.
- Plan commits: `c479f3469314502ee18096efda3c15d8b0e14ec2` and `31fe89b6911342c7128fdddd31139f1e936624c9` plus follow-up plan adjustment `1a4d3c433322f2f6a9874d5024490f5e37af087c`.
- No model package/weights, inference service, runtime code or workflow changes.
