# GOLD SCALPER — funding timestamp clock-skew correction and depth-history gap

Date: 2026-12-26
Branch: research/telegram-mini-app

## Funding timestamp CI issue

- Collector Validation #51820044635 exposed a timing edge in the funding freshness calculation: a funding update timestamp mapped into local clock domain could appear fractionally (sub-millisecond) in the future due to exchange/local clock offset and timestamp quantization.
- Corrected the check to allow only a bounded negative age no larger than the measured server-time RTT (with a 250 ms minimum quantization allowance), and clamp accepted age to zero. A timestamp materially ahead of the measured clock window still fails closed.
- Added a regression test with a funding timestamp 5 seconds ahead; it must return FUNDING_DATA_STALE.
- Collector Validation #51820219433 passed on exact code head e3317e2ee7aab91e9b55e4fd432a56ad57741490.
- Mini App Validation #51820219410 remained in browser dependency installation at latest checkpoint; Mini App Validation #51820310683 for the subsequent documentation-only head also remained in progress. Do not claim either browser run passed yet.

## Historical depth evidence gap

- Existing persisted gold_quotes rows store only best Bid/Ask and top-level quantities, not the underlying depth levels.
- Therefore historical exit-side VWAP/slippage cannot be calibrated from current D1 history.
- Added design-only proposal miniapp/gold-collector/DEPTH_HISTORY_PROPOSAL.md for one validated top-20 depth snapshot per collector cycle, exact exchange/capture timestamps, run lineage, storage estimate, replay safeguards and acceptance tests.
- No migration file was created under migrations/, no Worker code/Cron changed, no D1 write, no new BingX requests and no deployment.

## Safety

No Worker deployment, Pages production publication, D1 migration, Telegram subscription change/test send, secret change, FadeHost/main edit, Paper Engine activation, real orders or PR merge. Manual entry remains NO_ENTRY until exit-side slippage and full round-trip costs are evidence-based.
