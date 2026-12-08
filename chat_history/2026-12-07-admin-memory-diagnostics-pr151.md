# 2026-12-07 22:30 Moscow — admin memory diagnostics PR opened

## PR #151
- Opened Draft PR https://github.com/danil0555/gold-bot/pull/151 from `feature/admin-memory-diagnostics` to production `main`.
- Current feature head at checkpoint: `bb25759c8c8483356666251a0607f107e6124c13`.
- Adds dependency-free `scripts/memory_diagnostics.py` reading Linux `/proc/self/status` VmRSS and VmHWM in KiB; safe unavailable result on restricted/missing procfs.
- Adds Telegram `/diag_mem` protected by the existing `ALLOWED_DIAG_USER_IDS` allowlist. It reports process RSS and peak RSS since process start, and explicitly says this is not total container usage.
- No database access, exchange calls, new dependencies, strategy changes, risk/leverage/TP changes, add-on activation or order execution changes. No persistent telemetry/logging.
- Tests cover normal RSS fields, unavailable procfs, missing fields, malformed values, unexpected units and negative values. Workflow includes the new test file and adds the feature branch to push validation filters.
- No exact-head CI run has appeared yet for PR #151; do not call it validated or merge it. Workflow dispatch action is not exposed through connected GitHub tools. The PR remains Draft.
- Important measurement limitation: VmHWM is process peak since start; it is not necessarily the container's cgroup peak. Current VmRSS can be compared with the FadeHost dashboard but does not include other processes/container overhead. Collect samples at startup, after a full scan and after WS reconnect only after deployment; do not use repeated commands as a substitute for peak metrics.

## Current production safety
- Production main/FadeHost remain at `3f5c599319b72bfce5c8c758a52d47ccaab59742`; PR #151 is not merged and must not be deployed.
- Existing FadeHost reading 207/256 MB is a point-in-time dashboard observation, not proof of leak. No code change to production and no Redeploy.
- Keep Decision Ledger PR #149 research-only and Draft; its exact-head CI #1275 passed but does not demonstrate strategy edge or production readiness.
- PR #141 docs exact-head CI #47898381464 passed on prior head `f88425cebf6b78f9ab680df73b152ed4f65f5377`; this new archive commit requires its own exact-head CI.
