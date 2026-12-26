# GOLD SCALPER — first multi-asset opportunity screen

Date: 2026-12-27
Branch: `research/gold-multiasset-opportunity-screen-20261227`
Base: `research/gold-early-precursor-audit-20261226`
Status: isolated research prototype; no production integration.

## Why this step

The existing GOLD detector is useful as a broad movement-discovery prototype, but it has not demonstrated executable profitability. Before adding crypto signals to the Mini App, run the exact same frozen detector over a small, predeclared BingX USDT-M universe and compare it with GOLD under one common event definition.

## Fixed first-pass universe

- GOLD control: `NCCOGOLD2USD-USDT`
- Crypto controls: `BTC-USDT`, `ETH-USDT`
- Candidate instruments: `SOL-USDT`, `XRP-USDT`, `DOGE-USDT`, `SUI-USDT`, `AVAX-USDT`

The downloader checks each exact symbol against the current public contract list. It does not silently substitute a different instrument. The first screen requests 30 days of closed M1 LAST_PRICE candles only.

## Implementation

- `research/multiasset-opportunity-screen.mjs`: sequential, rate-limited public downloader and offline replay. It reuses `gold-m1-movement-events-v2` without changing thresholds; validates candles; deduplicates timestamps; splits at every M1 gap; reports LONG and SHORT independently; computes the same 10 bps / 5 minute episode coverage and candidate MFE/MAE diagnostics.
- `research/test-multiasset-opportunity-screen.mjs`: synthetic regression tests for candle validation, gap segmentation, event detection, output shape and the fixed universe.
- `.github/workflows/gold-multiasset-opportunity-screen.yml`: explicit manual research workflow. The download job is gated by a false-by-default boolean. It has no Pages publish, Worker deploy, D1 access, Telegram, Paper Engine or order step.
- Existing GOLD collector validation also syntax-checks and runs the new synthetic tests.

## Interpretation rules

This first pass is a market-activity screen, not a strategy promotion test. A 10 bps move is a shared diagnostic threshold, not a shared profit target or net-cost hurdle. Historical Bid/Ask, spread, depth, funding, slippage and fills are not reconstructed from LAST_PRICE candles. Candidate MFE/MAE is not PnL. The 30-day sample is not sufficient for an independent profitability claim.

No symbol-specific threshold tuning is allowed in this pass. If a candidate appears promising, the next stage is a longer chronological replay with explicit fees/cost sensitivity and a separate point-in-time execution-data gate. Do not rank coins by volatility alone.

## Why no runtime changes yet

The GOLD Worker currently hardcodes one contract and collects one market snapshot per minute. Its D1 schema, forecast path, Telegram outbox and execution freshness checks are GOLD-specific. Extending those production-facing components to several contracts would require a separately reviewed schema and quota design. Therefore this first multi-asset screen is offline and artifact-only; it does not increase the weak FadeHost bot's memory use.

## Safety

No `main.py`, `main`, FadeHost runtime, production DB, Strategy A/B, Worker deployment, D1 migration/write, Pages publication, Telegram settings/messages, Paper Engine activation, secrets, or real orders were changed.


## Validation checkpoint
- The same code head `4c7e63f1bc94d614f064eae23afe101104ded8ab` passed GOLD collector validation #52019026038 and Mini App read-only API validation #52019026193 on the initial stacked research branch.
- The implementation has been reconstructed directly on `research/telegram-mini-app` (which already contains the frozen v2 detector from merged PR #342), removing dependency on the still-draft precursor audit PR. The UTC daily range statistic now includes only days with at least 1,430 of 1,440 minute bars.
- PR #346 is open as Draft. Exact-head CI for the clean branch is pending; do not carry over the prior stacked-branch CI status as though it validated this clean-branch commit.
- Mini App prototype/browser validation on the previous head was still installing Chromium/WebKit at the last poll; its result is not required for this research-only code path.
- No historical download was started. No market data artifact is yet available from this new screen.
- The script newline serialization was corrected and workflow actions pinned to immutable commit SHAs.
