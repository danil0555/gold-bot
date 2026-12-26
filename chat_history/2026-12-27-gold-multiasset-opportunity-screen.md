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
- Code head `4c7e63f1bc94d614f064eae23afe101104ded8ab` includes the volatility-profile metrics and their synthetic assertions.
- GOLD collector validation run #52019026038 passed the complete source/test/migration/safety suite, including the new multi-asset screen test.
- Mini App read-only API validation run #52019026193 passed.
- A separate Worker test run #52019026193? (see check run details) also passed the source syntax/read-only tests.
- Mini App prototype/browser validation run #52019026085 was still installing Chromium/WebKit at the last poll; do not claim that suite complete until the run is terminal.
- No historical download was started. No market data artifact is yet available from this new screen.
- The script newline serialization was corrected and workflow actions pinned to immutable commit SHAs before the latest successful collector validation.
