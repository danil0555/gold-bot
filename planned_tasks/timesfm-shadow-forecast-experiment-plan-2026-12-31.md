# TimesFM shadow-forecast experiment — technical plan

**Status:** DESIGN ONLY — no model package, weights, service, inference job or production integration added.
**Date:** 2026-12-31
**Target:** isolated research experiment for GOLD SCALPER; no effect on current signals or trading decisions.

## Decision

TimesFM is technically integrable, but it should not run inside the browser Mini App or the existing Cloudflare Worker. The viable self-hosted research path is TimesFM 2.5 in a separate Python inference environment. TimesFM 3.0 is a possible managed-service research option, but its downloadable weights have a non-commercial license and must not be self-hosted for production/commercial use.

TimesFM is a general time-series forecasting foundation model, not a trading strategy. A forecast is not an entry, direction guarantee, TP/SL recommendation, fill simulation or evidence of profitability. Keep the existing detector and strategy independent; initially store TimesFM outputs as shadow-only research observations.

## Source and licensing review

- Official repository: https://github.com/google-research/timesfm
- TimesFM 3.0 research overview: https://research.google/blog/timesfm-3-a-zero-shot-foundation-model-for-multivariate-forecasting/
- TimesFM 3.0 model card: https://huggingface.co/google/timesfm-3.0-pytorch
- BigQuery managed model overview: https://cloud.google.com/blog/products/data-analytics/bigquery-timesfm-3-0-with-multivariate-time-series-forecasting
- Research paper: https://arxiv.org/abs/2310.10688

Repository source is Apache-2.0. TimesFM 2.5 weights are Apache-2.0. TimesFM 3.0 downloadable weights use a separate non-commercial license; do not download/self-host those weights for a commercial or production GOLD BOT service. Managed Google Cloud use is governed by Google Cloud terms and needs separate cost, latency, data-governance and commercial review.

TimesFM 2.5 is approximately 200M parameters, supports long contexts (up to 16,384 points) and optional quantile forecasts; XReg can add covariates. TimesFM 3.0 is approximately 330M parameters and adds native multivariate forecasting/covariates, but the model-card license is a release blocker for self-hosted commercial use. Public benchmark performance is not evidence of a financial trading edge.

## Proposed isolated architecture

1. **Input:** historical GOLD 1-minute candles from the dedicated research dataset, with explicit symbol/contract and price-basis validation. Never mix contracts or last/mark prices without a documented transformation.
2. **Feature preparation:** deterministic timestamp alignment, missing-minute/gap flags, duplicate rejection and past-only feature generation. Candidate covariates: volume and derived volatility/range features. Do not feed future-known values unless the feature is genuinely available at prediction time.
3. **Model:** separate Python process/service running TimesFM 2.5. Pin package/model revision and runtime dependencies. Keep model artifacts outside Git; record their exact revision and checksum in experiment metadata.
4. **Output:** point forecast plus available quantiles for 5- and 10-minute horizons; record context end timestamp, input range, model version, inference timestamp and data-quality status.
5. **Storage:** separate research tables/files for forecasts and subsequent outcomes. Do not write to the existing live forecast table or Telegram outbox.
6. **Presentation:** only after evaluation, a clearly labelled experimental forecast panel in Mini App. It must not create/approve entries, suppress existing opportunities or change strategy thresholds.

The existing Collector remains responsible for market collection. If the experiment later proves useful, it can call the isolated inference service asynchronously; the Worker itself should not host PyTorch or load model weights.

## Data readiness blocker

The live Collector GET /api/forecasts check continues to return HTTP 503 `forecast_history_unavailable`. At branch HEAD `fdac8e2f600ae0101ef960477c04a83527a03027`, exact PR workflows showed Python, Mini App browser, Worker safety and Collector integration SUCCESS, while external dependency smoke failed.

Static source review found that migration `0004_telegram_alerts.sql` creates `gold_forecasts` without `outcome_status`, while `0006_forecast_evaluation_lineage.sql` adds it. A remote journal ending before 0006 would explain the query failure, but this remains unconfirmed. No remote D1 state was read. Do not apply 0006 or deploy code until the complete remote journal/schema is inspected and the user separately approves the exact operation.

TimesFM research should not start on a thin or discontinuous sample. First establish reliable, timestamped 1m history, coverage, contract identity, price basis and enough observations for walk-forward evaluation.

## Historical artifact audit — 2026-12-31 (Chat №30)

The repository tree itself contains no committed raw GOLD candle file (CSV/Parquet/SQLite). GitHub Actions artifact inventory exposed additional research archives:

- Artifact `gold-context-archive-replay`, ID `17980710816`, from successful run `52120209381` on research branch `research/gold-profitability-logic-20261227`, source SHA `4ee933ba569e290352fac6caee26ad3008ae4c44`. ZIP is about 36 MB; its `GOLD.json` expands to about 223 MB. Manifest summary reports 487,734 source bars across 52 segments, 109,751 detector events, 5-minute horizon, 82 missing contexts and 61 missing outcomes. Event records span 2025-12-30 19:58 UTC to 2026-12-25 19:19 UTC. The archive stores 109,669 event records with event-time `priceClose`, engineered context and overlapping MFE/MAE labels; it does not store the continuous underlying OHLCV bar sequence. Multiple detector events share timestamps. These are useful event-research records, not a valid continuous input series for TimesFM.
- Artifact `gold-multiasset-opportunity-screen-90d`, ID `17942160057`, contains 129,600 1m candles for each of SUI, DOGE, SOL and ETH (90 days, one segment per symbol); no GOLD series is present. It is LAST_PRICE OHLCV and its excursion labels are not executable fills or net PnL.
- Artifact `gold-bot-cumulative-execution-data`, ID `18206395173`, contains 90-day rolling 1m contract and mark-price archives for 14 crypto symbols, 220,234 rows per price file, with about 98.2% coverage within the first-to-last range. GOLD is not among those symbols.
- A separate forward-capture artifact `gold-multiasset-forward-capture-session-02`, ID `17964068325`, contains only SOL, SUI and ETH; it is a bounded session and not GOLD history.

**Conclusion:** the project has substantial historical GOLD *derived event data* and source-bar counts recorded in manifests, but the inspected retained artifacts do not contain a clean, continuous GOLD 1m OHLCV series. Do not feed event-only `priceClose` observations to TimesFM as if they were consecutive minute bars, and do not infer missing bars. The correct next data task is to recover an exact raw GOLD candle archive from its originating artifact/source, or build a separately authorized public-history backfill with documented contract identity, pagination, timestamp continuity and integrity checks. The currently live Collector 503 remains a separate provider-state blocker; this artifact audit did not access Cloudflare or D1.

## Evaluation protocol

1. Freeze a historical dataset snapshot and its SHA-256; document contract, price basis, timezone and candle-close convention.
2. Use chronological walk-forward folds only. At every forecast timestamp, model context and covariates must end at or before that timestamp. No random split and no future leakage.
3. Compare against naive baselines (last value, drift and simple volatility/range baseline) and the existing GOLD detector/strategy.
4. Evaluate forecast metrics (MAE, RMSE, quantile/interval coverage and calibration) separately from trading metrics.
5. For hypothetical 5m/10m directional interpretation, predefine the mapping before examining test outcomes. Report precision, recall, missed impulses, false alerts, regime breakdown and uncertainty; do not tune on the final holdout.
6. Model a hypothetical execution only with conservative spread, fees, slippage and latency assumptions. Treat OHLC barrier outcomes as proxies, not actual fills or realized PnL. Keep same-candle TP/SL ambiguity conservative.
7. Run shadow-only first. No influence on user-facing signals, Telegram messages, entry checks, paper ledger or live decisions.
8. Promote only after reproducible out-of-sample improvement over baselines, adequate sample size, stable regime performance and a separately approved integration design.

## Explicit non-goals / safety

- No live or private exchange account access and no exchange orders.
- No changes to existing strategy, risk, entry filters, signal cadence or TP/SL.
- No production Worker deployment, Pages publication, D1 migration/write, FadeHost change or Telegram subscription/delivery change.
- No TimesFM 3.0 self-hosted weight use for commercial/production workloads.
- No claims that TimesFM retrains itself or changes its weights during ordinary inference.

## Exit criteria before implementation

- Collector history endpoint and remote D1 schema are verified healthy.
- Sufficient clean historical GOLD 1m data is available and reproducibly snapshotted.
- Python runtime host, compute/memory budget and inference latency are measured.
- License path is confirmed for the intended use.
- Evaluation harness and baselines are implemented and tested offline.
- User separately authorizes any runtime/service integration; shadow-only remains the default.

## Current next action

Resolve the Collector data availability blocker through the already-designed read-only provider audit when the user has configured a dedicated least-privilege Cloudflare token/environment and explicitly authorized that audit. Until then, continue only with source-level planning and offline reproducibility work.
