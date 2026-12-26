import assert from "node:assert/strict";
import { detectCountertrendTransitions, COUNTERTREND_TRANSITION_VERSION } from "./research/countertrend-transition-detector.mjs";

const start = 1_800_000_000_000;
const rows = Array.from({ length: 25 }, (_, i) => ({
  open_time: start + i * 60_000, open: 100, high: 100.02, low: 99.98, close: 100, volume: 100
}));
// A prior five-minute decline, followed by a modest bullish reclaim candle.
for (let i = 20; i < 25; i++) {
  const close = 100 - (i - 19) * 0.012;
  rows[i] = { ...rows[i], open: close + 0.004, high: close + 0.008, low: close - 0.008, close };
}
const reversal = { open_time: start + 25 * 60_000, open: 99.946, high: 99.970, low: 99.944, close: 99.968, volume: 110 };
const events = detectCountertrendTransitions([...rows, reversal]);
assert.ok(events.some(e => e.family === "COUNTERTREND_TRANSITION" && e.side === "LONG"));
assert.equal(events[0].detectorVersion, COUNTERTREND_TRANSITION_VERSION);
assert.equal(events[0].detectedAt, reversal.open_time + 60_000);

// Appending future candles cannot change the prior candidate.
const extended = [...rows, reversal, ...Array.from({ length: 5 }, (_, i) => ({
  open_time: reversal.open_time + (i + 1) * 60_000,
  open: 99.98 + i * 0.02, high: 100.15, low: 99.97, close: 100.12, volume: 120
}))];
assert.deepEqual(
  detectCountertrendTransitions(extended).filter(e => e.barOpenTime <= reversal.open_time),
  events
);
assert.throws(() => detectCountertrendTransitions([...rows, { ...reversal, open_time: reversal.open_time + 120_000 }]), /gapped_or_unsorted/);
assert.throws(() => detectCountertrendTransitions(rows, { minimumCloseLocation: 1 }), /invalid_config/);
console.log("countertrend-transition-detector: all tests passed");
