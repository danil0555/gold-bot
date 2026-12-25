# GOLD AI strategy research implementation — 2026-12-25

## Context restored

Continued from the prior GOLD SCALPER discussion and the repository's full profitability-first strategy specification. User decisions:
- `target`: aim for roughly one qualified short-horizon opportunity every 10–15 minutes in active conditions; never force a signal to meet a quota.
- `profit`: select by robust net profitability after fees, spread, slippage and relevant funding, with controlled drawdown; hit rate is diagnostic.
- `separate`: long-horizon model, signal family, holding period, outcome accounting and statistics remain separate from scalping.

The existing incumbent remains frozen. Strategy A remains a control. No production thresholds or alert gates were changed.

## Repository verification

Working branch: `research/telegram-mini-app`.

Existing research components verified:
- `miniapp/gold-collector/PROFITABILITY_FIRST_STRATEGY_RESEARCH.md` — literature review and proposed architecture.
- `miniapp/gold-collector/market-regime.mjs` — deterministic offline classifier for TREND_UP, TREND_DOWN, RANGE, HIGH_VOLATILITY and UNCERTAIN.
- `miniapp/gold-collector/test-market-regime.mjs` — tests for H1/M15 alignment, closed-candle boundary, future-row invariance, gaps and malformed OHLC.
- The regime classifier source commit `6e5536b2f4e333d4686db8eec8c01a01e63298d2` passed Mini App prototype validation #51798710786 and GOLD Collector validation #51798710925. Test follow-up commits `747d3b1c3094ea2486c86e8b98eaa50d32727f44` and `c0e4a19dfd2eb2a99bcb983c44b74b41b08e4c08` also had successful Mini App/Collector validation runs.
- The classifier is not a neural model and is not connected to production.

### Data-readiness blocker found

`market-regime.mjs` requires 220 contiguous closed H1 bars and 120 contiguous closed M15 bars. The current Collector's primary persisted candle streams are M1/M5. Higher timeframes may be derived from lower timeframes only when the full source window is contiguous, fully closed and provenance-valid. Do not synthesize missing bars or silently classify on insufficient history. Until then the only safe regime result is UNCERTAIN / ineligible.

## New offline implementation

Added:
- `miniapp/gold-collector/ml-dataset-contract.mjs`
- `miniapp/gold-collector/test-ml-dataset-contract.mjs`

Contract behavior:
- Separates logical five-minute decision boundary (`decisionAt`) from actual model evaluation time (`evaluatedAt`).
- Requires finite point-in-time features and per-feature availability timestamps no later than actual evaluation time.
- Requires source IDs/types and source receipt times no later than evaluation time.
- Requires data quality COMPLETE and a versioned cost model.
- Supervised training eligibility requires a resolved post-decision label window, net LONG and SHORT return targets, complete cost inputs, explicit execution-scenario ID and outcome-schema version.
- Ambiguous/data-gap/incomplete-cost/missing-provenance rows are not discarded from research diagnostics, but are excluded from supervised training.
- Outputs LONG/SHORT/NO_TRADE based on net LONG and SHORT targets only after the row passes all eligibility checks.
- This module validates dataset integrity; it does not calculate fills, PnL, labels, train XGBoost, or alter any signal.

Commits:
- `1eaa3ace67f695b2b03eebcc9559e906ad5f07a6` — dataset contract.
- `38691046dea8e3ddc43d53cf627c3996434d2bd9` — tests.

Exact-head workflow runs for the new dataset-contract commits were not yet visible at the time of this log. Do not claim those tests passed until CI reports SUCCESS.

## Next steps

1. Confirm exact-head validation for `38691046dea8e3ddc43d53cf627c3996434d2bd9`.
2. Perform read-only inventory of actual H1/M15 availability and contiguous M1/M5 source windows.
3. Build point-in-time feature extraction only for available features; preserve source and availability timestamps.
4. Construct fixed-horizon and barrier labels with explicit conservative cost scenarios. Do not turn OHLC touch into claimed fills.
5. Establish baselines: no-trade, incumbent, logistic regression and ridge. Add XGBoost/LightGBM only after baseline dataset is valid.
6. Keep HMM as probabilistic regime challenger; LLM only proposes constrained hypotheses; DQN only after independent strategy outcome history; CNN-LSTM/Transformer only with a large clean dataset; DeepLOB blocked until synchronized high-frequency L2/trade data exists.

## Safety and scope

No D1 reads or writes were performed in this continuation. No migrations, Worker deploy, Pages publication, Paper Engine activation, real orders, FadeHost/main changes, secret changes, Telegram subscription changes or PR merge. Paper Engine remains disabled and real trading remains disabled.

## CI checkpoint

- GOLD Collector validation [#51799426742](https://github.com/danil0555/gold-bot/actions/runs/51799426742) completed SUCCESS on the exact branch head after the new contract/test and workflow integration. The collector test step includes the new offline ML contract regression.
- Static preview [#51799426731](https://github.com/danil0555/gold-bot/actions/runs/51799426731) completed SUCCESS: static artifact build and live read-only GOLD contract/fresh M1 checks passed; publish step was SKIPPED.
- Mini App prototype validation [#51799421042](https://github.com/danil0555/gold-bot/actions/runs/51799421042) was still IN_PROGRESS while installing Chromium/WebKit. Its test job includes the new contract test. Final conclusion not yet claimed.
- Worker deploy [#51799426708](https://github.com/danil0555/gold-bot/actions/runs/51799426708) was SKIPPED by its separate approval gate. Pages publication was SKIPPED. No production deployment.
