# 2026-12-27 — Reproducible archive replay CLI

## Implementation
Added `miniapp/gold-collector/research/replay-context-archive.mjs`.
- Accepts existing JSON or JSON.GZ M1 archive payloads: GOLD's top-level `candles`, a direct candle array, or a symbol-keyed crypto object.
- Normalizes GOLD `openTime` and crypto `open_time` timestamps.
- Splits history at every non-1-minute interval; detector/context/outcome windows never cross gaps.
- Calls the checked-in shared `detectMovementCandidates` and `interpretM1PriceAction` modules directly.
- Context uses exactly the 32-candle prefix ending at the event candle; decisionAt must equal that candle's close time.
- Only after context is frozen does the runner read the next five candles for separate directional LAST_PRICE MFE/MAE labels.
- Produces family/side/chronological-phase groupings and descriptive regime, channel-position, momentum and expansion strata.
- No network, Worker/D1, account, Telegram, trading or production dependency.

Added `test-replay-context-archive.mjs` and wired both syntax/test checks into `.github/workflows/gold-collector-validation.yml`.

## Test and CI
- The first validation attempt exposed a literal escaped newline in the test file and failed at module parse. Fixed immediately; no production code was affected.
- Latest GOLD collector validation run #52118327410: SUCCESS on commit `d69cc69b98a91f3779949973d373a2cef14714f7`.
- Latest Mini App read-only API validation #52118327443: SUCCESS.
- Latest static PR preview #52118327422: SUCCESS (preview only; not production Pages).
- Mini App browser validation #52118327414 was still running when this report was written.
- The previous exact timestamp guard and both earlier/later timestamp rejection tests also passed in GOLD collector validation #52117882853.

## Next gate
Run this committed Node.js CLI on the recovered immutable source artifacts, first each crypto archive then GOLD. Compare per-family event counts and exact event IDs with the archived summary / prior report. GOLD's earlier independent Python port differed by 20 events, so the Node runner must resolve or explicitly isolate the mismatch before any new context-stratification claims are made. Do not tune thresholds or infer profitability from overlapping LAST_PRICE excursion labels.
