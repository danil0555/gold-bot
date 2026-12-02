## Trader Skills exact-head validation update — 2026-12-03 00:43 Moscow

- PR #129 exact-head run #46976515009 completed successfully on head \`1c187f96ff36732a05d4653269b702f5bf33a41c\`.
- Validation: compile/import and safe defaults passed; 111 deterministic strategy/research tests passed (including all three Trader Skills adapter suites); 5 EVAA helper tests passed; read-only BingX spot/perpetual smoke scan passed; 180-day read-only spot/perpetual historical backtest stage completed successfully.
- Optional 7-day backtest, $100 futures portfolio backtest, cross-sectional research, BingX-only research, microstructure capture/event-study and walk-forward steps were skipped by workflow conditions. Do not claim they ran. The 180d backtest stage ran, but no separate report artifact was returned in this run; no strategy edge conclusion or promotion is justified.
- PR #129 remains draft/open, research-only. The latest exact-head code is validated, but the new CEX cost profile has not yet been run against the pending 4h capture artifact. Keep draft until artifact-level review.
- Capture #46935600634 still in progress at last check, started 18:05:54 UTC; expected 4h end 22:05:54 UTC / 01:05:54 Moscow. No artifact yet.
- PR #127 merged docs-only at main SHA \`f636e433f6e9e57404f7c6e3ea5effdc9df5dfc7\`; production main.py blob remains unchanged. PR #130 is the current documentation checkpoint PR.

## Current Trader Skills integration checkpoint — 2026-12-03

- PR #127 documentation-only continuity/roadmap PR merged into main at \`f636e433f6e9e57404f7c6e3ea5effdc9df5dfc7\`; production main.py blob remains \`f7146677f4f59ef624c396e13453cca9236af3a3\` (unchanged).
- PR #129 remains draft/open and research-only: https://github.com/danil0555/gold-bot/pull/129. Branch \`research/trader-skills-adaptation\`, latest head \`1c187f96ff36732a05d4653269b702f5bf33a41c\`.
- Three adapters are prepared in PR #129:
  1. Read-only SQLite signal audit with no-lookahead complete-future-bar labels, actual elapsed seconds, SQL/OHLC validation, source DB/WAL fingerprint and no-overwrite.
  2. Read-only scan-log candidate/rejection journal for B_REJECT/B_ACCEPT/B_NOT_SAVED/SKIP/API_ERROR/INTERNAL_ERROR/cancellation. Explicit timezone required for naive timestamps; explicit offsets supported; DST ambiguity/nonexistence rejected; incomplete scans retained. Partial log journal only, not a complete decision ledger.
  3. Read-only CEX spread/depth profile using existing collector DB: coverage/gaps, spread/depth percentiles, notional-to-displayed-depth ratios, optional explicitly verified fee proxy. No fill/impact/slippage prediction because individual depth price levels are not retained.
- PR #129 also modifies the research microstructure-capture workflow to run the CEX profile and upload a separate artifact. Optional fee input defaults blank; existing event study still uses fixed 12 bps scenario, not an empirically measured cost.
- Exact-head CI run #46976515009 targets latest PR #129 head \`1c187f96...\`: compile, runtime safe-default import, deterministic tests and EVAA tests passed; public BingX spot/perpetual smoke passed. The 180-day read-only spot/perpetual backtest remained in progress at the last check. Do not mark the entire run successful until complete.
- One earlier parser test failed on explicit-offset timestamps when timezone option was omitted; corrected. A later test run passed all deterministic tests on the prior head. Latest head added one additional OHLC-open validation test and is under exact-head CI.
- Production/research branch divergence: production main \`e19e4bf...\` before docs merge, risk 10%; research base \`2c6df3c...\`, risk 2%. Decision logic substantially aligned but code blobs differ. Pin production source for future baseline replay; never use research sizing as production behavior.
- 4-hour capture run #46935600634 is still in progress at last check, started 18:05:54 UTC; expected finish 22:05:54 UTC / 01:05:54 Moscow on 2026-12-03. No artifacts yet.
- No production code, DB/schema, Strategy B, C/D/E, risk/leverage/SL/TP, secrets, FadeHost or deployment changed. No exchange orders.
- Next: wait for latest exact-head CI and capture artifacts; review PR #129; only then consider merging into research base. Do not merge into production main.

## Trader Skills continuation — 2026-12-03 00:38 Moscow

- PR #129 latest head \`925cd02498d907b7ec4713d8e75d07ea5fcc27d6\`, still draft/open and research-only.
- Three adapters now exist:
  1. \`trader_skills_signal_audit.py\`: read-only SQLite accepted-signal markouts over 1/5/15/60/240 complete future 1m bars, actual elapsed seconds, no-lookahead boundary, no interpolation, SQL/OHLC validation, source DB/WAL fingerprint and no-overwrite.
  2. \`trader_skills_scan_log_ledger.py\`: read-only scan-log parser for per-symbol B_REJECT/B_ACCEPT/B_NOT_SAVED/SKIP/API_ERROR/INTERNAL_ERROR/cancellation. Explicit timezone only; source offsets supported; DST ambiguous/nonexistent local times remain unnormalized; incomplete scans retained. Partial log journal only, not a full decision ledger.
  3. \`trader_skills_cex_cost_profile.py\`: read-only CEX spread/depth coverage report from existing collector DBs; spread/depth percentiles, gaps, bid/ask depth ratios for configurable notionals, optional verified taker fee proxy. No market-impact/fill/slippage inference because collector stores aggregated depth, not full price levels.
- Research capture workflow in PR #129 now runs the CEX profile after collection and uploads a separate artifact. Optional fee input defaults blank; existing event study still uses fixed 12 bps scenario, clearly separate from observed profile. No production changes.
- Exact-head run #46976217879 targets \`925cd024...\`. Compile, runtime safe-default import, deterministic research tests and EVAA regression tests are being validated; deterministic test step has passed. Long read-only 180-day spot-perpetual backtest was still in progress at 00:38 Moscow. Do not mark the entire workflow successful until it finishes.
- Earlier failure on run #46974844838 was one parser test: explicit source timestamp offset was rejected when no timezone flag was supplied. Fixed normalizer to parse source offsets before requiring timezone; later exact-head test run passed that test, DST and scan tests.
- Production baseline guard remains: production main \`e19e4bf...\`, risk 10%; research base \`2c6df3c...\`, risk 2%. Exact production source must be pinned for future B replay.
- 4h capture #46935600634 still needs artifact/status recheck; expected finish around 01:05:54 Moscow. At last check it remained in progress and had no artifacts.
- No production code, DB/schema, B, C/D/E, risk/leverage/SL/TP, secrets, FadeHost or deployment changed. No orders.

## Trader Skills adapter update — 2026-12-03 00:30 Moscow

- PR #129 latest head: \`62c4dd34541957f5efb8c03c1affb1206e0ad004\`; latest exact-head CI had not yet appeared at checkpoint. Previous run #46974747844 targeted earlier head \`c7bcc2d...\` and was in progress; don't treat it as validation of latest head.
- Added second research-only adapter \`scripts/trader_skills_scan_log_ledger.py\` and tests \`tests/test_trader_skills_scan_log_ledger.py\`. It parses actual production log events: scan start/finish, per-symbol analysis start, B_REJECT, B_ACCEPT, B_NOT_SAVED (duplicate/cooldown), SKIP, API_ERROR, INTERNAL_ERROR and cancellation/preparation failure.
- Parser preserves raw timestamps; UTC conversion only with an explicit IANA timezone, supports timestamps that already contain offsets, and abstains on ambiguous/nonexistent DST local times. Incomplete scans remain marked incomplete. It hashes the source log before/after, refuses output overwrite, and does not infer missing events/features/fills/outcomes. This is a partial log-derived journal, not a full immutable decision ledger.
- The parser test workflow list now includes its test file. Test cases cover real "USDT-M Futures" scan-start syntax, rejection/acceptance/skips, explicit UTC, no guessed timezone, DST ambiguity, incomplete scans, source immutability and no-overwrite.
- First adapter was hardened: complete future-bar horizons (1/5/15/60/240 bars) with actual elapsed seconds, required SQL column validation, invalid OHLC rejection, directional LONG/SHORT tests and no-lookahead boundary.
- Production/research branch divergence is documented in README/SKILL/PR: production main \`e19e4bf...\`, risk 10%; research base \`2c6df3c...\`, risk 2%. Decision logic mostly aligned, but exact production source pin required for future replay.
- Latest production-capture run #46935600634 still in_progress at last check (started 18:05:54 UTC; expected 4h completion 22:05:54 UTC / 01:05:54 Moscow). No artifact visible yet. Recheck after expected completion.
- Production remains untouched. PR #129 is draft and research-only.

## Trader Skills continuation — 2026-12-03 00:25 Moscow

- User said "Продолжай" after authorizing Trader Skills both for assistant analysis and as research-only gold-bot modules.
- PR #129 remains draft/open: https://github.com/danil0555/gold-bot/pull/129. Research branch \`research/trader-skills-adaptation\`; latest head \`899082e83720094bafe4dd958181dcac0bed3d4d\`. Latest exact-head CI run #46974074669 was pending/queued at checkpoint. Prior exact-head run #46968045848 passed 98 strategy/research tests + 5 EVAA tests, safe runtime import/defaults, BingX public spot-perpetual smoke and 180d spot-futures backtest; that success was on older head \`499fe9a...\`, not latest head.
- PR #129 adapter now labels N complete future 1m bars (1/5/15/60/240 bars) and records actual elapsed seconds from signal creation. These are bar-count horizons, not exact wall-clock minute horizons, because signal timestamps are not minute-aligned. Regression tests cover the elapsed-time semantics.
- Additional fail-closed checks: required SQL columns are validated before query; malformed OHLC range/close is rejected; tests added for missing event schema and invalid OHLC.
- README Markdown code formatting fixed; slippage-modeling upstream is explicitly DEX/AMM-focused, while \`market-microstructure-traditional\` covers CEX LOB, spread, price impact and execution-quality concepts. Do not port AMM/constant-product/MEV formulas to BingX.
- Critical baseline discovery: production \`main\` remains \`e19e4bf7063606f36aae1a697b43a65e2a3481c2\`, \`main.py\` blob \`f7146677f4f59ef624c396e13453cca9236af3a3\`; research base \`research/market-walkforward-regimes\` is \`2c6df3c17e01ef0ed712e86248218f4baa27bc22\`, \`main.py\` blob \`c9583c3d9857d544e3898e8444fe061f07d3435d\`. The files differ. At inspected \`build_signal_b\`, decision logic is substantially aligned and quality formula equivalent, but production centralizes quality calculation and returns an extra \`vol_ratio\`; crucially production \`RISK_PERCENT=10.0\`, research copy \`RISK_PERCENT=2.0\`. Future production-baseline replay must pin production source; never use research branch sizing as production proxy.
- Upstream license files verified at exact pinned commits: both AGIPro and Jake repositories have MIT LICENSE. No upstream code copied or executed.
- Capture #46935600634 still needs status recheck; it was in progress at last checkpoint, old research SHA \`1afec153...\`, expected 4h end ~01:06 Moscow 2026-12-03; no artifacts at last check.
- No production code, DB/schema, B, C/D/E, risk/leverage/SL/TP, secrets, FadeHost or deployment changed. No orders. PR #129 remains draft and research-only.

## Trader Skills exact-head update — 2026-12-02 23:52 Moscow

- PR #129 latest branch head is now 499fe9a49c888e68eb46b95a69b0a4b96f8a2355 (PR head must be rechecked before merge). It includes strict next-minute no-lookahead alignment, source DB/WAL fingerprinting, directional SHORT/ LONG markouts, MFE/MAE clamping, OHLC sanity checks, and five regression tests.
- The research Python validation workflow now explicitly includes tests/test_trader_skills_signal_audit.py. Latest exact-head run #46968045848 targets 499fe9a49c888e68eb46b95a69b0a4b96f8a2355 and is pending; run #46967994678 is on older head caf832b5... and should not be used as final validation.
- Upstream audit nuance: AGIPro's slippage-modeling skill is DEX/AMM-first. Constant-product, priority-fee and MEV formulas are not ported to BingX CEX. Only total-cost accounting is retained; CEX costs must be calibrated from bid/ask, effective spread, depth impact, fees, funding and fill uncertainty.
- The trade-journal skill concerns actual executed trades; gold-bot signal records are not proof of fills. The new exporter produces hypothetical signal markouts only.
- No production change. PR #129 remains draft and research-only.

## Trader Skills adaptation checkpoint — 2026-12-02 23:50 Moscow

- User explicitly authorized using Trader Skills both as the assistant's analysis method and as research-only modules in gold-bot.
- Audited public upstreams: AGIPro claude-trading-skills pinned to 981e1d736cdc02bdc1c55c74ec9224e956414706; Jake Schincariol day-trader-skill pinned to 3d0f4ef6986f4984b7c6bd46f7ff4f87744c3abd. Both identify MIT licensing. No upstream code has been copied or executed.
- Compatibility finding: AGIPro regime detection, feature engineering, walk-forward, CEX microstructure, slippage and trade-journal methods are more applicable. Jake's scanner/entry/time-machine/risk workflow is mostly equity-session/Yahoo/Nasdaq oriented; only general closed-bar, replay and risk-check principles are portable. No blind port.
- Created draft research-only PR #129: https://github.com/danil0555/gold-bot/pull/129. Branch research/trader-skills-adaptation, base research/market-walkforward-regimes at 2c6df3c17e01ef0ed712e86248218f4baa27bc22, latest exact head a4c10279b54c675c2c0fe58383742b4f3068f843.
- PR #129 adds research/trader-skills/README.md (compatibility map), research/trader-skills/SKILL.md (assistant/research analysis protocol), scripts/trader_skills_signal_audit.py and deterministic tests. Exporter opens an explicitly supplied SQLite copy read-only; includes accepted signals/events and hypothetical 1/5/15/60/240m markouts from later 1m candles; no interpolation; ambiguous same-candle stop/target; hashes DB/WAL before/after; refuses overwrite. It is not a full decision ledger: rejected candidates are not persisted by production, market_candles are pruned, and this exporter does not model fills/costs/funding.
- Exact-head PR #129 workflow run #46967658840 is in_progress on a4c10279...; no pass claim until completed. Earlier run #46967595256 was on the previous head a1dae650....
- PR #128 exact-head validation run #46940487665 completed successfully on a355b0e531e23eb2bff12c7c0ae4040b55346b47; PR #128 remains draft/open pending review, not merged.
- PR #127 exact-head docs validation run #46940740568 passed on bbd63481fb3dcec9293ff4ae66650af46e1162ef; PR #127 remains open.
- Capture #46935600634 is still in_progress, pinned to older research SHA 1afec153..., no artifacts at last check. Start 18:05:54 UTC (21:05:54 Moscow); 4h expected window ends about 01:06 Moscow on 2026-12-03. Inputs are not exposed by run API; BTC/ETH/SOL is expected but not independently verified.
- Production main remains e19e4bf7063606f36aae1a697b43a65e2a3481c2; no main.py, production DB/schema, Strategy B, C/D/E, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. No orders. Keep PR #129 research-only and draft until exact-head tests and code review pass.

## Latest CI/capture checkpoint — 2026-12-02 21:28 Moscow

- Capture #46935600634 is still `in_progress`; its only job remains the read-only capture step. No artifacts yet. Started 21:05:54 Moscow, so the planned 4h window ends around 01:06 Moscow on 2026-12-03. Inputs are not exposed by the run API; BTC/ETH/SOL for 4h remains expected, not independently verified.
- PR #128 latest exact head: `a355b0e531e23eb2bff12c7c0ae4040b55346b47`; draft/open, based on research branch. The first full validation on earlier exact head `f0db2b56...` failed: 96 passed, 1 failed. Failure was a test expectation (trade coverage should be 75%, not 66.67%) in the new partial-coverage regression test. Corrected the assertion in `a355b0e...`.
- New full validation run #46940487665 is queued for exact head `a355b0e...`. A second run #46940357315 is in progress on older head `0bb9d4f...` and is pre-fix; do not treat it as final. Earlier failed run #46940244084 is the 96/1 result. Wait for #46940487665 before calling PR #128 green.
- The full validation job is labelled `syntax` by the repo workflow but logs show it does compileall, install requirements, import `main` with research-branch safety assertions (`REAL_TRADING_ENABLED=False`, add-ons disabled, research branch risk 2%, leverage 5), and run the deterministic strategy/research suite including `test_microstructure_data_quality.py`. Do not confuse this branch's 2% assertion with production main's 10% setting.
- PR #127 latest exact head at the last API check: `5fe10b9dd1da9aa5804c8bd00fa2dbaaf1e5fbf2`; open, based on main `e19e4bf...`. Validation run #46940438260 was in progress on the previous docs head `5fe10b9...`; further context updates may supersede/cancel it. Do not merge until a current exact-head result is verified.
- Research base workflow trigger adjustment commit `2c6df3c17e01ef0ed712e86248218f4baa27bc22` now appears in the merge checkout used by PR #128 (merge commit `76d0d5d...`); this enabled the PR validation workflow to run. The PR API's base SHA field still showed `1afec153...`, so verify current refs before further branch changes.
- Production main `e19e4bf...`, risk 10%, leverage 5x, manual-only, `REAL_TRADING_ENABLED=False`; no production code/DB/strategy/credentials/order/FadeHost/deployment change. Latest known FadeHost SHA remains `f077413...`, not verified against main.

## Latest continuation state — 2026-12-02 21:27 Moscow

- Capture #46935600634 remains `in_progress`; started 21:05:54 Moscow on `research/market-walkforward-regimes`, pinned to `1afec1539267147bfb11c156f9ff225460e3cb33`. Latest check 21:27:32 Moscow: no conclusion, no artifacts; capture step remains active. Run duration/symbol inputs are not exposed by the API, so 4h BTC/ETH/SOL is expected but not independently verified. Do not expect any assistant background polling; user can provide the run URL again after the expected completion time.
- PR #128 latest exact head: `f0db2b56b0834d4f9c7991b91b928543bd24b373`, base ref `research/market-walkforward-regimes`, base SHA reported by PR API `1afec1539267147bfb11c156f9ff225460e3cb33`; draft/open. It now includes explicit partial depth/trade coverage warnings and metrics, reverse feature-minute/closed-candle mismatch diagnostics, a regression test, and a validation-workflow pull_request filter change. Review comment #6156416585 plus follow-up comment #7354589436 document findings/fixes. No check runs on the latest exact head; do not merge. Earlier syntax-only run #46937246939 passed on old head `76a124...` only.
- An attempt was made to widen research-branch PR validation triggers (commit `2c6df3c17e01ef0ed712e86248218f4baa27bc22`); however, no PR workflow run or exact-head check has appeared, and the PR API still reports base SHA `1afec153...`. Treat CI triggering as unresolved; do not claim the validation path works.
- PR #127 documentation/continuity PR latest exact head is `daea33db425e06378e3dd6946168e5f030b3fd54`, base main `e19e4bf7063606f36aae1a697b43a65e2a3481c2`, open; no exact-head checks reported. Latest context/index/follow-up archive have been added to this branch. Do not merge without a suitable validation path.
- Main `e19e4bf7063606f36aae1a697b43a65e2a3481c2`; production risk 10%, leverage 5x, manual-only, `REAL_TRADING_ENABLED=False`; latest known FadeHost SHA `f07741335840ff4b22499eec4c5201290adf663b` remains unverified against main. No production runtime/DB/strategy/credentials/order/deployment changes.
- Continue by checking the capture after its expected 4h window, downloading/inspecting raw SQLite and applying the quality audit separately (the running workflow predates PR #128). Then exact-head test PR #128 via a confirmed trigger path; repeat bounded historicalTrades probe on a second symbol/time window. The production database still lacks a verified complete rejected-candidate ledger and SL/TP outcome writer; self-learning remains a research roadmap, not a finished production capability.

## Continuation checkpoint — 2026-12-02 21:25 Moscow

- Read-only capture run #46935600634: https://github.com/danil0555/gold-bot/actions/runs/46935600634. Started 18:05:54Z (21:05:54 Moscow), run 8, pinned to research commit 1afec1539267147bfb11c156f9ff225460e3cb33. Latest API check at 18:24:47Z still reports `in_progress`; capture step is active, event-study/artifact steps have not completed, and artifact list is empty. The run API does not expose the dispatched duration/symbol inputs; 4h BTC/ETH/SOL is expected but not independently verified. Earlier user-facing estimate of 01:10 Moscow is appropriate; do not state capture has completed.
- Draft PR #128: https://github.com/danil0555/gold-bot/pull/128; head `35694f786ece46fb8590973fe2cb4f9a07d09f14`, base research branch `1afec1539267147bfb11c156f9ff225460e3cb33`, 10 commits, 4 files. Read-only legacy capture quality audit. Static review found that partial depth/trade coverage could incorrectly yield `no_warnings_detected`, and feature-only timestamps were not checked against closed candles. Added explicit partial-coverage warnings/metrics, reverse feature-candle mismatch diagnostics and a regression test. Also expanded pull_request base filters in the PR's python-validation workflow to include `research/market-walkforward-regimes`.
- PR #128 has no check runs on its latest exact head; Actions run list for the feature branch returned zero. Initial syntax-only check run #46937246939 passed on the earlier head `76a1241759be69287dfbf7b8360a22162b21cd4f`; it is not full Python validation and does not validate the current head. Review comment #6156416585 records the original issues; code fixes are now committed, but tests remain unverified. Keep PR draft/open; do not merge until exact-head deterministic tests pass.
- A read-only review comment was posted to PR #128; no code was merged. Current capture run checks out the older commit and therefore does not include PR #128 audit changes. Its eventual raw DB must be audited with the current script after artifact retrieval, or a later capture can use the updated workflow.
- PR #127 remains open against main `e19e4bf7063606f36aae1a697b43a65e2a3481c2`; latest head `8b341030fe4b176b24b3110786185745d314c6a2`, 22 commits, no check runs on that exact head. Do not merge without a suitable validation path. This continuation checkpoint is being appended to the PR #127 docs branch.
- Main remains `e19e4bf7063606f36aae1a697b43a65e2a3481c2`; current production risk remains 10%, leverage 5x, manual-only signal workflow, `REAL_TRADING_ENABLED=False`. Latest known FadeHost SHA remains `f07741335840ff4b22499eec4c5201290adf663b`, not reverified against main. No production runtime, Strategy B, DB, credentials, orders, FadeHost or deployment changed.
- Current key research gap: production DB has no verified durable ledger of all rejected candidates and no verified SL/TP outcome writer. Build a separate immutable research ledger with no-lookahead labels before claiming autonomous self-learning.
- Next: wait for run #46935600634 to finish, inspect raw DB, data-quality audit, event-study and per-symbol coverage; then decide whether more UTC-day captures are needed. Re-run exact-head CI for PR #128 once a triggerable validation path is available. Repeat bounded historicalTrades probe on a second symbol/window after capture review.

# Trading Bot — latest verified context supplement

> Updated: 2026-12-02 after capture run #46935600634 started and research PR #128 was opened. See verified details below.

## Latest checkpoint — read-only capture and quality audit (2026-12-02)

- User supplied run URL: https://github.com/danil0555/gold-bot/actions/runs/46935600634.
- Run #46935600634 is the legacy Read-only BingX microstructure capture, run 8, on research/market-walkforward-regimes, pinned to 1afec1539267147bfb11c156f9ff225460e3cb33. At the latest check the job was still in progress at the capture step; preparation, dependency installation and input validation succeeded; event study and artifact uploads were pending; no artifacts existed yet.
- The API run object does not expose workflow input values. The expected user-selected parameters are 4 hours and BTC-USDT, ETH-USDT, SOL-USDT, but do not describe them as independently confirmed from the run metadata.
- The running capture is pinned to the old commit and is unaffected by subsequent research changes. It remains read-only, writes a separate SQLite database and does not place orders or modify production.
- New draft PR #128: https://github.com/danil0555/gold-bot/pull/128, branch research/legacy-capture-quality-audit, based on research/market-walkforward-regimes. Latest head after regex fix: 76a1241759be69287dfbf7b8360a22162b21cd4f. It adds a read-only legacy capture audit, tests, a capture workflow step/artifact and a research validation test entry. Audit covers SQLite integrity/FK checks, required schema, per-symbol closed-candle gaps, candle-feature alignment, trade/depth/derivatives coverage, collector reconnect/errors and expected WebSocket subscription acknowledgements. Tests are authored but no CI run has yet been verified for this draft PR. Do not call it validated or merge before exact-head tests.
- The current capture run #46935600634 does not contain PR #128's quality-audit step because its checkout is pinned to 1afec153...; apply the audit to a later capture or audit its downloaded DB separately.
- Repository-wide audit found numerous old draft PRs and divergent research branches. Some capture-v2 branches contain useful data-quality and pre-move discovery work, but are 92 commits behind main and touch main.py/workflows; do not merge wholesale. Salvage isolated research-only tools only after schema and provenance review.
- Current main main.py has RISK_PERCENT = 10.0, and main's Python validation asserts 10.0. An older research branch's validation asserts 2.0; do not confuse that stale research snapshot with current main or alter production settings during this research task.
- PR #127 remains the open documentation/roadmap PR. This checkpoint is being added to its docs branch; PR #127 is not merged.
- Production Strategy B, risk/leverage/SL/TP, production DB, secrets, order execution, FadeHost and deployment remain untouched. No real orders; no deployment authorized.

## Production signal-persistence audit — 2026-12-02

Read-only review of current main.py found:
- signals persists accepted, non-cancelled candidates; save_signal returns without a row for CANCELLED, setup_key duplicate and cooldown candidates.
- scan_market rejection reasons/stages are held in system_status and runtime logs, not a durable decision ledger.
- signal_events currently records creation and TTL expiry. No verified SL/TP/outcome event writer or result updater was found; signals.result exists but no writer was found.
- market_candles stores REST candles but prunes each market/symbol/interval to the latest 1,500 rows, so it is not a durable 180-day decision-time archive.
- Consequence: the production DB cannot currently support a complete learning loop for accepted and rejected decisions/outcomes. Design a separate research-only immutable candidate/decision ledger; do not modify production schema or duplicate accepted signal records without stable linkage and migration review.
- This is a static source review, not a live production DB inspection. No production DB was accessed or changed.

## Current open documentation PR — PR #127

- PR: https://github.com/danil0555/gold-bot/pull/127
- Title: Update bot continuity prompt and research self-improvement roadmap.
- Base: main at e19e4bf7063606f36aae1a697b43a65e2a3481c2.
- Adds the user's critical-thinking/project-wide review mandate, strategy discovery beyond B, a research-only self-improvement roadmap, Moscow-time handoff format, and planned_tasks/research-wide-strategy-self-improvement.md.
- No production code, strategy parameters, DB, credentials, order execution, FadeHost or deployment changes.

> Updated: 2026-12-02 (PR #126 docs archive merged; main e19e4bf7063606f36aae1a697b43a65e2a3481c2)

## Current open documentation PR — PR #127

- PR: https://github.com/danil0555/gold-bot/pull/127
- Title: Update bot continuity prompt and research self-improvement roadmap.
- Base: main at e19e4bf7063606f36aae1a697b43a65e2a3481c2.
- Current exact head: 0fc1f2557d1a12425b79116e2d1b71d45cd776ce; 9 commits, 6 changed files; documentation/roadmap only.
- PR is open and mergeable. At the latest check, no workflow runs and no commit status checks were returned for this exact head. Do not merge until the configured exact-head validation requirement is satisfied or the reason no CI is triggered is established and a safe alternative is documented.
- Adds the user's critical-thinking/project-wide review mandate, strategy discovery beyond B, a research-only self-improvement roadmap, Moscow-time handoff format, and planned_tasks/research-wide-strategy-self-improvement.md.
- No production code, strategy parameters, DB, credentials, order execution, FadeHost or deployment changes.

## Latest verified repository state — 2026-12-02

- GitHub `main`: `e19e4bf7063606f36aae1a697b43a65e2a3481c2`; PR #126 docs-only archive merged successfully.
- PR #126 exact head: `4d876bfb7d64fca73523d9616683d6b82898c480`; exact-head Actions run #46914373716 succeeded. Compile/import, safe defaults, deterministic production regressions, Strategy B REST/reversal/quality, WebSocket reconnect, bounded historicalTrades unit tests, BCH replay offline tests and early-reversal offline tests passed. Optional online diagnostic/replay/backtest stages were skipped.
- PR #126 merge commit: `e19e4bf7063606f36aae1a697b43a65e2a3481c2`. Changes are documentation-only; no production runtime, Strategy B parameters, DB, credentials, order execution, FadeHost or deployment changes.
- Research branch remains `1afec1539267147bfb11c156f9ff225460e3cb33`; 180-day walk-forward has no production-approved model. Multi-capture aggregation is implemented but has not yet been run on real multi-day captures.
- Next: user-started 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT from Actions UI on `research/market-walkforward-regimes`; then inspect artifact before further captures. The connector currently cannot dispatch workflows. No capture is verified running.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; it is not confirmed to match current GitHub main. Do not deploy/restart without separate explicit authorization.
- Production Strategy B, 10% risk setting, 5x leverage, SL/TP, production DB, secrets, signal delivery and manual-only execution remain unchanged; real exchange orders remain disabled.

## Previous checkpoints (historical; superseded by the verified state above)


## Latest verified repository state — 2026-12-02

- Main: `890efc1e519bcf2da5e64d6c24663fc536bca1bd`; PR #125 merged docs-only. Exact-head CI #46906747859 passed on `3a04efd41083a990fce9e700cfb9f97f0dc28357`.
- CI passed compile/import, safe defaults, deterministic production regressions, Strategy B REST/reversal/quality checks, WS reconnect, historicalTrades probe unit tests and offline BCH/early-reversal tools. Optional online diagnostic/replay/backtest stages were skipped.
- Research branch `1afec1539267147bfb11c156f9ff225460e3cb33`; post-merge run #46890032085 passed. 180d report: 28 symbols, no model approved; best 24h HGB PF 0.8732 / mean net -0.16013% at 12 bps. 3m microstructure smoke: 6 rows, zero events, insufficient clusters.
- Next: manually start one 4h read-only BTC/ETH/SOL microstructure capture from Actions UI. The current connector cannot dispatch workflows; no capture is running. Then inspect artifact before further sessions.
- Production main.py, Strategy B, risk/leverage/SL/TP, DB, credentials, signal delivery, order execution, FadeHost and deployment remain untouched.

## Previous checkpoints (historical; superseded by the verified state above)


## Current verified checkpoint — 2026-12-02

- Main: `ac41310734f15a31940ff4206672527fa06a8027` (PR #124 docs-only merge). PR #124 exact-head CI #46890496408 passed on `5a961565b530abd525d6f5e0ea1c7932ee3f02a7`.
- Research branch: PR #123 merge `1afec1539267147bfb11c156f9ff225460e3cb33`; post-merge workflow #46890032085 passed, including the microstructure smoke/event-study pipeline and 180d walk-forward report.
- 180d/28-symbol results at 12 bps: 24h Logistic 1,451 signals, mean net -0.53862%, PF 0.7716; 24h HGB 3,122 signals, mean net -0.16013%, PF 0.8732; 4h HGB 690 signals, mean net -0.55411%, PF 0.4712. No model approved. 1h and 12h families produced no signals; 4h Logistic also produced none. Costs of 20/30 bps worsened results.
- Three-minute smoke produced 6 BTC/ETH rows, zero event detections and insufficient clusters: pipeline validation only, not evidence of an edge.
- Next: one 4h read-only BTC/ETH/SOL capture, inspect artifact, then separate UTC-day captures and provenance-safe aggregation/holdout. Current GitHub integration has no workflow_dispatch action, so user must start the capture manually from Actions. No capture currently running.
- Production Strategy B, main.py, risk/leverage/SL/TP, DB, credentials, order execution, FadeHost and deployment remain untouched. No real orders; no production model.

## Previous checkpoints (historical; superseded by the verified state above)

> Canonical background: see `BOT_CONTEXT.md`. The authoritative current GitHub state is recorded at the top of this supplement and in the final checkpoint below; older dated checkpoints are historical.

## Current repository
- Current `main` before this documentation archive: `072c5117bb410c7e3a5a173f23816c348c440e5f` (PR #114 docs archive). PR #115 is merged only to research branch as `16bf637b49895d92e5e00d8ae88d52bf141fbe39`; do not confuse it with production main.
- Repository: https://github.com/danil0555/gold-bot
- Current `main`: `e028f50cabe80d062e35035b6129ffa2ba0d4795` (PR #112 docs archive merged; exact-head CI run #851 passed). Current `main.py` blob remains unchanged at `f7146677f4f59ef624c396e13453cca9236af3a3`.
- PR #103 merged: documentation archive for PR #102 and updated BingX historicalTrades API notes; exact-head CI run `46600024780` passed all 15 required steps; merge SHA `0ad5a77ac4887b46f434191a2e632f4c19d484f3`. Docs-only.
- PR #105 merged: documentation-only archive/context sync after PR #104; exact-head CI run `46600743985` passed all 15 required steps; merge SHA `fd70e76b1eefe76f776212dd8eccfcc620913915`.
- PR #106 merged: added a standalone, public-only historicalTrades cursor probe, deterministic offline tests and a manual `workflow_dispatch` workflow. Exact-head Python validation run `46615919662` (run #844) passed; PR head `2867f356d9d3b0642218416e50a80064eb7208d2`; merge SHA `7f4f9547d583ff8f48ea944ffcbee9a44ef77f12`. No production runtime/strategy/DB/order/deployment changes.
- PR #108 merged: documentation-only archive/context sync after PR #106; exact-head CI run `46616343162` passed; merge SHA `5999f421297c61316df0b38534a0958977d0859f`. No runtime changes.
- PR #110 merged: documentation-only checkpoint for PR #109; exact-head Python validation run `46642714143` (run #848) passed on `97ed9097a25d4d80fd87f9cc4ac92a1ac4fbdb8a`; merge SHA `896acce31e043e22794453e61113ae2610efa409`.
- PR #111 merged into research branch `research/market-walkforward-regimes`: prevents late WS trades/depth snapshots from recreating finalized minute aggregates and overwriting complete research rows; deterministic tests added. Push validation run `46650355005` (run #849) passed on exact head `9b90fe965756f185ba18551d263d57ea39908637`; research-branch merge SHA `d049007f9f729b154a5ed677f894bc9dc8ab91f8`. No production/main changes.
- PR #104 merged: pure read-only helper compares overlapping WS and REST 1m OHLCV by open_time, reports missing minutes and per-field deltas; offline tests cover exact match, mismatch, missing minute and no-overlap. Exact-head CI run `46600330748` passed all 15 required steps on `88b74622dbf1527c40749e14ac117466f5fc60aa`; merge SHA `50b936b378da6d1c1d648c2ffd408632fbef0f88`.
- PR #101 merged: documentation archive for PR #100 and WS provider coverage; exact-head CI run `46539871137` passed all required deterministic steps; merge SHA `21a916a5737beff18599c9059de169961c0515f`. Docs-only.
- PR #102 merged: per-symbol and global WS duplicate-ID, same-minute out-of-order and late-previous-minute counters exposed in system status; exact-head CI run `46599649686` passed all 15 required compile/import/deterministic test steps on `0ac5cf1102ac31c74f01291eb083944d31914d80`; optional live/research jobs skipped. Merge SHA `90746707338c4a85d701aa2736505d372e1cb903`.
- PR #99 merged: WebSocket provider sequence/coverage audit archive; exact-head CI `46539516450` passed all 15 required steps on `733d325b5d23168522cfb58f31ac053f7e317077`; merge SHA `fc7a622e7ffb03e7a1b835b99e4a27dfe5f81e15`. Docs-only.
- PR #100 merged: WS diagnostic minute OHLC now derives open/close from exchange event timestamps within the current minute; deterministic out-of-order regression test; exact-head CI `46539629194` passed all 15 required steps on `425cebd51f215ee8bca9590bbb2558d3f076f425`; merge SHA `6a67e52361d04d95e317b7b832f0381e8275293d`.
- PR #98 merged: documentation archive for PRs #95/#96 and WS coverage follow-up; exact-head CI run `46537422440` passed all 15 required steps on `2856c0fa429bfaa6ddfe750396af2cb677aa4c09`; optional live/research jobs were skipped. Merge SHA `f48768e691a7df4b59f26f78a8bcd1ef85ba8f3d`. Docs-only.
- PR #87 merged: Strategy B boundary tests; exact-head CI `46509486505` passed on `49a4c3e9f511b7152b19d00c0252926345d28ca7`.
- PR #88 merged: documentation archive; exact-head CI `46514325272` passed on `a46aea337b8896c1176c4d116e306279f25661e2`.
- PR #89 merged: scan-cap finalization and cancellation-before-lock regression tests; exact-head CI `46518260224` passed on `ce7687fe98a712f8a66a6ea004a8ff9766b10d09`.
- PR #90 merged: documentation archive; exact-head CI run `46518582391` passed on `fc86ca6cd2ff5805169e04bde479a233b776f3f9`; merge SHA `b3b17f1928b637d2683e9d97b6ba3b43ee113940`.
- PR #91 merged: preserve WebSocket trade frames arriving during subscription ACK wait; exact-head CI run `46528409814` passed on `570f92479a7683a3a467468264dc237055f75e04`; merge SHA `7cfecf9d3ac0c7ec790ecf476296366d6424adc7`.
- PR #92 merged: documentation archive and delivery reliability audit; exact-head CI run `46528741618` passed on `2f3f58cfb98a922a83eb30dff5f000a3399c5f87`; merge SHA `cba6d0e472bf73170d841b36d0d6c44a22b23667`.
- PR #93 merged: outbox design and migration gates; exact-head CI run `46530532636` passed on `364b1eaa07b48db74e9404d740f73545ae57d82f`; merge SHA `43ccabf5312126684929e7e7fcf40fed4b43130a`. Docs-only: no production code/schema/strategy/credentials/deployment changes.
- PR #94 merged: documentation archive for the outbox design; exact-head CI run `46535320151` passed on `598f2013afe332b26cfa14e4b24f8246cbb87759`; merge SHA `e64912cb8b2adeea46d7191de08bf044f6ff5b6d`. Docs-only.
- PR #95 merged: WebSocket diagnostic buffer now contains WS-only candles and is cleared across reconnect boundaries; exact-head CI run `46535892297` passed on `dca5285234ab32bd466a27807a31e8f67437f099`; merge SHA `e878c09911d65b658a9b01e96f4ea6436a01022d`. Strategy B remains REST-authoritative.
- PR #96 merged: tests minimum contiguous WS minute window, missing-minute gap, stale tail and not-yet-closed tail; exact-head CI run `46536775033` passed on `3e6179d9f10ce2dc6f44b7e107473ece6ddc6301`; merge SHA `9667b4067daf38307408269cdc906fa8f7e9ab01`.

## Delivery audit and outbox design
- `broadcast_signal()` selects `users.is_active=1` and does not consult `user_settings.notifications`, despite that preference column existing and defaulting to 1. Manual scan sends directly to the requesting user and bypasses broadcast. Confirm intended preference semantics before implementation.
- `scan_market()` is called by background and manual flows. Preserve distinct recipient scopes: background scan snapshots eligible active subscribers; manual scan snapshots only the initiating user. Enqueue each `(signal_id,user_id)` atomically with the signal row and `created` audit event.
- Design is in `planned_tasks/signal-delivery-outbox-design.md`. Proposed states: `pending|sending|sent|permanent_failure|unknown`; unique `(signal_id,user_id)`; lease-based claims; network I/O outside DB transaction.
- Exactly-once Telegram delivery cannot be guaranteed with SQLite alone. Ambiguous timeout/reset/crash after request may have reached Telegram must not be blindly retried; conservative design records `unknown` until an explicit resend policy is approved.
- No outbox schema or worker has been implemented. Production SQLite backup, `integrity_check`, `foreign_key_check`, migration review and failure/restart tests are prerequisites.

## Production constraints
- Strategy B only as production baseline; keep formulas, gates and thresholds unchanged absent evidence and explicit approval.
- Risk sizing 10% per signal; fixed leverage 5x; TP1 1.8R; TP2 3R. C/D/E remain disabled by default.
- BingX USDT-M Futures, Telegram signal generation only; real exchange orders remain disabled.
- No FadeHost deploy/restart, DB migration/recreation, secret changes or real orders were performed.
- Last known FadeHost deployed SHA: `f07741335840ff4b22499eec4c5201290adf663b`. Current GitHub main is not verified deployed. User must manually choose Redeploy (pull latest), not Restart, if later authorized; preserve env vars and persistent disk/DB settings.

## Bounded historicalTrades probe — PR #106 (2026-12-01)
- Added `scripts/bingx_historical_trades_cursor_probe.py`: captures one 5–30 second public Swap `@trade` sample, then makes at most three public REST historicalTrades calls for one symbol, with 1.1-second spacing and limit 10. It compares exact WS `t` and REST `id` strings, observes returned ordering and cursor inclusion, and emits a JSON artifact.
- Added offline tests in `tests/test_bingx_historical_trades_cursor_probe.py`; exact-head CI passed in run `46615919662` (run #844), including compile/import and the full deterministic suite. One earlier compile failure from an escaped newline was corrected before the passing exact-head run.
- Manual workflow: `.github/workflows/bingx-historical-trades-cursor-probe.yml`; run `46620755687` completed successfully on main SHA `5999f421297c61316df0b38534a0958977d0859f`. Artifact `15473081453` (`bingx-historical-trades-cursor-probe`) was downloaded and independently parsed.
- Official docs: REST `fromId` is a starting trade ID, timestamp is required, response `id` is a string, max limit 100 and rate limit 1/s/IP; WS trade `t` is a string ID and `T` is event time. The docs do not guarantee WS/REST ID namespace equivalence. See https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.
- Observed BTC-USDT result (2026-12-01 09:52:21 UTC; 12-second WS sample): 59 WS trades; all 59 WS `t` values appear in the first REST `id` page (59/59 overlap). REST response order was `mixed`. The WS cursor `771208080` was returned in the REST page requested with `fromId` (at zero-based index 989 of 1,000); the report flag agrees with the serialized ID list. The first REST-page ID `771207084` was not present in the subsequent page requested with that cursor (`first_rest_cursor_inclusive_observed=false`). All report invariants checked against the exact ZIP: WS cursor flag/list membership, first REST cursor flag/list membership, WS IDs subset of latest REST IDs, and request cap (3/3) all agree.
- Interpretation: this single sample supports a shared observed WS/REST ID namespace and shows that this particular `fromId` request returned its WS cursor near the end of the page. It does not establish a stable ordering, universal inclusive/exclusive rule, pagination direction, retention, or safe reconnect backfill. Do not implement backfill or promote WS candles from one sample. An earlier assistant-side list-membership check was mistaken; the raw artifact itself is internally consistent.

## WebSocket provider coverage audit (2026-12-01)
- Current source reviewed at main f48768e691a7df4b59f26f78a8bcd1ef85ba8f3d; main.py blob SHA 2b1460267a78449deb6ed515d413a4e65b95f15c. No runtime edits made.
- BingX Swap trade WS documents t as a string trade ID and T as trade timestamp in milliseconds; the published schema does not expose a per-symbol sequence number or delivery cursor. Do not treat t as a monotonic sequence without provider confirmation.
- Runtime deduplicates t in a bounded 5,000-ID per-symbol set, but does not detect missing IDs or quantify per-symbol expected-vs-received coverage. PR #100 now derives same-minute open/close from earliest/latest event timestamp T; equal-millisecond ties remain arrival-ordered. Events from an earlier minute than the current minute are still ignored. This improves diagnostic OHLCV ordering but does not establish feed completeness and does not affect Strategy B because the signal path uses REST klines.
- BingX Swap REST lists /openApi/swap/v1/market/historicalTrades with fromId and max limit 100, but the codebase has no reconnect backfill. Before relying on it, empirically verify whether WS t and REST id share the same ID namespace, fromId inclusivity/order, pagination boundaries, retention and rate limits.
- Candidate reconciliation: compare each completed WS minute against REST 1m OHLCV by symbol/open_time; record exact mismatches and invalidate the affected diagnostic window. A matching candle is a useful check, not proof that every individual trade was delivered. Also evaluate @kline_1m as a provider-built comparison stream; it does not itself establish a sequence/completeness guarantee.
- Decision: WS remains diagnostic-only; REST remains authoritative for Strategy B. Do not promote WS candles based only on ACKs, stream_epoch, timestamp continuity, or trade-ID deduplication.
- Official references: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md

## Other verified audit results
- PR #89 pins B-only signal-cap finalization and cancellation while waiting for `_scan_lock`.
- PR #91 fixes one WebSocket startup gap: decoded trade payloads arriving while waiting for subscription ACKs are routed into the diagnostic aggregator. Reconnects still do not backfill missed trades; stream epoch is not a completeness guarantee; minute gaps/coverage are not reconciled. WS remains diagnostic-only; REST 1m remains authoritative for Strategy B.
- Signal delivery currently has no durable per-user ledger/retry queue. A crash after signal persistence but before/during broadcast can lose a notification; a blind retry after an ambiguous send can duplicate it.
- PR #21 remains held pending actual production SQLite integrity/FK evidence; atomicity changes already landed in PR #53.
- Early-reversal research remains disconnected from live signals; results do not validate a production edge.

## Research collector late-minute integrity — PR #111 (2026-12-01)
- Audited `scripts/market_data_collector.py` on `research/market-walkforward-regimes` and found that after `flush_before()` persisted a minute, a late trade/depth event could recreate the same `(symbol, minute_ts)` pending window. Its later `INSERT OR REPLACE` could overwrite the complete minute with a partial fragment and corrupt event-study features.
- PR #111 adds an in-process finalized-minute guard. Late trades and depth snapshots for a flushed minute are discarded and counted in `late_trade_events` / `late_depth_events`; `flush_all()` also marks elapsed windows finalized. Regression tests verify the previously persisted trade/depth aggregate remains unchanged and that elapsed windows finalized by `flush_all()` reject late trades.
- Exact push validation run `46650355005` (run #849) passed on `9b90fe965756f185ba18551d263d57ea39908637`: compileall, research-branch safe-default import and deterministic strategy/research tests. PR #111 merged into `research/market-walkforward-regimes` as `d049007f9f729b154a5ed677f894bc9dc8ab91f8`.
- Scope remains isolated to the research collector and its tests. GitHub `main` remains `896acce31e043e22794453e61113ae2610efa409`; production `main.py` blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`; no FadeHost deployment, production DB, Strategy B, risk, leverage, SL/TP, credentials or orders changed.
- Limitation to retain: finalized-minute keys are held in memory for the collector process. The current Actions capture uses a fresh temporary DB per run; if a future workflow resumes/reuses a research DB across process restarts, load existing finalized `(symbol, minute_ts)` rows from SQLite before accepting new events.

## Continuity
This file and `chat_history/` contain structured project summaries, not full transcripts of every prior ChatGPT conversation. At each new project session, read this supplement, `BOT_CONTEXT.md`, `chat_history/INDEX.md`, the newest session summary and relevant `planned_tasks/` files, then verify GitHub/CI/deployment state.


## Current probe decision
- The run `46620755687` resolves the manual-dispatch task for PR #106. Do not create a code fix for the previously suspected cursor-report inconsistency: reinspection of the original ZIP confirms the flag and serialized list agree. Keep WS diagnostic-only and Strategy B REST-authoritative. The next useful evidence is a second bounded run (ideally another symbol or time window) plus closed-minute WS/REST OHLCV reconciliation, not production backfill.


## Hourly candle-gap integrity and 180-day walk-forward — PR #113 (2026-12-01)
- PR: https://github.com/danil0555/gold-bot/pull/113
- Research-only PR #113 was merged into `research/market-walkforward-regimes`, not `main`, using exact expected head `2b65dab32802a6df6d2bb1b02619d9bfb1895aaa`; merge SHA `aec4d46becb9ffc4cc6ee50535a4aa176c6fbd0e`.
- Exact-head GitHub Actions run #856: https://github.com/danil0555/gold-bot/actions/runs/46677622427 — job completed successfully. Deterministic tests passed; read-only 3-minute microstructure capture and event-study smoke completed; full 180-day BingX walk-forward completed and artifact `15503718154` was downloaded and inspected.
- Code changes on the research branch: `regularize_hourly_frame()` reindexes BingX and Binance hourly frames onto exact UTC-hour grids without filling gaps; percentage-change calculations use `fill_method=None`; current missing signal candles cannot be forward-labelled. Report includes missing/off-grid candle coverage, per-symbol held-out metrics and robust return-tail diagnostics (winsorized mean, P01/P99, min/max, top-1%-positive-PnL share).
- 180-day report: 30 current-volume-selected contracts, 4,559 expected hourly rows each, 37 features, three expanding walk-forward folds (60d minimum train / 30d validation / 30d test / 30d step). One symbol, `NCSINASDAQ1002USD-USDT`, had 49 missing hours (1.075%; largest gap 49h); other 29 had no missing/off-grid rows in the observed first-to-last window. This does not measure leading/trailing fetch-window gaps.
- At 12 bps screening cost: 1h models produced zero held-out signals; 4h logistic produced 796 signals (1.24% coverage), mean +0.37177%, winsorized mean +0.40708%, median +0.47378%, 59.8% positive, PF 1.4107, but 72h-clustered SE 0.37819% is as large as the mean and validation selected a candidate in only one of three folds; no deployment approval. At 30 bps, mean remains +0.19177% but PF falls to 1.1955 and uncertainty remains.
- 12h logistic: 924 signals, mean -1.88825%, median -0.65212%, PF 0.6639; reject. 24h logistic: 756 signals, mean +7.82443%, winsorized +6.23898%, median +0.99558%, PF 2.1767, but max +710.01%, min -331.43%, top 1% positive PnL share 36.81%, clustered SE 9.67371%; extreme tails and uncertainty make the headline mean unreliable. Do not treat 24h as a validated edge. Histogram gradient boosting had zero held-out signals on all horizons in this run.
- Interpretation: the only positive-looking candidate is 4h logistic, but it does not clear uncertainty/validation-fold robustness. No model is approved for Strategy B or live use. This is a research screen, not an execution/portfolio backtest; it omits funding cashflows, portfolio sizing, overlapping positions, margin, liquidation history and exchange execution simulation, and uses the current listed universe (survivorship/current-volume bias).
- Microstructure event-study smoke had only 6 rows / about 2 minutes and zero event observations; it is a pipeline smoke test, not statistical evidence. A meaningful event study needs at least 60 minutes history; target a 4-hour read-only capture.
- PR #113 does not touch `main.py`, production Strategy B, DB schema/data, credentials, order execution or FadeHost. Research branch head after merge is `aec4d46becb9ffc4cc6ee50535a4aa176c6fbd0e`. Verified GitHub `main` remains `e028f50cabe80d062e35035b6129ffa2ba0d4795`; deployed FadeHost SHA remains unverified beyond prior user evidence `f07741335840ff4b22499eec4c5201290adf663b`.
- Next research priorities: (1) 4h microstructure capture for BTC/ETH/SOL with at least 60 minutes history, ideally 4h; (2) repeat bounded historicalTrades cursor probe on a second symbol/time window (ETH-USDT) before any backfill design; (3) inspect extreme 24h return observations and contract/listing anomalies before trusting any longer-horizon signal; (4) add leading/trailing expected-window coverage diagnostics; (5) preserve Strategy B and REST-authoritative production path unchanged.


## Full-window label integrity and 180-day walk-forward audit — PR #115 (2026-12-01)
- PR #115: https://github.com/danil0555/gold-bot/pull/115
- Research-only branch `research/walkforward-outlier-audit` merged into `research/market-walkforward-regimes`, not production `main`.
- Exact PR head: `4a291236490850d4601a0b92d7d3861412683136`.
- Exact-head Actions run #867: https://github.com/danil0555/gold-bot/actions/runs/46716759790 — completed successfully. Compile/import, deterministic tests, read-only BingX microstructure smoke, event-study smoke, 180-day walk-forward and artifact uploads all succeeded.
- Research merge commit: `16bf637b49895d92e5e00d8ae88d52bf141fbe39`.

## PR #115 changes
- Full expected hourly fetch-window coverage: leading, internal and trailing missing bars, off-grid rows and largest gap.
- Bounded best/worst signal attribution rows per horizon/model.
- Forward target labels now require every candle from next-open entry through horizon close to be present; valid endpoints no longer allow a label to bridge an internal missing candle.
- Regression tests cover 4h and 24h windows with valid endpoints but an internal missing candle.
- Stabilized collector kline test fixture to use one captured wall-clock timestamp and avoid minute-boundary flakiness.
- No production code, Strategy B, DB, credentials, orders or deployment changes.

## Artifact #867 — 180-day findings
- Artifact: `market-walkforward-regimes-180d`, ID `15525326921`; inspected from exact run #867.
- 30 symbols, 4,559 expected hourly rows each, 37 features, 3 expanding walk-forward folds.
- Full-window data quality: 28/30 symbols have no missing/off-grid rows; `NCSINASDAQ1002USD-USDT` has 49 internal missing hours (1.075%, largest gap 49h); `NCSKANTHROPIC2USD-USDT` has 2 internal missing hours (0.044%); no leading/trailing gaps in this fetched window. EVAA has complete hourly coverage.
- At 12 bps: 1h Logistic and HGB produced zero signals.
- 4h Logistic: 805 signals; mean net -0.02310%, winsorized mean +0.01355%, median +0.08678%, PF 0.9777, clustered SE 0.36777%; only fold 2 was a validation candidate, folds 1 and 3 abstained. Not robust.
- 4h HGB: 1,306 signals; mean -0.16944%, median -0.04338%, PF 0.8342; only fold 3 candidate, folds 1 and 2 abstained.
- 12h Logistic: 1,109 signals; mean -1.69105%, median -0.50168%, PF 0.6730; one fold candidate but two abstained. Reject.
- 24h Logistic: 454 signals; mean +6.33905%, winsorized mean +7.77671%, median +1.15160%, P01/P99 -78.36%/+193.62%, min/max -352.63%/+311.41%, clustered SE 8.35944%; 258/454 signals are EVAA. Fold 1 abstained, folds 2 and 3 were candidates. The mean is not robust; the clustered uncertainty exceeds the mean and EVAA concentration/extreme tails remain material.
- 24h HGB and 12h HGB produced zero signals.
- Screening costs 20/30 bps did not change model eligibility; 4h Logistic mean declines to -0.10310% / -0.20310%; 24h Logistic mean remains positive but uncertainty and concentration persist.
- None of the models is approved for production. This remains a research screen, not an executable portfolio/strategy backtest.

## Interpretation and constraints
- EVAA extremes are not explained by missing hourly bars in the report. They may reflect genuine extreme contract price movement or contract/data anomalies; do not silently exclude observations. Next investigation must inspect raw entry/exit prices and contract specifications around the outlier timestamps.
- Current universe is selected using current quote volume and currently listed contracts; survivorship/listing bias remains.
- Historical trade-by-trade order flow, liquidation/OI history, funding cashflows, portfolio sizing, overlapping positions, margin and exchange execution are not simulated.
- Keep production Strategy B unchanged, real orders disabled, WS diagnostic-only and REST candles authoritative. No FadeHost deployment/restart, DB mutation, risk/leverage/SL/TP change.

## Next tasks
1. Inspect EVAA raw hourly OHLC and contract metadata around 2026-11-29 extreme 12h/24h signals; verify whether returns reflect genuine price moves, contract redenomination/listing anomalies or source data discontinuity. Keep raw and sensitivity results.
2. Run a 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT; require >=60 minutes before interpreting event study.
3. Repeat bounded historicalTrades cursor probe on ETH-USDT or another symbol/time window; no reconnect backfill from one sample.
4. Evaluate historical universe membership/delisted contracts and later add funding, fees/spread/slippage, sizing, overlap/margin and execution assumptions.
5. Keep research outputs disconnected from production signals.


## EVAA outlier source audit — PR #117 checkpoint (2026-12-02)
- PR #117: https://github.com/danil0555/gold-bot/pull/117 — research-only, base `research/market-walkforward-regimes`; do not merge to `main`.
- Initial exact-head run #872: https://github.com/danil0555/gold-bot/actions/runs/46741510534 — success on `7369480600f0bf48d7265fff908366282ae33dcf`. Compile/import, deterministic research tests, EVAA helper regression tests and read-only source audit all passed. Artifact `15538321664` (`evaa-outlier-source-audit`) inspected.
- Original artifact covered 39 of 40 EVAA rows present in run #867 24h Logistic best/worst outlier lists. Review against original run #867 artifact `15525326921` identified the omitted anchor `2026-11-16T04:00:00Z` (SHORT; raw forward return +41.3409090909%). The underlying last/mark hourly rows were present in the raw arrays; manual reconstruction gives last-price return +41.3409090909% (exact run #867 match) and mark-price +41.4928316772%.
- Corrected PR #117 head `1229549813d407d64c124bdf20f94a70c615fea9` passed exact-head run #874: https://github.com/danil0555/gold-bot/actions/runs/46753865352. All deterministic tests, EVAA helper regression tests, read-only source audit and artifact upload passed. Corrected artifact `15543386986` was downloaded and inspected. It contains all 40 anchors for last, mark and Binance sources; last and mark each reconstructed all 40 with zero missing/invalid bars. PR #117 was merged into `research/market-walkforward-regimes` only as merge commit `b443382d3675a198e2b669a45a094e920beb4a18`; it was not merged to main.
- Source evidence from artifact #872: BingX last-price and mark-price each returned 479 consecutive hourly OHLC rows (zero non-hourly gaps) across the fetched interval. All 39 original scripted anchors reconstructed with zero missing/invalid bars and zero difference between last-price reconstructed returns and run #867 raw returns. Adding the omitted 40th anchor from the already-downloaded raw OHLC gives 40/40 exact last-price matches to run #867. Across the 40 anchors, mark-price returns differ from last-price by at most 0.879680 percentage points (mean absolute difference about 0.2418 pp); both series show the same extreme directional episodes.
- Largest BingX discontinuity: 2026-11-14 14:00 UTC, last-price close-to-close +69.33%, intrabar high/low range 74.91%; mark-price +69.52% and 74.74% intrabar range. Later extreme hourly ranges/jumps also appear in both series. This strongly argues against an isolated last-price-only corruption, but does not independently prove executable fills or historical contract terms.
- Current public contract metadata reported EVAA-USDT active (status 1), contract size 0.001, launchTime present; metadata is current, not a historical snapshot. Binance USD-M archive returned no EVAA candles; absence is not evidence BingX is wrong. Historical OHLC is not bid/ask execution data. Do not remove, clip or winsorize these observations.
- Interpretation: the 24h EVAA tails appear to be genuine BingX reference-price movements rather than a last-price-only artifact. The underlying cause (thin liquidity, contract-specific repricing, market event or other market microstructure) is not resolved. Treat EVAA concentration and extreme-tail effects as a serious robustness warning; no model is approved for production.
- Production boundary unchanged: no main.py/Strategy B/risk/leverage/SL/TP/DB/credentials/order-execution/FadeHost changes; real orders remain disabled. Research PR only.
- Resume: validate and merge the documentation-only archive PR #118 to main after exact-head CI; verify main SHA. Research PR #117 is already merged only into `research/market-walkforward-regimes`. No production deployment.


## EVAA source audit — final verified result (2026-12-02)
- Corrected exact-head run #874: https://github.com/danil0555/gold-bot/actions/runs/46753865352 — success on `1229549813d407d64c124bdf20f94a70c615fea9`. All 40-anchor helper regression checks and read-only public source audit passed.
- Corrected artifact ID `15543386986` (`evaa-outlier-source-audit`) inspected. It contains 480 hourly rows each for BingX last and mark price; both timestamp series are strictly hourly with zero gaps. All 40 EVAA run #867 best/worst rows reconstruct with complete signal candle and 24-hour holding windows; zero missing or invalid OHLC bars.
- All 40 BingX last-price forward returns match the original run #867 `raw_forward_return_pct` exactly (max absolute difference 0.0). Mark-price returns differ from last-price by at most 0.879680 percentage points; mean absolute difference 0.241784 pp. The 2026-11-16 04:00 UTC omitted anchor was added and verified: last +41.340909%, mark +41.492832%.
- Largest hourly discontinuity remains 2026-11-14 14:00 UTC: last close-to-close +69.33%, intrabar range 74.91%; mark +69.52%, intrabar range 74.74%. Extreme moves appear in both BingX reference series.
- Binance USD-M archive returned zero EVAA rows; cannot provide independent exchange confirmation. Current contract metadata is not a historical snapshot; OHLC is not executable bid/ask fill data.
- Conclusion: last-price-only corruption is unlikely. Root cause of EVAA repricing remains unresolved; could involve thin liquidity or contract-specific market behavior. Preserve all outliers. EVAA concentration/extreme tails make the 24h model result non-robust; no model is approved for production.
- PR #117 merged into research branch only: `b443382d3675a198e2b669a45a094e920beb4a18`. No main/runtime/Strategy B/DB/credentials/order/deployment changes.
- Documentation archive PR #118 is the only remaining task in this checkpoint; main remains `b001e633b016a3a24d97938ebb9352f874090cda` until PR #118 is validated and merged.


## Authoritative current state — 2026-12-02 (supersedes earlier pending-PR notes in this file)

- Current GitHub `main`: `4a239e81c95135fdd34ab83378d0ccd532fbc910`.
- PR #119 documentation-only archive merged: https://github.com/danil0555/gold-bot/pull/119. Exact-head CI #879 passed on `593068fa418df2a9ab49879e3d09fba3dc86df65`; run #878 on the same head also passed. Main merge SHA: `4a239e81c95135fdd34ab83378d0ccd532fbc910`.
- PR #118 was an abandoned duplicate documentation PR; it was closed without merging. Do not treat it as pending.
- PR #117 merged only into `research/market-walkforward-regimes` as `b443382d3675a198e2b669a45a094e920beb4a18` after exact-head CI #874 passed and corrected artifact #15543386986 was inspected.
- EVAA final result: 480 consecutive hourly rows each for BingX last and mark; 40/40 last-price reconstructed returns match run #867 exactly; zero missing/invalid OHLC bars across the 40 forward windows. Mark-price corroborates the extreme paths (max absolute return delta 0.879680 pp; mean absolute 0.241784 pp). Binance USD-M archive has no EVAA data. Last-price-only corruption is unlikely, but the root cause remains unknown; retain all outliers and keep models research-only.
- No production code, Strategy B parameters, risk/leverage/SL/TP, DB, credentials, order execution or FadeHost deployment changes. Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; it is not confirmed to match current main.
- Next: read-only 4h microstructure capture BTC/ETH/SOL (>=60 usable minutes for event-study interpretation), repeat bounded historicalTrades cursor probe on a second symbol/window, then continue regime-aware walk-forward and realistic execution-cost research. No production changes without separate evidence and authorization.


## Authoritative checkpoint — 2026-12-02 (after PR #121)
- Main remains `bfd60b52a83debad85888efa380f2d97b52610d2`; no production files were changed.
- PR #121 merged only into research branch `research/market-walkforward-regimes`: https://github.com/danil0555/gold-bot/pull/121. Merge SHA `adeefafa6687e64a505868c55d94345af44f8dc5`. Exact-head CI #46848013993 passed on `7bd05864f9d2d33f0c50f4b052c9bc348047ef0a`. Post-merge branch workflow #46848242685 was still running at checkpoint.
- Material fix: event-study evaluator previously scored all four microstructure event families as LONG. It now applies explicit LONG/SHORT hypothesis direction, negating SHORT forward returns before costs, and adds a four-independent-24h-cluster inference gate plus regression tests.
- A single 4-hour capture is exploratory/collector validation only; at most one 24h cluster. Need at least four independent 24h clusters and a provenance-safe multi-capture merge/chronological holdout before inferential claims.
- Current capture workflow accepts 2.5–4.5h and uploads per-run artifacts separately; it does not yet aggregate multi-day runs. Next: verify #46848242685, implement safe multi-capture aggregation, then ask user to launch the first 4h capture. Do not request repeated runs until aggregation exists.
- Old PR #10 directional branch was divergent; only the narrow correction was ported. Do not merge old research lineages wholesale.
- Production Strategy B, risk/leverage/SL/TP, DB, credentials, signal delivery, orders and FadeHost remain untouched; no model approved for production.


## Authoritative checkpoint — 2026-12-02 (after PR #123)

- Current main includes PR #122 docs-only archive at `4932b35b48cddf6e09fe47be8d5970a9847c09e3`; no production files were changed by PR #122.
- PR #123 merged only into `research/market-walkforward-regimes` as `1afec1539267147bfb11c156f9ff225460e3cb33`; exact PR head `2392342f3a99cf75379f7a983af66387e7e1124b`. Exact-head CI run #46889841218 passed: compile/import, 92 deterministic strategy/research tests and 5 EVAA tests.
- First expanded CI run #46889508224 caught a missing `derivatives_snapshots` table in the new holdout test fixture; fixture was corrected and exact-head CI passed. Do not hide this initial failure when auditing the change history.
- Post-merge research workflow #46890032085 on merge SHA `1afec153...` was still running at this checkpoint; verify final result before saying the research branch is fully green.
- PR #123 adds `scripts/merge_microstructure_captures.py`, `scripts/microstructure_holdout.py`, regression tests, `.github/workflows/microstructure-multicapture-aggregate.yml` and `docs/microstructure-multicapture-aggregation.md`.
- Merger is specific to the current legacy schema from `scripts/market_data_collector.py`; it is not the capture-v2 merger. Inputs are read-only; exact schema/PK, SQLite integrity and FK checks; non-empty WAL sidecars are rejected; duplicate file contents/paths, conflicting natural-key rows and existing output paths are rejected. Identical overlaps deduplicate while retaining per-source row provenance. Output is atomically created only after checks pass.
- Source manifest records source SHA-256, path, byte size and table time bounds; collector events retain source ID and original event ID. Gaps are reported, not interpolated.
- Coverage gate requires each symbol to have at least four common qualifying UTC dates with >=60 paired closed candle/feature minutes per date. This is not four full continuous 24-hour captures and is only a minimum screening gate.
- Event-study rolling thresholds/returns now reset at missing-minute/capture boundaries. Holdout evaluator reserves latest common qualifying date, uses at least three earlier dates for training summaries, purges at least 15 minutes before holdout and clips labels to the holdout window.
- New manual aggregation workflow accepts successful capture workflow run IDs, downloads `bingx-microstructure-capture` artifacts, merges them and outputs corrected event-study and chronological holdout reports. It is not yet run on real multi-day captures.
- Next: verify post-merge CI; then first 4h read-only BTC/ETH/SOL capture. Inspect one artifact before requesting more sessions; later collect separate UTC-day runs and aggregate. Four dates are a minimum gate, not evidence of profitability.
- Production Strategy B, risk/leverage/SL/TP, main.py, production DB, credentials, Telegram signal delivery, real-order settings, FadeHost and deployment remain untouched. No model approved for production.


## User's standing development mandate — 2026-12-02

- The user explicitly requires independent critical judgement: do not reflexively agree; challenge unsupported assumptions, assess the whole project rather than only the last message, and explain safer/better alternatives. Separate facts, evidence, hypotheses and plans.
- Research is not Strategy-B-only. Keep Strategy B as frozen production baseline; research B, C/D/E hypotheses, addons and new independent strategies, LONG/SHORT, multiple market regimes/horizons. C/D/E/addons remain production-disabled until separately approved.
- Current self-learning status: data collection and offline research tools exist, but no proven autonomous loop currently learns from every live signal outcome and automatically improves production. Build this as a research-only pipeline: immutable decision/rejection ledger; no-lookahead outcome labels; error attribution (false positives, missed moves, timing, regime, data/execution); champion/challenger comparison; shadow mode; purged chronological walk-forward and untouched holdout; realistic fees, spread, slippage and funding; promotion gate. Never self-modify production rules from recent outcomes.
- Market-event research should combine provenance-checked trades, order-book/depth, candles, mark/index prices, funding, OI and liquidations when historical coverage supports it. Keep gaps/outliers visible; avoid survivorship and look-ahead bias.
- Faster/low-effort workflow: reuse existing scripts; one prioritized roadmap; research-only vertical slices; deterministic tests; one coherent research branch; automate safe GitHub Actions stages and artifact chaining; report only milestones; ask the user for one manual action only when the current connector cannot do it (e.g. workflow_dispatch), then use the run URL rather than ZIP/screenshots/log dumps.
- At each substantial milestone, synchronize BOT_CONTEXT.md, BOT_CONTEXT_LATEST.md, chat_history/INDEX.md, a concise dated summary and relevant planned_tasks entries. Do not create a summary for every short “Продолжай”.
- Never claim unstarted workflows or unverified learning. No production strategy/risk/leverage/SL/TP/DB/secrets/order/deployment changes without separate current approval.
- Every bot response must finish with the user's next action (or explicitly none) and a next-contact interval plus the corresponding exact Europe/Moscow (UTC+3) clock time, calculated from the current time source. No claim of background work or proactive messaging.
