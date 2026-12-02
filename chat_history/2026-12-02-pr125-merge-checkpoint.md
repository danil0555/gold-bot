# 2026-12-02 — PR #125 merge and validation checkpoint

- PR #125: https://github.com/danil0555/gold-bot/pull/125
- Merged docs-only to main at `890efc1e519bcf2da5e64d6c24663fc536bca1bd`.
- Exact PR head: `3a04efd41083a990fce9e700cfb9f97f0dc28357`.
- CI run #46906747859: success. Compile/import and safe defaults passed; deterministic addon/reliability/API/scan diagnostics, signal/balance/position-sizing, atomic persistence, Strategy B quality/REST/reversal, WebSocket reconnect, bounded historicalTrades unit tests, BCH replay and early-reversal offline tests passed. Optional live/read-only research stages were skipped, so they are not counted as completed.
- PR #123 research branch remains at `1afec1539267147bfb11c156f9ff225460e3cb33`; post-merge research #46890032085 passed. 180d result still no production-approved model. 3m smoke had 6 rows, zero events, insufficient clusters.
- Next: manual 4h read-only capture BTC-USDT, ETH-USDT, SOL-USDT on research branch. GitHub connector cannot dispatch workflow; user must launch via Actions UI. No capture started in this session.
- No production runtime, Strategy B, risk, leverage, SL/TP, DB, credentials, order execution, FadeHost or deployment changed.
