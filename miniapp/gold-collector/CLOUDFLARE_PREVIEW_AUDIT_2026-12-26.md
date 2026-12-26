# Cloudflare Worker Preview configuration audit — 2026-12-26

Status: configuration gaps confirmed from repository files and current Cloudflare documentation; exact failed-build cause remains unconfirmed because the Cloudflare build log was not available through the connected GitHub integration.

## Repository facts
- `miniapp/gold-collector/wrangler.toml` declares the production D1 binding `GOLD_RESEARCH_DB` at top level, pointing to the existing research database.
- Its `[previews]` table is empty. Therefore the Preview does not inherit the top-level production D1 binding.
- `miniapp/gold-collector/package.json` contains only `private` and `type`; it does not pin or declare Wrangler.
- The Worker source and scheduled Collector logic use the D1-backed research environment. A Preview without its own D1 binding is not equivalent to the deployed Worker.
- The Collector uses a Cron Trigger. Cloudflare states that Cron Triggers do not invoke a Preview's `scheduled()` handler.

## Current official Cloudflare documentation checked 2026-12-26
- Worker Previews require Wrangler 4.135.0 or later, and Cloudflare says the project dependency must be updated because project commands do not automatically use a newer global Wrangler.
- Preview settings do not inherit production settings. D1 Preview bindings must be configured in the `previews` block.
- Preview must point to a separate test D1 database. Reusing the existing production/research database ID would share data and schema changes and is not an acceptable shortcut.
- Preview Cron Triggers do not invoke `scheduled()`; testing scheduled behavior requires a documented workaround or a separate test path.

Official references:
- https://developers.cloudflare.com/workers/previews/get-started/
- https://developers.cloudflare.com/workers/previews/configuration/
- https://developers.cloudflare.com/workers/previews/resources/
- https://developers.cloudflare.com/workers/previews/limitations/

## Conclusion
There are at least two concrete configuration deficiencies to address before expecting a complete Worker Preview:
1. Declare a project-local Wrangler dependency at version 4.135.0 or later.
2. Provide an isolated Preview D1 database binding in `[previews.d1_databases]`.

These findings are confirmed configuration gaps, but they are **not a confirmed root cause** of the specific Cloudflare build failure. The exact build log remains unavailable, so no causal diagnosis is claimed.

## Safety decision
- Do not copy the existing `GOLD_RESEARCH_DB` production/research database ID into Preview.
- Do not create a remote D1 database, run migrations, alter secrets/billing, or deploy a Worker without separate explicit approval.
- Do not assume a successful Preview would exercise Cron-based collection.
- GitHub Actions validation and static Pages artifact build remain separate from Cloudflare Worker Preview status.
- PR #342 remains Draft and unmerged; no production deployment or trading/Telegram changes.

## Safe next step
Prepare a Preview-only configuration and Wrangler dependency change only after an isolated test D1 resource is explicitly authorized/available. Until then, retain the current configuration and treat Cloudflare Preview as blocked by missing isolated resources and toolchain pinning, with exact build failure cause still unknown.
