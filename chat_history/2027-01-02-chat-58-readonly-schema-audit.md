# Chat #58 — read-only D1 forecast schema audit improvement (2027-01-02)

## Goal
Continue diagnosis of the external GOLD Collector failure: `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable` in CI run #53315548708. Improve the existing manual read-only Cloudflare audit so it can inspect the actual forecast table columns, not just migration journal/table names.

## Changes made
- Product branch: `integration/miniapp-clean-main-20261230`.
- Final commit: `19fa438fe03bcad40d6364c7c534cdedd3d295db`.
- Updated `.github/workflows/gold-collector-readonly-audit.yml` to add a third fixed D1 read-only query:
  `SELECT cid, name, type, notnull AS is_not_null, dflt_value, pk FROM pragma_table_info('gold_forecasts') ORDER BY cid`.
- This uses SQLite's table-valued `pragma_table_info()` function within a SELECT, preserving the audit's SELECT-only SQL contract and avoiding a mutating PRAGMA statement.
- Updated `scripts/test_gold_collector_readonly_audit_workflow.mjs`: expects exactly three fixed metadata SQL statements and asserts that forecast column inspection is present.
- The initial workflow edit briefly had an invalid shell continuation; corrected before final commit. Final source has one line-continuation backslash and the schema query on the following line.
- Intermediate commits on the same product branch: `5ea55b940abc09133347b6174733064f4abb2c29` (workflow query), `968c7229622ce45a3c67c280b718ee033edc13b5` (contract test), final correction `19fa438fe03bcad40d6364c7c534cdedd3d295db`.

## CI on final commit
Runs triggered for exact final branch head `19fa438fe03bcad40d6364c7c534cdedd3d295db`:
- Worker safety #53322570758 — SUCCESS.
- External dependency smoke #53322570849 — SUCCESS for this run (does not prove the previously failing endpoint is fixed; this is a fresh GET smoke result).
- GOLD Collector integration #53322570829 — IN PROGRESS at last check. Its step “Validate read-only audit workflow YAML syntax and safety invariants” completed SUCCESS.
- Python validation #53322570759 — IN PROGRESS at last check.
- Mini App clean integration #53322570757 — IN PROGRESS at last check.
Do not describe the three unfinished runs as passing.

## State and limits
- PR #355 remains Draft/open/unmerged; head is `19fa438fe03bcad40d6364c7c534cdedd3d295db`.
- `main` remains `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- No audit workflow dispatch, Cloudflare token setup, direct Cloudflare access, D1 query against production, migration, Worker change, Pages publication or deployment occurred.
- Remote D1 migration state and actual columns remain unverified. Missing migration 0006 is still only a hypothesis.
- The read-only audit still requires the dedicated GitHub Environment secrets `CLOUDFLARE_READONLY_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; user has not configured them in this session.

## Next step
Check completion of the three in-progress CI runs on the exact final SHA. If all relevant CI is green, the audit is ready for a user-controlled/manual dispatch once the read-only GitHub Environment credentials are configured. Do not dispatch it or change production state without explicit approval.

## CI status refresh
- After the initial report write, GOLD Collector integration #53322570829 completed SUCCESS.
- Python validation #53322570759 and Mini App clean integration #53322570757 were still running at the last refresh.
- Worker safety #53322570758 and external dependency smoke #53322570849 remain SUCCESS.
