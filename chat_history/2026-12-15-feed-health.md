# 2026-12-15 — per-symbol feed-health diagnostics merged

- PR #190 added scripts/feed_health.py and tests/test_feed_health.py; exact-head full Python validation #49643498449 passed; merged at 8c62c7c49b3accab5da7831473b22d6c5205c075.
- Classifies per-symbol feed state using exchange/receive freshness, stream epoch, missing minutes, queue backlog, maker-flag coverage and REST/WS reconciliation status.
- Returns diagnostic status and reasons; eligible_for_shadow_observation is only a data-quality indicator. trade_authorization is always false.
- CI verifies main.py does not import the feed-health module. No live WS, scanner, Telegram, DB, strategy, risk, order or FadeHost changes.
- Next: build replayable WS/REST fixtures and deterministic feed-health event harness; then consider separate live shadow-only observer with explicit memory/CPU caps.
- Next user action: after 11:00 Moscow Dec 16, launch the next non-overlapping 12h B-C-D-E matrix replay on main and send the completed run URL. No FadeHost action.
