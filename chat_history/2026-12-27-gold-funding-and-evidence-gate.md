# 2026-12-27 — GOLD funding and historical-evidence gate

## Scope
Audited the prerequisites for honest net-return comparison of the new GOLD setup families. Work remained offline/read-only except for research-branch code and documentation commits.

## Funding coverage finding
- BingX's official fee schedule explicitly distinguishes standard futures from non-crypto markets such as commodities: funding rates for long and short orders can differ. The previous implementation's assumption `fundingShortBps = -fundingLongBps` was therefore not valid for GOLD TradFi. See official [BingX Fee Schedule](https://bingx.com/en/support/articles/360027240173-fee-schedule), section 1.3.4.
- The official API changelog describes `/openApi/swap/v2/quote/fundingRate` as completed historical funding settlements for USDT-M perpetual contracts; that alone does not establish a side-specific GOLD TradFi feed. See [BingX API documentation changelog](https://developers.bingx.com/api-docs/?id=changelog&view=docs).
- The repository contains `parse-funding-history.mjs`, but it is a parser only; it does not fetch or persist funding history.
- The parser deliberately returns `coverageStatus: UNVERIFIED` and `coverageComplete: false`, even when the response parses successfully. A response at the page limit is marked potentially truncated.
- The current tracked D1 migrations define candles, quotes, contract specifications, provenance, forecast history and depth history; there is no funding-history table or funding capture provenance table in those migrations.
- Therefore there is currently no basis to treat an empty funding-event array as zero funding or to mark a historical net-return label complete.

## Code hardening
- Fixed an additional instrument-specific modeling error: the net-return label builder no longer assumes SHORT funding is the exact inverse of LONG funding. Each GOLD funding event must now carry `rateModel: TRADFI_SIDE_SPECIFIC` and independently sourced signed `longCostRate` and `shortCostRate`. Positive values are costs; negative values are credits. Generic single-rate funding records are rejected for GOLD labels.
- Regression tests now cover asymmetric long/short funding and reject generic one-rate events.
- The net-return label builder previously trusted a caller-provided `fundingCoverage.complete === true`. It now additionally requires:
- `coverageStatus === VERIFIED_COMPLETE`;
- exact symbol match to the feature snapshot;
- non-empty source and verification IDs;
- explicit requested and observed coverage bounds spanning entry through exit;
- at least one page, confirmed pagination completion, and `truncated === false`;
- coverage capture received no earlier than the evaluated exit quote.

Regression tests now reject unverified coverage, truncated responses, wrong-symbol coverage and incomplete coverage. The funding parser tests continue to prove that parsing a response alone never declares completeness.

## Historical readiness constraints
- The H1/M15 regime classifier requires 220 contiguous H1 bars and 120 contiguous M15 bars. With M1 resampling this means at least 13,200 contiguous, provenance-verified M1 candles for the H1 warm-up.
- The last successful D1 audit baseline recorded 4,503 M1 candles in the candle table, but only two newly mapped M1 capture rows after the provenance deployment. The readiness module intentionally excludes candle rows without verified capture-to-row lineage. Consequently the historical table count must not be mistaken for 220 hours of eligible regime history.
- The same baseline showed only 63 depth snapshots across 63 collection runs. That is not enough to reconstruct intrahorizon order-book liquidity, queue position or market impact.
- Quote collection is sampled, not tick-by-tick. A 15-minute top-of-book endpoint markout can be studied if paired entry/exit snapshots and all cost inputs exist, but it cannot reconstruct TP/SL path, intrahorizon adverse excursion or confirmed fills.

## Live audit limitation
A newly added read-only D1 coverage workflow (#52114930639) failed before a runner was allocated (job had runner_id=0 and no steps/logs). It did not execute a D1 query or mutate anything. Therefore this checkpoint does not claim a fresh live-D1 result; the counts above are explicitly the last previously verified baseline.

## Validation
Exact code head after side-specific TradFi funding change and provenance-validation refinement: `49f193425204f5f4fc3d2b690e689d1d10b4fd54`.
- GOLD shadow collector validation #52115511139 — SUCCESS; strategy candidate, candidate replay, net-return label and funding parser tests passed.
- Mini App read-only API validation #52115511019 — SUCCESS.
- GOLD SCALPER static PR preview #52115511020 — SUCCESS.
- Mini App browser validation #52115511064 — still running at this report update; the previous fully tested baseline #52115108157 passed Chromium and mobile WebKit.
- GOLD shadow collector validation #52115108244 — SUCCESS. Logs confirm strategy-candidate, candidate-replay, net-return-label, ML dataset-contract and funding-parser tests passed.
- Mini App read-only API validation #52115108154 — SUCCESS.
- GOLD SCALPER static PR preview #52115108167 — SUCCESS.
- Mini App browser validation #52115108157 — SUCCESS, Chromium and mobile WebKit suites passed.
- The earlier collector run on intermediate head `7499c773` failed because it raced ahead of the follow-up test-fixture commit. The final tested head `ff4896bb` includes the fixture update and passed the full collector validation.

## Decision
Do not relax the 220-hour regime warm-up to make the current small sample appear usable. Do not fit thresholds, train a model, report win rate, or promote candidates while funding coverage and provenance-complete regime history are missing.

Next evidence gate: design a separate, read-only funding-history capture/provenance schema and verify BingX pagination/settlement semantics before any collector integration. Separately export the existing D1 history and quantify the exact number of provenance-verified M1 rows and paired quote windows. Any schema migration or live Worker deployment remains a separate explicit decision.

## Safety
PR #349 remains OPEN/DRAFT against `research/telegram-mini-app`. No production publish, D1 migration, Worker deployment, cron change, Telegram activation, Paper Engine activation, FadeHost/main change, account connection or exchange order operation.
