# 2026-12-06 — Decision Ledger v2 lifecycle CI checkpoint

## Verified results

- PR #148: https://github.com/danil0555/gold-bot/pull/148
- Branch: `research/decision-ledger-v2-open-scan-lifecycle`
- Exact head: `deeb61e9265b91aaf80c93a6d3120818a63b016a`
- Exact-head CI #1215, run [47696063323](https://github.com/danil0555/gold-bot/actions/runs/47696063323), completed successfully.
- All executed steps passed: compile, dependency install, safe-default import, deterministic strategy/research tests, EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest.
- Conditional stages skipped: EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional research, BingX-only research, microstructure smoke/event study and 180-day walk-forward. No workflow artifacts were published.

## Code change reviewed

PR #148 corrects the v2 validator's incremental accepted-candidate lifecycle: in an open or aborted scan, a missing candidate_not_saved / signal_persisted event remains pending and marks the scan incomplete; more than one reconciliation remains invalid; a finished scan still requires exactly one reconciliation. Three tests cover open accepted-pending, open missing planned item and finished-scan strictness.

PR #148 is stacked on PR #144 and remains Draft. Merge #144 first, then rebase/retest #148. Passing CI proves deterministic structural regression coverage, not trading edge or producer authenticity.

## Related PRs

- PR #144: v2 scan-completeness validator, Draft.
- PR #147: v2 SQLite writer/storage contract design, Draft and design-only.
- PR #143: existing v1 SQLite writer; it is not interoperable with v2 scan manifests and must remain separate.
- PR #141: documentation checkpoint branch exact-head CI run 47696161309 passed on 8d081a65f28a049190fbdc82ff699d3a0a32b5b7; still Draft.

## Next implementation slice

Build a dedicated synchronous v2 SQLite sidecar writer. Preserve v1 writer unchanged. Require read-only version/schema preflight; user_version=2; append-only triggers; canonical JSON/SHA-256; atomic append and rollback; exact replay as no-op and conflicting event ID as hard error; validation of prospective per-scan history using validate_events_v2; durable acknowledgment only after commit; v2 JSONL export with validation, no-clobber publication and fsync; and cross-module round-trip tests. Defer async adapter until sync implementation is proven. No production instrumentation without explicit approval.

## Production boundary

Production main and supplied FadeHost archive remain at 3f5c599319b72bfce5c8c758a52d47ccaab59742. No production code, DB/schema, strategy, risk, leverage, SL/TP, exchange behavior or deployment change. No FadeHost redeploy is required.
