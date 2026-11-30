## 2026-11-30 — Strategy B SHORT and live quote tests

### Completed
- PR #78 merged: https://github.com/danil0555/gold-bot/pull/78
- Merge SHA: `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`.
- Added SELL-side RSI 28/50 boundaries, strict MACD, BOS/upside sweep, missing structure, VWAP and volume floor tests.
- Added live quote tests verifying SELL market-entry reprices at Bid, maintains stop distance, recalculates Net RR, and rejects synthetic bid/ask.

### Validation
- Exact-head GitHub Actions run #46413887709 passed on `072080eeec09c758dd3a117b84b803512dc5de28`.
- Initial test fixture failed because it selected `entry_mode=level`; production correctly preserves the planned level entry in that mode. The test fixture was adjusted to exercise market-entry behavior, then exact-head CI passed.

### Production/deployment
- PR #78 is tests only; no production logic or Strategy B settings changed.
- The current main branch contains PR #74 runtime status display: acknowledged/expected WS subscriptions and stream epoch with an explicit data-completeness caveat.
- Latest main merge SHA at that checkpoint: `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`.
- No FadeHost deployment/restart and no live orders. Last known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`.
- Deployment instruction, if approved by the user: confirm FadeHost deploy branch is `main`, preserve env vars and persistent database/disk settings, then click **Redeploy (pull latest)**, not Restart.

### Next
- Optional C/D/E post-pass cancellation lifecycle regression. C/D/E remain disabled by default and must not be enabled without separate evidence and approval.


## Continuation — PR #80 add-on cancellation fix

- PR #80: https://github.com/danil0555/gold-bot/pull/80 — merged as `e119b8a3c608694e5965ea20aedd6144b285131e`.
- Exact-head CI run `46434309354` passed on `24ffe8ed42c120e1238ca94061ff5c321292cfa7`. All configured deterministic groups passed; optional 7-day research/replay/backtest steps were skipped by branch filters.
- `main.py` now finalizes scan diagnostics and preserves partial results if cancellation occurs during the optional C/D/E post-pass. Added async regression coverage.
- C/D/E remain disabled. No Strategy B, risk, leverage, TP/SL, DB, credentials, order execution or deployment changes.
- Latest `main`: `e119b8a3c608694e5965ea20aedd6144b285131e`. Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; PR #80 is not deployed.
- Next: inspect the remaining scan lifecycle/diagnostics edge cases and current open PRs; continue keeping production deployment user-operated.
