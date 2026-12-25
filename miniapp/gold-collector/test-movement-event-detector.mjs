import assert from "node:assert/strict";
import { detectMovementCandidates, MOVEMENT_DETECTOR_VERSION } from "./research/movement-event-detector.mjs";

const base = Array.from({ length: 25 }, (_, index) => ({
  open_time: 1_800_000_000_000 + index * 60_000,
  open: 100, high: 100.12, low: 99.88, close: 100.02, volume: 100
}));
const impulse = [...base, {
  open_time: base.at(-1).open_time + 60_000,
  open: 100.02, high: 102.2, low: 99.98, close: 102.1, volume: 260
}];
const impulseEvents = detectMovementCandidates(impulse);
assert.ok(impulseEvents.some(event => event.family === "IMPULSE_EXPANSION" && event.side === "LONG"));
assert.ok(impulseEvents.some(event => event.family === "RANGE_BREAKOUT" && event.side === "LONG"));
assert.equal(impulseEvents[0].detectorVersion, MOVEMENT_DETECTOR_VERSION);
assert.equal(impulseEvents[0].detectedAt, impulse.at(-1).open_time + 60_000);

const failedBreakout = [...base, {
  open_time: base.at(-1).open_time + 60_000,
  open: 100.05, high: 101.4, low: 100.0, close: 100.1, volume: 0
}];
const rejectionEvents = detectMovementCandidates(failedBreakout);
assert.ok(rejectionEvents.some(event => event.family === "FAILED_BREAKOUT_REVERSAL" && event.side === "SHORT"));
assert.ok(rejectionEvents.every(event => event.volumeRatio === null || Number.isFinite(event.volumeRatio)));
assert.ok(rejectionEvents.every(event => event.volumeEvidence === "UNAVAILABLE" || event.volumeEvidence === "OBSERVED_DIAGNOSTIC_ONLY"));


const compressed = Array.from({ length: 40 }, (_, index) => {
  if (index < 35) return {
    open_time: 1_800_000_000_000 + index * 60_000,
    open: 100, high: 100.4, low: 99.6, close: 100, volume: 100
  };
  const step = index - 34;
  const close = 100.18 + step * 0.035;
  return {
    open_time: 1_800_000_000_000 + index * 60_000,
    open: close - 0.015, high: close + 0.025, low: close - 0.025,
    close, volume: 80
  };
});
const preBreakout = detectMovementCandidates(compressed);
assert.ok(preBreakout.some(event =>
  event.family === "PRE_BREAKOUT_COMPRESSION" && event.side === "LONG" &&
  event.compressionRatio <= 0.65 && event.boundaryDistanceRatio <= 0.20
), "compressed price pressing toward the upper range should create a LONG watch candidate");
assert.ok(!preBreakout.some(event =>
  event.family === "PRE_BREAKOUT_COMPRESSION" && event.side === "SHORT"
));

const future = [...impulse, ...Array.from({ length: 3 }, (_, index) => ({
  open_time: impulse.at(-1).open_time + (index + 1) * 60_000,
  open: 102.1, high: 102.2, low: 101.9, close: 102.0, volume: 90
}))];
const priorEvents = detectMovementCandidates(impulse);
const withFutureEvents = detectMovementCandidates(future).filter(event => event.barOpenTime <= impulse.at(-1).open_time);
assert.deepEqual(withFutureEvents, priorEvents, "future candles must not alter prior event decisions");

assert.throws(() => detectMovementCandidates([...base, { ...impulse.at(-1), open_time: impulse.at(-1).open_time + 120_000 }]),
  /gapped_or_unsorted/);
assert.throws(() => detectMovementCandidates([...base, { ...impulse.at(-1), high: 99 }]),
  /invalid_m1_candle/);
assert.deepEqual(detectMovementCandidates(base.slice(0, 10)), [], "insufficient history returns no candidates");
console.log("movement-event-detector: all tests passed");
