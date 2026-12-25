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


## Continued implementation — provenance-gated resampling and real D1 readiness (2026-12-25)

### New offline code

- `miniapp/gold-collector/resample-m1.mjs`: strict M1 -> M5/M15/H1 OHLCV aggregation. Requires minute-aligned source rows, valid OHLCV, a fully closed candle, receipt time no earlier than candle close and no later than evaluation time. Incomplete buckets are omitted and listed; gaps, duplicates, malformed rows and future rows are explicit diagnostics. Aggregates preserve source capture IDs and maximum source availability time.
- `miniapp/gold-collector/test-resample-m1.mjs`: tests aggregation, closed boundary, future row exclusion, late receipt, pre-close receipt, gaps, duplicates, invalid OHLC and 220-hour warm-up.
- `miniapp/gold-collector/market-regime-readiness.mjs`: derives H1/M15 from only M1 rows with a matching `gold_candle_capture_rows` mapping and `gold_capture_provenance` header. Requires LAST_PRICE basis and actual post-close `captured_at` <= export snapshot. Unmapped base rows are excluded even if `collected_at` exists.
- `miniapp/gold-collector/test-market-regime-readiness.mjs`: tests verified capture mapping, warm-up, gap exclusion, no-lineage exclusion, symbol isolation and snapshot-only safety.
- Updated both Collector and Mini App validation workflows to run these tests.
- Updated D1 export workflow to attach `gold-market-regime-readiness.json` beside the raw immutable export.
- Hardened export query order: row-to-capture mappings first, capture headers second, market rows last. This avoids orphan mapping rows from a collector run committing during separate SELECT calls.

### Important point-in-time correction

The collector captures `now` at the start of the scheduled cycle, then fetches contracts/schedule/quotes/klines. The base `gold_candles.collected_at` uses that initial `now`, whereas candle capture provenance `captured_at` is set after the K-line fetch and validation. Therefore base `collected_at` alone may precede the final closed candle's actual availability. Only the explicit capture mapping + capture header is currently accepted as point-in-time M1 evidence.

### Latest read-only snapshot

- Workflow [#51800821143](https://github.com/danil0555/gold-bot/actions/runs/51800821143) SUCCESS; artifact ID `17853199828`; artifact SHA-256 `4c0a8822f89c4e878d4c2a200e93f8475ecafc85d218489eb5fdce92f3d2bbc4`.
- Exported at `2026-12-25T14:37:26.729Z`.
- Rows: M1 2,238; M5 478; quotes 1,821; forecasts 198; collection runs 2,950; capture provenance 556; candle mappings 278; quote mappings 139; contract-spec history 139.
- Verified M1 rows: 139 consecutive from 12:17 to 14:35 UTC; median capture lag ~47.9 seconds after candle close. Unmapped M1 base rows excluded: 2,099. Invalid/orphan mappings: 0 after export-order correction.
- Resampled verified history: 1 complete H1 candle and 8 complete M15 candles. Regime remains `UNCERTAIN`; H1 requires 220 and M15 requires 120. `tradingEligible=false`.
- Forecast outcomes: SIGNAL 43 TP_HIT, 51 SL_HIT, 61 AMBIGUOUS, 18 EXPIRED, 1 PENDING; OBSERVATION 8 TP_HIT, 8 SL_HIT, 7 AMBIGUOUS, 1 EXPIRED. Signal TP share among 94 clear TP/SL labels is 45.7%, not a realized win rate or net profitability. Only 19/198 forecasts have full new evaluation/source capture lineage.

### Validation

- Collector validation [#51800873606](https://github.com/danil0555/gold-bot/actions/runs/51800873606) SUCCESS on the exact resampling/readiness test commit.
- Static preview [#51800873616](https://github.com/danil0555/gold-bot/actions/runs/51800873616) SUCCESS; publication skipped.
- Mini App validation [#51800873647](https://github.com/danil0555/gold-bot/actions/runs/51800873647) was still in progress at the checkpoint.
- Worker deploy and Pages publication skipped by approval guards.

### Remaining plan

1. Keep verified M1 capture running; current pace suggests roughly nine days of uninterrupted one-per-minute capture to meet 220 H1 warm-up.
2. Build point-in-time technical feature extraction using only verified M1-derived M5/M15/H1 candles and a quote whose capture time is no later than evaluation.
3. Define separate 15m scalp and 1h/4h/8h long-horizon labels using next-available executable-side quotes, explicit fee/slippage scenarios and funding evidence when applicable.
4. Establish no-trade, incumbent, Logistic Regression and Ridge baselines before XGBoost/LightGBM. Keep HMM, CNN-LSTM, DQN and LLM hypothesis agent as later challengers.

No D1 writes/migrations, Worker deploy, Pages publication, Paper Engine activation, real orders, FadeHost/main edits, secret changes, Telegram subscription changes or PR merge occurred.

### Final CI status correction

Mini App validation [#51800873647](https://github.com/danil0555/gold-bot/actions/runs/51800873647) subsequently completed SUCCESS. Together with Collector validation #51800873606 and static preview #51800873616, all three validation checks for the provenance-gated resampling/readiness work are now SUCCESS. Static preview did not publish Pages; Worker deployment and Pages publication remained skipped.

## ML feature/label design checkpoint

Added `miniapp/gold-collector/GOLD_ML_FEATURE_SPEC.md`. It defines separate 15m scalping and 1h/4h/8h long-horizon tasks; point-in-time price/trend/momentum/volatility/volume/quote/cost feature groups; next-available quote entry/exit semantics; funding and cost completeness; model comparison order; and chronological walk-forward/purged validation. Training remains blocked until provenance-complete history and net-return labels are available. No production wiring.


## Offline ML feature extractor prototype

Added:
- `miniapp/gold-collector/gold-ml-features.mjs`
- `miniapp/gold-collector/test-gold-ml-features.mjs`

The feature builder emits 74 numeric values: 17 features each for M1/M5/M15/H1 (returns, EMA distances/spreads/slopes, RSI, ADX/DI spread, ATR%, relative volume and candle anatomy), three quote features (spread bps, top-of-book imbalance, mid-price distance from M1 close) and three cross-timeframe trend-alignment features.

Strict gates:
- GOLD symbol only and 5-minute-aligned logical decision boundary.
- 50 contiguous M1, 50 M5, 50 M15 and 60 H1 candles.
- Every candle fully closed by `decisionAt`; all source capture times no later than actual `evaluatedAt`.
- Quote must be valid and no older than 15 seconds at evaluation.
- Snapshot carries per-feature availability and unique source capture references and must pass the existing ML dataset contract.

The initial Collector CI caught a test expectation mismatch (expected 70 features; implementation correctly emitted 74). Test expectation was corrected in commit `feeaf174e8a7b6ca2cbeaff227d3f832f9652b95`. Collector validation #51801625249 passed for the implementation before the strict symbol/boundary follow-up; the corrected follow-up run was still in progress at the time of this log. No ML training, label generation, Worker wiring, D1 writes, deployments, Pages publication or live trading.

### Final ML feature prototype validation

The corrected 74-feature implementation (including GOLD-only and 5-minute boundary guards) passed all checks: Mini App prototype validation [#51801625224](https://github.com/danil0555/gold-bot/actions/runs/51801625224) SUCCESS, GOLD Collector validation [#51801625249](https://github.com/danil0555/gold-bot/actions/runs/51801625249) SUCCESS, and static preview [#51801625264](https://github.com/danil0555/gold-bot/actions/runs/51801625264) SUCCESS. The static preview did not publish Pages. Worker deploy and Pages publication remained skipped by their approval gates.

## 2026-12-25 — current GOLD Mini App / Collector inspection

User clarified scope: continue the existing GOLD SCALPER inside `miniapp/gold/` and its existing Cloudflare/D1 backend under `miniapp/gold-collector/`; do not create a separate product/repository. All research components remain inside that existing module.

### Current UI and runtime wiring inspected

- `miniapp/gold/index.html` and `miniapp/gold/gold.js` contain the existing three-tab interface: РЫНОК / ПРОГНОЗЫ / СТАТИСТИКА.
- The market screen uses the existing public market proxy for the fixed BingX contract `NCCOGOLD2USD-USDT`; it checks contract identity, loads K-lines, quote and depth, and displays a rule-based analysis. Client polling intervals in current code: candles 15s, depth 5s, quote 2s; the server Collector Cron remains one minute.
- Local five-minute shadow forecasts are stored in browser localStorage and are not the same dataset as server Worker forecasts.
- Server history is loaded separately from `GET /api/forecasts` with pagination and server-side outcome aggregates. Telegram opt-in is handled through Telegram WebApp initData.
- UI text correctly states that probabilities are not calibrated and no live trading is active. Paper ledger panel intentionally displays the engine disabled.
- The Mini App's local shadow analysis is not the same as a fully validated AI forecast model; do not present its local accuracy as server-wide or realized trading performance.

### Latest read-only D1 export inspected

Workflow [#51800835871](https://github.com/danil0555/gold-bot/actions/runs/51800835871) SUCCESS; artifact `gold-d1-readonly-export`, SHA-256 `05d423524dfac87e095c6e276513ab67e54acaae429bf308b3027f361aaafa0a`, exported at `2026-12-25T14:37:34.416Z`. The artifact was downloaded and parsed locally; no D1 writes occurred.

Rows in export:
- M1 candles: 2,238
- M5 candles: 478
- quote snapshots: 1,821
- capture provenance manifests: 556
- candle-capture mappings: 278 (139 M1 + 139 M5)
- quote-capture mappings: 139
- historical contract-spec snapshots: 139
- forecasts: 198
- collection runs: 2,950

Strict provenance readiness for regime history:
- Only 139 of 2,238 persisted M1 rows had a verifiable candle-to-capture mapping in this snapshot.
- Those 139 mapped M1 rows form a continuous tail of 139 minutes, from 12:17Z to 14:35Z.
- The 2,099 unmapped candle rows were deliberately excluded, even though base candle rows existed.
- Resampling produced only 1 complete H1 candle and 8 complete M15 candles; H1 classifier needs 220 contiguous bars, M15 needs 120. Regime result was correctly `UNCERTAIN`, research-ineligible and trading-ineligible.
- This is a provenance-coverage limitation, not evidence that the underlying price series has no historical bars. Do not silently use unmapped candles as if their capture lineage were proven.
- Contract specs history uses `collected_at` (not `captured_at`) in the export schema; historical as-of joins must use the actual field and must not backfill the latest contract metadata into old forecasts.

Forecast outcome snapshot:
- SIGNAL: 174; OBSERVATION: 24.
- SIGNAL outcomes: 43 TP_HIT, 51 SL_HIT, 61 AMBIGUOUS, 18 EXPIRED, 1 PENDING.
- 43/(43+51) = 45.7% among only 94 unambiguous TP/SL barrier classifications. This is not realized win rate or net profitability; OHLC barrier touches do not prove fills and the ratio omits ambiguous/expired cases and execution costs.

### Validation at current branch head

Branch `research/telegram-mini-app`, head `feeaf174e8a7b6ca2cbeaff227d3f832f9652b95`.
- GOLD shadow collector validation [#51801625249](https://github.com/danil0555/gold-bot/actions/runs/51801625249) SUCCESS. Its logs explicitly show passing tests for collector, provenance, outcomes, ML dataset contract, M1 resampling, regime readiness, ML features, historical replay and replay data quality.
- Mini App prototype validation [#51801625224](https://github.com/danil0555/gold-bot/actions/runs/51801625224) SUCCESS, including Chromium, mobile WebKit, JS syntax, live read-only market proxy smoke and static/API/security checks.
- Static preview [#51801625264](https://github.com/danil0555/gold-bot/actions/runs/51801625264) SUCCESS.
- Worker deployment [#51801625203](https://github.com/danil0555/gold-bot/actions/runs/51801625203] SKIPPED by separate approval gate; Pages publication [#51801625216](https://github.com/danil0555/gold-bot/actions/runs/51801625216) SKIPPED. No deployment.

### Next implementation focus

- Keep improving the existing Mini App and existing Collector, not a separate project.
- Investigate whether current one-row-per-cycle capture mappings are sufficient for the intended training sample and whether a future additive provenance strategy can safely increase mapping coverage without excessive D1 writes. Do not change D1 schema or Worker until explicitly approved.
- Keep ML features, regime classification and model training offline/shadow-only until real capture lineage, chronological labels and execution-cost scenarios are adequate.
- First model baselines: frozen incumbent vs Logistic Regression/Ridge; only then XGBoost/LightGBM and HMM challengers. Keep long-horizon model/metrics separate.
- Keep real orders disabled and Paper Engine disabled. No FadeHost/main, secrets, Telegram subscription, D1 schema, Worker or Pages changes.

## Follow-up analysis of collection errors and signal cadence

The 1,129 historical error rows were time-bucketed to distinguish stale incidents from current health:
- The 665 `contract_runs has no column named contract_specs_seen` errors occurred only from 2026-12-23 20:19:46Z through 2026-12-24 08:29:46Z.
- The 5 `no such table: contract_specs` errors occurred only from 2026-12-23 14:21Z through 14:25Z.
- The last error of any kind in this export was BingX `100410` at 2026-12-25 01:45:47Z.
- The latest 12h window ending at export time contained 720/720 successful collection runs; latest 6h 361/361 successful; latest 2h 121/121; latest 1h 61/61. Thus the schema errors are historical and not present in the latest 12h snapshot. Do not describe the old schema failure as a current ongoing outage.
- Over the full 24h window, 1,252/1,441 cycles succeeded and 189 failed, predominantly due to BingX 100410/rate limiting and persisted cooldowns.

Forecast cadence:
- 198 server forecasts span 2026-12-24 21:30Z to 2026-12-25 14:35Z.
- 189 adjacent intervals were 5 minutes and 8 were 10 minutes; median cadence 5 minutes.
- 174 were SIGNAL and 24 OBSERVATION. This is materially more frequent than the user's desired average 10–15 minutes. Do not add a forced 10/15-minute timer. Future shadow challenger should reduce low-edge/duplicate signals through net-edge and regime filters, then report actual average qualified cadence.
- Among SIGNAL outcomes: LONG 30 TP / 33 SL / 42 ambiguous / 9 expired; SHORT 13 TP / 18 SL / 19 ambiguous / 9 expired. These are OHLC barrier classifications, not fills. Small samples and ambiguous cases prevent profitability conclusions.

Current interpretation:
- Collection infrastructure is presently stable in the latest 12h snapshot, but verified provenance coverage is only a 139-minute continuous tail because capture-to-candle mappings were introduced recently and are intentionally sparse (one latest closed candle per cycle).
- The next improvement should not be a new app or separate bot. It should improve the existing GOLD SCALPER's data lineage and shadow signal selection while preserving the deployed UI and current production model until a challenger is validated.

## Funding and net-return label prototype

Added:
- miniapp/gold-collector/parse-funding-history.mjs
- miniapp/gold-collector/test-funding-history.mjs
- miniapp/gold-collector/gold-net-labels.mjs
- miniapp/gold-collector/test-gold-net-labels.mjs

BingX's public API reference documents GET /openApi/swap/v2/quote/fundingRate for settled funding history (fundingRate, fundingTime, markPrice) and premiumIndex for latest updated rate plus next funding timestamp. The latest updated rate is not a forecast for the next settlement. The parser records settled events but leaves coverage UNVERIFIED; it does not infer a complete interval from a successful API response.

The net-label builder uses first quote captured after evaluation and first quote at/after the fixed horizon. LONG enters Ask/exits Bid; SHORT enters Bid/exits Ask. It applies explicit fee schedule, per-side slippage and signed settled funding. It requires verified availableNotionalUsd from a symbol-aware adapter rather than blindly multiplying raw quote quantities by contract size. The result is a top-of-book markout proxy, not a confirmed fill.

Current D1 has no funding-history dataset. Therefore actual net-return labels remain ineligible until a funding capture path and coverage verification exist. Adding persistence requires separate approval for D1 migration and Worker deployment; none was performed. BingX API reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md

### Final cost-aware label/parser CI checkpoint

GOLD Collector validation [#51802393131](https://github.com/danil0555/gold-bot/actions/runs/51802393131) completed SUCCESS and its log confirms the point-in-time feature tests, quote-based net-return label tests and BingX funding-history parser tests all passed. Mini App prototype validation [#51802393145](https://github.com/danil0555/gold-bot/actions/runs/51802393145) was still installing Chromium/WebKit at the checkpoint. No D1 funding table, migration, Worker deploy, Pages publication or production wiring was performed.

### Final Mini App validation completion

Mini App prototype validation [#51802393145](https://github.com/danil0555/gold-bot/actions/runs/51802393145) subsequently completed SUCCESS. Together with Collector validation #51802393131 SUCCESS, all new feature, label and funding-parser regression checks passed. This is validation only; no Pages publication, Worker deployment, D1 migration or production wiring.
