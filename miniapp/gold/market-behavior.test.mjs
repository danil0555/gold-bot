import assert from "node:assert/strict";
import { calculateBookPressure, detectLiquiditySweep } from "./market-behavior.mjs";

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
