# GOLD SCALPER — Historical Replay and Pattern Discovery

Status: research design; offline/read-only. No production wiring, no orders, no Paper Engine.

## Objective
Use the exact GOLD(XAU)-USDT contract history to reproduce the incumbent GOLD SCALPER decision process, compare challengers on identical point-in-time samples, and discover conditional patterns that may justify new C/D/E strategies. Optimize robust net expectancy with controlled drawdown, not raw win rate or signal count.

## Data tiers — never mix them silently
1. Exchange historical OHLCV (LAST_PRICE): useful for broad historical coverage, indicator research, regime labels and candle-based outcome screening. It is not historical bid/ask, depth, fills, or proof of executable entry.
2. Collector point-in-time captures: use only candles with verified close-availability lineage; quotes/depth only at actual capture timestamps.
3. Forecast/outcome ledger: existing labels are candle barrier touches, not fills or realized PnL. Ambiguous outcomes remain ambiguous.
4. Mark-price and funding history: keep separate from last-price candles. Use mark price for funding/liquidation context and funding settlements; never substitute it for trade-price OHLCV.
Every output carries source tier, symbol, interval, UTC coverage, gaps, schema version and exclusions.

## Replay protocol
- Only fully closed candles may form features.
- Decision timestamp is the close boundary; entry is the next available point-in-time quote. Without historical quote, next candle open is an explicitly labelled OHLCV proxy, never an executable fill.
- Use chronological train / validation / untouched test segments; never random shuffle.
- Purge/embargo at least the maximum label horizon to prevent overlapping labels leaking across splits.
- If TP and SL are both touched in one OHLC candle, classify as ambiguous or worst-case SL-first and report sensitivity bounds.
- Track one-position-at-a-time portfolio separately from independent overlapping candidate diagnostics.
- Model LONG and SHORT independently; do not assume symmetry.
- Reproduce current incumbent baseline unchanged before challenger comparisons; protect with a configuration fingerprint.
- Keep signal generation, freshness/delivery gate, and manual-entry gate as separate stages. Report attrition at each gate.
- Historical Telegram transit latency is unknown; never claim historical signals would remain fresh at receipt.

## Strategy families
A. Incumbent baseline: exact current score and execution gates; frozen version.
B. M5 trend + M1 impulse/relative-volume filter: current offline challenger, with parameter sensitivity.
C. Volatility compression → expansion: low rolling ATR percentile / narrow range followed by range expansion and close confirmation; test continuation and false-break reversal separately.
D. Breakout → retest → continuation: close beyond prior N-bar range, then retest with bounded normalized pullback and renewed directional close; confirm only after retest candle closes.
E. Failed breakout / liquidity-sweep proxy: wick beyond prior range followed by close back inside and opposite impulse. OHLC candles only approximate sweeps; do not call this actual order-book liquidity.
F. Trend pullback continuation: higher-timeframe directional alignment, pullback toward EMA/VWAP proxy, rejection candle and renewed impulse.
G. Range mean reversion: only in independently labelled low-ADX/compressed regimes; fade extremes with confirmation and hard invalidation.
H. Session/time-of-day conditional models: test only after coverage is verified; do not assume session boundaries imply predictable edge.
I. ML ranking / meta-labeling: only after leakage-safe features/labels and sufficient baseline samples. Start with interpretable logistic or shallow-tree models; compare with simple rules. No neural-network promotion on small samples.

## Pattern discovery, not curve fitting
At each decision boundary compute point-in-time returns/momentum at multiple horizons; EMA gaps/slopes; RSI/MACD/ADX/DI; ATR and rolling range percentiles; candle body/wick geometry; relative volume; distance to prior highs/lows; multi-timeframe alignment; and session/time features. Spread, imbalance and microprice are included only where a contemporaneous quote capture exists.
Create forward labels for multiple horizons (1/3/5/10/15/30 minutes): gross return, MFE, MAE, and first-touch TP/SL outcome. Costs are a separate layer and require evidence. Never use future high/low to create features.
Explore conditional expectancy by regime, side, volatility bucket, trend alignment, relative volume, breakout/retest state and time-of-day. Correct for multiple testing; retain only hypotheses repeated across chronological folds and parameter neighborhoods. Prefer fewer stable effects over many narrow rules.

## Metrics
Per strategy and split: candidate count, eligible count, signal rate per hour, LONG/SHORT balance, gross/net expectancy (net only with complete costs), win rate, payoff ratio, profit factor, max drawdown, worst streak, holding-time distribution, MFE/MAE, ambiguity rate, turnover, exposure, confidence intervals, and effective sample size accounting for overlapping horizons. Always show coverage and sample count.
Execution-cost scenarios: strict captured bid/ask + depth + contract specs + fee schedule + funding; partial quote-only coverage (gross/partial only, never net); OHLCV next-bar-open proxy (non-executable). Never invent slippage multipliers. Segment measured slippage by notional, spread, volatility and depth only when enough snapshots exist.

## Promotion gates
1. Exact baseline reproduction and no-look-ahead tests pass.
2. Untouched chronological test improves net expectancy after fully covered costs.
3. Drawdown and tail risk remain within explicit limits.
4. Edge persists across folds and parameter neighborhoods.
5. Adequate independent samples exist; account for overlapping horizons.
6. Execution freshness and manual-entry validation are independently verified.
7. Separate explicit user decision approves any production change.
Until then all findings are research-only and Mini App continues to fail closed with НЕ ВХОДИТЬ when costs or freshness are incomplete.

## Immediate implementation sequence
1. Correctly parse BingX Kline object fields (time, open, high, low, close, volume); optional closeTime must not invalidate a row.
2. Verify parsed closed-candle counts and UTC coverage from the probe artifact.
3. Implement restart-safe serial history paging with conservative rate limits, retries/backoff, deduplication and gap report.
4. Keep LAST_PRICE, mark-price, funding and capture-provenance datasets distinct.
5. Build reproducible replay ledger and incumbent fingerprint check.
6. Run strategy family screens, then regime/feature conditional analysis.
7. Only then build ML meta-labeler if data sufficiency and leakage checks pass.

## Safety boundary
Offline research only. No real orders, no Paper Engine, no production deployment, no Telegram subscription changes, no secrets, and no main/FadeHost changes.

## First reproducible replay implementation (2026-12-25)

The offline runner is `replay-historical-strategies.mjs`. It consumes the historical probe's `history.json` and emits a complete candidate ledger plus JSON/Markdown summaries. The workflow now runs it immediately after the bounded public-data download and stores a separate replay artifact.

- Strategy A reproduces the incumbent M1 EMA9/EMA21 momentum + EMA50 trend + 30-bar breakout score (0.55/0.30/0.15), score gate 0.30, ATR14 TP 1.25x, SL 0.80x and score-derived 5/7/10/15m horizon. The live `paper-cycle.js` file is not modified; its SHA-256 is recorded in the replay report.
- B: M5 EMA alignment + M1 relative-volume >=0.80 + ATR/close <=0.0040.
- C: low recent-range percentile followed by range expansion.
- D: M15-aligned EMA21 pullback/rejection proxy.
- E: failed-breakout wick/close reversal proxy (not actual order-book liquidity).
- F: M15 + H1 trend alignment and M1 EMA21 pullback/rejection.
- G: RSI extreme mean-reversion proxy.
- H: M15 + H1 trend-alignment filter.
- Decisions occur on five-minute boundaries using only fully closed candles. Entry is the next M1 open and is explicitly non-executable. Outcomes use fixed ATR barriers; same-candle TP+SL is marked ambiguous and conservatively counted SL-first.
- Outputs include overlapping candidate diagnostics, a separate one-position-at-a-time filter, LONG/SHORT splits, and chronological 60/20/20 train/validation/test segments with 15-minute embargo.
- The illustrative 10 bps round-trip fee sensitivity is not account-specific and excludes spread, exit slippage and funding. It is not net-PnL evidence.

### Corrected replay result (Wilder ATR parity)

The first draft-runner results using a simple ATR average were superseded. The runner now uses the incumbent's Wilder ATR recursion. Corrected workflow #51827775128 completed SUCCESS and uploaded replay artifact #17865127113 (`gold-historical-strategy-replay`, 446,652 bytes). The report records incumbent source SHA-256 `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`.

| Strategy | Candidates | Mean gross bps | Profit factor | Test candidates | Test mean gross bps | Mean after illustrative 10 bps |
|---|---:|---:|---:|---:|---:|---:|
| A | 1,727 | -0.0242 | 0.981 | 343 | +0.0484 | -10.0242 |
| B | 705 | +0.0783 | 1.060 | 140 | +0.2384 | -9.9217 |
| C | 2 | +1.3292 | 2.195 | 0 | n/a | -8.6708 |
| D | 404 | -0.1035 | 0.928 | 80 | -0.0395 | -10.1035 |
| E | 78 | +0.0224 | 1.014 | 15 | -0.5877 | -9.9776 |
| F | 85 | +0.4859 | 1.379 | 16 | +0.2119 | -9.5141 |
| G | 655 | -0.0045 | 0.995 | 129 | -0.0431 | -10.0045 |
| H | 571 | +0.0965 | 1.072 | 114 | -0.0309 | -9.9035 |

F is the strongest gross candidate in this limited screen, including +0.2119 bps on only 16 untouched-test candidates; this is far too small to establish an edge. C has only two total candidates and no test candidates. B's test segment is mildly positive gross, but its average remains far below the illustrative fee hurdle. No strategy has positive mean after the 10 bps sensitivity. These are not net PnL estimates: historical bid/ask, account fee tier, depth, exit slippage and funding are absent.

The separate one-position filter produced 1,465 A, 653 B, 2 C, 375 D, 78 E, 82 F, 579 G and 497 H accepted candidates, respectively. It is still an OHLCV proxy and not an execution/portfolio simulation. Chronological split and candidate-overlap limitations remain.

**Decision:** no strategy threshold, weight, production signal, Paper Engine, Worker, D1, Telegram, Pages or FadeHost setting is changed. Continue with reproducibility verification, inspect split stability and add measured execution-cost coverage before any promotion.


## Replay reporting audit — follow-up
The replay metric previously named `maxDrawdownBps` was calculated over the chronological list of overlapping candidate outcomes. That is not portfolio drawdown and must not be interpreted as such. The runner now labels it `candidateSequenceDrawdownBps` to make its diagnostic-only meaning explicit. The one-position filter now also emits its own chronological train/validation/test summaries, so the non-overlapping candidate subset can be inspected separately. This still does not make it an execution simulator: entries remain next-M1-open proxies, and no spread/depth/funding/real fills are present. New runner commit: `c637c4e1384d6c56aee7a04d4f461645108d3744`; exact-head workflow result is pending verification.


## Exact-head rerun and one-position split verification
The metric-audit commit `c637c4e1384d6c56aee7a04d4f461645108d3744` passed the read-only historical workflow #51828216421 (SUCCESS), Mini App validation #51828216403 (SUCCESS), and Collector validation #51828216412 (SUCCESS). Production publish and Collector deploy jobs were skipped. Replay artifact #17864971584 (SHA-256 `85c995c88c8194610799c0bc7a7534edafbdc3ccdcc588e82a8bc05e92af3538`) was inspected directly. Its incumbent fingerprint still matches `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`.

This rerun downloaded a slightly advanced rolling data window, so its counts/means differ slightly from artifact #17865127113; treat this exact-head artifact as the latest result, not as a like-for-like code-only comparison. It again contains M1 10,080 / M5 8,640 / M15 8,640 / H1 4,320 closed rows, with zero reported gaps.

| Strategy | Candidates | Gross mean bps | PF | Test N | Test gross mean bps | One-position test N | One-position test mean bps | Mean after illustrative 10 bps |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A | 1,726 | +0.0287 | 1.022 | 343 | -0.0196 | 290 | -0.1044 | -9.9713 |
| B | 787 | +0.1441 | 1.115 | 155 | +0.0296 | 141 | +0.0187 | -9.8559 |
| C | 2 | +0.2578 | 1.160 | 0 | n/a | 0 | n/a | -9.7422 |
| D | 434 | +0.0707 | 1.052 | 85 | -0.1363 | 82 | -0.1366 | -9.9293 |
| E | 62 | -0.3852 | 0.792 | 12 | +0.0880 | 12 | +0.0880 | -10.3852 |
| F | 117 | +0.4786 | 1.350 | 21 | +0.2416 | 20 | +0.0616 | -9.5214 |
| G | 676 | -0.1181 | 0.890 | 135 | -0.1639 | 121 | -0.1624 | -10.1181 |
| H | 586 | +0.0181 | 1.013 | 116 | -0.0003 | 100 | -0.0737 | -9.9819 |

The one-position-filtered test subset remains weak: B +0.0187 bps (141), F +0.0616 bps (20); A/D/G/H negative. These gross means are far below even the illustrative fee-only hurdle, before spread, slippage and funding. The F test slice in this run has only 21 candidates, all LONG; it does not demonstrate a repeatable both-direction edge. Exploratory full-sample side/session slices are descriptive only and overlap; they are not validated selection rules. No thresholds should be tuned from these slices.

The report's drawdown field is now `candidateSequenceDrawdownBps`, explicitly not portfolio drawdown. No candidate family is promoted. The replay still uses next-M1-open proxies and lacks historical executable Bid/Ask, depth, fills, account fees and funding.


## Next validation refinement
The replay runner now also emits chronological train/validation/test splits separately for LONG and SHORT candidates, both in the overlapping diagnostic stream and after the one-position filter. This prevents a pooled directional mean from hiding a one-sided or unstable result. It remains descriptive research; split-specific slices must not be used to tune against the test period. Code commit: `47dd3151376644c2d07f4a23a1d3c3c139c78ae6`; CI verification pending.


## Direction-specific replay verification — workflow #51828643372

Commit `47dd3151376644c2d07f4a23a1d3c3c139c78ae6` passed the read-only historical probe/replay, Mini App validation #51828643506 and Collector validation #51828643394. Production Pages publish and Collector deployment were skipped; static preview was cancelled. Replay artifact #17865001939 (`gold-historical-strategy-replay`, 451,290 bytes; SHA-256 `b7dd79d0a7179797a888046a4128a518a8c8a99c888f0439a569e1c34260de9e`) was inspected. Incumbent fingerprint remains `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`. Historical coverage remains M1 10,080 / M5 8,640 / M15 8,640 / H1 4,320 closed candles, zero reported gaps.

The rolling window advanced, so this artifact supersedes earlier replay tables. One-position-filtered chronological test results:

| Strategy | Test N | Gross mean bps | PF |
|---|---:|---:|---:|
| A | 292 | -0.1146 | 0.871 |
| B | 122 | -0.0014 | 0.998 |
| C | 0 | n/a | n/a |
| D | 78 | -0.2475 | 0.741 |
| E | 12 | -0.1848 | 0.702 |
| F | 18 | +0.0719 | 1.143 |
| G | 114 | -0.0737 | 0.812 |
| H | 99 | +0.0285 | 1.053 |

One-position LONG/SHORT test splits:

| Strategy | LONG N / mean bps | SHORT N / mean bps |
|---|---:|---:|
| A | 150 / -0.3146 | 142 / +0.0870 |
| B | 61 / +0.0073 | 61 / -0.0158 |
| C | no test sample | no test sample |
| D | 41 / -0.0691 | 37 / -0.5243 |
| E | 7 / -0.0725 | 5 / +0.6148 |
| F | 8 / +0.1951 | 9 / -0.3647 |
| G | 50 / +0.2280 | 62 / +0.0758 |
| H | 42 / -0.0103 | 54 / -0.3426 |

The direction split exposes asymmetry but does not establish a tradable filter: small samples, multiple comparisons, and no executable historical prices. For example, A LONG is weak in this test, but A SHORT's +0.087 bps is still far below even the illustrative 10 bps round-trip fee sensitivity. F's 18 one-position test candidates are too few and split across directions with opposite signs. B is effectively flat. No A-H candidate clears costs; no threshold or production strategy is changed.

The replay uses LAST_PRICE OHLCV and next-M1-open proxies, not executable fills. Historical Bid/Ask, depth, actual account fees, exit slippage and funding remain absent. Strategy A source fingerprint is unchanged. No deployment, publication, Paper Engine, real orders, Telegram or D1 changes.


## Regime/session diagnostic implementation — CI pending

Added `research/analyze-replay-regimes.mjs` (commit `714dcfc95b3adb029dc982f9dd621516b0a3d1d9`) and wired it into the read-only historical workflow (commit `3f4405f15935879d3afa7d84593a0e6a583b8e1a`). It consumes the replay ledger, reapplies the same one-position filter and chronological 60/20/20 + 15-minute embargo, derives ATR%, relative-volume and range-percentile quartile boundaries from TRAIN only, freezes them for validation/test, and reports gross outcomes by M15/H1 alignment, UTC session and quartiles. Buckets under 30 candidates are flagged. It does not tune thresholds or modify strategies.

A local reproduction against artifact #17865001939 completed and matched the replay's one-position split counts (A 881/289/292; B 369/121/122; D 234/76/78; F 55/17/18; G 344/112/114; H 302/99/99). C has no split sample; E 39/12/12. Descriptive A result: the M15+H1-both-opposing-to-signal bucket had gross means +0.1265 / +0.1062 / +0.2507 bps in train/validation/test, with test N=74 (all SHORT; 66 closed). This is a research hypothesis only: still far below even illustrative 10 bps round-trip fees, no executable quote/fill/cost history, and not an instruction to invert or filter signals. A's both-aligned bucket reversed from +0.2708 train to -0.6584 validation and -0.0700 test, showing instability in the conventional alignment bucket. Other session/volatility/volume buckets also vary between splits.

Workflow #51829413201 (run 20) was queued/in progress when this note was written; the new analyzer step had not yet been reached. CI artifact verification is pending. No production publish, Worker deployment, D1 mutation, Telegram change, Paper Engine activation, real orders or Strategy A change.


## Regime/session CI verification — workflow #51829413201 (2026-12-25)

The exact workflow completed SUCCESS on commit `3f4405f15935879d3afa7d84593a0e6a583b8e1a`. Historical download, A–H replay and the regime analyzer all passed. Replay artifact #17865826041 (`gold-historical-strategy-replay`, 488,239 bytes; SHA-256 `a0e8cb25e586e1efcc40ad88eef08acde47314daf1b3ced2ecf1f93d45a2118f`) and history artifact #17866185054 (663,950 bytes; SHA-256 `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`) were created. Coverage again: M1 10,080 / M5 8,640 / M15 8,640 / H1 4,320 closed LAST_PRICE candles; zero reported gaps. Incumbent fingerprint remains `9ff57fecf6e382f2c372a0fd4c6f78914cf2ab59da6ead79b5491c1a39402a46`.

This rolling data window supersedes previous replay tables. One-position test results (gross, non-executable next-M1-open proxy): A N=290 mean +0.1066 bps PF 1.141; B N=137 -0.1288 PF 0.842; C N=0; D N=82 +0.0434 PF 1.047; E N=14 -0.3966 PF 0.720; F N=18 +0.4108 PF 2.908; G N=116 -0.1902 PF 0.611; H N=101 -0.0328 PF 0.937. F remains a tiny sample (15 closed, 10 TP / 4 SL / 1 ambiguous), not proof of edge. No result approaches the illustrative 10 bps round-trip fee sensitivity.

Strategy A test regime buckets: both M15 and H1 opposed to candidate side: N=66, mean +0.4308 bps, PF 1.927; both aligned: N=90, mean -0.1194 bps, PF 0.713; one aligned: N=134, mean +0.1050 bps, PF 1.095. Crucially, the both-opposed bucket was negative in validation (-0.2476 bps, N=106) and only positive in this test window; therefore it is unstable and must not become an inversion/filter rule. A test session means: Asia -0.0322 bps (N=61), Europe +0.1688 (N=88), US +0.1507 (N=114), rollover +0.0145 (N=27, flagged low-N). These are multiple descriptive comparisons, not validated selection rules.

All metrics are gross and exclude historical executable Bid/Ask, depth, fills, account-specific fees, exit slippage and funding. The 10 bps figure is illustrative fee-only sensitivity, not a measured cost model. No strategy clears costs; no threshold or production strategy is promoted. Strategy A remains byte-for-byte unchanged. No production Pages publish, Worker deployment, D1 mutation, Telegram change, Paper Engine activation, real orders, FadeHost/main edits, secrets change or PR merge occurred. Production publish and Collector deploy jobs were skipped; the run was read-only research.


### Direction split from workflow #51829413201
Strategy A's one-position LONG/SHORT test split is also asymmetric: LONG N=150, gross mean -0.1277 bps (train N448 -0.0276; validation N148 -0.0451; test N150 -0.1277); SHORT N=140, +0.3496 bps (train N424 +0.2681; validation N139 +0.0335; test N140 +0.3496). This is a more repeatable gross directional observation than the MTF-opposed bucket, but still tiny relative to costs and is only one instrument/window using next-M1-open proxies. It does not justify disabling LONG, enabling SHORT-only production, or changing A; validate on a genuinely new time window with executable Bid/Ask, full fees, slippage and funding first.


### Interpretation guardrail: 180-day history is not a 180-day scalping backtest
The downloaded coverage is mixed by timeframe: M1 = 7 days, M5 = 30 days, M15 = 90 days, H1 = 180 days. Strategy decisions/replay use intraday M1/M5/M15 data and therefore do NOT represent 180 continuous days of scalping opportunities. The 180-day H1 series supplies longer-term context only. Do not extrapolate replay means into a 180-day account PnL or assert the user would certainly profit/lose. Current evidence only says tested candidate strategies have not demonstrated positive net expectancy after realistic costs; execution costs and fills are not historically reconstructed.
