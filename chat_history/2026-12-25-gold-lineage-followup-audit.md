# GOLD SCALPER follow-up — collector lineage audit and documentation reconciliation

Date: 2026-12-25
Branch: `research/telegram-mini-app`
Starting head: `6ac8320a6c05222a33dd748b9895d6502c043392`

## Scope

Read-only review of the most recent Actions runs and the deployed Collector source, followed by documentation-only reconciliation. No D1 queries or writes, Worker deploy, Pages publication, Telegram delivery, migration, secret change, Paper Engine activation, real order, main/FadeHost change or PR merge.

## Workflow verification

- Static preview workflow #51822560455 completed SUCCESS on head `6ac8320a6c05222a33dd748b9895d6502c043392`.
- Its build job passed live GOLD contract verification, fresh M1 verification, static Mini App/GOLD assembly and Pages artifact upload.
- Its separate `publish` job was SKIPPED because the commit did not carry the explicit `[publish-approved-gold-preview]` marker. Therefore this is not a production Pages update.
- Collector deploy #51822560476 was SKIPPED; Mini App production publish #51822560414 was SKIPPED.
- No newer D1 export workflow run appeared after #51822232465 in the latest Actions run listing. Do not treat the old export as a current live snapshot.

## Provenance source audit

Inspected `miniapp/gold-collector/src/index.js` at the research branch head.

The collector deliberately writes provenance mapping only for `parsed.slice(-1)`: the newest closed candle in each validated M1/M5 response. This is intentional write-volume control; it avoids writing repeated mappings for the overlapping Kline windows returned every Cron cycle. Older candle rows already in `gold_candles` do not acquire lineage retroactively.

Consequently, 313 verified M1 mappings out of 2,412 stored M1 rows do not by themselves prove a current capture outage. It is consistent with the newer provenance-enabled collector version only having accumulated a much shorter forward history while legacy candles remain unlinked. Do not backfill fabricated provenance or loosen the strict resampler. Continue accumulating forward captures and evaluate coverage by event-time range and actual capture cadence.

The same collector makes one depth request per successful collection cycle and stores one validated snapshot with request/response timestamps, exchange event time, 20-level arrays, run linkage and payload hash. Depth history begins only after the new version was deployed; no historical depth exists.

## Current evidence (latest analyzed export)

The latest analyzed export #51822232465 contained:
- 2,412 M1 / 513 M5 candles; 1,995 quotes; 3,124 collection runs (1,995 success, 1,129 error).
- 313 candle mappings and 313 historical contract snapshots.
- 10 valid top-20 depth snapshots over approximately nine minutes.
- Strict resampler: 4 H1 and 20 M15 bars; readiness requires 220 H1 and 120 M15. Regime remains `UNCERTAIN`, `eligibleForResearch=false`, `tradingEligible=false`.
- 670 historical D1 schema errors in an older interval; latest 20 runs in that export were successful.

Ten depth snapshots are not enough for calibrated slippage quantiles, spread/volatility segmentation or walk-forward performance claims. Static VWAP checks are descriptive only and must not be used to approve entry.

## Documentation updates

- Reconciled `miniapp/gold-collector/README.md`: D1 migration range updated through 0007; depth capture documented; stale replay inventory replaced by latest analyzed export; preview build explicitly distinguished from publication; no-entry restrictions restated.
- Added this audit log.
- Updated `chat_history/INDEX.md` and `planned_tasks/gold-scalper-autonomous-plan.md`.

## Safety and next work

All manual entry decisions remain `НЕ ВХОДИТЬ` until fresh quote/depth validation, exit-side VWAP/slippage, full round-trip fees, funding and latency coverage are integrated and validated. Preserve BingX endpoint cooldowns and one-minute collection cadence; do not increase polling to accelerate the sample. No production Pages publish, Worker deployment, D1 mutation, Telegram message/subscription change, Paper Engine, real orders, secrets, FadeHost/main edit or PR merge occurred in this session.


## Final CI reconciliation

After the initial audit note was committed, the outstanding runs completed:

- Collector Validation #51822821099 — SUCCESS on code-identical docs checkpoint `a900e0c43a00f7436d8286d20d214bd5028e9d78`.
- Mini App prototype validation #51822821156 — SUCCESS on the same checkpoint.
- Static Preview #51822869343 — SUCCESS on documentation head `a4f516e4da0841edfef372f8ad2b92683adb87d6`; build and artifact upload passed, while the separate publish job was SKIPPED.
- Collector deploy #51822869344 — SKIPPED.
- Mini App production publication #51822869325 — SKIPPED.
- A later duplicate preview run #51822857963 was cancelled; the authoritative latest-head preview is #51822869343, which succeeded.

The README/index/plan changes after code checkpoint `a900e0c4` were documentation-only. No application or collector source code changed in those follow-up commits. These checks verify CI/build integrity, not current live D1 sample growth or production publication.

The research branch head is `a4f516e4da0841edfef372f8ad2b92683adb87d6`. The last analyzed D1 export remains #51822232465; no later export was present in the latest observed Actions list. Therefore sample growth since that export is not yet measured.
