# 2026-12-04 — Decision Ledger validator hardening and partial importer

## Verified state
- Production main remains `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`; production main.py blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`. No deployment or production changes.
- PR #135 merged research-only into `research/market-walkforward-regimes` at `b223fe0e15e3614325b38ce96d3aa2f388443b30`.
- Exact-head CI #47208082707 passed on `7cc4685ef07e83ae943106982216319d1d043f2a`: compile/import and safe defaults, 141 deterministic tests, 5 EVAA helper tests. Optional BingX smoke/backtest/microstructure/walk-forward stages were skipped.
- Validator hardening includes strict UTC offsets, required feature source timestamps for non-null values, candle source identity/hash, scan completion/time ordering, lifecycle ordering, malformed scan-ID safety, duplicate JSON-key and NaN/Infinity rejection, and empty/no-decision ledger incompleteness.
- One failed intermediate CI (#47207917139) exposed a stale assertion string; corrected and rerun successfully as #47208082707. Earlier run #47207842432 was cancelled when a new commit arrived.
- New branch `research/partial-ledger-importer` adds `scripts/trader_skills_partial_ledger_merge.py` and tests. It bundles existing scan-log and accepted-signal markout artifacts, preserving source SHA-256 and source record keys, and does not infer a join. It has not yet been validated/merged and was created before PR #135's research-base merge; refresh it onto the new research base before opening/merging its PR.
- PR #136 is still open docs-only against main. Context, latest checkpoint, index and roadmap are being updated; exact-head CI must pass before merge.

## Research interpretation
- A complete decision ledger is not implemented in production. Existing adapters are partial; scan logs are incomplete and lack decision-time feature snapshots, while signal markouts cover persisted signals only and are hypothetical, not confirmed fills.
- The validator verifies structural properties of a supplied event file; it does not collect production events, prove authenticity, model execution or establish predictive edge.
- No strategy was promoted. Strategy B remains frozen; C/D/E/add-ons remain disabled; real orders remain disabled.

## Next steps
1. Confirm the exact-head CI for the partial-ledger importer after refreshing its branch against the latest research base.
2. Merge its focused research-only PR only after tests and review pass.
3. Refresh PR #136 docs and verify its exact-head CI; merge docs-only to main only after validation.
4. Continue multi-day microstructure captures only when the user manually dispatches them; current capture #46935600634 covers one UTC date, and three more qualifying UTC dates are needed.
5. Keep production instrumentation, schema/DB changes, risk settings and deployment behind separate explicit approval.
