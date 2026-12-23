# GOLD SCALPER — replay quote-integrity checkpoint

Date: 2026-12-23
Branch: `feature/gold-scalper-module`
Latest code/test SHA: `498850554f56067211aae6c0449598c1cc761e88`

## Preflight
- Read `planned_tasks/gold-scalper-autonomous-plan.md` and `chat_history/INDEX.md`.
- Confirmed branch head before this code change: `01389165d2a6fa8315f689bd8e23b487de0284c4`.
- Confirmed PR #279 is merged into `research/telegram-mini-app`, not production `main`.
- Re-verified previous exact-code-head CI: collector run `51406666497` SUCCESS and Mini App run `51406666434` SUCCESS on `3c454a8b05a2f6067aceaff5b95e906ec36c26d2`.

## Finding and correction
- Historical replay previously accepted Ask == Bid as an executable quote, even though the engine's candidate validator requires a positive spread. An invalid locked quote could therefore be used to manage an already-open virtual trade.
- Replay now rejects locked/crossed/zero-price quotes and observations/collection timestamps more than five seconds in the future. Rejected snapshots increment the stale-quote diagnostic and cannot fill or close trades.
- Added regression coverage for locked, crossed, zero-price and future-observed quotes; each scenario asserts that the open trade remains open and the snapshot is counted stale.
- Changed files:
  - `miniapp/gold-collector/src/historical-replay.js`
  - `miniapp/gold-collector/test-historical-replay.mjs`

## Commits and CI
- Runtime guard commit: `c494f7f1bbfec89c651f1a4705ebef039893fe12`.
- Test commit / latest code SHA: `498850554f56067211aae6c0449598c1cc761e88`.
- Collector run `51407083877` SUCCESS on runtime guard commit: https://github.com/danil0555/gold-bot/actions/runs/51407083877
- Collector run `51407087967` SUCCESS on exact latest code/test SHA: https://github.com/danil0555/gold-bot/actions/runs/51407087967
- Mini App runs `51407083668` and `51407088163` were IN_PROGRESS when this log was written; do not treat them as passed until GitHub reports completion.
- Manual deploy runs were skipped by the explicit approval gate.

## Boundaries and next step
- No remote D1 migration, Worker deployment, Pages publication, secrets change or production bot modification.
- Next: implement a deterministic chronological holdout runner for explicit research exports. It must keep pre-holdout candles available only for indicator warm-up, restrict fills/exits to quotes inside the holdout interval, and report data-quality diagnostics and performance separately for development and holdout windows.
- Running against real D1 history remains blocked until the user separately approves migration 0003 and the required research data export is available.


## Chronological holdout runner increment
- Added a deterministic report builder and CLI for normalized research JSON exports.
- The split boundary is explicit. Development uses quotes strictly before it; holdout uses quotes at/after it. Both require 22 closed M1/M5 warm-up candles and timestamped contract metadata before the split.
- Full candles/spec history is supplied to each replay, but the replay's as-of checks prevent future candle/spec leakage; execution quotes are isolated by window.
- The report exports machine-readable summary metrics and data-quality diagnostics without including raw trades by default. It clearly labels the replay as experimental and warns not to tune against holdout.
- Added tests for strict split, warm-up, missing data, invalid timestamps and CLI JSON export.
- New files: `miniapp/gold-collector/src/holdout-report.js`, `miniapp/gold-collector/run-historical-holdout.mjs`, `miniapp/gold-collector/test-holdout-report.mjs`; validation workflow now runs the holdout tests.
- Latest code/test SHA: `fe9b78eae6d17d7969e9742d95b920c3681b38c8`.
- Exact-head collector CI run `51407951274` SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51407951274
- Mini App CI run `51407951280` remained IN_PROGRESS at this checkpoint; it is unrelated to the collector-only files changed here.
- No D1 remote migration, deployment, Pages publication or production changes.
