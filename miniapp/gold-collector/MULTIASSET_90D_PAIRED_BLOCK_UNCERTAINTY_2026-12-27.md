# GOLD SCALPER — paired daily-block uncertainty audit of 90d price-only detector vs 1m impulse

Date: 2026-12-27 09:47 Europe/Moscow
Repository: danil0555/gold-bot
Branch: research/gold-multiasset-opportunity-screen-clean-20261227
PR: #346 OPEN / DRAFT / unmerged
Source run: #52020451844
Source artifact: #17940553812
Archive ZIP SHA-256: b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26
Payload SHA-256: d61e5696ae74d46e2baa2a7952927f1986d46f8c06ea2f8c17644e2d8b51a89a
Frozen detector source blob: df72e0a854b636110f5594cce3db8984acb52ae7

## Purpose

Add uncertainty-aware comparison without re-downloading historical candles or changing detector thresholds. This is a paired, price-only early-episode-recall comparison of the frozen GOLD v2 detector against the already-declared 1m impulse control. It does not evaluate fills or PnL.

## Reproducibility

- Downloaded the existing artifact #17940553812; no BingX historical endpoint was called.
- ZIP SHA-256 exactly matches the previously recorded immutable archive digest.
- Archive contains four arrays, each with 129,600 closed M1 bars.
- Reimplemented the frozen v2 rules and independent directional episode construction for an independent calculation. Episode counts matched the existing replay report exactly for all eight symbol/side combinations.
- Baseline: close-to-close 1m return >= +8 bps for LONG or <= -8 bps for SHORT; same-side triggers less than five minutes apart are suppressed by retaining the first.
- Independent episode: 10 bps LAST_PRICE high/low excursion within the next five closed M1 bars; episodes are de-overlapped using the frozen next-eligible-anchor rule. Early means a candidate strictly before the first crossing candle close.
- Unit of uncertainty: UTC calendar day, paired detector-minus-impulse episode recall. 3-consecutive-day circular moving-block bootstrap, 3,000 replicates, fixed seed 34620261227. This preserves short-range serial clustering better than treating every episode as independent. It does not model cross-symbol dependence; confidence intervals are per symbol and side.

## Results

Difference is frozen-v2 early recall minus 1m impulse early recall, in percentage points (pp).

| Market | Side | Episodes | v2 recall | Impulse recall | Difference | 95% 3-day block bootstrap CI |
|---|---|---:|---:|---:|---:|---:|
| SUI | LONG | 14,177 | 16.07% | 21.93% | -5.86 pp | [-7.15, -4.40] |
| SUI | SHORT | 14,425 | 16.60% | 21.90% | -5.30 pp | [-6.56, -3.93] |
| DOGE | LONG | 12,333 | 17.15% | 18.88% | -1.74 pp | [-4.01, +0.72] |
| DOGE | SHORT | 12,485 | 17.66% | 19.51% | -1.85 pp | [-3.98, +0.44] |
| SOL | LONG | 12,285 | 21.46% | 20.20% | +1.26 pp | [-0.87, +3.71] |
| SOL | SHORT | 12,437 | 21.41% | 20.28% | +1.13 pp | [-1.57, +4.19] |
| ETH | LONG | 11,128 | 22.01% | 17.70% | +4.30 pp | [+1.48, +7.54] |
| ETH | SHORT | 11,132 | 21.80% | 18.89% | +2.91 pp | [+0.26, +6.03] |

## Interpretation

1. SUI: the simple 1m impulse control detects materially more independent 10 bps/5m episodes early than frozen v2 on both sides in this archive. This is evidence against assuming the GOLD detector transfers unchanged to SUI.
2. DOGE: impulse is numerically higher, but the paired 3-day block intervals include zero; this sample does not clearly separate them.
3. SOL: v2 is numerically higher by about 1.1–1.3 pp, but both intervals include zero. There is no strong evidence of incremental early recall over the simple impulse control.
4. ETH: v2 is higher in this sample, with positive per-side intervals. ETH is a control, not a market-selection or promotion target. The result remains retrospective and was calculated after inspecting the archive.
5. The detector's unique candidate burden is about 12.3–13.1/hour versus roughly 3.8–6.1/hour for the de-overlapped impulse control. More recall cannot be evaluated without its substantially larger alert burden and downstream execution quality.
6. This is a selected 90-day archive, not an untouched holdout. The final chronological 30-day block has already been inspected. Block bootstrap intervals quantify within-archive temporal variation, not out-of-sample uncertainty or future performance.

## Decision

- Do not retune or promote the detector based on these results.
- Keep the capture universe and preregistered protocol unchanged: SOL and SUI candidates, ETH control; 10 windows across at least 5 days; all quiet windows retained; final 3 chronological windows reserved as holdout; >=30 independent 10 bps/5m episodes overall and >=10 per direction.
- Existing M1/LAST_PRICE archives answer price-only opportunity questions. They cannot substitute for synchronized public trades + best Bid/Ask observations in the forward tape.
- Do not call LAST_PRICE excursions executable PnL, fills, or profitability evidence.

## Safety

Research-only. No detector thresholds, production runtime, Strategy A/B, risk, Paper Engine, Worker, D1, Pages, Telegram, FadeHost, secrets, private endpoints or real orders changed.


## Forward session-01: preliminary causal quote-side join (not a performance estimate)

The verified session-01 tape contains only two frozen-v2 candidates after the 21-bar warm-up: one SOL LONG and one SUI LONG; no ETH candidate and no SHORT candidate. Each candidate was joined using the actual finalized candle timestamp, then the first bookTicker received at or after that time as the hypothetical entry observation. LONG uses Ask entry and Bid exit. Exit uses the first quote received at or after the requested elapsed horizon from entry receive time.

| Symbol | Side | Candidate | Entry receive delay | Entry Ask / Bid | Requested horizon | Actual observed elapsed | Exit Bid | Quote markout |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| SOL | LONG | 1 | 47 ms | 60.016 / 60.015 | 1s | 1.498s | 60.015 | -0.167 bps |
| SOL | LONG | 1 | 47 ms | 60.016 / 60.015 | 3s | 6.596s | 60.015 | -0.167 bps |
| SOL | LONG | 1 | 47 ms | 60.016 / 60.015 | 5s | 6.596s | 60.015 | -0.167 bps |
| SUI | LONG | 1 | 743 ms | 0.5711 / 0.5710 | 1s | 2.489s | 0.5710 | -1.751 bps |
| SUI | LONG | 1 | 743 ms | 0.5711 / 0.5710 | 3s | 3.489s | 0.5710 | -1.751 bps |
| SUI | LONG | 1 | 743 ms | 0.5711 / 0.5710 | 5s | 5.089s | 0.5710 | -1.751 bps |

Both observed markouts equal the crossed spread because the sampled best prices did not change over the measured interval. SOL's 3s/5s exits were delayed to the same next quote 6.596s after entry, demonstrating that requested horizons cannot be assumed exact when quotes are sparse. SUI's entry observation arrived 743ms after the candle was finalized. This is only two candidate observations, both LONG, with no meaningful statistical power; it cannot estimate an edge or adverse selection. It is not a fill simulation. Preserve the 10-session protocol and collect all sessions; do not infer that the absence of a price change in this quiet 30-minute sample generalizes.
