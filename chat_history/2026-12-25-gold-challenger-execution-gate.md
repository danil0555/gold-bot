# 2026-12-25 — GOLD M5 challenger execution-gate audit

## Finding

A review of `miniapp/gold-collector/strategy-challenger.mjs` found that the offline M5/relative-volume challenger called `buildPaperForecast()` but did not require the incumbent forecast's `tradeAllowed` flag. Consequently, the challenger could return `eligible: true` even when the incumbent had rejected the setup for a stale quote, excessive spread, unavailable contract specifications, or a contract minimum failure. The synthetic fixture also used a spread wider than the incumbent's precision-derived limit, while expecting challenger eligibility.

This violated the intended architecture: a challenger may narrow the incumbent's candidate set, but must never bypass the incumbent's execution/data-quality gates.

## Change

- Updated `strategy-challenger.mjs` to fail closed when `incumbent.tradeAllowed !== true`, returning the incumbent's explicit rejection reason.
- Updated `test-strategy-challenger.mjs` to use a quote within the incumbent spread limit for the positive case.
- Added regressions proving a too-wide spread and stale quote cannot become eligible challenger signals.
- Commits: `b507bb6b78bfdd2831c53e070dcca863ef700b0f` (guard) and `6d477d72e5f890c98a6e764b72dbed9f73101eab` (tests).

## Validation and safety

- GitHub Actions lookup for the exact latest test commit returned no workflow runs for either `push` or `pull_request` at the time of this checkpoint. The new regression tests are therefore **not yet verified green**.
- This is research-branch-only code. No production strategy thresholds/weights, Worker, D1, Telegram settings, Pages publication, Paper Engine, FadeHost/main, secrets, or exchange orders were changed.
- Existing PR #340 remains Draft/unmerged; its separate exact-head CI was green, but its Cloudflare Worker Build check was Failed / Not deployed. That failure is not a successful deployment and remains a separate release blocker.

## Next

Obtain exact-head Collector Validation for the challenger guard/tests before treating the fix as complete. Then extend the challenger only with explicitly cost-aware, point-in-time filters; do not claim profitability until chronological out-of-sample replay has complete executable-price, fee, slippage, funding, and contract metadata.
