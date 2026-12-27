# 2026-12-27 — GOLD replay decision-time provenance

## Finding
A complete net-return label could be supplied to a candidate decision without the replay proving that the label belonged to that exact decision slot. The label contract validated post-evaluation outcomes and source provenance, but the replay adapter itself did not bind the label to the candidate's `decisionAt`. This could silently pair a candidate with another decision's future markout.

## Fix
- Net outcome labels now retain `decisionAt` and `evaluatedAt` from the feature snapshot.
- Replay requires exact `outcome.decisionAt === candidate.decisionAt`.
- Replay requires `evaluatedAt >= decisionAt` and `windowStartAt === evaluatedAt`.
- Existing fixed-horizon checks remain: `horizonMs`, `targetExitAt = entryCapturedAt + horizonMs`, exit at/after target, and `windowEndAt === exitCapturedAt`.
- Added regressions for a label from the wrong decision slot and timestamp persistence.

## Exact validation
Code head: `eda1308102680f3545225dd7039d2fe1cf65491c`.
- GOLD shadow collector validation #52114517793 — SUCCESS; candidate, replay and net-label tests are included in this job.
- Mini App read-only API validation #52114517802 — SUCCESS.
- GOLD SCALPER static PR preview #52114517800 — SUCCESS.
- Mini App browser validation #52114517791: Chromium and mobile WebKit suites, multi-market tests, syntax and security checks all completed successfully; run was finishing post-job cleanup at the time of this note.

## Interpretation
This remains an offline research replay, not an actual trade simulator or profitability claim. The metric is a fixed 15-minute top-of-book markout proxy with explicit fee/slippage/funding inputs and provenance. It does not reconstruct fills, queue position, market impact, portfolio exposure, TP/SL path or drawdown.

## Safety
PR #349 remains OPEN/DRAFT against `research/telegram-mini-app`. No production publish, Worker/D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main change, account connection or order operation.
