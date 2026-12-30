# Chat №31 — TimesFM 2.5 offline experiment implementation

**Date:** 2026-12-31  
**User authorization:** explicitly granted in Chat №31 for a separate offline TimesFM 2.5 experiment with research code and tests in a PR, without changing active signals, strategy or production.

## Result of this work session

Created a separate research branch from current main, not from Mini App integration branch:
- Base main SHA: `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- Branch: `research/timesfm25-offline-20261231`.
- Draft PR #356: https://github.com/danil0555/gold-bot/pull/356
- Initial model-evaluation source SHA: `03aff35207681e2b93aef3541571bb38e6b9ad51`.
- PR is open, Draft, unmerged. It is separate from Mini App PR #355.

## Data and model provenance

- Reused the archived 360-day BingX GOLD 1m LAST_PRICE artifact from Actions run #51836199617, artifact `gold-extended-m1-history`, ID `17868128907`.
- ZIP SHA-256 verified locally: `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`.
- Longest uninterrupted segment: 424,581 rows, 2026-03-05 23:05 UTC through 2026-12-25 19:25 UTC; source archive has 52 segments and 51 gaps.
- TimesFM PyPI package pinned to `timesfm[torch]==2.0.2`; checkpoint `google/timesfm-2.5-200m-pytorch`, revision `1d952420fba87f3c6dee4f240de0f1a0fbc790e3`, weight SHA-256 `2f776efe6245e42b24bc4153ffdf61810140210e4bd3b01fb21f7aa779ab6ce8`.
- Runner verifies the model weight SHA before inference. No weights are committed to the repository.

## Implemented

- Strict archive loader verifies dataset hash, symbol, 1m interval, LAST_PRICE basis, manifest row count, finite OHLCV, OHLC bounds, increasing timestamps and gap count.
- Uses only the longest continuous segment; does not fill or concatenate gaps.
- Chronological 80/20 zero-shot walk-forward design with 1,024-point past-only context and 5m/10m horizons.
- Non-overlapping target windows and same origin phase as the previous baseline reference.
- Compares TimesFM median point forecast against last-value and 5m drift; records q10–q90 coverage/width and per-origin forecast/actual samples.
- Adds deterministic unit tests and a dedicated research-only GitHub Actions workflow. The workflow downloads the historical Actions artifact and the pinned model checkpoint, then uploads a JSON result artifact. It has no deploy, secrets, production DB, Telegram or exchange operations.

## Baselines independently reproduced

Using the exact archive SHA and the longest segment:
- 5m last-value: 16,982 samples; MAE 5.2495 bps; RMSE 8.5166 bps.
- 5m drift: 16,982 samples; MAE 7.6045 bps; RMSE 12.0708 bps.
- 10m last-value: 8,491 samples; MAE 7.4403 bps; RMSE 11.8459 bps.
- 10m drift: 8,491 samples; MAE 13.3603 bps; RMSE 20.9982 bps.

These are forecast-error metrics only, not strategy PnL or profitability evidence.

## Validation state at session close

- Local deterministic tests: 7/7 passed.
- GitHub Actions run #52851348130:
  - `deterministic-tests`: SUCCESS; all 7 tests passed.
  - `model-evaluation`: IN_PROGRESS at last inspection. Do not claim TimesFM inference or full evaluation passed until the job is complete and its logs/result artifact are inspected.
- Local environment has Python 3.13 and no TimesFM package; direct external downloads are unavailable in this container. Full inference is delegated to the dedicated GitHub Actions runner with Python 3.12.

## Safety confirmation

No changes to Mini App, GOLD Collector, Worker, D1, Telegram bot runtime, FadeHost, active signals, trading strategy, risk, account integration or orders. No Cloudflare access, D1 query/write/migration, Worker deploy, Pages publication, Telegram subscription/delivery mutation, FadeHost operation or exchange API operation.

## Next step

Inspect run #52851348130 to completion, verify both jobs and the exact SHA, inspect the JSON artifact, then update this report and PR #356 with the measured TimesFM results and any limitations. Keep PR Draft pending review; do not merge or connect model outputs to active signals.
