# 2026-12-31 — Chat №30: GOLD historical artifact audit for TimesFM

## Scope and safety
Continued the TimesFM data-readiness audit on the isolated integration branch. Read GitHub repository tree, Actions artifact inventory and selected research artifacts. No workflow was dispatched, no public market-data backfill was run, no Cloudflare access/D1 query/write/migration, Worker deploy, Pages publication, FadeHost change, Telegram subscription/delivery mutation, bot DB/runtime, strategy/risk or exchange-order change occurred.

## Repository baseline
- Branch: `integration/miniapp-clean-main-20261230`.
- Starting HEAD: `d3a04267eae8406b35eca561e33e2541ca062c4c`.
- PR #355 remains Draft/open/unmerged (rechecked after previous chat).
- Repository tree at starting HEAD had no committed raw GOLD CSV/Parquet/SQLite/JSONL candle archive. It did contain a large event-study JSON, but that file is a multi-crypto 30m session study, not GOLD 1m data.

## Actions artifact audit

### 1. GOLD context archive
- Artifact: `gold-context-archive-replay`, ID `17980710816`.
- Source run: [#52120209381](https://github.com/danil0555/gold-bot/actions/runs/52120209381), SUCCESS; workflow `.github/workflows/gold-context-archive-replay.yml`; branch `research/gold-profitability-logic-20261227`; SHA `4ee933ba569e290352fac6caee26ad3008ae4c44`.
- ZIP size about 36 MB; `GOLD.json` expands to about 223 MB.
- Manifest: asset GOLD, 487,734 source bars, 52 segments, 109,751 detector events, 5-minute horizon, 82 missing contexts and 61 missing outcomes.
- Actual event array: 109,669 records; timestamps span 2025-12-30 19:58 UTC to 2026-12-25 19:19 UTC; 92,534 distinct event timestamps. Events include event-time close price, engineered context and overlapping MFE/MAE labels.
- Crucial limitation: the ZIP stores event records, not the continuous underlying OHLCV bars. Multiple detector events share timestamps. It is not a valid consecutive 1m target series for TimesFM. Do not treat event-time close prices as consecutive candles or fill gaps by interpolation.

### 2. 90-day multiasset opportunity screen
- Artifact: `gold-multiasset-opportunity-screen-90d`, ID `17942160057`.
- Contains 129,600 1m OHLCV candles each for SUI-USDT, DOGE-USDT, SOL-USDT and ETH-USDT, one continuous segment per symbol over 90 days.
- No GOLD symbol. Data are last-price OHLCV; excursions are not executable fills or net PnL.

### 3. Cumulative execution-data archive
- Artifact: `gold-bot-cumulative-execution-data`, ID `18206395173`, from run #52665389208 on main.
- Contains 90-day rolling 1m contract-price and mark-price archives for 14 crypto symbols, 220,234 rows per price file, reported 98.196% coverage between first and last timestamp. GOLD is not among the symbols.
- Funding archive contains 476 settled historical rows. This is not GOLD history.

### 4. Forward capture
- Artifact: `gold-multiasset-forward-capture-session-02`, ID `17964068325`.
- Contains only SOL, SUI and ETH; summary explicitly says it is one bounded session and does not meet the multi-session protocol. No GOLD series.

## Conclusion
The project has substantial historical GOLD *derived event data* and source-bar counts recorded in manifests, but the inspected retained artifacts do not contain a clean, continuous GOLD 1m OHLCV sequence. The prior assumption that a full GOLD dataset could be recovered directly from the event archive is not supported. TimesFM cannot be fairly evaluated on sparse event timestamps.

Next valid data task: recover a raw GOLD 1m candle archive from its originating source/artifact, or design a separately authorized public-history backfill with exact BingX contract identity, pagination, timestamp continuity, source-price basis and integrity checks. Do not run a workflow or backfill automatically without separate approval. The live Collector 503 remains a separate provider-state blocker; this audit did not access Cloudflare or D1.

## Documentation change
- Updated `planned_tasks/timesfm-shadow-forecast-experiment-plan-2026-12-31.md` with the artifact IDs, coverage and limitations.
- Commit: `c479f3469314502ee18096efda3c15d8b0e14ec2`.
- No model package/weights, inference service, runtime code or workflow changes.
