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

const earlyMove = candles(1_800_000_000_000, 50);
for (let i = 20; i <= 24; i++) {
  const close = 100.01 + (i - 20) * 0.01125;
  earlyMove[i] = { ...earlyMove[i], open: close - 0.002, high: close + 0.005, low: close - 0.005, close };
}
earlyMove[25] = { ...earlyMove[25], open: 100.06, high: 100.08, low: 100.05, close: 100.07 };
earlyMove[26] = { ...earlyMove[26], open: 100.07, high: 100.22, low: 100.07, close: 100.18 };
const earlyReport = replayExtendedHistory({
  symbol: "NCCOGOLD2USD-USDT", candlePriceType: "LAST_PRICE", candles: earlyMove
});
assert.ok(earlyReport.coverage.long.detectedBeforeCrossing >= 1, "synthetic pre-breakout candidate should precede the 10bps crossing");
assert.ok((earlyReport.coverage.long.firstCandidateFamiliesOnEarly.PRE_BREAKOUT_COMPRESSION ?? 0) >= 1,
  "first-family attribution should identify the compression watch");
assert.ok((earlyReport.monthlyBreakdown[0].coverage.LONG.firstCandidateFamiliesOnEarly.PRE_BREAKOUT_COMPRESSION ?? 0) >= 1);
assert.ok((earlyReport.coverage.long.exclusiveFirstCandidateFamiliesOnEarly.PRE_BREAKOUT_COMPRESSION ?? 0) >= 1);
assert.ok((earlyReport.coverage.long.exclusiveFirstEarlyLeadTimeByFamily.PRE_BREAKOUT_COMPRESSION?.n ?? 0) >= 1,
  "exclusive first-family lead-time distribution should be emitted");
console.log("synthetic lead-time:", JSON.stringify(earlyReport.coverage.long.exclusiveFirstEarlyLeadTimeByFamily.PRE_BREAKOUT_COMPRESSION));
assert.ok(earlyReport.coverage.long.exclusiveFirstEarlyLeadTimeByFamily.PRE_BREAKOUT_COMPRESSION.minMinutes >= 1);
assert.ok((earlyReport.monthlyBreakdown[0].coverage.LONG.exclusiveFirstEarlyLeadTimeByFamily.PRE_BREAKOUT_COMPRESSION?.n ?? 0) >= 1);
assert.throws(() => replayExtendedHistory({ candles: [...a, { ...a[0] }] }), /duplicate_or_unsorted/);
console.log("replay-extended-m1-opportunity: all tests passed");
