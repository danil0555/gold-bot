# 2026-12-07 — lifecycle merge, writer stack cleanup, export safety review

## Research-only merges completed
- PR #144 merged into `research/market-walkforward-regimes` as `76b7734cddb6563bd6af8678f932a1a5cc7f658b`, after exact-head PR CI #1250 passed.
- PR #148 merged into the same research branch as `eb8bdacf0b49ef50da182ce86b80cc66cbea3c39`, after exact-head PR CI #1267 passed.
- Both merges are on the research branch only. Neither was merged to production `main`.

## PR #149 writer stack
- Writer branch rebased onto the merged research base; current head `b9297722e78ce368b83c0871c73a40754ed0c297`.
- Branch comparison against `research/market-walkforward-regimes`: exactly 1 commit ahead, 0 behind. Diff contains only `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`.
- PR #149 retargeted to `research/market-walkforward-regimes`; remains Draft.
- Exact-head PR CI #1275 (`47879752388`) is queued at archive time; push CI #1274 (`47879742042`) is running. Prior run #1269 passed the writer-specific tests on the preceding head but is not current-head evidence.
- The previous validator regression from the old writer branch was deliberately not carried forward: strict exact integer `schema_version` and malformed non-string `decision_id` handling remain unchanged in the merged base.

## Export crash-consistency correction
- Independent review found that two hard-link operations cannot make a JSONL+manifest pair crash-atomic.
- Updated writer docstring and comments: JSONL is linked first, manifest last as commit marker; consumers must require both files and verify the manifest SHA-256. A process crash between links can leave an orphan JSONL without a manifest; that orphan is incomplete and must not be consumed. The writer refuses to overwrite pre-existing paths.
- Added regression test `test_export_rolls_back_jsonl_if_manifest_publication_fails` to verify ordinary failure on the second link removes the first link. This does not claim to simulate abrupt process termination.
- Latest writer head `b929772...` includes this correction and requires fresh exact-head CI.

## CI details and limitations
- PR #148 exact-head CI #1267 passed compile/import, deterministic tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and 180-day spot–perpetual backtest.
- Conditional futures portfolio, microstructure and walk-forward stages were skipped. Do not treat these validations as proof of futures scalping edge.
- Writer PR CI must execute its conditional writer-specific tests and complete its exact-head workflow before merge.
- Writer remains research-only; no production event writer or automatic learning loop.

## Production and runtime safety
- Production `main` and FadeHost remain at verified deployed SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No Redeploy.
- No `main.py` instrumentation, production DB/schema access, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, Telegram changes, BingX orders or auto-trading.
- Existing microstructure evidence remains insufficient for strategy promotion: only two qualifying UTC dates, negative exploratory net markouts under fixed 12 bps assumed cost, and incomplete execution/funding calibration.

## Next steps
1. Wait for exact-head PR CI #1275 on writer head `b929772...`.
2. If all tests pass, independently review the sidecar schema, preflight, WAL durability, append/replay, corruption handling and export semantics.
3. Keep PR #149 Draft if any provenance, durability, or contract issue remains.
4. No production integration until a separately approved instrumentation design, production DB backup/integrity/FK review, shadow parity and human-reviewed promotion gate exist.

## Standing user instructions
- Challenge ideas rather than agree automatically; explicitly say when a feature is premature or harmful.
- Review whole repo and existing work; avoid duplicate modules.
- Minimize user manual actions and state exact server update requirements only after a production change is merged.
- Maintain cross-chat continuity with milestone archive updates.
