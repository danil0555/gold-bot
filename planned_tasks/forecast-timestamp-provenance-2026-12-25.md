# GOLD forecast timestamp provenance — 2026-12-25

## Status

- Offline D1 export audited; historical quote-time mislabel detected.
- Corrective research PR: [#340](https://github.com/danil0555/gold-bot/pull/340).
- Current code head: `0fa89fb8c6d8499bf7ab4aab8728865bf4fe1925`.
- Collector validation on current head: [#51737502127](https://github.com/danil0555/gold-bot/actions/runs/51737502127) SUCCESS.
- Mini App API validation: [#51737502044](https://github.com/danil0555/gold-bot/actions/runs/51737502044) SUCCESS.
- Browser validation: [#51737502122](https://github.com/danil0555/gold-bot/actions/runs/51737502122) SUCCESS; Chromium, mobile WebKit, syntax and static/security checks passed. Live proxy smoke was skipped.
- Static preview build: [#51737502147](https://github.com/danil0555/gold-bot/actions/runs/51737502147) SUCCESS; publish was not requested and did not occur.

## Fresh evidence

Read-only export:
- Workflow run: [#51734605723](https://github.com/danil0555/gold-bot/actions/runs/51734605723)
- Artifact: [gold-d1-readonly-export, ID 17828356830](https://github.com/danil0555/gold-bot/actions/runs/51734605723/artifacts/17828356830)
- ZIP SHA-256: `3d6ccf26c10750c78a1f0767d95d850209775c124711e9372d73080b0d09333f`
- Exported at 2026-12-25 05:49:05 UTC.

Rows: 1,710 M1 candles, 372 M5 candles, 1,293 quote snapshots, 92 forecasts, 2,422 collection runs, one latest contract-spec snapshot. All 92 forecasts reference an existing M1 candle, M5 candle and exact quote row.

### Timestamp defect

For every one of the 92 forecasts:
- `source_quote_observed_at > created_at`;
- quote-to-created timestamp delta: 46.505–47.705 seconds;
- median delta: 47.305 seconds. The exact referenced quote rows' local receipt timestamps (`collected_at`) are also later than forecast `created_at` for all 92 rows: 47.072–48.198 seconds, median 47.544 seconds.

The model's directional score is computed from closed candles, but its SIGNAL eligibility also depends on the Bid/Ask quote. The stored `created_at` was the five-minute candle boundary, even though the quote was received about 47 seconds later. Thus the persisted timestamp backdated the evaluation/eligibility event and made the quote appear to come from the future. This is a timestamp/provenance defect, not evidence that the side/score calculation used future candles.

### Feed quality snapshot

- Post-deployment M1: 472 continuous rows, 0 missing slots, 2026-12-24 21:56Z through 2026-12-25 05:47Z.
- Post-deployment M5: 94 continuous rows, 0 missing slots, 2026-12-24 21:55Z through 2026-12-25 05:40Z.
- Post-deployment quote snapshots: 457; 15 intervals >90s, maximum 120.402s.
- Latest 100 collection runs: 100 success, 0 errors.
- Latest 500 runs: 484 success, 16 errors, all `bingx_code_100410`.
- Full retained history still has a 709-minute M1 hole and 123 missing M5 slots. Do not describe the entire retained history as continuous.
- `capture_provenance`, candle/quote mapping and `contract_specs_history` exports are currently unavailable. Only one latest contract-spec snapshot exists; it cannot establish historical as-of fees/specs.

## Corrective implementation in PR #340

- `gold_forecasts.created_at` now records the actual evaluation timestamp passed as `now`.
- Stable `forecast_id` remains keyed to the five-minute closed-candle boundary (`gold-${slot}`) to preserve one forecast per slot/idempotency.
- `payload_json.decisionBoundaryAt` explicitly retains the candle boundary.
- `expires_at` now starts at actual evaluation time, preserving the intended forecast horizon after collection delay.
- Tests cover actual evaluation timestamp, source quote exchange-clock tolerance, separate boundary provenance and expiry.
- No strategy score, conviction threshold, side selection, production runtime, Strategy A/B, DB schema, D1 data, Worker deployment, Pages publication, Paper Engine activation, secret or real order changed.

## Remaining gates

1. Exact-head collector/API/browser/static checks are green, but Cloudflare Workers Builds check `Workers Builds: gold-scalper-shadow-collector` failed on build `cef6fea1-bca5-41f6-b84a-88c18a4c5a31`. Do not merge while this deployment-integrity check is red; inspect the Cloudflare build failure and confirm no partial deployment.
2. Keep PR #340 Draft/open until the Cloudflare check is understood and the deployment side effect is explicitly authorized. A passing GitHub test suite does not override a failed Worker build.
3. Do not deploy the Worker automatically. Deployment is a separate approval gate; after approval, verify new forecasts have `created_at` at/after quote receipt/evaluation time within the documented exchange-clock tolerance and retain `decisionBoundaryAt`.
4. Keep historical 92 forecasts unchanged; do not rewrite old timestamps because their actual evaluation instants cannot be reconstructed more precisely than the available evidence.
5. Keep historical replay blocked until capture lineage and historical contract specs are available and executable bid/ask/funding/fees/slippage evidence is adequate.

## Safety

No D1 reads or writes were performed by this audit run beyond the already-completed SELECT-only export workflow. No remote migration, Worker/Cron deploy, Pages publish, Paper Engine activation, production/FadeHost change, Strategy A/B change, secret change or exchange order was performed.
