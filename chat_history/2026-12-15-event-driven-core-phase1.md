# 2026-12-15 — event-driven core PR #182 and single-flight / taker-flow PR #183

- PR #181 docs archive merged after exact-head CI #49639684477.
- PR #182 research-only event core merged to main at d4fb210f5e152dc0434460deb60b34d1d7735df6 after exact-head full Python validation #49640585268 passed.
- Added immutable event normalization, bounded per-symbol deduplication, rolling 60s trade features, conservative minute OHLCV, missing-minute detection without synthetic candles, reconnect epoch resets, and a pending dirty-symbol queue.
- CI asserts the research module is not imported by production main.py. No production runtime, DB/schema, dependencies, strategy, risk, order, or FadeHost changes.
- BingX official swap WS reference confirms trade data is an array and fields t/T/p/q/m. Official contract docs define m=true as buyer maker / aggressive sell; false as aggressive buy.
- PR #183 adds single-flight per-symbol scheduler and signed aggressor flow with maker-flag coverage; exact-head run #49641265443 currently running. Event-core tests and production-isolation guard passed at last inspection; full suite still pending.
- Keep B frozen; A benchmark; C/D/E shadow-only; real orders off; 256MB FadeHost budget.
- Next action: wait for PR #183 CI; if green, merge research-only code. Then benchmark synthetic 14-symbol event bursts and memory/latency before any live shadow integration.
- Next user action: after 11:00 Moscow Dec 16, manually launch next non-overlapping 12h matrix replay on main with lookback_hours=12 and send completed run URL. No FadeHost action.
