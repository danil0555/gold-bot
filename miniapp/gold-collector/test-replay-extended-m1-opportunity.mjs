import assert from "node:assert/strict";
import { replayExtendedHistory } from "./research/replay-extended-m1-opportunity.mjs";

function candles(start, count) {
  return Array.from({ length: count }, (_, i) => ({
    openTime: start + i * 60_000,
    open: 100, high: 100.1, low: 99.9, close: 100, volume: 1
  }));
}
const a = candles(1_800_000_000_000, 50);
const b = candles(1_800_000_000_000 + 60_000 * 60, 50);
const report = replayExtendedHistory({
  symbol: "NCCOGOLD2USD-USDT", candlePriceType: "LAST_PRICE",
  candles: [...a, ...b], gapCount: 1, pages: 2, emptyPages: 0, invalidCount: 0
});
assert.equal(report.source.candles, 100);
assert.equal(report.segmentation.allSegments, 2);
assert.equal(report.segmentation.usableSegments, 2);
assert.equal(report.source.gapCount, 1);
assert.equal(report.coverage.long.episodes, 0);
assert.equal(report.coverage.short.episodes, 0);
assert.equal(report.detector.rawEvents, 0);
assert.equal(report.monthlyBreakdown.length, 1);
assert.equal(report.monthlyBreakdown[0].observedBars, 100);
assert.equal(report.monthlyBreakdown[0].coverage.LONG.episodes, 0);
assert.equal(report.monthlyBreakdown[0].coverage.LONG.lowN, true);
assert.equal(report.preBreakoutCompression.LONG.detectedCandidates, 0);
assert.equal(report.preBreakoutCompression.SHORT.detectedCandidates, 0);
assert.throws(() => replayExtendedHistory({ candles: [...a, { ...a[0] }] }), /duplicate_or_unsorted/);
console.log("replay-extended-m1-opportunity: all tests passed");
