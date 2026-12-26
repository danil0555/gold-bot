# GOLD SCALPER — recovered five-session public microstructure audit

Date: 2026-12-26  
Instrument: `NCCOGOLD2USD-USDT`  
Scope: read-only BingX public WebSocket tapes; no account or order access.

## Source and integrity

Recovered five complete `gold-gold-websocket-flow-probe` artifacts from GitHub Actions:

| Artifact ID | Capture generated (UTC) | Trades | Bid/Ask | Depth | Closed M1 | Flow anchors |
|---|---:|---:|---:|---:|---:|---:|
| 17869419852 | 2026-12-25 20:23 | 9,236 | 3,400 | 818 | 30 | 81 |
| 17872416934 | 2026-12-25 20:54 | 9,196 | 3,301 | 836 | 30 | 81 |
| 17874080210 | 2026-12-25 21:26 | 9,123 | 3,199 | 849 | 30 | 81 |
| 17904727139 | 2026-12-26 09:38 | 9,354 | 3,459 | 843 | 30 | 81 |
| 17906360572 | 2026-12-26 10:08 | 9,214 | 3,403 | 839 | 30 | 81 |

Totals: 46,123 unique trades; 16,762 best Bid/Ask snapshots; 4,185 sampled depth snapshots; 150 finalized M1 candles; 405 flow anchors. Each session ran about 30 minutes, closed normally (WebSocket code 1000), had zero duplicate trade IDs and zero out-of-order trade arrivals. All five report zero M1 gap intervals. ACK count was zero, while all four channels delivered data frames; ACK is not a valid liveness gate for this feed.

The 405 anchors are sampled every 15 seconds and overlap heavily. They are not independent observations. Forward markouts are LAST_PRICE excursions, not executable PnL.

## Market activity and quote observations

Per-session full M1 high-low range: approximately 0.027–3.592 bps. Median M1 candle range per session: approximately 0.027–0.055 bps; p95 ranged from 0.219 to 0.741 bps. This is a mostly quiet tape with occasional larger minute ranges, not a broad high-volatility regime sample.

Observed best Bid/Ask spread was one tick in these sessions: median and p95 approximately 0.0274 bps at prices around 3,600–3,650. This is a point-in-time quoted spread only; it excludes fees, latency, adverse selection and execution impact.

Raw depth quantities appear large relative to a 10 USDT virtual notional, but contract multiplier/specification and quantity units must be independently verified before translating them into executable notional. Do not infer fill capacity from raw displayed quantity alone.

## Exploratory flow/markout cross-tab

A simple descriptive cross-tab was calculated over all 405 anchors, using directionally signed aggressor imbalance from the preceding window and subsequent 5-minute LAST_PRICE MFE/MAE. Values below are means in bps; the same future window is reused by overlapping anchors.

| Feature window | Imbalance cohort | N | LONG MFE | LONG MAE | SHORT MFE | SHORT MAE |
|---|---|---:|---:|---:|---:|---:|
| 5m | imbalance >= +0.20 | 93 | 0.202 | 0.316 | 0.316 | 0.202 |
| 5m | 0 to +0.20 | 82 | 0.291 | 0.320 | 0.320 | 0.291 |
| 5m | -0.20 to 0 | 85 | 0.327 | 0.252 | 0.252 | 0.327 |
| 5m | imbalance <= -0.20 | 145 | 0.239 | 0.069 | 0.069 | 0.239 |

At the 3m horizon, cohort behaviour was non-monotonic as well: strong positive imbalance (N=116) had mean LONG MFE/MAE 0.189/0.328 bps; strong negative imbalance (N=176) had 0.256/0.114 bps. The 1m cross-tab was also mixed: strong negative imbalance (N=163) had mean LONG MFE/MAE 0.266/0.168 bps, while strong positive imbalance (N=149) had 0.248/0.285 bps. Across all anchors, correlation between signed imbalance and subsequent 5m LONG MFE-minus-MAE was weak: Pearson r=-0.090 (1m flow), -0.165 (3m flow), and -0.144 (5m flow); Spearman correlations were -0.078, -0.155, and -0.141 respectively. These are exploratory, heavily overlapping observations and are not a validated predictive relationship. This does not establish a stable directional predictor. The apparently favourable strong-sell LONG markout in this quiet sample is a hypothesis only; it could reflect transient microstructure, price discreteness, sample selection and overlapping horizons.

Across all 405 anchors, mean 5m forward LONG MFE/MAE was about 0.260/0.215 bps, and SHORT 0.215/0.260 bps. These excursions are tiny and are not net returns. They do not cover the actual execution-side Ask/Bid, fees or slippage.

## Conclusions and decisions

1. These five tapes are useful for validating the collector and understanding quiet-regime public flow; they are not enough to validate a trade-entry signal.
2. Do not implement aggressor imbalance thresholds as a hard filter, trigger or candidate suppressor. Results are non-monotonic and sample size/effective independence are limited.
3. Keep frozen v2 and Countertrend Transition v1 unchanged. Preserve all broad discovery events and keep LONG/SHORT separate.
4. No executable PnL or fill-capacity claim is supported. Contract specs, quote freshness, spread, fees, slippage and depth units remain necessary for any virtual execution replay.
5. The first 4h run #51945613953 has only log-level aggregate metadata; its raw tape and per-anchor rows were not uploaded and cannot be reconstructed. Do not merge its aggregate counts into the 405-anchor analysis.
6. Retry #51978371174 must be checked independently. The code hardening in later workflow commits does not retroactively alter the workflow version already checked out by that run.

## Reproducibility

Artifacts downloaded and inspected locally from GitHub Actions:
- 17869419852
- 17872416934
- 17874080210
- 17904727139
- 17906360572

The audit was performed on the five `market-tape.json` files and corresponding `summary.json` files. No raw tape was modified. No production service, database, Telegram integration, Worker, Paper Engine, strategy configuration or real-trading setting was changed.
