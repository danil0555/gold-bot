# 2026-12-06 — single-TP production presentation PR

## Verified research CI
- PR #144 v2 Decision Ledger validator exact-head PR CI #1195 (run `47644743026`) completed successfully on `ea521043110e160af61033977c11e046569aee11`. Compile/import/safe-default, deterministic strategy/research tests, EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest passed. EVAA historical audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward were skipped. This is not futures Strategy B profitability evidence.
- PR #141 docs-only exact-head CI #1199 (run `47644897131`) passed on `c6f097aff1eab3e7347b72072317b8f56d569962`: compile/import/safe-default and all required deterministic addon, reliability, API, scan diagnostics, signal/balance/sizing, atomic persistence, Strategy B quality/REST/reversal, WS reconnect, historicalTrades, BCH replay and early-reversal offline tests passed. Optional live/history research stages skipped.

## Production code change prepared — PR #145
- URL: https://github.com/danil0555/gold-bot/pull/145
- Branch: `fix/single-tp-signal-display`; base production main `d3108b63cf8e99f46282dca93288198654487f54`; latest PR head `7d27f2834bb1938b53f9e20fc266bc91fa29113e`.
- User's prior preference is one TP, not TP1/TP2. Production main still rendered both labels and Settings still described both.
- PR #145 changes only Telegram presentation: render one `TP` using the existing final TP2 price (3R), and show one final TP in Settings. It leaves TP1/TP2 internal calculations, final target value, SL, entry filters, RR/Net RR, signal persistence, risk/leverage, database and exchange behavior unchanged.
- Added two LONG/SHORT regression tests verifying the final target is displayed and intermediate TP1 is hidden.
- PR #145 is Draft/open; exact-head PR CI #1200 (run `47650812596`) started and was installing dependencies at checkpoint. Compile step passed; tests had not yet run. Do not merge or ask user to deploy until exact-head CI finishes successfully and review passes.
- No production main commit or FadeHost deployment yet. User should not update server until told the PR is merged and given the exact main SHA. FadeHost deployed SHA remains unverified.

## Safety
- PR #144 and PR #145 are both Draft/open/unmerged. PR #140, #141, #142 and #143 remain Draft/open/unmerged.
- No production DB/schema, Strategy B logic, risk, leverage, SL/TP calculations, credentials, exchange calls or real order placement changed. Real orders remain disabled in verified source.
