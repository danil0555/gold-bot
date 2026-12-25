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


## Latest-head static preview artifact verification

Static Preview #51823155082 completed SUCCESS on branch head `7ec5bf7cb24b71ff558b4b90b601f05d316a4811`.

- Build job: SUCCESS; live contract/M1 freshness verification, static Mini App/GOLD assembly and Pages artifact upload all passed.
- Artifact: `github-pages`, ID `17863121874`, size 103,399 bytes, SHA-256 `836efb620a8a56fb680f01a061d087944c829d42bc149b0f1be1b1c5b6f61c28`.
- Separate `publish` job: SKIPPED. This artifact is a validation output only; it is not deployed to GitHub Pages and does not change the live Mini App.
- The artifact expires 2026-12-26T17:38:46Z.

No later D1 export is available in the observed workflow list, and this preview does not inspect D1 sample growth. The next data decision must be based on a later read-only export or audit, not this static artifact.


## Continued read-only review — 2026-12-25

- Static Preview #51823321923 completed SUCCESS on commit `5fbaf075895c5362d10044bb0ab72e85368636d6`: live contract/M1 freshness verification, static Mini App/GOLD assembly and artifact upload passed; publish job SKIPPED.
- Reviewed the current Worker entry-check path, pure freshness primitives and Mini App caller. The UI requires a position notional; with a notional the Worker deliberately returns `NO_ENTRY / NET_COSTS_NOT_FULLY_COVERED` even after quote/depth/VWAP checks, because exit slippage and funding cost are not fully calibrated. The UI explicitly renders this as НЕ ВХОДИТЬ. This is conservative and was left unchanged.
- The pure snapshot validator rechecks forecast expiry at the final validation timestamp, in addition to quote/depth receipt and exchange-event freshness, matching the required fail-closed behavior.
- No code, production configuration, D1 data, secrets, Telegram subscriptions or trading settings were changed in this review. No deployment or Pages publication occurred.
- Latest analyzed D1 export remains #51822232465; static preview does not supply new depth history. Do not infer a larger sample from the preview.


## README checkpoint reconciliation

- Updated `miniapp/gold-collector/README.md` to identify latest confirmed Static Preview #51823474530 on head `df5447867bd20e2db66b2b3ce96c4720e9e576b0`: build/artifact upload SUCCESS, publish SKIPPED. Artifact #17862999217, 104,120 bytes, SHA-256 `248ec3ee5454c24734993c32ae46a6711622a71c2fc49cde1d97cdb0c03a8e27`.
- This is a static build artifact only. It does not update production Pages or provide new D1 observations. The latest analyzed D1 export remains #51822232465.


## Mobile WebKit validation retry — 2026-12-25

- Mini App Validation #51823603155 initially failed only in its WebKit browser step with access-control errors for mocked Market Proxy requests; Chromium fixture run passed.
- Reran only the failed GitHub Actions job (run attempt 2). The WebKit step completed SUCCESS and the overall workflow #51823603155 completed SUCCESS. No source changes were made to obtain this pass.
- This confirms the isolated-fixture Chromium + mobile WebKit smoke suite passes on the tested commit. It does not independently prove every real iOS Telegram WebView/network condition; the earlier transient CORS failure remains noted as a test-run flake, not evidence of a production CORS defect.
- No production Pages publish, Collector deploy, D1 mutation/export, Telegram message/subscription change, Paper Engine activation, real order, secret change, FadeHost/main edit or PR merge occurred.
- The latest analyzed D1 export remains #51822232465; no new depth/provenance sample claim is made.


## Latest complete CI checkpoint — 2026-12-25

- Mini App Validation #51824199831 completed SUCCESS on `3b6ff9f314dd6ccb6fdb8b4381df0f91d92822fb`. All steps passed: Chromium isolated fixtures, mobile WebKit isolated fixtures, frontend/Worker syntax, live smoke test of deployed read-only Market Proxy, static assets/API contract/security boundaries.
- GOLD Collector Validation #51824199742 completed SUCCESS on the same head.
- Static Preview #51824199743 completed SUCCESS; artifact #17863163206 (`github-pages`, 104,122 bytes). Build/artifact only: Pages publish job SKIPPED. Collector deploy and production Mini App publish workflows also SKIPPED.
- This confirms CI test coverage, not an actual Telegram iOS WebView session. Latest analyzed D1 export remains #51822232465 with 10 depth snapshots; no new export or sample growth is claimed.
- Code review confirms `validateManualEntryNetEdge()` remains a research-only pure helper and is not wired into `/api/entry-check`. When notional is supplied, the API still deliberately returns `NO_ENTRY / NET_COSTS_NOT_FULLY_COVERED`; exit slippage/funding cost coverage is incomplete. Do not enable entries or fabricate missing cost inputs.
- No production publication/deploy, D1 mutation/export, Telegram message/subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit or PR merge occurred.
