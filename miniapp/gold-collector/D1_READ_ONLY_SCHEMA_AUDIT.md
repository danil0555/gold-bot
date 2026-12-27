# GOLD SCALPER — read-only D1 schema audit

This optional workflow inventories only the schema of the isolated `gold-scalper-research` D1 database. It does not export market rows, apply migrations, deploy a Worker, or activate the paper engine.

## Permission required

Create a dedicated Cloudflare API token with **D1 Read** permission only, scoped to the account that owns `gold-scalper-research`. Do not grant D1 Write, Workers Scripts Write, Workers Builds Write, or account-wide administrative permissions.

Cloudflare documents the D1 query endpoint as accepting either D1 Read or D1 Write permission. The workflow's credential must be restricted to D1 Read; the program additionally sends one fixed `SELECT` against `sqlite_master` and fails if D1 does not report `rows_written = 0`.

Official reference: https://developers.cloudflare.com/api/d1/methods/query/

## Add the repository secret

In GitHub, open repository Settings → Secrets and variables → Actions → New repository secret.

- Name: `CLOUDFLARE_D1_READ_TOKEN`
- Value: the dedicated D1 Read-only token

The existing `CLOUDFLARE_ACCOUNT_ID` secret is reused. Do not replace or broaden the existing Worker deployment token.

## Run the audit manually

1. Open https://github.com/danil0555/gold-bot/actions/workflows/gold-d1-read-only-schema-audit.yml
2. Select branch `feature/gold-scalper-module`.
3. Select **Run workflow**.
4. Download artifact `gold-d1-read-only-schema-audit` from the completed run.

The audit is intentionally manual-only. It has no push, pull-request, or schedule trigger. The workflow is read-only at both layers: its only API path is D1 `/query`, and the only SQL is the fixed schema SELECT. It does not call `/export`, `/import`, migrations, or Worker deployment.

## Interpretation

The report lists tables, indexes, views and triggers returned by D1, including each object's owning table and stored DDL. It compares those objects with the schema produced locally by migrations 0001–0005. A matching schema does not establish that market-history rows exist, that a collector is deployed, or that collection is healthy. The next separate step remains an explicitly approved immutable data export; this audit does not perform it.


## Structural comparison (offline)
The audit now requests only schema-object metadata from `sqlite_master` (tables, indexes, views and triggers with non-null SQL). It compares object names, owning table and DDL against the schema created by applying local migrations to an ephemeral SQLite database. DDL normalization collapses whitespace only; remote DDL is never executed. SQLite-version or semantically equivalent formatting differences can be reported conservatively as mismatches. The audit remains manual-only and verifies `rows_written = 0`.
