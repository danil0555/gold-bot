# GOLD SCALPER — accelerated reuse of existing 90d multi-asset archive

Date: 2026-12-27 (UTC)
Repository: `danil0555/gold-bot`
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
PR: [#346](https://github.com/danil0555/gold-bot/pull/346), OPEN / DRAFT / unmerged
PR head before this documentation commit: `3328eaa7e7a13ce657cee76baa09da078307dd4f`
Source workflow: [#52020451844](https://github.com/danil0555/gold-bot/actions/runs/52020451844)
Source artifact: [90d archive](https://github.com/danil0555/gold-bot/actions/runs/52020451844/artifacts/17940553812), ID `17940553812`
Artifact ZIP SHA-256: `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`
Extracted `candles.json.gz` SHA-256: `d61e5696ae74d46e2baa2a7952927f1986d46f8c06ea2f8c17644e2d8b51a89a`
Extracted `summary.json` SHA-256: `c80c341074634af4116a5e66efb28e66612548e16385fdff37797804d51d0004`
Supplemental baseline output SHA-256: `719d5b91f5c27bf9591343ca394d6f53c86ca18db2ba8e5be56e8feed7525186`

## Why this report exists

The user correctly asked whether research can be accelerated by reusing data already collected. Yes: the 90-day M1 archive already exists for SUI, DOGE, SOL and ETH. Re-downloading it or repeating the original screen would waste time. This report performs an additional, deterministic comparison directly on that saved archive. It does not replace the separately approved forward quote/order-book capture.

## Archive verification

- Window: 2026-09-27 22:53 UTC to 2026-12-26 22:53 UTC.
- Four markets, each 129,600 closed M1 bars / 2,160 observed hours.
- One continuous segment per market; no missing minute bars in the archived sample.
- The downloaded artifact ZIP SHA-256 matches GitHub's artifact digest.
- Archive payload contains `candles.json.gz` and `summary.json`; gzip was successfully decompressed and all four arrays were read.
- This is BingX USDT-M LAST_PRICE OHLCV, not historical executable quotes or fills.

## Added fixed-baseline comparison

To avoid retuning the existing GOLD detector, three simple price-only baselines were computed from the same candles with fixed, predeclared definitions:

1. 20-bar channel breakout: LONG when the closed M1 close exceeds the preceding 20-bar high; SHORT when it closes below the preceding 20-bar low.
2. 1-minute impulse: LONG/SHORT when the latest 1m close-to-close return is at least +8 bps / at most -8 bps.
3. 3-minute momentum: LONG/SHORT when the 3m close-to-close return is at least +10 bps / at most -10 bps.

Signals are evaluated after the signal candle closes. Same-direction candidates less than five minutes apart are collapsed by retaining the first; LONG and SHORT are independent. For each retained candidate, the next five closed M1 candles are used to calculate LAST_PRICE MFE and MAE relative to the signal close, plus the directional 5m close return. The same fixed definitions are used in each chronological 30-day block; no threshold is selected from a later block.

These are deliberately simple controls, not proposed trading rules and not a substitute for the frozen v2 discovery detector.

## Aggregate results

Percentages are proportions of retained candidates. MFE10 = favorable excursion at least 10 bps within five minutes. MAE5 = adverse excursion at least 5 bps in that same window. “5m close positive” is the share whose directional close-to-close return after five minutes is positive.

| Market | Baseline | Side | Candidates | Events/hour | MFE10 | MAE5 | 5m close positive | Median MFE (bps) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| SUI | 20-bar breakout | LONG | 4,138 | 1.92 | 54.8% | 76.2% | 44.3% | 11.72 |
| SUI | 20-bar breakdown | SHORT | 4,653 | 2.15 | 55.0% | 76.3% | 46.5% | 11.77 |
| SUI | 1m impulse 8bps | LONG | 12,882 | 5.96 | 60.0% | 76.9% | 46.4% | 13.53 |
| SUI | 1m impulse 8bps | SHORT | 13,231 | 6.12 | 59.8% | 76.1% | 49.1% | 13.40 |
| SUI | 3m momentum 10bps | LONG | 12,442 | 5.76 | 57.9% | 76.6% | 46.1% | 12.86 |
| SUI | 3m momentum 10bps | SHORT | 13,034 | 6.03 | 57.8% | 75.7% | 48.5% | 12.44 |
| SOL | 20-bar breakout | LONG | 4,281 | 1.98 | 46.3% | 69.7% | 45.3% | 8.92 |
| SOL | 20-bar breakdown | SHORT | 4,674 | 2.16 | 47.1% | 71.2% | 46.9% | 9.15 |
| SOL | 1m impulse 8bps | LONG | 10,109 | 4.68 | 52.6% | 74.4% | 46.4% | 10.81 |
| SOL | 1m impulse 8bps | SHORT | 10,275 | 4.76 | 53.7% | 73.1% | 49.6% | 11.23 |
| SOL | 3m momentum 10bps | LONG | 10,328 | 4.78 | 50.5% | 72.3% | 47.2% | 10.17 |
| SOL | 3m momentum 10bps | SHORT | 10,749 | 4.98 | 50.8% | 72.4% | 48.7% | 10.30 |
| DOGE | 20-bar breakout | LONG | 3,966 | 1.84 | 45.7% | 70.3% | 43.9% | 8.50 |
| DOGE | 20-bar breakdown | SHORT | 4,300 | 1.99 | 46.7% | 72.4% | 44.2% | 8.80 |
| DOGE | 1m impulse 8bps | LONG | 10,235 | 4.74 | 52.5% | 75.8% | 45.1% | 10.60 |
| DOGE | 1m impulse 8bps | SHORT | 10,469 | 4.85 | 53.6% | 73.8% | 47.3% | 10.75 |
| DOGE | 3m momentum 10bps | LONG | 10,440 | 4.83 | 50.8% | 73.7% | 45.3% | 10.15 |
| DOGE | 3m momentum 10bps | SHORT | 10,763 | 4.98 | 51.7% | 72.7% | 47.0% | 10.29 |
| ETH | 20-bar breakout | LONG | 3,983 | 1.84 | 41.8% | 67.0% | 44.0% | 7.43 |
| ETH | 20-bar breakdown | SHORT | 4,354 | 2.02 | 42.4% | 68.4% | 44.8% | 7.74 |
| ETH | 1m impulse 8bps | LONG | 8,301 | 3.84 | 52.2% | 75.6% | 46.3% | 10.74 |
| ETH | 1m impulse 8bps | SHORT | 8,395 | 3.89 | 53.4% | 74.1% | 48.2% | 10.97 |
| ETH | 3m momentum 10bps | LONG | 8,884 | 4.11 | 48.9% | 73.6% | 45.7% | 9.71 |
| ETH | 3m momentum 10bps | SHORT | 9,119 | 4.22 | 49.4% | 73.0% | 47.5% | 9.86 |

## Chronological stability check

The archive was divided into three consecutive 30-day blocks (not randomly shuffled). The following fixed 1m-impulse baseline illustrates the stability trade-off:

| Market / side | Block 1 MFE10 / MAE5 | Block 2 MFE10 / MAE5 | Block 3 MFE10 / MAE5 |
|---|---:|---:|---:|
| SUI LONG | 61.6% / 77.5% | 59.8% / 75.8% | 58.5% / 77.5% |
| SUI SHORT | 60.1% / 77.3% | 59.9% / 75.0% | 59.3% / 75.8% |
| SOL LONG | 49.3% / 71.7% | 53.7% / 74.6% | 53.8% / 76.1% |
| SOL SHORT | 49.8% / 70.8% | 55.5% / 74.0% | 54.8% / 73.8% |
| DOGE LONG | 49.2% / 73.0% | 52.4% / 77.0% | 55.0% / 76.9% |
| DOGE SHORT | 49.6% / 72.4% | 53.4% / 74.2% | 56.8% / 74.4% |
| ETH LONG | 45.1% / 69.7% | 52.3% / 78.2% | 55.6% / 76.4% |
| ETH SHORT | 46.5% / 68.2% | 54.7% / 76.1% | 56.1% / 75.7% |

The final block is chronological holdout-like evidence only in the limited sense that thresholds were not retuned on it. It is not a truly independent sample: it is the tail of the same selected 90-day period, and the detector/baselines were examined after the full archive was available. Treat it as descriptive, not confirmatory.

## Interpretation

- Reuse of the existing archive saves another 90-day download and immediately provides a useful benchmark.
- SUI has the largest raw 5m movement profile and the highest price-only impulse MFE rates, but adverse excursions remain extremely common (about 75–77% of candidates). Its larger movement does not establish a positive trading edge.
- SOL has lower raw movement than SUI but the frozen GOLD detector's 90d early episode recall was stronger on SOL than on SUI (about 21.5% vs 16.1–16.6%). This makes SOL worth keeping in the forward quote study.
- DOGE's candidate excursions improved in later blocks, but the result is regime-sensitive and does not justify promotion.
- ETH remains a control; it has the lowest 90d median 5m range and lower price-only MFE rates than SUI/SOL/DOGE in this sample.
- Across all assets and baselines, MFE10 is often paired with MAE5 in 67–77% of candidates. A favorable extreme sometime during five minutes is not proof that a TP could be reached before a stop.
- The 5m directional close-positive rate is mostly 44–50%, not a convincing directional edge. These measurements omit spread, taker fees, funding, slippage, queue position, and execution latency.

## Acceleration decision

1. Do not repeat the 30d/90d historical candle downloads. Their artifacts are already available and verified.
2. Use the existing 90d archive for all further price-only discovery, ablation and chronological diagnostics.
3. Keep the approved live public-data forward capture narrow: SOL + SUI candidates, ETH control. Its purpose is to measure synchronized trades, best Bid/Ask, shallow depth, quote freshness and executable-side markouts. It cannot be replaced by old M1 candles.
4. The first capture run #52023269484 / job #160852502951 still reports `in_progress`, has no artifact, and therefore is not a valid session. Its job-log endpoint returned BlobNotFound. Do not start a duplicate while GitHub says it is active; the current connector exposes no safe cancel operation.
5. The research branch currently has the commit-message capture gate, dynamic artifact path/name and early socket-close detection. The workflow file still has session-01 in its environment, so do not trigger another run by changing the session number until the first run's state is resolved.

## Safety boundary

Research only. No changes to production runtime, main.py, FadeHost, production DB, Strategy A/B, live alerts, risk settings, Telegram, Pages, Worker deployment, D1, Paper Engine, secrets, private endpoints or real orders. `REAL_TRADING_ENABLED=False`. PR #346 remains Draft and unmerged.


## Reproducibility check (2026-12-27 follow-up)

The 90d ZIP was downloaded again from the already-existing GitHub artifact (no BingX re-fetch), decompressed and independently recalculated from the raw `candles.json.gz` arrays. The payload contains exactly 129,600 rows for each of SUI, DOGE, SOL and ETH. This check found small candidate-count discrepancies (1–3 rows) in the first manually transcribed table. Counts have been corrected above where they differed. Recomputed MFE10, MAE5, directional 5m close-positive rates and median MFE agree at the displayed precision. Definitions used: evaluate a signal at candle close; breakout compares close to the previous 20 bars (excluding current bar); impulse uses 1m close-to-close return ±8 bps; momentum uses 3m close-to-close return ±10 bps; keep the first same-side event and suppress subsequent events for five minutes; measure excursions over the next five complete candles. This remains a price-only descriptive calculation and does not change the conclusions.
