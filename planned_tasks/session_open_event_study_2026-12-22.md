# Session-open event study — 2026-12-22

## Purpose
Test whether the official cash-market opens in Tokyo (XTKS), Shanghai (XSHG), and New York (XNYS) are associated with repeatable short-horizon crypto returns. This is a research-only descriptive event study; it does not generate trade instructions.

## Data
- Public BingX USDT-M 15-minute candles, closed bars only.
- Initial universe: BTC, ETH, BNB, SOL, XRP, DOGE, ADA, AVAX, LINK, LTC.
- One 365-day fetch is reused to report both the full 365-day sample and its trailing 180-day subset.
- Exchange sessions are sourced from exchange_calendars, which accounts for exchange holidays and New York DST.
- The script records per-symbol candle coverage and fetch failures. Missing candles are not forward-filled.

## Event definition
For each official exchange session open, measure the return from the open of the 15-minute candle stamped at the opening time to the close of the candle ending at each horizon:
- 15 minutes
- 30 minutes
- 60 minutes
- 4 hours

For each event and horizon, also measure same-symbol, same-date placebo windows immediately before and after the opening window. These placebo comparisons are diagnostics, not randomized controls or causal estimates.

## Statistics and costs
- Report gross and net mean return after a fixed round-trip cost assumption (default 12 bps), median return, positive-net percentage, profit factor, and date-clustered standard error / 95% interval.
- Cluster by local exchange session date so multiple crypto symbols on the same date are not treated as independent observations.
- Fewer than four independent dates means no clustered interval is reported.
- 12 bps is a sensitivity assumption, not a verified execution cost. A later strategy test must repeat at 20 and 30 bps.

## Guardrails
- No changes to Strategy A/B, bot runtime, Mini App production UI, FadeHost, production database, or real-order settings.
- No claim that a positive event-study mean is a profitable LONG strategy. Direction, risk, stop/target logic, overlapping positions, funding, and realistic fills require separate out-of-sample validation.
- Current-contract universe has survivorship/listing-history bias.
- Session opening coincides with other news and macro events; event study does not establish causality.
- The first report must be reviewed for coverage, event counts, confidence intervals, and placebo differences before proposing a Session Strategy in Mini App.

## Execution
Workflow: .github/workflows/session-open-event-study.yml
Artifact: session-open-event-study-365d-and-180d
Branch: research/session-open-event-study
