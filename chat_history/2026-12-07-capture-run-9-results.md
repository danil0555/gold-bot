# 2026-12-07 — BingX microstructure capture run 9 and Decision Ledger CI

## Capture run #47768373323
- GitHub Actions URL: https://github.com/danil0555/gold-bot/actions/runs/47768373323
- Completed successfully on 2026-12-07 11:01 UTC (14:01 Moscow), workflow run 9, attempt 1. Workflow was dispatched against main SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; it checks out research scripts from `research/market-walkforward-regimes`.
- Artifacts: raw capture artifact ID `16053276961`, event-study artifact ID `16052139325`; both are retained until 2026-12-21. Raw SQLite SHA-256 `d886ae5f6e57585bcae2d359a8709ed2b6d4c3e836e9140d9b1bd1d4353e82ce`; event-study JSON SHA-256 `6f6bf667b39089efe46616a7c428c81bcf1fa8bc7867bc0765ee306c6e58d03c`.
- 7 symbols: BTC, ETH, SOL, XRP, ADA, DOGE, LINK. 1,687 closed candles (241 per symbol), 1,680 minute-feature rows (240 per symbol), 3,360 derivatives snapshots (480 per symbol), 51 collector events. SQLite integrity_check = ok. Every symbol has 240/240 feature minutes and depth samples in the interval; no missing feature-minute intervals between first and last minute. All 241 candles per symbol marked closed.
- Capture interval 2026-12-07 07:00–11:00 UTC. The first minute per symbol has no paired feature row by design/collector startup boundary; thereafter minute coverage is complete.
- Median spread is not inferred from the displayed aggregate; observed mean spread in this run (bps) from the minute feature rows: BTC 0.0211, ETH 0.0672, XRP 1.2845, LINK 1.3078, SOL 1.2666, DOGE 2.0011, ADA 7.6802. These are capture-window descriptive means, not execution-cost estimates.
- Event-study run with fixed 12 bps round-trip cost: all four exploratory hypotheses had negative mean net returns at 1m/5m/15m. Every horizon had one 24h cluster; inferential status insufficient_independent_clusters. No trade instruction or edge claim.

## Two-capture pooled exploratory check
- Downloaded and re-inspected prior run #46935600634 artifact (2026-12-02 18:05–22:05 UTC) and combined its read-only SQLite copy with run #47768373323 locally for exploratory analysis. Source DBs each pass SQLite integrity_check. Combined exploratory copy: 3,360 minute-feature rows, 3,374 closed candles, 6,720 derivatives snapshots, 80 collector events, integrity_check=ok.
- Recomputed the same past-only rolling event definitions, 5-minute per-symbol thinning, forward 1/5/15m returns, direction-aware LONG/SHORT scoring and fixed 12 bps cost across both capture windows. Each horizon now spans only two independent 24h clusters, below the required four. Pooled mean net bps (1m / 5m / 15m):
  - sell absorption LONG: -12.519 / -12.543 / -13.386
  - buy absorption SHORT: -11.424 / -10.223 / -8.748
  - bid support LONG: -11.201 / -7.757 / -5.656
  - OI expansion sell pressure SHORT: -11.198 / -8.814 / -5.385
- This pooled run remains exploratory and not a canonical merged artifact: the repository's `merge_microstructure_captures.py` intentionally fails closed until every symbol has at least four qualifying UTC-day clusters with at least 60 paired closed minutes per day. Current captures cover only two qualifying UTC dates (Dec 2 and Dec 7); two more separate qualifying dates are still required. Do not weaken the gate.
- 12 bps is a fixed research cost assumption, not the user's verified BingX fee schedule. Actual fees, funding, latency, market impact and fills are not captured. Negative results under this assumption are not proof that no microstructure signal can ever work, but they do not justify adding these event rules to Strategy B.

## Decision Ledger and continuity PRs
- PR #144 latest head `ca7dba2aeae79ffa5811221a471c57f8dfd0d585` now has exact-head push CI #47765585876 and PR CI #47765589106 successful. Syntax/compile, safe-default import, deterministic strategy/research tests, 5 EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage passed. Optional EVAA historical audit, 7d backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and 180d walk-forward stages skipped. The new strict schema-version type checks (reject bool and float 2.0) are therefore covered by exact-head CI. PR remains Draft and research-only.
- PR #149 remains Draft at head `e1e4c6c94c4e099d28e1110eb933a866c193133f`; its successful CI #47704524992 applies to that unchanged head only. Outstanding audit findings remain: exact-int schema version validation and exact replay must verify denormalized indexed columns against canonical payload, with corruption regression tests. Do not merge until fixed, exact-head CI passes, and dependency stack #144 -> #148 -> #149 is reconciled/retested.
- PR #148 remains Draft at `deeb61e9265b91aaf80c93a6d3120818a63b016a`, dependent on #144; retest after #144 correction/base merge.
- PR #141 documentation checkpoint latest head `52a33e0b3444877ed67aeed93c0f809a5407a3dc`; exact-head CI #47765666959 passed. This continuation is being added to that documentation branch; it is not merged yet.
- Production main and verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production code, DB/schema, Strategy B gates, addons, risk/leverage/SL/TP, credentials, FadeHost or deployment changed. Real orders remain disabled.

## Next steps
1. Accumulate two additional qualifying UTC dates using the same seven symbols and 2.5–4.5h captures; do not lower the four-day coverage threshold.
2. Once four dates qualify, run the repository provenance-preserving aggregate workflow and then repeat spread/depth, event-study and holdout checks.
3. Fix PR #149 exact-type envelope validation and indexed-column replay integrity, then add tests and exact-head CI. Reconcile #148 dependency after #144.
4. Keep news/LLM and microstructure hypotheses shadow-only; audit existing PR #12 before adding a duplicate predictor.
5. No production changes or FadeHost redeploy until separately reviewed, tested, merged to main and exact SHA verified.
