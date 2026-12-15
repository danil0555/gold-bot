# Two-window matrix replay aggregate — runs 49161964268 and 49346471167

## Scope and comparability

This report combines two completed, non-overlapping 12-hour replay windows using the same production `main.py` source SHA-256 `94145dd07c28ab6e970898492a8129e756361253aacc795a1b4ccf60f929fc6a`, the same 14-symbol USDT-M universe, and identical closed-candle candidate-builder evaluation.

| Run | Window (UTC) | Window (Moscow) | Workflow result |
|---|---|---|---|
| [#49161964268](https://github.com/danil0555/gold-bot/actions/runs/49161964268) | 2026-12-13 08:00–20:00 | Dec 13 11:00–23:00 | success |
| [#49346471167](https://github.com/danil0555/gold-bot/actions/runs/49346471167) | 2026-12-14 04:00–16:00 | Dec 14 07:00–19:00 | success |

There is an 8-hour gap; the windows do not overlap. This is a descriptive two-episode aggregate, not a statistically independent or representative market sample. Do not combine with other overlapping replay windows.

## Candidate counts

| Strategy | Run #491619 unique setups | Run #493464 unique setups | Total unique setups |
|---|---:|---:|---:|
| B | 1 | 2 | 3 |
| C_BREAKOUT_RETEST | 33 | 20 | 53 |
| D_IMPULSE | 0 | 4 | 4 |
| E_OVERHEAT_REVERSAL | 0 | 0 | 0 |

For C, direction counts aggregate to 43 SHORT and 10 LONG (first window: 26 SHORT / 7 LONG; second: 17 SHORT / 3 LONG). Across the two windows, C produced candidates in 13 of the 14 tracked symbols, but candidate distribution was uneven: DOGE had 11/53 setups. Candidate frequency is not evidence of edge.

## C fixed-horizon hypothetical OHLC outcomes

Counts below combine unique setups from the two non-overlapping windows. `TP-first` and `SL-first` mean the first observed OHLC barrier touch in the replay label; they are not fills.

| Horizon | Labelled | Unavailable | TP-first | SL-first | Neither touched |
|---|---:|---:|---:|---:|---:|
| 1 bar | 53 | 0 | 1 | 1 | 51 |
| 5 bars | 52 | 1 | 5 | 8 | 39 |
| 15 bars | 52 | 1 | 10 | 13 | 29 |
| 60 bars | 49 | 4 | 16 | 27 | 6 |
| 240 bars | 36 | 17 | 14 | 22 | 0 |

Interpretation:
- At 60 bars, among 43 setups that touched TP or SL first, 16 were TP-first and 27 SL-first.
- At 240 bars, among 36 labelled setups, 14 were TP-first and 22 SL-first. Seventeen of 53 setups were unavailable at this horizon.
- The latest single window looked more favorable for C at 240 bars (9 TP-first / 5 SL-first among 14 labels), but the earlier non-overlapping window was materially worse (5 TP-first / 17 SL-first among 22 labels). The apparent improvement does not persist when both episodes are considered together.
- At shorter horizons, most candidates had touched neither barrier; this is not a win and should not be counted as one.

## Other strategy outcomes

| Strategy | 60-bar labelled outcomes | 240-bar labelled outcomes |
|---|---|---|
| B (3 setups total) | 1 SL-first, 1 neither, 1 unavailable | 1 neither, 2 unavailable |
| D (4 setups total) | 2 SL-first, 1 TP-first, 1 unavailable | 4 unavailable |
| E (0 setups) | no observations | no observations |

The B sample is far too small to assess its edge. D has no complete 240-bar outcomes. E was not observed generating candidates in these two episodes.

## Decision

1. **Do not promote C to production.** Across both windows, C had more SL-first than TP-first outcomes at 60 and 240 bars. Its favorable result in the latest window reversed the unfavorable result in the earlier window.
2. Keep B as the frozen production comparator; this aggregate does not establish that B is profitable or that C is inferior in every regime.
3. Keep C/D/E shadow-only. Do not enable add-ons, alter signal routing, or relax Strategy B thresholds based on these results.
4. Collect more non-overlapping windows across different volatility/trend/range regimes and both directions. Preserve each window separately and track symbol/side concentration.
5. Before any promotion, run purged chronological walk-forward and untouched holdout, with quote validation and realistic bid/ask, fees, funding, latency, slippage and fill assumptions. Report uncertainty and missing-label rates.

## Limitations

- Each setup is a hypothetical candidate from production builders, not an executed trade.
- Outcome labels use OHLC paths and hypothetical entry references; no live quote validation, actual order fills, bid/ask, fees, funding, market impact or latency are modeled.
- Same-market symbols and setups can be correlated; 53 candidate setups are not 53 independent observations.
- The first window predates the addition of decision-time regime labels to the outcome artifact. Therefore regime-stratified results are not pooled across both windows.
- The first-rejection gate counts are mutually exclusive first-failure labels, not causal importance estimates.
- Strategy A remains a documented benchmark, not an active builder in current production `main.py`.

Research-only documentation. No production code, signal rules, risk settings or deployment configuration changed. No FadeHost redeploy is required.
