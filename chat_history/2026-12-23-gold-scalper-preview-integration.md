# GOLD SCALPER — preview integration review

Date: 2026-12-23
Branch: feature/gold-scalper-module



## Preview integration boundary — 2026-12-23
- The feature branch and research/telegram-mini-app contain parallel GOLD implementations with incompatible paper APIs and engine/schema variants: feature uses GET /api/v1/paper/snapshot + runShadowEngine + 0003 schema with paper_engine_runs/contract_specs_history; research uses GET /api/paper/state + runPaperCycle. Do not merge the two branches wholesale or deploy a mixed pair.
- PR #309 was opened for a broad comparison but closed unmerged after GitHub reported 433 commits, 58 changed files and mergeable=false. No code was merged by that PR.
- Treat feature/gold-scalper-module as the canonical isolated GOLD SCALPER implementation for this workstream because it contains the tested shadow-engine, chronological replay, and matching UI/API contract. Keep research branch implementation untouched until a minimal, deliberate integration is prepared.
- Added .github/workflows/gold-scalper-preview-pages.yml: approval-gated static-only publication from the feature branch. It packages the current root Mini App and feature-branch GOLD UI; it deliberately excludes Worker code and collector/D1. It does not publish automatically; default approval is false and an explicit workflow_dispatch boolean or [publish-approved-gold-preview] commit marker is required.
- Live market proxy passed the exact-head Mini App CI smoke test on code SHA 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d (run 51423070911). The scheduled collector and server paper ledger are still not deployed; the preview will show market data/local shadow forecast while server-ledger API remains unavailable until the separate D1 migration and Worker deployment are approved.

## Current exact code validation
- Collector CI: 51423070896 SUCCESS on 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d.
- Mini App CI: 51423070911 SUCCESS on 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d, including Chromium, mobile WebKit, live read-only market proxy smoke test and static/security checks.
- Preview workflow added at cf3e46298ce26bb3f8aadffe5be51d7033663968; validation workflow and docs are being updated on the feature branch.

## Explicit non-actions
- PR #309 was closed without merging; its 433-commit/58-file diff was not safe to merge wholesale.
- No remote D1 migration, Worker deployment, Pages publication, production changes, secret changes or real trading.

## Next
- Verify exact-head CI after preview workflow/docs changes.
- Ask for explicit approval before public Pages publication and before applying migration 0003 + deploying the scheduled isolated collector.
- Continue data completeness audit (candle continuity, quote coverage, contract-spec coverage, source counts).
