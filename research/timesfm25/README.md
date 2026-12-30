# GOLD × TimesFM 2.5 — offline experiment

**Status:** isolated research only. This package is not imported by the Mini App, Telegram bot, GOLD Collector, Worker, or live strategy.

## Scope and guardrails

- Model: Google TimesFM 2.5 200M PyTorch checkpoint \`google/timesfm-2.5-200m-pytorch\`.
- Model package: \`timesfm[torch]==2.0.2\` (the PyPI package version; it exposes the TimesFM 2.5 model class).
- Model repository revision: \`1d952420fba87f3c6dee4f240de0f1a0fbc790e3\`; \`model.safetensors\` SHA-256: \`2f776efe6245e42b24bc4153ffdf61810140210e4bd3b01fb21f7aa779ab6ce8\`. The runner verifies the downloaded weight file before inference.
- Official sources: [Google Research TimesFM repository](https://github.com/google-research/timesfm) and [TimesFM 2.5 PyTorch checkpoint](https://huggingface.co/google/timesfm-2.5-200m-pytorch).
- Weights up to TimesFM 2.5 are Apache-2.0 according to the official repository. Do not substitute TimesFM 3.0 weights; those have a separate non-commercial license.
- Dataset: BingX \`NCCOGOLD2USD-USDT\`, 1-minute LAST_PRICE OHLCV archive. The loader verifies the exact ZIP SHA-256 by default and rejects a different contract, interval or price basis.
- Only the longest uninterrupted segment is evaluated. Earlier segments are not concatenated and no missing candles are interpolated.
- Model is zero-shot: no training or fine-tuning on the holdout. Each forecast uses only candles observed at or before its origin.
- The 80/20 split is chronological. To preserve the previous benchmark's sampling phase and make the 5-minute drift baseline available from past-only data, the first scored origin is five rows after the split; origins are then spaced by the horizon. This intentionally leaves the first five holdout rows unscored.
- 5m and 10m forecast errors are evaluated separately. Forecast accuracy is not a trading result; no fees, spread, slippage, order-book liquidity, fill probability or execution latency are present in this archive.
- Outputs are research artifacts only. No entry signals, TP/SL, Telegram messages, subscriptions, orders, or live decision thresholds are generated or modified.

## Dataset provenance

- GitHub Actions run: [#51836199617](https://github.com/danil0555/gold-bot/actions/runs/51836199617)
- Artifact: \`gold-extended-m1-history\` (artifact ID \`17868128907\`).
- Source branch/SHA: \`research/gold-opportunity-discovery-20261225\` / \`a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143\`.
- ZIP SHA-256: \`77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9\`.
- 487,734 unique closed rows, 51 gaps / 52 segments; longest uninterrupted segment is 424,581 rows from 2026-03-05 23:05 UTC to 2026-12-25 19:25 UTC.
- Archive contains LAST_PRICE OHLCV only, not bid/ask, order book, fills, fees or slippage.

## Install and run

Use Python 3.11 or 3.12 in a dedicated environment. TimesFM weights (about 925 MB) are downloaded from Hugging Face on first run and are not stored in this repository.

\`\`\`bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r research/timesfm25/requirements.txt
python -m unittest discover -s tests -p 'test_timesfm25_research.py' -v
python -m research.timesfm25.run_experiment \\
  --data-zip /path/to/gold-extended-m1-history.zip \\
  --output timesfm25-results.json
\`\`\`

A small smoke run can be made with \`--max-origins 8\`, but it is not a publishable evaluation and must not be used to claim model performance.

## Metrics

For each horizon, report log-return MAE/RMSE/bias in basis points (bps), compared with a zero-return last-value baseline and a five-minute drift extrapolation. The TimesFM 2.5 point forecast is the median output. The q10–q90 interval is assessed for empirical coverage and width; coverage is descriptive and is not assumed to be calibrated. Per-origin predictions, realized returns and baseline forecasts are preserved in the result JSON.

## Reproduced naive baselines

Using the exact archive SHA above, longest uninterrupted segment, chronological 80/20 split and five-minute post-split first-origin offset:

| Horizon | Baseline | Samples | MAE (bps) | RMSE (bps) |
|---|---|---:|---:|---:|
| 5m | Last value (zero return) | 16,982 | 5.2495 | 8.5166 |
| 5m | 5m drift extrapolation | 16,982 | 7.6045 | 12.0708 |
| 10m | Last value (zero return) | 8,491 | 7.4403 | 11.8459 |
| 10m | 5m drift extrapolation | 8,491 | 13.3603 | 20.9982 |

These are forecast-error baselines only. TimesFM must outperform them on the same origins before any forecasting value is claimed. Even beating them would not establish a profitable strategy.
