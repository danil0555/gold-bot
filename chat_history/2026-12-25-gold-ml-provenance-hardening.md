# 2026-12-25 — GOLD ML provenance hardening

## Objective

Continue improving the existing GOLD SCALPER module only. Preserve the frozen incumbent strategy and keep all new ML work offline/research-only.

## Finding

Review of `gold-ml-features.mjs` found that a candle's provenance records were required to be available by evaluation time, but the feature builder did not independently verify two invariants:
1. every source capture receipt time must be at or after the candle's own close (`open_time + interval`);
2. the `source_capture_ids` list must exactly match the capture IDs in `source_capture_times`.

The strict M1 resampler already enforces post-close availability for M1 source rows. However, the ML feature builder is also a public module boundary and accepts pre-built timeframe arrays. It must not rely on every caller having used the resampler correctly. Without these checks, a malformed externally supplied feature snapshot could claim a completed candle before its source was actually received, or mismatched provenance IDs could be attached to a valid receipt-time list.

## Changes

- Hardened `validCandle()` in `miniapp/gold-collector/gold-ml-features.mjs`:
  - require each capture receipt to satisfy `capturedAt >= open_time + step`;
  - retain the existing `capturedAt <= evaluatedAt` rule;
  - require positional equality between `source_capture_ids[i]` and `source_capture_times[i].captureId`;
  - retain `source_available_at === max(source capture receipt times)`.
- Added regressions in `test-gold-ml-features.mjs` for pre-close source capture and mismatched capture IDs.
- Commits: `9693f20bc77adf3baa290467303479ab293094f8` and `6f89e27138c9a723e3523f1d6aa7fdc3c6928d2e`.

## Validation status

- At checkpoint, GitHub Actions lookup for exact test commit `6f89e27138c9a723e3523f1d6aa7fdc3c6928d2e` returned no push workflow runs. No exact-head Collector Validation result is available yet. Do not claim these new tests passed.
- The previous feature-builder implementation had passed Collector and Mini App validation #51801625249 / #51801625224, but those results predate this hardening and do not validate the new code.
- Static Preview is not a substitute for Collector Validation.

## Strategy context

- The M5/relative-volume challenger now also requires the incumbent's `tradeAllowed` flag, so it cannot bypass quote freshness, spread, contract-spec or minimum-size gates.
- The challenger remains a narrow experimental filter, not an independently proven profitable strategy. The `0.80x` median-volume threshold is a weak activity floor, not a statistically established volume expansion signal.
- No thresholds/weights were changed, no model was trained, and no profitability claim is made.

## Safety

No D1 reads/writes, schema migration, Worker/Cron deployment, Pages publication, Telegram subscription change, Paper Engine activation, real exchange orders, FadeHost/main edits, secret changes or PR merge occurred.

## Next

1. Obtain exact-head Collector Validation for the provenance-hardening commit.
2. If green, extend adversarial feature-contract tests for malformed provenance and verify all timeframe adapters use the same contract.
3. Build a deterministic event-driven, chronological candidate-comparison harness before adding more strategies. Report net expectancy, drawdown, turnover, sample count, data coverage and cost sensitivity; purge overlapping horizons and preserve an untouched holdout.
4. Keep 15m scalp and 1h/4h/8h long-horizon labels separate. Do not train until funding, as-of fees, quote coverage and verified capture lineage are sufficient.
