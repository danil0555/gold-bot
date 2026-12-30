# TimesFM 2.5 GOLD offline experiment

**Status:** implementation committed to Draft PR #356; full model evaluation running. Research-only; no runtime integration.

## Objective

Measure whether Google TimesFM 2.5 adds out-of-sample forecast accuracy over simple baselines for BingX GOLD 1-minute LAST_PRICE closes at 5- and 10-minute horizons. This is a forecast-error experiment, not a trading-strategy backtest.

## Immutable inputs

- Repository base: main SHA `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- Data artifact: `gold-extended-m1-history`, GitHub Actions run [#51836199617](https://github.com/danil0555/gold-bot/actions/runs/51836199617), artifact ID `17868128907`.
- Data ZIP SHA-256: `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`.
- Contract: `NCCOGOLD2USD-USDT`; 1m LAST_PRICE OHLCV; 487,734 unique closed rows, 51 gaps / 52 segments.
- Evaluation segment: 424,581 contiguous rows, 2026-03-05 23:05 UTC through 2026-12-25 19:25 UTC.
- Earlier segments are not concatenated; no missing values are interpolated.

## Pinned model

- PyPI package: `timesfm[torch]==2.0.2`.
- Checkpoint: `google/timesfm-2.5-200m-pytorch`.
- Hugging Face revision: `1d952420fba87f3c6dee4f240de0f1a0fbc790e3`.
- `model.safetensors` SHA-256: `2f776efe6245e42b24bc4153ffdf61810140210e4bd3b01fb21f7aa779ab6ce8`; the runner verifies this before loading.
- Official Google Research repository says TimesFM weights through 2.5 are Apache-2.0; TimesFM 3.0 weights have a separate non-commercial license and are not used.

## Evaluation protocol

1. Validate dataset hash, contract, interval, price basis, manifest row count, OHLCV values, timestamp ordering and manifest gap count.
2. Use a chronological 80/20 split on the longest uninterrupted segment; no random split, fitting or fine-tuning on the holdout.
3. Forecast contexts are the last 1,024 log-close observations ending at each forecast origin; no future data or covariates are used.
4. Evaluate horizons 5 and 10 minutes separately. Origins are spaced by their horizon so target windows do not overlap. Preserve the existing five-minute post-split phase; first five holdout rows are intentionally not scored.
5. Compare the median point forecast against last-value (zero-return) and five-minute drift extrapolation.
6. Report MAE, RMSE and bias in basis points, plus q10–q90 empirical interval coverage and width. Preserve per-origin forecasts, realized returns and baselines.
7. Do not infer net PnL: historical bid/ask, order book, fills, fees, slippage and latency are absent.

## Reproduced naive baselines

Exact dataset hash, longest segment, chronological split and origin phase:

| Horizon | Baseline | Samples | MAE (bps) | RMSE (bps) |
|---|---|---:|---:|---:|
| 5m | Last value | 16,982 | 5.2495 | 8.5166 |
| 5m | 5m drift | 16,982 | 7.6045 | 12.0708 |
| 10m | Last value | 8,491 | 7.4403 | 11.8459 |
| 10m | 5m drift | 8,491 | 13.3603 | 20.9982 |

These are forecast-error baselines only, not trading results.

## Repository implementation

- `research/timesfm25/data.py`: strict archive loader and longest-contiguous-segment selection.
- `research/timesfm25/evaluate.py`: model loading, pinned-weight verification, walk-forward origins, baselines, metrics and per-origin output.
- `research/timesfm25/run_experiment.py`: command-line runner and JSON report.
- `research/timesfm25/requirements.txt`: pinned research dependencies.
- `tests/test_timesfm25_research.py`: deterministic contract, gap, origin, baseline and quantile tests.
- `.github/workflows/timesfm25-offline-evaluation.yml`: dedicated isolated evaluation; no production credentials or deploy steps.

## Current execution

- Branch: `research/timesfm25-offline-20261231`.
- PR: [#356](https://github.com/danil0555/gold-bot/pull/356), Draft/open/unmerged.
- Source SHA at initial run: `03aff35207681e2b93aef3541571bb38e6b9ad51`.
- GitHub Actions run [#52851348130](https://github.com/danil0555/gold-bot/actions/runs/52851348130): deterministic test job SUCCESS (7 tests); model-evaluation job was in progress at last inspection.
- Local deterministic suite: 7/7 passed.
- Full TimesFM inference has not yet been claimed complete. Inspect exact run jobs/logs and uploaded result artifact before interpreting model performance.

## Safety boundary

This code is not imported by the Mini App, Telegram bot, GOLD Collector or Worker. No D1 access or writes, Cloudflare operations, Pages publication, Telegram delivery/subscription changes, FadeHost operations, bot runtime/DB changes, strategy/risk changes, account access or exchange orders were performed. Do not connect TimesFM output to signals or live decisions without a separate empirical review and explicit authorization.
