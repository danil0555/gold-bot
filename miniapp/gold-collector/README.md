# GOLD shadow market-data collector

Research-only scheduled collector for the BingX public GOLD USDT-M contract.

## Stored data

- Closed 1m and 5m OHLCV candles.
- Top-of-book Bid/Ask price and size snapshots from the public `/openApi/swap/v2/quote/bookTicker` endpoint.
- Collection-run status and row counts.

The schedule is one minute. This improves quote sampling from the previous five-minute cadence, but **one quote per minute is not tick data** and cannot reconstruct spread changes or executable fills between samples. Do not treat this dataset as proof of realistic fills or profitability.

## Integrity rules

- Only UTC-aligned candles whose full interval has elapsed are accepted.
- At most the newest still-forming candle may be excluded from a response.
- A gap or additional invalid candle rejects that interval's collection; partial windows are not marked successful.
- Quotes must match the exact contract, have positive sizes, non-crossed Bid/Ask, and an exchange timestamp no older than 15 seconds.
- No private account endpoints, credentials, order placement, or production database writes.

## Current limitations

- This collector does not backfill historical candles.
- It stores only the top-of-book snapshot at collection time, not full depth or every quote update.
- The collector's D1 deployment is separate and still requires its own approved deployment path. These source changes do not deploy it.
