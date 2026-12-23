# GOLD SCALPER — strict holdout boundary validation

Date: 2026-12-23
Branch: `feature/gold-scalper-module`

## Finding and correction
The holdout split parser accepted fractional and negative epoch-millisecond boundaries. That could create ambiguous split semantics and an invalid ISO serialization boundary. The parser now requires a positive safe-integer epoch-millisecond timestamp within the JavaScript Date range; ISO-8601 strings remain supported.

## Changes
- `miniapp/gold-collector/src/holdout-report.js`: strict split-boundary validation.
- `miniapp/gold-collector/test-holdout-report.mjs`: regressions for zero, negative, fractional, unsafe integer and numeric-decimal boundaries.
- Implementation commit: `d7daa8f10a2a433ab3f3cace4b738b57f390f7da`.
- Test correction commit / latest code head: `f2a398d1674e935c4eb58683368e1366adbc5553`.

## CI checkpoint
- Intermediate collector run [51418255878](https://github.com/danil0555/gold-bot/actions/runs/51418255878) failed on a stale expected error-message regex. The job log was inspected; failure was the pre-existing invalid-date assertion.
- Exact-head collector run [51418334373](https://github.com/danil0555/gold-bot/actions/runs/51418334373): queued at checkpoint.
- Exact-head Mini App run [51418334370](https://github.com/danil0555/gold-bot/actions/runs/51418334370): in progress at checkpoint.
- Deployment workflow was skipped by the approval gate as expected.

## Boundaries
No remote D1 migration/export, Worker deployment, Pages publication, secret change or production bot modification was performed. Real-data holdout remains blocked until D1 migration 0003 and a consistent read-only export are separately authorized.

## CI follow-up
- Exact-head Collector validation [51418334373](https://github.com/danil0555/gold-bot/actions/runs/51418334373) completed SUCCESS on `f2a398d1674e935c4eb58683368e1366adbc5553`.
- Exact-head Mini App validation [51418334370](https://github.com/danil0555/gold-bot/actions/runs/51418334370) remained IN_PROGRESS during Chromium/WebKit installation at this checkpoint; no final result claimed.
