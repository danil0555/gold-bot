# 2026-12-02 — capture audit follow-up

## Capture status
- User provided read-only BingX capture run #46935600634: https://github.com/danil0555/gold-bot/actions/runs/46935600634.
- Run 8 on `research/market-walkforward-regimes`, pinned to `1afec1539267147bfb11c156f9ff225460e3cb33`; started 18:05:54Z (21:05:54 Moscow).
- Latest API check at 18:24:47Z: still `in_progress`, capture step active, event-study/artifact steps pending, no artifacts yet.
- API does not expose dispatch inputs. 4h BTC/ETH/SOL is expected but not independently verified.
- Current run predates PR #128 and does not include its audit step.

## PR #128 — read-only legacy capture quality audit
- PR: https://github.com/danil0555/gold-bot/pull/128
- Branch: `research/legacy-capture-quality-audit`; base `research/market-walkforward-regimes`.
- Latest exact head: `a355b0e531e23eb2bff12c7c0ae4040b55346b47`; draft, open, 10 commits, 4 files.
- Added read-only SQLite integrity/FK/schema checks, candle gaps/alignment, depth/trade/derivatives coverage, collector event and WebSocket subscription-ACK diagnostics, JSON artifact upload and deterministic tests.
- Review identified two defects: partial depth/trade coverage could still return `no_warnings_detected`; feature-only timestamps were not checked against closed candles.
- Fixed in PR branch: explicit partial-coverage metrics/warnings, reverse feature/candle mismatch diagnostics and regression test. Expanded the PR's Python validation pull_request base filter to include `research/market-walkforward-regimes`; also attempted a research-branch trigger adjustment in commit `2c6df3c17e01ef0ed712e86248218f4baa27bc22`, but no exact-head check has appeared and the PR API still reports base SHA `1afec153...`.
- Review comment #6156416585 posted. Initial syntax-only check #46937246939 passed on earlier head `76a1241759be69287dfbf7b8360a22162b21cd4f`. Full validation #46940244084 on head `f0db2b56...` failed 96/97 because the new test expected 66.67% trade coverage instead of 75%; corrected in latest head `a355b0e...`. Exact-head run #46940487665 is queued; an older pre-fix run #46940357315 is in progress. Do not call PR green until #46940487665 finishes successfully. Keep PR draft/open until exact-head CI is verified.
- No production code, runtime, DB, strategy, credentials, order execution, FadeHost or deployment changed.

## PR #127 and continuity
- PR #127 remains open against main `e19e4bf7063606f36aae1a697b43a65e2a3481c2`; latest head after this archive update is `6a4f6fba8ec30229dbe1b349ac8895782a559a02`; no checks on that exact head.
- Updated PR #127's `BOT_CONTEXT_LATEST.md` and `chat_history/INDEX.md` with this checkpoint. The documentation branch now includes the latest capture/PR #128 findings.
- Main and production settings unchanged: risk 10%, leverage 5x, manual-only, `REAL_TRADING_ENABLED=False`. Latest known FadeHost SHA `f07741335840ff4b22499eec4c5201290adf663b` remains unverified against main.

## Next steps
1. Wait for capture #46935600634; inspect raw SQLite artifact, data-quality metrics, event study, gaps and per-symbol coverage.
2. Run the new audit against this capture's DB manually after download because its workflow version predates PR #128.
3. Establish an exact-head validation path for PR #128; run deterministic tests before considering merge.
4. Repeat bounded historicalTrades cursor probe on a second symbol/time window.
5. Continue design of a separate immutable candidate/rejection/outcome ledger. The production DB still lacks verified full rejection persistence and a verified SL/TP outcome writer; do not claim autonomous self-learning.


## Validation follow-up
- PR #128 exact-head test failure was isolated to an incorrect expected percentage in the added regression test (75% actual vs 66.67% expected); fixed in `a355b0e531e23eb2bff12c7c0ae4040b55346b47`.
- Exact-head full validation run #46940487665 is queued. Do not merge until it completes successfully.
- Capture #46935600634 still running; no artifacts yet at 21:28 Moscow. Planned four-hour completion about 01:06 Moscow on Dec 3.
