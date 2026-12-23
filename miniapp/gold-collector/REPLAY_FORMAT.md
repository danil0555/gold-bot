# GOLD SCALPER historical replay input format

The replay harness is an offline research tool. It reads a JSON fixture from standard input and writes a JSON report to standard output:

```sh
node miniapp/gold-collector/replay-paper-history.mjs < replay-fixture.json > replay-report.json
```

It does not call BingX, Cloudflare, D1, or any order endpoint.

## Required fixture

Top-level fields:

- `schemaVersion`: integer `1`.
- `symbol`: exactly `NCCOGOLD2USD-USDT`.
- `replayEnd`: inclusive end timestamp in Unix epoch milliseconds. No candle, quote, or contract metadata timestamp may be later.
- `contractSpecs`: as-of public contract metadata:
  - `contract_size`, `quantity_precision`, `price_precision`
  - `min_quantity`, `min_notional_usdt`, `taker_fee_rate`
  - `collected_at` (epoch milliseconds; must be no later than each forecast boundary).
- `candlesM1`: chronological, unique, minute-aligned OHLCV rows with `open_time`, `open`, `high`, `low`, `close`, `volume`. At least 55 rows are required; forecast generation itself rejects gaps.
- `candlesM5`: chronological, unique, five-minute-aligned OHLCV rows with the same fields. The complete supplied closed M5 sequence must be continuous and end at the forecast boundary.
- `quotes`: chronological Bid/Ask snapshots with `bid`, `ask`, `observed_at`, `collected_at` (epoch milliseconds). The replay rejects future snapshots, invalid spreads, duplicate/non-monotonic receipt timestamps and stale/clock-skewed quotes at execution points.

Input is bounded to 32 MiB, 12,000 M1 rows, 2,500 M5 rows and 12,000 quote rows. All timestamps are milliseconds, not seconds. Preserve the exchange-provided `observed_at` and the collector receipt timestamp `collected_at`; do not replace one with the other.

## Replay semantics

- Forecasts are generated only at five-minute boundaries supported by closed M1 and continuous M5 data.
- The first available post-boundary quote is the forecast decision-time snapshot. A separate later quote is required for entry; the forecast snapshot itself cannot fill the position.
- LONG entry uses Ask and exits use Bid; SHORT entry uses Bid and exits use Ask.
- Quantity is rounded down to the contract precision and the 10 USDT notional cap; contract minimums are enforced.
- The production post-entry M1 barrier resolver is reused. The candle containing an intra-minute entry is excluded; same-candle TP/SL ambiguity is SL-first.
- A single active or pending virtual trade blocks later forecasts from opening another position. Opposite forecasts are observation-only.
- Exits require a recorded quote after the trigger/timeout event. Missing exit evidence remains unresolved; it is not assigned an invented fill.
- Fees and the provisional one-tick-per-side slippage assumption are deducted. Reports include net P&L and net profit factor; if there are no net losing trades, net profit factor is null.

## Evidence limitations

A one-minute Bid/Ask snapshot is not a tick stream and cannot establish queue position, executable depth, intraminute spread path, latency, market impact, or exchange-confirmed fills. M1 OHLC barrier detection is a conservative label, not a reconstruction of the exact tick path. The one-tick-per-side slippage parameter is a provisional assumption and must be sensitivity-tested.

Do not interpret a successful deterministic fixture test as a historical performance result. Only replay reports produced from provenance-preserving real data can be used for research, and profitability claims require independent chronological out-of-sample validation.

## Cost sensitivity report

Every replay report includes a `costSensitivity` array with deterministic scenarios:
- `BASE`: configured taker fee and one tick of provisional slippage per side.
- `FEE_1_5X` and `FEE_2X`: higher taker-fee assumptions.
- `SLIPPAGE_2_TICKS` and `SLIPPAGE_3_TICKS`: larger per-side slippage assumptions.
- `STRESS_2X_FEE_3_TICKS`: combined conservative stress case.

Each scenario reports gross PnL, fees, slippage, total costs, net PnL and net profit factor. These are deterministic what-if calculations over the same recorded fills; they do not model changed fills, order-book depth, spread widening, market impact, or path-dependent entry/exit changes. They are sensitivity checks, not independent historical performance evidence or a claim that any scenario matches actual exchange execution.


## Offline data-quality diagnostics

Run a separate diagnostics pass over the same fixture:

```sh
node miniapp/gold-collector/replay-data-quality.mjs < replay-fixture.json > replay-data-quality.json
node miniapp/gold-collector/test-replay-data-quality.mjs
```

The report measures M1/M5 missing intervals, exchange-to-receipt timestamp lag, quote receipt spacing, spread in basis points and contract ticks, and provenance consistency. It does not repair, interpolate, or silently fill missing observations. A gap is reported with its adjacent timestamps; a missing provenance block remains UNVERIFIED/PARTIAL rather than being inferred from endpoint conventions.

Optional top-level `provenance` has one entry for each of `candlesM1`, `candlesM5`, `quotes`, and `contractSpecs`. Each entry must carry `source`, `endpoint`, `symbol`, `captured_at`, `collector_version`, and `capture_id`; candle entries must additionally declare `price_basis` as `LAST_PRICE` or `MARK_PRICE`. Mixed symbols, sources, endpoints, or candle price bases are reported as conflicts. A LAST_PRICE candle source is explicitly not mark-price liquidation evidence.

This diagnostic module is intentionally separate from replay eligibility and execution logic. It is not wired to the live collector, D1, Cloudflare Worker, or Mini App. A clean diagnostic report does not prove that the fixture is authentic; provenance fields must be populated from actual collection records, not typed in to make a report green.
