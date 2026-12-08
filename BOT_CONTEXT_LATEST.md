# Latest project checkpoint — 2026-12-04

## Verified GitHub state — 2026-12-04

- Production GitHub main is `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d` after docs-only PR #136 merged. Production `main.py` blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`. Last known FadeHost SHA is historical and not reverified; no deployment/restart was performed.
- Research base `research/market-walkforward-regimes` now includes PR #138 at squash merge commit `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`, after PR #135 validator merge at `b223fe0e15e3614325b38ce96d3aa2f388443b30`. Both are research-only; neither changed production.
- PR #135 exact-head CI #47208082707 passed on `7cc4685ef07e83ae943106982216319d1d043f2a`: 141 deterministic tests + 5 EVAA tests; optional live research stages skipped.
- PR #138 exact-head push CI #47209697798 and PR CI #47209894566 passed on `6896dcee6e2e268df513803a1512ed3d2cc54e22`: 148 deterministic tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage.
- The 180-day spot-perpetual backtest reported 99.93% data coverage and 13 closed trades total: ADA 10, LINK 2, LTC 1; BTC/ETH/SOL/XRP/DOGE had zero. All 13 net trades were positive, but the sample is too small to infer an edge and profit factor is undefined because there were no losses. Model assumptions included 1h basis entry 0.45%, target 0.05%, spot fee 0.10%, swap fee 0.05%, synthetic slippage 0.02% per fill and no historical order book. This is a separate basis-arbitrage research stage, not the core futures-scalping Strategy B.
- Validator `scripts/decision_ledger_validate.py` is offline structural validation only. It rejects duplicate JSON keys/non-standard NaN/Infinity, malformed schema and IDs, invalid event ordering, incomplete scan lifecycles, missing feature provenance, non-UTC timestamps and look-ahead candle/feature inputs. It does not collect production events, prove source authenticity, model fills or establish strategy edge.
- PR #137 was closed unmerged because its branch diverged from the updated research base. Its replacement PR #138 merged successfully; the importer preserves scan-log and signal-markout streams separately with SHA-256 provenance and stable source keys, and deliberately does not infer a scan-to-signal join.
- PR #139 is the documentation-only follow-up against main. It updates canonical context, index, summary and roadmap to record PR #138 and its evidence. Exact-head CI is pending; do not merge until it passes.
- No production code, DB/schema, Strategy B parameters, C/D/E activation, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. Real order placement remains disabled.

## Four-hour BingX capture — run #46935600634
- Completed successfully on research commit `1afec1539267147bfb11c156f9ff225460e3cb33`.
- Capture artifact ID `15660041942`; event-study artifact ID `15659428745`. Raw SQLite SHA-256: `b4b9cd1d51853a6c6f83849203d99826ef7c2e8f388a8b17e795e5e959e02d84`.
- 7 symbols: BTC, ETH, SOL, XRP, ADA, DOGE, LINK. Database: 1,687 closed candles (241 per symbol), 1,680 feature rows, 3,360 derivatives snapshots, 29 collector events. Feature/depth coverage 99.59% per symbol; 240 minute features per symbol; no missing minute intervals between first and last candle. The first closed candle per symbol had no paired feature row.
- Collector stores spread in bps as `(best_ask-best_bid)/mid*10,000`; depth fields are aggregated average USDT value across top 5/top 20 levels. They are descriptive aggregates, not full price-level books.
- Read-only CEX profile from PR #129 was run against the downloaded capture DB with no fee assumption. Median observed spread (bps): BTC 0.0168, ETH 0.0599, XRP 1.0679, LINK 1.1169, SOL 1.2024, DOGE 1.7014, ADA 6.8178. Median displayed top-5 depth (USDT, approximate): BTC 1.78m, ETH 1.33m, XRP 2.03m, LINK 0.325m, SOL 2.74m, DOGE 1.16m, ADA 4.38m. These values require repeated-window validation; they are not executable-cost or fill estimates.
- No taker fee was supplied because a verified account-specific fee was unavailable. No fee-inclusive cost proxy was calculated. No market impact, latency, partial fills, funding cashflows or stop execution are modeled.
- Event study used fixed 12 bps round-trip cost. Four exploratory event hypotheses (sell absorption LONG, buy absorption SHORT, bid support LONG, OI expansion sell pressure SHORT); all reported net mean returns were negative at 1m/5m/15m. Every horizon had only one independent 24h cluster, so inferential status was `insufficient_independent_clusters`. This is a pipeline/data-quality result, not a strategy rejection proof or trading instruction.
- The capture spans about four hours and one short market window. It cannot establish regime robustness or a durable edge. Require multiple independent capture windows/days and untouched regime holdout.

## Next research priorities
1. Run multiple independent 2.5–4.5h captures across different UTC windows/days and, if possible, market regimes; merge with provenance-safe multi-capture tooling.
2. Re-run coverage, spread/depth and event-study reports on merged captures; verify cross-window spread/depth stability and independent event clusters.
3. Build the complete immutable decision ledger with decision-time feature snapshots. Existing signal markout exporter and scan-log parser remain partial inputs.
4. Extend empirical cost work only when full price-level depth, latency/fill evidence, verified fees and funding cashflows are available.
5. Compare B (frozen control), C/D/E hypotheses and new candidates on identical point-in-time samples, costs and purged walk-forward/untouched holdout. No auto-promotion.

## Safety and deployment
- Strategy B remains frozen in production; C/D/E/add-ons disabled by default; real order placement disabled; manual-only signals.
- No production code, DB/schema, secrets, risk, leverage, SL/TP, FadeHost or deployment changes in this checkpoint.
- Last known deployed FadeHost SHA is historical and not reverified here. Never infer deployment from a GitHub merge; user must verify Console SHA. No redeploy was performed.

## Resume protocol
At the next bot continuation, restore `BOT_CONTEXT.md`, this file, `chat_history/INDEX.md`, the latest session summary and `planned_tasks/`; then recheck current GitHub PRs, branch heads, exact-head CI, capture artifacts and deployment evidence. Treat facts above as a checkpoint, not a substitute for live verification.


## Follow-up verification — 2026-12-03 01:17 Moscow
- PR #131 (docs-only capture archive) merged into main at `c30c2f3cf4037e4cebffcbb85e87e11a1421feda`; exact-head Python validation run #46983312389 completed successfully. Compile/import, safe-default checks, all deterministic strategy/reliability/API/scan/position/audit/Strategy B/WebSocket/historicalTrades/replay/early-reversal tests passed. Conditional 7d diagnostics, BCH replay and 7d backtest were skipped; no live data research stage was run.
- PR #131 changed only `BOT_CONTEXT_LATEST.md` and the dated capture summary. No production code or runtime change.
- The current ChatGPT GitHub integration exposes run inspection/artifact download but no workflow-dispatch action. Therefore another capture cannot be launched through this session. A second independent capture must be manually dispatched by the user; use 2.5–4.5 hours and preferably a different UTC window. The existing aggregate workflow requires at least two successful capture run IDs and at least four qualifying UTC-day clusters per symbol, so two short runs alone may still fail its coverage gate.
- Repository contains no `planned_tasks/ROADMAP.md` at current main; do not assume that path exists. Continuity index and latest supplement are the maintained current references.


## Follow-up verification and decision-ledger design — 2026-12-03 01:56 Moscow
- PR #132 (docs-only continuity/index checkpoint) passed exact-head syntax check #46986695512 on head `36c59e200f0435b1a77ebfe78fb8598f103bd95d` and was squash-merged into `main` at `2f73d56a750ced6cf744b6db7f9871a4528b353c`. Changed files: `BOT_CONTEXT_LATEST.md`, `chat_history/INDEX.md`. This was a syntax check, not a full production Python test suite.
- Re-read canonical context, roadmap, current production `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3`, and the existing read-only Trader Skills adapters. Confirmed `scan_market()` logs only a small subset of accepted/rejected information; `save_signal()` stores accepted non-cancelled signals and can suppress duplicate/cooldown candidates; current log parser lacks decision-time feature vectors; accepted-signal markouts do not cover rejected candidates. No complete decision ledger exists.
- Created research-only PR #133: https://github.com/danil0555/gold-bot/pull/133. Branch `research/decision-ledger-contract`, exact head `ba495361a96a0ff917722f49b302329b0e7d5f89`, base `research/market-walkforward-regimes` at `126301e92eabbd3db4591b0c4b692b1ac854562e`. Adds only `research/decision-ledger/README.md`: append-only event model, point-in-time feature provenance, accepted/rejected coverage, atomicity trade-offs, no-lookahead labels, quality gates and staged implementation. Workflow #46989948525 was in progress at the time of this checkpoint; validate exact head before merging.
- PR #133 is a design specification only. No `main.py`, production DB/schema, strategy parameters, risk/leverage/SL/TP, credentials, private exchange endpoints, FadeHost or deployment changes.
- The 4-hour capture #46935600634 remains one UTC date only. The existing aggregation coverage rule needs at least four qualifying UTC dates per symbol; plan at least three more separate qualifying dates using the same seven symbols and varied UTC windows. The capture workflow still requires manual user dispatch in this session; no automatic/scheduled capture was started.
- Next: inspect PR #133 exact-head workflow #46989948525 and review the design for consistency; then archive this checkpoint and the eventual PR #133 result. Continue with multi-day capture accumulation and the full ledger only after the design and production instrumentation permissions are separately reviewed.


## CI and merge verification — 2026-12-03
- PR #133 exact-head CI run #46989948525 completed successfully on `ba495361a96a0ff917722f49b302329b0e7d5f89`. Compile/import, safe-default checks, deterministic strategy/research tests, 5 EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage passed. EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional research, BingX-only research, microstructure capture/event study and 180-day walk-forward were skipped by workflow conditions. No strategy edge/profitability conclusion follows from this run.
- PR #133 merged research-only into `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. It adds the decision-ledger contract document only; no runtime implementation or production change.
- PR #134 exact-head CI run #46990066628 completed successfully on `56f8ebdd9872161e64d9c672388b4ec97cc4cb0e`: Python compile/import, safe defaults, addon/reliability/API/scan diagnostics, signal/balance/position sizing, atomic signal/audit persistence, Strategy B score/REST/reversal, WebSocket reconnect, historicalTrades probe, BCH replay and early-reversal offline tests passed. Optional live diagnostics/replays/backtest were skipped. This is a docs PR but CI ran production regression tests; no deployment occurred.
- PR #134 still needs a fresh exact-head check after this context update before merge.


## PR #134 merge and Decision Ledger validator prototype — 2026-12-03 15:24 Moscow
- PR #134 documentation-only continuity update passed exact-head CI #47105367049 on head `025891db5b63db2e9089a025ff57e0a8654113da` and merged into `main` at `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`. Its regression workflow passed compile/import, safe-default checks, deterministic addon/reliability/API/scan, signal/balance/position, persistence, Strategy B, WebSocket, historicalTrades, BCH replay and early-reversal offline tests; optional live diagnostics/replays/backtest were skipped.
- PR #133 merged into research branch at `5f474ab301ba06183b11ea0a5e8b89521855a4fc` after exact-head CI #46989948525 passed. The run included compile/import, safe defaults, deterministic tests, EVAA helper tests, public BingX spot-perpetual smoke and 180d spot-perpetual backtest stage; optional EVAA historical source audit, 7d/futures portfolio/cross-sectional/BingX-only/microstructure/walk-forward stages were skipped. This is not a strategy-profitability result.
- PR #135 opened: https://github.com/danil0555/gold-bot/pull/135. Branch `research/decision-ledger-validator`, exact head `36e0ee694565c7e330cef5db1aa6ea56dd3b8a9c`, base `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. Adds `scripts/decision_ledger_validate.py`, deterministic tests and CI inclusion, plus validator documentation. Exact-head workflow #47105830052 is running. It validates proposed JSONL event structure and lifecycle/no-lookahead invariants; it is not a production writer, DB migration, importer or proof of authentic events.
- Code review focus for PR #135: verify malformed input never crashes, per-decision sequence is checked in file order, event lifecycle reconciliation is strict, and tests are included in CI. Do not merge before exact-head CI and review pass.
- Production `main.py` remains unchanged at blob `f7146677f4f59ef624c396e13453cca9236af3a3`; no DB/schema, Strategy B, C/D/E, risk, leverage, SL/TP, secrets, private API, FadeHost or deployment changes.
- Capture #46935600634 remains one qualifying UTC date; at least three more separate qualifying dates are needed. No capture workflow dispatch action is available through the connected GitHub tools in this session; do not claim new collection has started.

- A dated session summary `chat_history/2026-12-03-decision-ledger-validator.md` was added to `main` in docs-only commit `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`; this is the current `main` head at this checkpoint. PR #136 brings the remaining context/index/roadmap updates into the same canonical checkpoint.


## Latest verified checkpoint — 2026-12-09
- FadeHost was manually redeployed to production commit `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8` after PR #153. User log confirms DB backup `backups/trading_bot_v9_pre_migration_20261208_223034.db` (UTC timestamp; 2026-12-09 01:30 Moscow), DB ready, 1357 BingX contract rules, Telegram polling, WebSocket 14/14 and real orders disabled. No further redeploy required for research-only workflow.
- User cannot upload screenshots/files or copy directory contents; do not ask for those. Use GitHub and text run URLs.
- PR #154 adds only a read-only GitHub Actions replay workflow for the exact production Strategy B candidate builder across all 14 production USDT-M symbols in the latest fully closed 4h UTC block. Exact-head CI #1327 / run `48178628247` passed. PR squash-merged to main as `6c779746d124468d1ce47b137e90ce16a135c3ea`.
- Workflow file is present on main: `.github/workflows/strategy-b-current-universe-replay.yml`. It replays builder gate decisions on closed 1m timestamps using contiguous 300-bar lookbacks and public BingX candle data. It does NOT validate live quote stage, fills, fees/funding realized cashflows, or profitability.
- User's scan log: BTC/BNB/DOGE rejected on multi-timeframe trend/impulse agreement; ETH/SOL/XRP/AVAX rejected on ADX. This is normal filter rejection, not scanner crash. Do not lower ADX or trend requirements without multi-regime evidence.
- Production `analyze_market_symbol` calls `build_signal_b(..., quote=None, diagnostics=...)` before fetching live quote snapshot; replay mirrors this candidate-builder boundary.
- Manual workflow link: https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml . User should select branch `main`, click Run workflow, and send only the run URL. No artifact download or screenshots required.
- FadeHost deployed runtime remains `3ce5c59...`; PR #154 is workflow-only and does not change runtime code. Preserve real-order-disabled, Strategy A baseline, Strategy B thresholds, 10% risk, 5x leverage, add-ons disabled and user-facing one-TP preference.
- Full dated archive: `chat_history/2026-12-09-strategy-b-replay-checkpoint.md`.


## Follow-up verification — Strategy B replay #48179773082 (2026-12-09 01:56 Moscow)
- GitHub Actions run #48179773082 completed successfully on production `main` commit `6c779746d124468d1ce47b137e90ce16a135c3ea`. Artifact `strategy-b-current-universe-replay` (artifact ID `16226656424`) was downloaded and inspected directly; no user upload required.
- Window: 2026-12-08 16:00–20:00 UTC (19:00–23:00 Moscow). All 14 production USDT-M symbols completed 240 closed-1m evaluations each: 3,360 total, zero builder candidates, no incomplete symbol reports.
- First-rejection counts: multi-timeframe trend/impulse agreement 2,605 (77.5%); EMA20 extension/exhaustion 615 (18.3%); ADX below threshold 135 (4.0%); missing BOS/sweep structure 5 (0.1%).
- Independent metric pass over all 3,360 snapshots: 4H state was bearish throughout; no full LONG direction alignment; 25 rows (0.74%) passed all five SHORT trend/impulse checks. These 25 minute rows form only four contiguous symbol/time clusters, not 25 independent setups: BNB 8, ETH 8, DOGE 5, SOL 4.
- The 25 SHORT-aligned rows were then rejected by subsequent production gates: BNB/ETH 16 rows exceeded `MAX_EXTENSION_ATR=2.20` (observed 2.92 and 2.63); DOGE 5 lacked required 15m BOS/sweep; SOL 4 had ADX 15.3 below `MIN_SCALPER_ADX=18`. This confirms that lowering ADX alone would not have solved the zero-candidate outcome; extension and structural gates also matter. Do not loosen these filters from one four-hour window.
- Replay scope remains the exact candidate-builder boundary with `quote=None`; it does not include subsequent live-quote validation, message delivery, actual entry/fills, funding, or realized PnL. It is not profitability evidence and cannot establish general filter quality.
- PR #155 docs-only checkpoint exact-head CI run `48179593518` completed successfully; PR remains draft/open pending context refresh.
- Open draft PR #156: https://github.com/danil0555/gold-bot/pull/156. Branch `research/strategy-b-multiwindow-replay`, head `f55b3fcd51030579d4d712a1cde392cfbfbf566f`. It adds optional 4/8/12-hour windows to the same read-only replay and enforces per-symbol coverage. Exact-head CI run `48181578756` was still in progress at this checkpoint. Research workflow only; no production code or FadeHost redeploy.
- Last verified FadeHost runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`. PR #154 and PR #156 are GitHub Actions research workflow changes; no server update required.
- Next: verify PR #156 exact-head CI; if it passes, merge the workflow-only PR and manually dispatch the workflow on `main` with 12 hours. The assistant can then retrieve the artifact by run URL. Repeat on different days/regimes before changing any production gate.


## PR #156 merge verification — 2026-12-09 01:56 Moscow
- PR #156 exact-head CI run #1329 / `48181578756` completed successfully: compile/import, safe defaults, deterministic production regression suites, replay utility offline tests and early-reversal diagnostic offline tests passed; optional live research stages were skipped.
- PR #156 was marked ready and squash-merged to `main` as `6049d00b00c44d43cf8431d0633bee8432792590`. Verified current main points to this commit and the workflow file on main contains the 4/8/12-hour input. This merge changes only GitHub Actions research workflow; no FadeHost redeploy.
- User action: open https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml, select branch `main`, choose `12` in `lookback_hours`, click Run workflow, and send the resulting run URL. The 12h replay should cover 720 evaluations per symbol / 10,080 total if complete; expected runtime is longer than the 4h run. The assistant can retrieve the artifact directly.
- PR #155 remains draft/open with the updated archive, latest context and index on its docs branch. Its prior exact-head CI #1328 / `48179593518` passed before the additional replay-result docs were appended; the newer docs-only commits have no fresh exact-head check visible. Do not claim PR #155 merged.


## 12-hour replay results — run #48182110035 (2026-12-09 02:16 Moscow)
- URL: https://github.com/danil0555/gold-bot/actions/runs/48182110035. Completed successfully on `main` SHA `6049d00b00c44d43cf8431d0633bee8432792590`. Artifact `strategy-b-current-universe-replay` (ID `16229012014`) downloaded and analyzed directly; no user upload.
- Window: 2026-12-08 08:00–20:00 UTC (11:00–23:00 Moscow). All 14 symbols complete, 720 closed-1m evaluations each; 10,080 total, no incomplete reports.
- Builder result: summary reports 5 accepted scan rows, all for BNB-USDT from 14:45:02 to 14:49:02 UTC (17:45–17:49 Moscow). All five rows share the same `setup_key`, same entry/SL/TP and identical metrics: **one unique setup, not five independent signals**. Other 13 symbols had zero accepted rows.
- Unique BNB SHORT candidate: entry 443.87, SL 446.3176, first target 439.4643, second target 436.5272, gross RR 3.0, estimated Net RR 2.23245, quality 100, raw score 10. Decision-time conditions: 1H/4H/15m/5m/1m bearish; ADX 18.626; extension 2.019 ATR; BOS down true; VWAP 448.744; volume ratio 0.925; regime labelled range.
- Post-signal minute-candle touch audit (not a fill simulation): first target touched at 14:59 UTC (14 minutes after candidate); second target never touched; SL first touched later at 18:06 UTC. Thus the hypothetical path first reached target 1 and later reversed through stop. This is not a realized PnL result: actual fill, bid/ask, latency, fees, funding, exit rules and whether the production alert was delivered are not modeled. Because the user prefers one TP, interpret only the first target as a hypothetical take-profit touch; do not claim a realized win or loss.
- First-rejection counts across 10,080 minute evaluations (the 5 accepted rows have no rejection reason): trend/impulse mismatch 5,348 (53.1%); ADX below threshold 2,880 (28.6%); EMA20 extension/exhaustion 1,830 (18.2%); BOS/sweep missing 17 (0.17%); other 5. Counts are first-rejection reasons, not independent causal attribution; later gates are not visible for each rejected minute.
- Per-symbol accepted builder rows: BNB 5 repeated rows = 1 unique setup; all other 13 symbols zero.
- Comparison with prior 4h replay #48179773082: same production universe and builder boundary, but different windows. The 4h window had zero candidate rows; this 12h window found one unique BNB SHORT setup. This demonstrates that 0 signals in a short window was not proof the builder never emits, but one setup is far too little evidence to estimate quality or tune thresholds.
- Decision: do not loosen production filters. Preserve exact baseline. Need more non-overlapping windows and independent setups across symbols/regimes, then cost-aware outcome attribution. Existing replay's repeated-per-minute same setup is a key counting caveat; count unique `setup_key`, not accepted rows.
- No production code, runtime, database, risk, leverage or exchange-order changes. FadeHost last verified runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`; no redeploy required.
- Next recommended sample: dispatch another 12h replay after 2026-12-09 15:00 Moscow (12:00 UTC) to cover the next non-overlapping window 2026-12-09 00:00–12:00 UTC / 03:00–15:00 Moscow. Same workflow: https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml; branch `main`; `lookback_hours=12`. Send only run URL. Do not run overlapping window earlier and count it as independent data.


## Replay-report correction PR #157 — 2026-12-09
- Run #48182110035 exposed a counting issue: one BNB setup appeared as five accepted rows because the replay evaluates the same open setup on consecutive minute bars and all rows shared the same `setup_key`.
- Open PR #157: https://github.com/danil0555/gold-bot/pull/157; branch `research/replay-unique-setup-counts`; head `094415651e2648b15b3fd1133342a5603258ed1b`. It separates accepted scan rows from unique setup counts, records setup keys, and flags accepted rows missing keys. Workflow/report-only; no production code or FadeHost redeploy.
- Exact-head CI run #1335 / `48185403457` was still in progress at last check (compile passed; dependency install running). Do not merge until exact-head CI passes.
- Do not dispatch another replay until PR #157 passes and is merged; otherwise its report will still overstate repeated scan rows as separate candidates.
- Next non-overlapping 12h window: after 2026-12-09 15:00 Moscow, run `main` / `lookback_hours=12`; window 2026-12-09 00:00–12:00 UTC. User should wait for assistant confirmation that #157 is merged before dispatching.
