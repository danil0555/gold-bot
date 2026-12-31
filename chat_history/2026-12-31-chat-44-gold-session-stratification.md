# Чат №44 — GOLD session stratification на 90d M1

Дата: 2026-12-31

## Цель
Пока DXY M1 export недоступен, проверить, не скрывается ли более качественное направление GOLD в отдельных UTC-сессиях. Это продолжение параллельного исследования, а не изменение live-стратегии.

## Исходный артефакт и целостность
- GitHub Actions artifact ID: 18318026137
- Name: `multiasset-90d-public-research`
- ZIP SHA-256: `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`
- Window: 2026-10-02 08:34 UTC — 2026-12-31 08:34 UTC
- GOLD symbol: `NCCOGOLD2USD-USDT`
- GOLD rows: 129,600, one continuous segment
- Detector: `gold-m1-movement-events-v2`
- Detector source: `miniapp/gold-collector/research/movement-event-detector.mjs` on main
- Source summary reports 26,964 unique timestamp+side candidates for GOLD.
- Independent replay generated 26,963 complete five-bar outcomes (one candidate censored at the end of archive).

## Replay method
- Re-applied frozen v2 thresholds; no parameter tuning.
- Candidate key deduplication: `detectedAt + side`, preserving LONG and SHORT independently.
- Event time is the close of trigger M1; hypothetical entry reference is next M1 open.
- Outcome window: next five complete M1 candles after the trigger candle.
- Coarse UTC buckets: ASIA 00:00–06:59; EUROPE 07:00–12:59; US 13:00–20:59; LATE 21:00–23:59.
- Directional close-positive rate: fraction with signed five-minute close markout > 0.
- Favourable/adverse excursion rates: fraction reaching at least 1× the median true range baseline during the next five bars. Baseline computed from the 19 true-range observations available within the 20 bars strictly before the trigger candle (first bar has no prior close inside that window).
- This is candle markout only, not executable fill or net PnL. No bid/ask, spread, depth, fees, funding, latency or slippage.

## GOLD results

| UTC session | Side | n | Close in signal direction | Favourable ≥1 ATR | Adverse ≥1 ATR |
|---|---:|---:|---:|---:|---:|
| Asia | LONG | 4,051 | 50.7% | 61.1% | 55.6% |
| Asia | SHORT | 3,906 | 49.8% | 59.9% | 55.5% |
| Europe | LONG | 3,283 | 46.1% | 57.5% | 59.4% |
| Europe | SHORT | 3,335 | 47.9% | 56.6% | 58.3% |
| US | LONG | 4,363 | 49.6% | 60.4% | 58.2% |
| US | SHORT | 4,262 | 47.9% | 58.9% | 58.8% |
| Late | LONG | 1,893 | 47.7% | 62.4% | 62.4% |
| Late | SHORT | 1,870 | 49.9% | 65.6% | 63.8% |

Weighted over sessions:
- LONG n=13,590; directional close-positive 48.8%; favourable 60.2%; adverse 58.3%.
- SHORT n=13,373; directional close-positive 48.7%; favourable 59.6%; adverse 58.4%.

## Interpretation
1. No UTC session produces a convincing directional close advantage. The best is Asia LONG at 50.7%, only marginally above coin-flip and not evidence of an edge.
2. Europe is notably weak for both directions; US session is also below 50% close-positive for both sides.
3. Late-session excursion rates look high, but adverse excursion is equally high or higher. That is volatility, not proof of favourable continuation.
4. The overall 48.8% LONG / 48.7% SHORT close-positive result is consistent with the earlier finding that the detector identifies movement but does not yet select profitable direction.
5. Session gating by itself is not justified. Do not change strategy or Mini App based on this descriptive study.

## Limits
- Session boundaries are broad UTC bins and are not optimized.
- This analysis is a descriptive re-slice of the same 90-day archive, not a fresh out-of-sample period.
- The detector has overlapping candidate events over time; deduplication is only by timestamp+side, not independent trade episodes.
- Candle OHLC does not resolve intrabar ordering, fillability or costs.
- No claims about real win rate, realized PnL or profitability.

## Project safety
No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, workflows, migrations, deployments or PR merges changed. PR #360 remains Draft/open/unmerged; PR #359 remains superseded. DXY export remains blocked and no DXY analysis was run.

## Next step
Keep both research tracks parallel: continue DXY source access only when a JavaScript-capable browser/network inspection is available; meanwhile evaluate GOLD event-family and temporal stability on the same frozen archive without retuning thresholds or touching live signal paths.
