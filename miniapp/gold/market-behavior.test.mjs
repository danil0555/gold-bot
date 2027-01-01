import assert from "node:assert/strict";
import { calculateBookPressure, calculateTradeFlow, detectLiquiditySweep } from "./market-behavior.mjs";

const now = Date.UTC(2027, 0, 2, 12, 0, 0);
const depth = {
  observed_at: new Date(now).toISOString(),
  bids: Array.from({ length: 20 }, (_, i) => [100 - i * 0.1, 10]),
  asks: Array.from({ length: 20 }, (_, i) => [100.2 + i * 0.1, 5])
};
const pressure = calculateBookPressure(depth, { now });
assert.equal(pressure.available, true);
assert.ok(pressure.imbalance5 > 0, "bid-side notional dominance must be positive");
assert.ok(pressure.imbalance20 > 0);
assert.ok(Number.isFinite(pressure.micropriceOffsetBps));
assert.equal(calculateBookPressure(depth, { now: now + 20_000 }).available, false,
  "stale depth must fail closed");
assert.equal(calculateBookPressure({ ...depth, bids: depth.bids.slice(0, 5), asks: depth.asks.slice(0, 5) }, { now }).available, false,
  "top-20 metrics must not be reported from only five levels");
assert.equal(calculateBookPressure({ ...depth, bids: [...depth.bids].reverse() }, { now }).available, false,
  "unsorted depth must fail closed");

const minute = 60_000;
const start = now - 21 * minute;
const flat = Array.from({ length: 21 }, (_, i) => ({
  time: start + i * minute, open: 100, high: 100.5, low: 99.5, close: 100
}));
flat[20] = { time: start + 20 * minute, open: 100, high: 101.5, low: 99.8, close: 100.2 };
const upper = detectLiquiditySweep(flat, { now, lookback: 20 });
assert.equal(upper.available, true);
assert.equal(upper.candidates.length, 1);
assert.equal(upper.candidates[0].type, "UPPER_SWEEP_RECLAIM_CANDIDATE");
assert.equal(upper.candidates[0].side, "SHORT");
assert.ok(upper.candidates[0].overshootAtr > 0);

const lowerBars = flat.map(row => ({ ...row }));
lowerBars[20] = { time: start + 20 * minute, open: 100, high: 100.2, low: 98.5, close: 99.8 };
const lower = detectLiquiditySweep(lowerBars, { now, lookback: 20 });
assert.equal(lower.candidates[0].type, "LOWER_SWEEP_RECLAIM_CANDIDATE");
assert.equal(lower.candidates[0].side, "LONG");

const gap = flat.map(row => ({ ...row }));
gap[10].time += minute;
assert.equal(detectLiquiditySweep(gap, { now, lookback: 20 }).reason, "GAPPED_HISTORY");

console.log("Read-only market behavior tests passed: book pressure, stale-data gate, upper/lower sweep candidates and gap rejection.");

const tape = {
  latest_trade_at: now,
  items: [
    { id: "t1", time: now - 2_000, quote_qty: 120, aggressor_side: "BUY" },
    { id: "t2", time: now - 1_000, quote_qty: 80, aggressor_side: "SELL" },
    { id: "t3", time: now, quote_qty: 100, aggressor_side: "BUY" }
  ]
};
const flow = calculateTradeFlow(tape, { now });
assert.equal(flow.available, true);
assert.equal(flow.sampleSize, 3);
assert.equal(flow.buyNotional, 220);
assert.equal(flow.sellNotional, 80);
assert.equal(flow.cvd, 140);
assert.equal(flow.deltaRatio, 0.4666666666666667);
assert.equal(calculateTradeFlow(tape, { now: now + 40_000 }).available, false,
  "stale trade tape must fail closed");
const duplicateTape = { ...tape, items: [...tape.items, tape.items[0]] };
assert.equal(calculateTradeFlow(duplicateTape, { now }).reason, "INVALID_OR_DUPLICATE_TRADE");
