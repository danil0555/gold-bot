# 2026-12-07 23:50 Moscow — Decision Ledger v2 validator hardening

## Documentation CI checkpoint
- PR #141 docs branch commit `b772752bbfc88d1f086301f6cf14a89454f01626` passed exact-head push CI #47910485585: https://github.com/danil0555/gold-bot/actions/runs/47910485585
- PR #141 remains Draft/open. PR #151 remains Draft/open and its exact head `bb25759c8c8483356666251a0607f107e6124c13` passed push CI #47903814330 and PR CI #47903848048. No merge/deploy.

## New research-only validator finding
- While reviewing `scripts/decision_ledger_validate_v2.py`, identified a mismatch between the standalone validator and the v2 writer's envelope contract:
  1. The writer rejects both `decision_id` and `work_item_id` on all scan lifecycle events. The standalone validator rejected `decision_id` only for scan_finished/scan_aborted, failed to reject it on scan_started, and did not reject `work_item_id` on scan lifecycle events.
  2. `candidate_evaluated.attempt` used Python equality, allowing boolean `true` to compare equal to integer `1`, although manifest attempt validation correctly excludes booleans.
- These gaps could let malformed standalone JSONL pass structural validation even though the writer itself would reject the same event envelope. This is data-integrity hardening, not a trading signal or strategy-edge finding.

## PR #152
- URL: https://github.com/danil0555/gold-bot/pull/152
- Branch: `research/decision-ledger-v2-validator-envelope`
- Base: `research/market-walkforward-regimes`
- Current head at archive time: `bc2cf796393bf2bd02bb151def20b0cb7d00e3b1`
- Changes: require scan_started/scan_finished/scan_aborted to carry neither decision_id nor work_item_id; require candidate_evaluated attempt to be a positive integer excluding bool; add regression tests; add branch to push CI filter.
- Exact-head push workflow #47915735578 and PR workflow #47915773102 were running at archive time. Compile had passed; deterministic strategy/research tests were in progress. Do not call validated or merge until both exact-head checks complete successfully.
- PR #152 remains Draft/open and research-only.

## Safety and production boundary
- No production main.py, production database, Strategy B, signal filters, risk/leverage/TP, add-on activation, exchange behavior, order execution or FadeHost runtime was changed.
- GitHub production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- Real orders remain disabled; add-ons remain disabled. No Redeploy or Restart required.
- Existing microstructure event study still has only two qualifying UTC date clusters; retain the four-date gate. No production model or strategy is approved.

## Resume point
Poll exact-head CI for PR #152; if it passes, review diff and decide whether to merge into the research branch only. Then independently review PR #149 writer's storage contract. Keep all research modules disconnected from production.
