# GOLD SCALPER — historical candle replay checkpoint (2026-12-25)

## Scope and safety
Continued the existing GOLD SCALPER work in `miniapp/gold-collector/` on `research/telegram-mini-app`. Read-only public BingX historical market data and offline research only. No real orders, no Paper Engine activation, no secrets, no Telegram subscription/message changes, no D1 migration, no Worker deployment, no Pages publication, no FadeHost/main changes, and no PR merge.

## Historical data result
Workflow #51826971397 completed SUCCESS on commit `f4c282449f7713f536cb72f382a8c7c0e22cb9ab`. Artifact #17865115939 (`gold-bingx-historical-history`, 664,099-byte ZIP; SHA-256 `64f592cbb288f9e7b59d21ebba35d966c0de9cf416c00db6d083093715ff493f`) contains `history.json`.
- Contract `NCCOGOLD2USD-USDT`, display name `GOLD(XAU)-USDT`, active.
- M1: 10,080 closed candles, 7 days, 0 gaps, 11 pages.
- M5: 8,640 closed candles, 30 days, 0 gaps, 9 pages.
- M15: 8,640 closed candles, 90 days, 0 gaps, 9 pages.
- H1: 4,320 closed candles, 180 days, 0 gaps, 5 pages.
- Total 31,680 candles. Data are historical LAST_PRICE OHLCV, not historical Bid/Ask, depth, fills, or capture provenance.

## Replay implementation
Added `miniapp/gold-collector/research/replay-historical-strategies.mjs` and updated `.github/workflows/gold-historical-api-probe.yml` to run a replay after bounded serial download and upload a separate artifact.
Strategies A-H: A incumbent EMA/ATR score; B M5 trend + M1 relative volume/ATR gate; C compression-expansion; D M15 pullback/rejection; E failed-breakout proxy; F M15+H1 aligned pullback; G RSI mean reversion; H MTF trend alignment.
- Fully closed features at 5-minute decisions.
- Next M1 open is an explicitly non-executable entry proxy.
- TP 1.25 ATR14, SL 0.80 ATR14; 5/7/10/15m horizon from incumbent score.
- Same-candle TP+SL is marked ambiguous and conservatively SL-first.
- Separate overlapping candidate diagnostics and one-position filter.
- Chronological 60/20/20 splits with 15-minute embargo.
- Illustrative 10 bps round-trip fee sensitivity only; no invented slippage, no full net costs.
- Replay report records current `paper-cycle.js` SHA-256; production incumbent file is not changed.

## Corrected Wilder ATR replay result
The initial local result table used simple rolling ATR and was superseded. The runner was corrected to match the incumbent's Wilder ATR recursion. Corrected GitHub Actions run #51827775128 completed SUCCESS and uploaded replay artifact #17865127113 (446,652 bytes). Incumbent source SHA-256 recorded in report: `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`.

| Strategy | N | Gross mean bps | PF | Test N | Test gross mean bps | Mean after illustrative 10 bps |
|---|---:|---:|---:|---:|---:|---:|
| A | 1727 | -0.0242 | 0.981 | 343 | +0.0484 | -10.0242 |
| B | 705 | +0.0783 | 1.060 | 140 | +0.2384 | -9.9217 |
| C | 2 | +1.3292 | 2.195 | 0 | n/a | -8.6708 |
| D | 404 | -0.1035 | 0.928 | 80 | -0.0395 | -10.1035 |
| E | 78 | +0.0224 | 1.014 | 15 | -0.5877 | -9.9776 |
| F | 85 | +0.4859 | 1.379 | 16 | +0.2119 | -9.5141 |
| G | 655 | -0.0045 | 0.995 | 129 | -0.0431 | -10.0045 |
| H | 571 | +0.0965 | 1.072 | 114 | -0.0309 | -9.9035 |

F has the best gross mean in this screen, but only 16 untouched-test candidates; C has two total candidates and no test candidates. All A-H mean results remain negative under the illustrative 10 bps round-trip fee sensitivity. No executable net PnL can be inferred because historical Bid/Ask, depth, account fee tier, exit slippage and funding are missing. This does not justify promoting any strategy.

## Commits
- `6b717337934eeac44b3bbe98f9d7e1105009ce84` — replay runner.
- `00f1d664b64c0410d590081cd4a90d8f4e9e46ed` — workflow runs probe + replay.
- `37c992d64903233f049f6754737cec0f58442724` — methodology updated.
- Replay CI run #51827634789 succeeded on the first implementation; corrected Wilder ATR replay #51827775128 succeeded and produced artifact #17865127113.

## Next
1. Verify workflow #51827634789 completes, inspect replay artifact and compare its metrics with local run.
2. Fix any discrepancy before treating runner as reproducible.
3. Extend with explicit session/regime diagnostics and inspect the tiny Strategy C sample; do not tune thresholds against test.
4. Obtain more captured Bid/Ask/depth history and fee/funding coverage before any net-expectancy conclusion.
5. Keep Strategy A unchanged; no production promotion without robust untouched out-of-sample results and explicit user approval.


## Replay metric audit follow-up
A reporting ambiguity was corrected in the runner: `maxDrawdownBps` had been computed across overlapping candidate outcomes, so it was not a portfolio drawdown. It is now named `candidateSequenceDrawdownBps`. The one-position-filtered candidates now also include separate chronological train/validation/test metrics. This is still only an OHLCV next-M1-open proxy, not a fill or portfolio simulator. Code commit: `c637c4e1384d6c56aee7a04d4f461645108d3744`. Exact-head workflow verification is pending.


## Exact-head rerun after reporting audit
Commit `c637c4e1384d6c56aee7a04d4f461645108d3744` passed historical replay workflow #51828216421, Mini App validation #51828216403 and Collector validation #51828216412. Production publish and Collector deploy were skipped. Replay artifact #17864971584, SHA-256 `85c995c88c8194610799c0bc7a7534edafbdc3ccdcc588e82a8bc05e92af3538`, was inspected. Incumbent fingerprint unchanged.

Latest exact-head metrics (rolling data window advanced slightly from prior artifact):
| Strategy | N | Gross mean bps | PF | Test N | Test mean bps | One-position test N | One-position test mean bps | Mean less illustrative 10 bps |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A | 1726 | +0.0287 | 1.022 | 343 | -0.0196 | 290 | -0.1044 | -9.9713 |
| B | 787 | +0.1441 | 1.115 | 155 | +0.0296 | 141 | +0.0187 | -9.8559 |
| C | 2 | +0.2578 | 1.160 | 0 | n/a | 0 | n/a | -9.7422 |
| D | 434 | +0.0707 | 1.052 | 85 | -0.1363 | 82 | -0.1366 | -9.9293 |
| E | 62 | -0.3852 | 0.792 | 12 | +0.0880 | 12 | +0.0880 | -10.3852 |
| F | 117 | +0.4786 | 1.350 | 21 | +0.2416 | 20 | +0.0616 | -9.5214 |
| G | 676 | -0.1181 | 0.890 | 135 | -0.1639 | 121 | -0.1624 | -10.1181 |
| H | 586 | +0.0181 | 1.013 | 116 | -0.0003 | 100 | -0.0737 | -9.9819 |

The rolling history shifted counts/means slightly, so this latest artifact supersedes prior table for current state. One-position test means are tiny: B +0.0187 bps and F +0.0616 bps; neither is close to cost coverage. F test sample is 20 one-position trades, all LONG. No promotion.


## Direction-specific validation refinement
Added chronological 60/20/20 + embargo summaries separately for LONG and SHORT candidate streams, including after the one-position filter. This is intended to reveal direction asymmetry without pooling it away. Research only; do not tune thresholds against test. Commit `47dd3151376644c2d07f4a23a1d3c3c139c78ae6`; CI pending.


## Direction-specific chronological split verification — 2026-12-25

Commit `47dd3151376644c2d07f4a23a1d3c3c139c78ae6` passed historical workflow #51828643372, Mini App validation #51828643506 and Collector validation #51828643394. Production publish and Collector deploy were skipped; static preview was cancelled. Artifact #17865001939 (`gold-historical-strategy-replay`, 451,290 bytes; SHA-256 `b7dd79d0a7179797a888046a4128a518a8c8a99c888f0439a569e1c34260de9e`) was inspected. Incumbent source fingerprint remains `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`. Coverage remains M1 10,080 / M5 8,640 / M15 8,640 / H1 4,320 closed candles, zero reported gaps.

One-position-filtered test: A N=292 mean -0.1146 bps PF 0.871; B N=122 -0.0014 PF 0.998; C N=0; D N=78 -0.2475 PF 0.741; E N=12 -0.1848 PF 0.702; F N=18 +0.0719 PF 1.143; G N=114 -0.0737 PF 0.812; H N=99 +0.0285 PF 1.053.

One-position LONG/SHORT test means: A LONG 150/-0.3146, SHORT 142/+0.0870 bps; B LONG 61/+0.0073, SHORT 61/-0.0158; D LONG 41/-0.0691, SHORT 37/-0.5243; E LONG 7/-0.0725, SHORT 5/+0.6148; F LONG 8/+0.1951, SHORT 9/-0.3647; G LONG 50/+0.2280, SHORT 62/+0.0758; H LONG 42/-0.0103, SHORT 54/-0.3426. C has no test sample. Tiny directional slices are descriptive only and not a basis for filters. No strategy clears costs; no strategy/threshold promotion.

Limitations unchanged: historical LAST_PRICE OHLCV, next-M1-open proxy, no historical executable Bid/Ask, depth, account-specific fees, exit slippage or funding. No production publish, Worker deployment, D1 mutation, Telegram change, Paper Engine activation or real orders.


## Regime/session diagnostics added — 2026-12-25

Added `miniapp/gold-collector/research/analyze-replay-regimes.mjs` in commit `714dcfc95b3adb029dc982f9dd621516b0a3d1d9`; wired into the read-only replay workflow in commit `3f4405f15935879d3afa7d84593a0e6a583b8e1a`. The analyzer uses the replay's one-position filter and chronological 60/20/20 + 15m embargo. ATR%, relative-volume and range-percentile quartile cuts are calculated from train only, then frozen for validation/test. It summarizes M15/H1 alignment, UTC session and feature quartiles; buckets under 30 candidates are flagged.

Local reproduction on artifact #17865001939 matched one-position split counts. Preliminary Strategy A observation: candidates where both M15 and H1 directions opposed the signal side had gross means +0.1265 train, +0.1062 validation and +0.2507 test bps (test N=74, all SHORT; 66 closed). This is only a frozen descriptive hypothesis, not a rule: the gross edge is far below the illustrative 10 bps fee sensitivity and excludes spread/slippage/funding. The both-aligned A bucket reversed from +0.2708 train to -0.6584 validation and -0.0700 test. No signal inversion/filter is adopted.

Workflow #51829413201 (run 20) was queued/in progress; CI analyzer execution and artifact inspection pending. No production/deployment/trading/Telegram/Paper Engine/Strategy A changes.


## 2026-12-25 — regime/session CI verified (run 20)

- Workflow #51829413201 completed SUCCESS on commit `3f4405f15935879d3afa7d84593a0e6a583b8e1a`; historical download, A–H replay and regime analyzer all passed.
- Replay artifact #17865826041, SHA-256 `a0e8cb25e586e1efcc40ad88eef08acde47314daf1b3ced2ecf1f93d45a2118f`; history artifact #17866185054, SHA-256 `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`. Coverage again M1 10,080 / M5 8,640 / M15 8,640 / H1 4,320 closed LAST_PRICE candles, zero reported gaps. Incumbent fingerprint unchanged: `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`.
- Latest one-position test gross means: A +0.1066 bps (N290), B -0.1288 (N137), C no test, D +0.0434 (N82), E -0.3966 (N14), F +0.4108 (N18), G -0.1902 (N116), H -0.0328 (N101). All are far below illustrative 10 bps round-trip fee sensitivity; no spread/slippage/funding included.
- Strategy A test regime split: M15+H1 both opposed N66, +0.4308 bps/PF 1.927; both aligned N90, -0.1194/PF 0.713; one aligned N134, +0.1050/PF 1.095. But both-opposed validation was -0.2476 bps (N106), so the apparent test effect is unstable and not a rule. Europe/US session buckets were mildly positive gross; multiple comparisons and costs prevent promotion.
- No strategy promotion, no Strategy A changes, no production publish/deploy, D1 mutation, Telegram change, Paper Engine activation, real orders, FadeHost/main edit, secrets change or PR merge. Publish/deploy jobs skipped.


### Direction split from workflow #51829413201
Strategy A's one-position LONG/SHORT test split is also asymmetric: LONG N=150, gross mean -0.1277 bps (train N448 -0.0276; validation N148 -0.0451; test N150 -0.1277); SHORT N=140, +0.3496 bps (train N424 +0.2681; validation N139 +0.0335; test N140 +0.3496). This is a more repeatable gross directional observation than the MTF-opposed bucket, but still tiny relative to costs and is only one instrument/window using next-M1-open proxies. It does not justify disabling LONG, enabling SHORT-only production, or changing A; validate on a genuinely new time window with executable Bid/Ask, full fees, slippage and funding first.


### Interpretation guardrail: 180-day history is not a 180-day scalping backtest
The downloaded coverage is mixed by timeframe: M1 = 7 days, M5 = 30 days, M15 = 90 days, H1 = 180 days. Strategy decisions/replay use intraday M1/M5/M15 data and therefore do NOT represent 180 continuous days of scalping opportunities. The 180-day H1 series supplies longer-term context only. Do not extrapolate replay means into a 180-day account PnL or assert the user would certainly profit/lose. Current evidence only says tested candidate strategies have not demonstrated positive net expectancy after realistic costs; execution costs and fills are not historically reconstructed.
