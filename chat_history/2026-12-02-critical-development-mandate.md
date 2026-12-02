# 2026-12-02 — Critical development mandate and self-improvement roadmap

- User requested an honest status report on market-event research, strategy coverage, learning from bot errors, cross-chat prompt continuity and faster/low-effort development.
- Clarified current status: the project has read-only market-data collection, microstructure event-study, provenance-safe aggregation and walk-forward/holdout research tools; it does not yet have a verified autonomous feedback loop learning from every live signal outcome and changing production rules.
- Production Strategy B remains baseline; C/D/E/addons disabled. Research scope must independently evaluate B, C/D/E hypotheses, addons and new strategies, LONG/SHORT and multiple market regimes/horizons.
- Added explicit critical-thinking mandate: challenge assumptions, review whole project state and repository, distinguish facts from hypotheses, avoid reflexive agreement and explain safer alternatives.
- Added research-only learning roadmap: immutable decision/rejection ledger, no-lookahead outcome labels, false-positive/missed-opportunity/error attribution, shadow mode, champion/challenger, purged chronological walk-forward, untouched holdout, realistic costs and promotion gate.
- Added automation priorities: reuse existing tools, chain bounded GitHub Actions/artifacts, reduce user effort to one workflow-dispatch action where connector limitations require it; do not claim a workflow was dispatched.
- Added mandatory Moscow-time response footer: specify user's next action and next-contact interval plus exact Europe/Moscow (UTC+3) clock time calculated from current time source.
- Production runtime, Strategy B parameters, DB, credentials, real orders, FadeHost and deployment remain unchanged.
- This update is documentation/roadmap only and is being added to PR #127; exact-head CI must pass before merge.
