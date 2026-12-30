# GOLD BOT — verified state snapshot

**Last verified:** 2026-12-30  
**Purpose:** compact facts for session recovery. Refresh after substantial repository or deployment changes.

## Repository refs

- Repository: `danil0555/gold-bot`.
- `main` HEAD at audit: `2016119cde006a1c92afed1d93270e7edcd1cc63` (2026-12-26 07:50:59 UTC).
- Long-lived research branch: `research/telegram-mini-app`.
- Research-branch compare at audit: `diverged`, 1,658 commits ahead and 289 behind main. Do not merge that branch wholesale.
- Clean integration branch: `integration/miniapp-clean-main-20261230`.
- Latest documentation HEAD before this refresh: `6826b826f29d71784a6e43329b3b9ae8990cc6ad`.
- Exact code/workflow SHA validated by CI: `57749f12f971fe88ab5ed326687bdf92c1b8b10f`.
- Compare clean integration branch to main: status `ahead`, 41 commits ahead, 0 behind; merge base is exactly the audited main SHA. The branch is a clean descendant, not a merge of research history.

## Clean import scope

- Imported top-level Mini App shell: `miniapp/index.html`, `styles.css`, `app.js`, `trade-ws.js`, browser smoke and required assets.
- Imported the required GOLD SCALPER UI/runtime modules and deterministic tests.
- Imported Worker source, tests, Wrangler config and README.
- Preserved main's differing `miniapp/gold/paper-ledger.js`, `paper-ledger.test.mjs`, `scenario-engine.js`, and `scenario-engine.test.mjs`.
- Preserved the entire pre-existing `miniapp/gold-collector/` subtree.
- Did not import the research branch's entire history, Collector tree, deployment workflows or production publication workflow.
- Full file list and provenance: `docs/MINIAPP_IMPORT_MANIFEST.md`.

## Documentation/workbench created

- `docs/README.md`: documentation entrypoint.
- `docs/AI_WORKBENCH.md`: recovery order, source-of-truth hierarchy, safety boundaries, engineering loop and session close checklist.
- `docs/PROJECT_MAP.md`: module map and system/data boundaries.
- `docs/PROJECT_EVOLUTION.md`: documented Mini App development history and recurring lessons.
- `docs/PROJECT_STATE.md`: this verified snapshot.
- `docs/MINIAPP_IMPORT_MANIFEST.md`: import scope and preserved files.
- Rewritten `miniapp/README.md`, `miniapp/DEPLOYMENT.md`, and `miniapp/API_CONTRACT.md` for the clean integration state.

## Exact-head validation

- Workflow: [Mini App clean integration validation #52645681438](https://github.com/danil0555/gold-bot/actions/runs/52645681438).
- Exact validated SHA: `57749f12f971fe88ab5ed326687bdf92c1b8b10f`.
- Result: **SUCCESS**.
- Passed steps:
  - frontend/Worker/GOLD JavaScript syntax;
  - deterministic Worker tests;
  - GOLD engine, forecast-stream, multi-market, paper-performance and position-monitor tests;
  - Mini App browser smoke in Chromium and mobile WebKit;
  - GOLD SCALPER browser smoke in Chromium and mobile WebKit;
  - static artifact assembly and referenced-asset assertions;
  - non-production artifact upload.
- Artifact: `miniapp-clean-integration-preview`, 146,344 bytes, uploaded to the Actions run; not a Pages deployment.
- The artifact assembly explicitly includes `trade-ws.js`, which the root HTML references. The earlier research Pages workflow's copy list omitted this script.
- Earlier runs #52645255928 and #52645557341 were cancelled during Playwright browser installation because subsequent commits under broad `miniapp/**` path filters superseded them. The workflow path filters were narrowed to source/test paths; documentation-only edits no longer start or cancel browser CI.

## Production and safety status

- No Pages publication or Pages workflow dispatch.
- No Cloudflare Worker deployment or production binding change.
- No FadeHost environment change, listener activation, process restart or redeploy.
- No production DB/schema, main bot runtime, trading strategy/risk, account API or order changes.
- Personal Signals client remains default-off; FadeHost listener remains `ENABLE_SIGNAL_API=false`; Worker origin binding remains unconfigured unless independently verified otherwise.
- Real exchange orders remain disabled.
- GOLD Collector and main bot SQLite remain separate.
- CI success proves automated code/fixture checks and artifact assembly only; it does not prove actual Telegram iPhone WebView behavior, production personal API reachability or signal outcome tracking.

## Next work

1. Review the clean integration diff for any missed static assets, test dependencies or collisions with main.
2. Run an additional HTML-to-artifact reference audit and inspect the artifact manifest; keep the release workflow absent until a separate Pages approval.
3. Review the GOLD module's use of the existing main-branch paper-ledger/scenario-engine files; do not overwrite them without an explicit compatibility test and rationale.
4. Only after code review, propose a focused PR from this clean branch to main. Do not merge or publish automatically.
5. Continue FadeHost port/runtime/resource/rollback research separately; keep personal Signals disabled pending explicit approval.
