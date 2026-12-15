# 2026-12-15 — synthetic 14-symbol event-core benchmark passed

- PR #186 added scripts/benchmark_event_driven_market_core.py and a research-branch-only benchmark step/artifact upload; exact-head full Python validation #49642093007 passed; merged at 4d85886b3aa200a837df9e40110af45efec3d9e8.
- Synthetic load: 14 symbols × 1,500 events = 21,000 events; 27,794 events/sec on GitHub runner; p50 0.0216 ms, p95 0.0296 ms, p99 0.0355 ms.
- tracemalloc peak 3,941,598 bytes including latency-sample storage. Scheduler coalesced 21,000 incoming events into 14 follow-up evaluations; zero overflow; zero pending/running work after completion.
- Artifact ID 16928686182, expires 2026-12-29. Run #49642093007.
- This is not a FadeHost benchmark; do not infer actual 256MB host memory or runtime latency from GitHub runner numbers.
- Event-driven core remains disconnected from main.py, live WS, scanner, Telegram, DB and orders. No production runtime or FadeHost changes.
- Next: feed-health/reconnect metrics, WS/REST reconciliation, replayable fixtures, then consider live shadow-only integration after actual host budget testing.
- Next user action: after 11:00 Moscow Dec 16, launch next non-overlapping 12h matrix replay on main and send the completed run URL. No FadeHost action.
