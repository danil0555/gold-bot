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
