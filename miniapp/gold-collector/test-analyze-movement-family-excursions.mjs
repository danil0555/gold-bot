import assert from "node:assert/strict";
import { analyzeMovementFamilyExcursions } from "./research/analyze-movement-family-excursions.mjs";

function candles(start, count) {
  return Array.from({ length: count }, (_, i) => ({
    openTime: start + i * 60_000, open: 100, high: 100.1, low: 99.9, close: 100, volume: 1
  }));
}
const rows = candles(1_800_000_000_000, 50);
rows[21] = { ...rows[21], open: 100, high: 100.6, low: 100, close: 100.5 };
for (let i = 22; i <= 26; i++) {
  rows[i] = { ...rows[i], open: 100.5, high: 100.7, low: 100.4, close: 100.6 };
}
const report = analyzeMovementFamilyExcursions({
  symbol: "NCCOGOLD2USD-USDT", candlePriceType: "LAST_PRICE", candles: rows
});
assert.ok(report.rawDetectorEvents >= 2);
assert.equal(report.byFamily.IMPULSE_EXPANSION.candidates, 1);
assert.equal(report.byFamily.RANGE_BREAKOUT.candidates, 1);
assert.equal(report.byFamily.IMPULSE_EXPANSION.reached10BpsMfe, 1);
assert.equal(report.byFamily.IMPULSE_EXPANSION.reached5BpsMae, 1);
assert.equal(report.byFamilySide.IMPULSE_EXPANSION.LONG.candidates, 1);
assert.equal(report.byFamilyVolumeRatio.IMPULSE_EXPANSION.LONG["1_TO_2"].candidates, 1);
assert.equal(report.byFamilyVolumeRatioChronology.IMPULSE_EXPANSION.FIRST70["1_TO_2"].candidates, 1);
assert.equal(report.byFamilyVolumeRatioChronology.IMPULSE_EXPANSION.LAST30["1_TO_2"].candidates, 0);
assert.equal(report.byFamilySide.IMPULSE_EXPANSION.SHORT.candidates, 0);
assert.throws(() => analyzeMovementFamilyExcursions({ candles: rows.slice(0, 20) }), /requires_30/);
assert.throws(() => analyzeMovementFamilyExcursions({ candles: [...rows, rows[0]] }), /duplicate_or_unsorted/);
console.log("movement-family-excursions: all tests passed");
