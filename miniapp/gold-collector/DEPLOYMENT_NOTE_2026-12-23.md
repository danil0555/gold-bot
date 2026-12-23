# Cloudflare Workers Builds setup — 2026-12-23

The existing Worker `gold-scalper-shadow-collector` is configured to build from this repository and branch:

- Repository: `danil0555/gold-bot`
- Production branch: `feature/gold-scalper-module`
- Root directory: `miniapp/gold-collector`
- Build command: intentionally blank (no separate build step)
- Deploy command: `npx wrangler deploy`

This note records the dashboard configuration reported by the operator after saving Workers Builds settings. It does not claim that a build or deployment succeeded. Verify the Cloudflare build result, active Worker version, `/health` response, D1 writes, and Cron collection before treating the collector as operational.

The collector is research-only: public market data, dedicated D1 database, no private account access, no orders, and no production bot changes.


## GOLD SCALPER integration status — 2026-12-23
- The integrated research code is now on `feature/gold-scalper-integrated` and is proposed for `research/telegram-mini-app` by PR #291: https://github.com/danil0555/gold-bot/pull/291.
- The Workers Builds dashboard is still configured to `feature/gold-scalper-module`, not the integration branch. The new server paper-cycle and `/api/paper/state` code is therefore not active in the deployed Worker.
- Migration `0003_paper_ledger.sql` has NOT been applied to remote D1.
- The manual GitHub Actions deploy workflow now targets `feature/gold-scalper-integrated`; it applies all pending dedicated D1 migrations and deploys the isolated Worker only after its explicit boolean approval gate is selected. Push-triggered deploys remain skipped unless a special approval marker is present.
- Do not infer deployment success from this source note or from a skipped workflow. Verify the migration result, active Worker version, `/health`, `/api/paper/state`, Cron writes and UI after a separately approved deployment.
