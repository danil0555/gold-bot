# GOLD SCALPER — read-only D1 inventory comparison

Date: 2026-12-27
Repository: `danil0555/gold-bot`
Branch: `feature/gold-scalper-module`

## Change
Extended the manual-only D1 schema audit to compare table names returned by the fixed remote `sqlite_master` SELECT against the expected table inventory produced by applying local migrations 0001–0005 to an ephemeral in-memory SQLite database.

The report now includes:
- missing table names;
- unexpected table names;
- table-inventory equality;
- SHA-256 fingerprints of local migration files;
- an explicit limitation that columns, constraints and indexes are not compared.

Remote DDL is never executed. The only remote SQL remains the existing fixed SELECT, and the script still requires numeric `rows_written = 0` evidence. This change improves the diagnostic artifact without accessing the actual D1 or changing its schema.

## Files
- `miniapp/gold-collector/d1_readonly_schema_audit.py`
- `miniapp/gold-collector/test_d1_readonly_schema_audit.py`

## Commits and CI
- Implementation: `76b701eaf615d169b3a43e47debe9a43aca51cf1`.
- Regression tests / current code SHA: `ef4dbfe1be61034b1f318732d25cb3e0241af530`.
- Exact-head Collector Validation [52153803323](https://github.com/danil0555/gold-bot/actions/runs/52153803323): queued at checkpoint.
- Exact-head Mini App Validation [52153803313](https://github.com/danil0555/gold-bot/actions/runs/52153803313): queued at checkpoint.
- Exact-head preview artifact [52153803306](https://github.com/danil0555/gold-bot/actions/runs/52153803306): pending at checkpoint.
- Guarded Worker deployment [52153803330](https://github.com/danil0555/gold-bot/actions/runs/52153803330): in progress at checkpoint; no deployment should be inferred.
- Prior branch-head preview [51989979246](https://github.com/danil0555/gold-bot/actions/runs/51989979246): SUCCESS; guarded deploy [51989979244](https://github.com/danil0555/gold-bot/actions/runs/51989979244): SKIPPED.

## Outstanding blocker
The D1 schema audit requires a separate GitHub Actions secret, `CLOUDFLARE_D1_READ_TOKEN`, containing a Cloudflare token restricted to D1 Read for the isolated account. It is not configured by this work, and no secret was changed. Once supplied, the user must manually run the workflow documented in `miniapp/gold-collector/D1_READ_ONLY_SCHEMA_AUDIT.md`.

Even after schema inventory, an actual immutable market-data export remains a separate approval-gated action. No remote query, migration, Worker deployment, Pages publication, engine activation, private BingX API or real order was performed.

## Next
Verify exact-head CI for `ef4dbfe...`; then await the dedicated read-only token and run schema inventory. Only after inspecting that artifact should an immutable market-data export be separately considered.
