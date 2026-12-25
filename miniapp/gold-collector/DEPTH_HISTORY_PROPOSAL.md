# GOLD SCALPER — append-only order-book depth history proposal

Status: implemented and deployed to the isolated research Collector on 2026-12-26. Migration 0007 was applied and verified; Worker deploy workflow #51821031001 succeeded. The implemented schema is `migrations/0007_order_book_depth_history.sql`.
Date: 2026-12-26
Contract: `NCCOGOLD2USD-USDT`

## Why this is needed

The current D1 `gold_quotes` table stores top-of-book Bid/Ask and top-level quantities. It does not store the levels behind the best price. The manual-entry check can estimate entry VWAP from a live depth response, but there is no historical depth series from which to calibrate exit-side slippage at TP/SL.

Top-of-book snapshots cannot reconstruct:
- quantity available behind the best price;
- VWAP for a given notional;
- depth depletion / replenishment;
- spread and depth changes between forecast and exit;
- a defensible stress distribution for market impact.

Do not infer depth or future exit fills from candles or top-of-book quantities.

## Proposed capture

- One public depth request per collector cycle at the existing GOLD symbol, maximum 20 levels per side.
- Persist only after strict validation: exact symbol; non-empty bids/asks; positive finite prices/quantities; bids descending; asks ascending; no crossed book; exchange timestamp present; captured timestamp measured locally.
- Keep exchange event time and local capture time separately. Record request/response timing if available.
- Use the existing collection `run_id` and collector version for traceability.
- Store the raw validated top-20 arrays unchanged as JSON, plus a content hash. Never backfill old depth from current book state.
- If the depth endpoint is rate-limited or invalid, record a failed capture status in the collection run; do not synthesize a snapshot.

## Implemented table schema

The authoritative schema is the applied migration `migrations/0007_order_book_depth_history.sql`; the SQL sketch below is retained as a design reference, not as the deployed source of truth.

```sql
CREATE TABLE IF NOT EXISTS gold_depth_snapshots (
  snapshot_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES collection_runs(run_id),
  symbol TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  exchange_time INTEGER NOT NULL,
  captured_at INTEGER NOT NULL,
  request_started_at INTEGER NOT NULL,
  response_received_at INTEGER NOT NULL,
  level_count INTEGER NOT NULL CHECK (level_count BETWEEN 1 AND 20),
  bids_json TEXT NOT NULL CHECK (json_valid(bids_json)),
  asks_json TEXT NOT NULL CHECK (json_valid(asks_json)),
  payload_sha256 TEXT NOT NULL,
  collector_version TEXT NOT NULL,
  CHECK (response_received_at >= request_started_at),
  CHECK (captured_at = response_received_at)
);
CREATE INDEX IF NOT EXISTS idx_gold_depth_symbol_event
  ON gold_depth_snapshots(symbol, exchange_time DESC);
CREATE INDEX IF NOT EXISTS idx_gold_depth_capture_time
  ON gold_depth_snapshots(captured_at DESC);
```

The implementation stores one JSON row per snapshot, minimizing row count; normalized per-level rows were not introduced.

## Cadence and storage estimate

At one capture per minute:
- 1,440 snapshots/day;
- 43,200 snapshots/30 days;
- 129,600 snapshots/90 days.

Actual bytes depend on BingX depth payload size and should be measured from a sample before choosing retention. Start with top 20 levels; do not poll faster than once per collector cycle. Any retention/deletion policy must be explicit and separately reviewed.

## How this enables execution-cost research

For each historical forecast, join only depth snapshots captured at or after the decision boundary and before the outcome horizon. Never use a snapshot captured after the hypothetical entry time to price the entry.

For exit-side sensitivity:
1. Define the position quantity in base-asset depth units using the exact historical contract size as-of entry.
2. Walk bids for LONG exits and asks for SHORT exits.
3. Compute VWAP and visible-book slippage for TP and SL scenarios.
4. Report insufficient depth as unavailable / reject, not as zero slippage.
5. Because a future exit book is unknown at entry, test conservative empirical quantiles from prior, strictly earlier observations, segmented by spread, volatility and notional.
6. Apply walk-forward splits. Stress assumptions must be estimated only from the training window; holdout results remain untouched.
7. Add fees using a verified account fee schedule where available. Public contract fee rates remain labelled as public reference rates.
8. Treat funding separately using actual funding history and position hold-time assumptions.

This does not prove execution: visible depth can disappear, queue position is unknown, and a market order may move the book. Results are execution-cost estimates, not guaranteed fills.

## Acceptance tests before rollout

- Reject stale/future timestamps and event/capture clock skew outside measured bounds.
- Reject wrong symbol, crossed book, unsorted levels, duplicates, zero/negative/non-finite values and empty sides.
- Ensure request and response timestamps are monotonic.
- Ensure duplicate snapshots are idempotent and do not overwrite a different payload.
- Verify quantity units match BingX depth units; do not multiply base-asset depth quantities by contract size.
- Verify historical joins are point-in-time safe and exclude post-decision snapshots.
- Verify no backfill or synthetic depth is created.
- Verify endpoint-specific cooldown handling and collector success/error accounting.
- Export snapshots through a read-only query and preserve original JSON/hash.
- Run a storage and D1 write-volume estimate before enabling collection.

## Approval boundary

The approved implementation now exists on `research/telegram-mini-app`: migration 0007, collector-side capture and validation, read-only export, and a dedicated deployment gate. Migration #51820942565 and Worker deploy #51821031001 both succeeded. The first read-only export after deployment contained one depth snapshot; this is only proof that the pipeline has started, not a statistically useful history. No backfill was performed.

Exit-side slippage remains uncalibrated until enough forward-collected snapshots support a strictly point-in-time, walk-forward study. All notional-aware manual checks remain `НЕ ВХОДИТЬ`.


## Follow-up audit — 2026-12-26

The first export after deployment contained one snapshot only. A later export was not obtained during the follow-up audit, so the current accumulated sample size and capture continuity remain unverified. Do not claim calibrated slippage or sufficient sample until a new read-only export establishes counts, time span, freshness and gaps. See `chat_history/2026-12-26-gold-depth-followup-audit.md`.
