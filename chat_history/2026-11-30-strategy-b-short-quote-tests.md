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
- Latest main merge SHA: `3d32fa0149ebd31c1ae81ea920d9ecd5ad01d767`.
- No FadeHost deployment/restart and no live orders. Last known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`.
- Deployment instruction, if approved by the user: confirm FadeHost deploy branch is `main`, preserve env vars and persistent database/disk settings, then click **Redeploy (pull latest)**, not Restart.

### Next
- Optional C/D/E post-pass cancellation lifecycle regression. C/D/E remain disabled by default and must not be enabled without separate evidence and approval.
