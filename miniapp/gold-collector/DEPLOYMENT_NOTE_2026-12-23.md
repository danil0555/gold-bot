# Cloudflare Workers Builds setup — 2026-12-23

The existing Worker `gold-scalper-shadow-collector` is configured to build from this repository and branch:

- Repository: `danil0555/gold-bot`
- Production branch: `feature/gold-scalper-module`
- Root directory: `miniapp/gold-collector`
- Build command: intentionally blank (no separate build step)
- Deploy command: `npx wrangler deploy`

This note records the dashboard configuration reported by the operator after saving Workers Builds settings. It does not claim that a build or deployment succeeded. Verify the Cloudflare build result, active Worker version, `/health` response, D1 writes, and Cron collection before treating the collector as operational.

The collector is research-only: public market data, dedicated D1 database, no private account access, no orders, and no production bot changes.
