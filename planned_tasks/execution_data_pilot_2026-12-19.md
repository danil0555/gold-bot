# BingX execution-data pilot — 2026-12-19

## Source run
- GitHub Actions: https://github.com/danil0555/gold-bot/actions/runs/50504453194
- Branch: `research/execution-data-collector`
- Commit: `f4e2f8038d98453243dcf35df758aa0db1499b9c`
- Artifact: `bingx-execution-data-pilot-7d` (ID 17315954075; SHA-256 `59398230718b9e66e70c3aa99b9e72c35f85149dfab516aa32e0c09962573e5b`)
- Status: workflow, collection job, and artifact upload all succeeded.
- Window: 2026-12-12 15:24 UTC through 2026-12-19 15:23 UTC, minute bars.

## Verified data quality
- BTC-USDT: 10,080 contract OHLC 1m bars and 10,080 mark OHLC 1m bars; 100% coverage; 0 missing minute timestamps; 0 duplicates; 0 invalid OHLC.
- ETH-USDT: same counts and checks.
- Contract and mark datasets have identical symbol/timestamp keys (20,160 matched symbol-minute pairs).
- Funding: 21 settled records per symbol (42 total), unique settlement times, exactly 8-hour spacing across the returned range. The last settlement in this sample is 2026-12-19 08:00 UTC; next settlement is outside the collection end boundary.
- CSV timestamps are Unix milliseconds. Artifact contains compressed contract, mark, funding CSVs and a manifest.

## Exploratory descriptive results (not a strategy test)
Close basis = (contract close / mark close - 1) * 10,000:
- BTC median -0.066 bps; p95 +0.569 bps; p99 +1.263 bps; observed min -10.699 / max +26.510 bps. Absolute close basis exceeded 5 bps in 0.069% of minutes.
- ETH median -0.138 bps; p95 +0.798 bps; p99 +1.766 bps; observed min -10.015 / max +7.755 bps. Absolute close basis exceeded 5 bps in 0.179% of minutes.
- These are synchronized OHLC close differences, not executable bid/ask spread or slippage. Extreme observations require inspection before treating as tradable costs.

Funding over the 21 returned settlements:
- BTC rates sum to +0.001242 (12.42 bps of notional paid by a continuously held long, before fees/price PnL); mean +0.00005914.
- ETH rates sum to +0.0010752 (10.752 bps); mean +0.0000512.
- A real position pays/receives only at settlements while open. Shorts receive when funding is positive. These seven-day sums are sample-specific, not forecasts.

## Limitations
- OHLC is not tick data or fill data. Contract OHLC is only a conservative fill proxy; spread, queue position, latency, market impact and partial fills are unobserved.
- Mark OHLC is appropriate for mark-triggered stop/liquidation checks, but 1m bars cannot reveal event ordering within a bar. If stop and target both touch, replay must assume adverse stop first.
- No account-specific fee schedule, margin tiers, liquidation rules or funding payment ledger are included.
- This seven-day BTC/ETH pilot validates collection mechanics and alignment only; it is not sufficient to validate strategy expectancy or generalize across market regimes.

## Next research steps
1. Add strict per-symbol contract and mark timestamp continuity checks to the collector manifest; currently contract missing count is recorded, but a full explicit contract gap sample/check should be added just as for mark bars.
2. Build an isolated research replay joining strategy entry/SL/TP timestamps with contract OHLC for conservative fills and mark OHLC for mark-triggered risk checks; apply funding only at settlement timestamps while position is open.
3. Model both entry and exit fee legs explicitly; leave actual account fee rates configurable and do not infer them from this pilot.
4. Keep spread/slippage as transparent scenarios until quote/depth replay exists. Do not equate contract-mark basis with executable spread.
5. Require longer multi-regime data and independent walk-forward validation before any strategy promotion.

Production remains unchanged. Real orders remain disabled.


## Follow-up audit — 2026-12-19

- Re-inspected the downloaded artifact from run #50504453194, not only its manifest.
- Confirmed 20,160 contract bars and 20,160 mark bars; BTC and ETH each have 10,080 of each, with exact matching symbol/minute keys in the delivered CSVs.
- Confirmed 42 funding rows total: 21 per symbol, unique settlements spaced 8 hours apart.
- Recomputed the seven-day descriptive basis and funding summaries recorded above from the compressed CSVs. These are descriptive data checks, not executable spread or strategy evidence.
- Found a manifest weakness: contract coverage was counted, but explicit missing/unexpected contract timestamp samples and exact mark-vs-contract timestamp-key mismatch counts were not emitted. Fixed this on the research branch; added a regression test with a deliberately missing contract minute.
- Latest collector pilot remains the verified baseline; the new coverage change has not yet been CI-validated. Do not treat it as passed until the next fast CI run completes.
- Next: verify the new collector regression test in CI; then build the isolated minute-level replay using contract OHLC for conservative fill proxy, mark OHLC for mark-triggered stop/liquidation checks, and funding settlement timestamps. Keep spread/slippage as scenario assumptions and do not infer liquidation tiers.
