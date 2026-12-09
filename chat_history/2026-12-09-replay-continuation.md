# 2026-12-09 — Strategy B replay continuation and unique-setup accounting

## Verified repository state
- PR #157 (https://github.com/danil0555/gold-bot/pull/157) exact-head commit `094415651e2648b15b3fd1133342a5603258ed1b` passed Python validation workflow #1335 / run `48185403457`.
- PR #157 was squash-merged to production `main` as `2833fba540d819a5a854a1dd65b3f8213b4cefb1`; branch `main` was fetched and confirmed at this exact SHA.
- PR #157 changes only the read-only Strategy B replay reporting: accepted scan rows are distinguished from unique setups by `setup_key`; accepted rows missing keys are separately counted. No production runtime, `main.py`, DB/schema, strategy thresholds, risk, leverage, SL/TP, add-on defaults or order execution changes.
- The 12h replay #48182110035 remains the prior sample: five accepted rows represented one unique BNB SHORT setup. It is not five independent trades. Its hypothetical first target was touched before a later stop touch, but this is not a fill/PnL simulation.
- The replay workflow on main supports 4/8/12-hour lookbacks, 14 production symbols, public BingX historical candles, and exact production candidate-builder code. It excludes live quote validation, actual fills, fees/funding realized cashflows and profitability.
- FadeHost last verified runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`. PR #157 is workflow/report-only; no redeploy required.

## Research decision
- Do not lower ADX, extension, trend/impulse or structure gates based on the one observed BNB setup.
- Collect another non-overlapping 12h window and compare unique setup counts, symbol distribution, decision-time context and subsequent price paths. One candidate remains insufficient for estimating edge.
- Keep Strategy A frozen, Strategy B thresholds unchanged, C/D/E disabled, real order placement disabled, risk/leverage unchanged, and one-TP user-facing preference.
- A replay run URL was not supplied in this continuation; no new replay execution or data collection is claimed.

## Next manual step
- After 2026-12-09 15:00 Moscow, user may manually dispatch https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml with branch `main` and `lookback_hours=12`. Send only the resulting run URL. The assistant should retrieve the artifact through GitHub integration; no screenshots, ZIPs, copied logs or terminal commands are needed.
- The expected window if dispatched after 15:00 Moscow on Dec 9 is 2026-12-09 00:00–12:00 UTC (03:00–15:00 Moscow), subject to the workflow's latest fully closed 4-hour UTC boundary.
