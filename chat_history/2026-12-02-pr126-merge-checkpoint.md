# 2026-12-02 — PR #126 merge and validation checkpoint

- PR #126: https://github.com/danil0555/gold-bot/pull/126
- Documentation-only PR merged to `main` at `e19e4bf7063606f36aae1a697b43a65e2a3481c2`.
- Exact PR head: `4d876bfb7d64fca73523d9616683d6b82898c480`.
- Exact-head GitHub Actions run #46914373716: success. Compile/import, safe-default checks, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/position-sizing, atomic persistence, Strategy B quality/REST/reversal tests, WebSocket reconnect lifecycle, bounded historicalTrades probe unit tests, BCH replay offline tests and early-reversal diagnostic offline tests passed.
- Optional online early-reversal diagnostic, timestamp-aligned BCH replay and 7-day historical backtest stages were skipped by workflow conditions; they are not research results.
- PR #126 only records the prior PR #125 checkpoint. This follow-up updates canonical context to the actual post-merge main SHA and preserves the exact CI scope.
- Research branch remains `1afec1539267147bfb11c156f9ff225460e3cb33`; no production model approved. The real multi-capture aggregation workflow has not yet run on real multi-day captures.
- Next: user-started 4-hour read-only BTC-USDT, ETH-USDT and SOL-USDT capture on `research/market-walkforward-regimes`; inspect its artifact before requesting more sessions. GitHub connector cannot dispatch workflows. No capture is verified running.
- No production runtime/main.py/Strategy B parameters/risk/leverage/SL/TP/DB/secrets/signal delivery/order execution/FadeHost/deployment changes. Real orders remain disabled.
