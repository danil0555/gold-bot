# GOLD SCALPER — right-side trade projection publication checkpoint

Date: 2026-12-24
Branch: `research/telegram-mini-app`

- PR #316 merged at `cf7b5eef7dd1f05ff55b882f332796407356f5ce`.
- Exact-head browser/API/static validation #51462723195 passed, including Chromium, mobile WebKit, live read-only market proxy smoke, and security-boundary checks.
- Static Pages build #51462950507 passed its live GOLD contract/fresh M1 checks, static-only assembly, and artifact upload. Its publish job was skipped because the merge commit did not carry the publication marker.
- This checkpoint carries `[publish-approved-gold-preview]` to invoke the previously authorized static-only GitHub Pages publication.
- Scope: static Mini App assets only. No Worker/collector deployment, D1 migration 0003, paper-cycle activation, main/FadeHost/production database change, or real BingX orders.
- User-facing URL: https://danil0555.github.io/gold-bot/gold/
