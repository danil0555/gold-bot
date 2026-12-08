# 2026-12-09 — Strategy B replay analysis and multi-window follow-up

## Run #48179773082
- Workflow: Strategy B current-universe gate replay.
- URL: https://github.com/danil0555/gold-bot/actions/runs/48179773082
- Completed successfully on `main` SHA `6c779746d124468d1ce47b137e90ce16a135c3ea`.
- Artifact ID `16226656424`, downloaded and inspected through GitHub integration.
- Window: 2026-12-08 16:00–20:00 UTC / 19:00–23:00 Moscow.
- 14/14 symbols complete, 240 evaluations each, 3,360 total, zero candidates.

## Rejection analysis
| First rejection | Count | Share |
|---|---:|---:|
| Multi-timeframe trend/impulse mismatch | 2,605 | 77.5% |
| EMA20 extension / exhaustion | 615 | 18.3% |
| ADX below minimum | 135 | 4.0% |
| No BOS/sweep structure | 5 | 0.1% |

- Across all 3,360 metric snapshots, 4H state was bearish. No full LONG trend alignment occurred.
- 25 minute rows passed all five SHORT trend/impulse checks: BNB 8 consecutive rows, ETH 8, DOGE 5, SOL 4. These are four contiguous symbol/time clusters, not 25 independent setups.
- Subsequent gates rejected all 25: BNB and ETH (16 rows) exceeded `MAX_EXTENSION_ATR=2.20`; DOGE (5) lacked the required 15m BOS/sweep; SOL (4) had ADX 15.3 versus `MIN_SCALPER_ADX=18`.
- Production source confirms ADX and extension checks precede direction selection, and a selected side still requires structural BOS/sweep, VWAP, volume, raw score, net RR and quality gates. The 25 rows do not imply that changing one threshold would produce valid signals.
- Replay imports the production builder verbatim from `main.py`, but uses `quote=None` and does not cover live-quote validation, fills, fees/funding realized cashflows, or PnL. One 4h interval is insufficient to evaluate profitability or justify parameter changes.

## Workflow extension PR #156
- PR: https://github.com/danil0555/gold-bot/pull/156
- Branch: `research/strategy-b-multiwindow-replay`.
- Head: `f55b3fcd51030579d4d712a1cde392cfbfbf566f`.
- Adds bounded 4/8/12-hour selection to the existing manual workflow, keeps the exact production builder and 14-symbol universe, checks expected evaluations per symbol, and fails incomplete replays.
- Exact-head CI run `48181578756` was in progress at archive time. PR is draft/open; do not dispatch the extended window until CI passes and the PR is merged to main.
- Research workflow only; no `main.py`, runtime, DB/schema, risk, leverage, strategy, orders, or FadeHost changes. No redeploy required.

## Other verified state
- PR #155 documentation-only CI run `48179593518` passed; PR #155 remains draft/open.
- FadeHost runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`.
- Next action: verify PR #156 CI, merge only after success, then manually dispatch the 12-hour replay from main and send only its run URL.


## PR #156 exact-head validation and merge
- Exact-head CI run #1329 / `48181578756` passed. All deterministic/offline tests completed successfully; optional online research stages were skipped.
- PR #156 merged to production `main` as `6049d00b00c44d43cf8431d0633bee8432792590`. Verified that `.github/workflows/strategy-b-current-universe-replay.yml on main exposes `lookback_hours` choices 4, 8, 12.
- Workflow-only change; no production code, DB/schema, settings, orders or FadeHost redeploy.

## Next manual step
1. Open https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml
2. Select branch `main`.
3. Set `lookback_hours` to `12`.
4. Click the green **Run workflow** button.
5. Send only the resulting run URL. Do not download artifacts or send screenshots.


## 12-hour replay #48182110035
- URL: https://github.com/danil0555/gold-bot/actions/runs/48182110035
- Successful `main` run at SHA `6049d00b00c44d43cf8431d0633bee8432792590`. Artifact ID `16229012014` downloaded and analyzed directly.
- Window: 2026-12-08 08:00–20:00 UTC / 11:00–23:00 Moscow. Coverage 14/14 symbols, 720 evaluations each, 10,080 total, no incomplete symbols.
- Five accepted rows all belong to one BNB-USDT SHORT setup (`setup_key` identical across scans 14:45:02–14:49:02 UTC); count as **one unique setup**, not five. The other 13 symbols had zero.
- BNB signal snapshot: entry 443.87; SL 446.3176; TP1 439.4643; TP2 436.5272; gross RR 3.0; estimated Net RR 2.23245; score 10; quality 100; ADX 18.626; extension 2.019 ATR; bearish alignment on 1H/4H/15m/5m/1m; BOS down true; VWAP 448.744; volume ratio 0.925; regime range.
- Minute OHLC touch audit: first target touched 14 minutes after candidate at 14:59 UTC; TP2 never touched; SL first touched at 18:06 UTC. A later stop touch does not erase the earlier hypothetical TP1 touch if the single TP exit was executed, but replay does not simulate actual fill/exit, slippage, fees, funding, latency or alert delivery. No realized PnL claim.
- First rejection reasons: trend/impulse mismatch 5,348 (53.1%); ADX below threshold 2,880 (28.6%); EMA20 extension/exhaustion 1,830 (18.2%); missing BOS/sweep 17 (0.17%); other 5. These are mutually exclusive first-rejection counters, not a full causal attribution of all downstream gates.
- Compared with the prior 4h window (zero rows), this 12h interval found one unique setup. Too few independent observations for any threshold changes. Keep production filters unchanged.
- Production/FadeHost unchanged; last verified runtime SHA remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`; no redeploy.
- Next independent sample: after 2026-12-09 15:00 Moscow, run the same workflow on `main` with `lookback_hours=12`; this yields the next non-overlapping window 00:00–12:00 UTC on Dec 9. Send only run URL.


## Replay-report correction PR #157
- The 12h run's five accepted BNB rows share the same `setup_key` across five consecutive minute evaluations. This is one unique setup, not five.
- PR #157: https://github.com/danil0555/gold-bot/pull/157, branch `research/replay-unique-setup-counts`, head `094415651e2648b15b3fd1133342a5603258ed1b`. It adds explicit accepted-row vs unique-setup counts to the research workflow artifact and summary.
- Exact-head CI run #1335 / `48185403457` in progress at last check. Do not merge until it passes.
- Do not dispatch next replay before PR #157 is merged. Once merged, run a non-overlapping 12h sample after 15:00 Moscow on Dec 9 (00:00–12:00 UTC).
