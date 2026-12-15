# 2026-12-15 — event-driven market core and single-flight scheduler merged

- PR #181 archive/context passed exact-head CI #49639684477 and merged at efef795afaa46e466ab75b0b6dd8d41e3a393fbe.
- PR #182 event-driven trade core passed exact-head full CI #49640585268 and merged at d4fb210f5e152dc0434460deb60b34d1d7735df6.
- PR #183 single-flight scheduler and signed aggressor flow passed exact-head full CI #49641265443 and merged at b156d2143f44e6e9c88ba34fecbc3385d918998c.
- PR #184 context/roadmap continuity update merged at b351bee03890c9c49228d8a3381819d60c0d3c39.
- Research core is isolated and inert: not imported by main.py; no production runtime, DB/schema, risk, orders, dependencies, or FadeHost changes.
- Implemented immutable BingX event normalization, bounded deduplication and rolling features, conservative minute bars, gap/reconnect handling, single-flight per-symbol scheduler and signed aggressor quantity from official m semantics.
- Official docs: m=true buyer maker/aggressive sell; m=false aggressive buy. Unknown flags excluded; signed flow is a trade-print proxy, not order-book imbalance.
- Next engineering stage: synthetic 14-symbol load benchmark, p50/p95/p99 latency, memory, queue coalescing/overflow, then feed-health and WS/REST reconciliation design. No live shadow subscriber yet.
- Next user action: after 11:00 Moscow Dec 16, manually dispatch non-overlapping 12h B-C-D-E matrix replay from the workflow on main and send the completed URL. No FadeHost action.
