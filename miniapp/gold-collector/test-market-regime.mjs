import assert from "node:assert/strict";
import { classifyGoldMarketRegime, GOLD_REGIME_MODEL_VERSION } from "./market-regime.mjs";

const H1 = 60 * 60_000;
const M15 = 15 * 60_000;
const decisionAt = 1_899_997_200_000; // aligned to both H1 and M15 boundaries

function trendRows(step, count, increment) {
  return Array.from({ length: count }, (_, i) => {
    const close = 2500 + i * increment;
    return {
      open_time: decisionAt - (count - i) * step,
      open: close - increment * 0.2,
      high: close + 1,
      low: close - 1,
      close,
      volume: 100 + i
    };
  });
}

const candlesH1 = trendRows(H1, 220, 0.8);
const candlesM15 = trendRows(M15, 120, 0.2);
const input = { decisionAt, candlesH1, candlesM15 };
const up = classifyGoldMarketRegime(input);
assert.equal(up.regime, "TREND_UP");
assert.equal(up.eligible, true);
assert.equal(up.modelVersion, GOLD_REGIME_MODEL_VERSION);
assert.equal(up.reason, "H1_M15_TREND_ALIGNMENT");

// H1 and M15 direction disagreement remains ineligible but exposes the reason.
const conflict = classifyGoldMarketRegime({
  decisionAt, candlesH1, candlesM15: trendRows(M15, 120, -0.2)
});
assert.equal(conflict.reason, "TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME");
assert.equal(conflict.eligible, false);
assert.equal(conflict.diagnostics.h1, "UP");
assert.equal(conflict.diagnostics.m15, "DOWN");

// Future/forming candles cannot change an earlier decision.
const future = classifyGoldMarketRegime({
  ...input,
  candlesH1: [...candlesH1, { open_time: decisionAt, open: 1, high: 99999, low: 1, close: 99998, volume: 1e12 }],
  candlesM15: [...candlesM15, { open_time: decisionAt, open: 1, high: 99999, low: 1, close: 99998, volume: 1e12 }]
});
assert.deepEqual(future, up);

// A missing candle in the required closed tail must fail closed.
const gapped = candlesH1.filter((_, i) => i !== 150);
assert.equal(classifyGoldMarketRegime({ ...input, candlesH1: gapped }).reason,
  "H1_HISTORY_INCOMPLETE_OR_GAPPED");

// A long but stale contiguous tail must not be accepted as current H1/M15 context.
const longerH1 = trendRows(H1, 221, 0.8);
const longerM15 = trendRows(M15, 121, 0.2);
assert.equal(classifyGoldMarketRegime({
  decisionAt, candlesH1: longerH1.slice(0, -1), candlesM15: longerM15
}).reason, "H1_HISTORY_INCOMPLETE_OR_GAPPED");
assert.equal(classifyGoldMarketRegime({
  decisionAt, candlesH1: longerH1, candlesM15: longerM15.slice(0, -1)
}).reason, "M15_HISTORY_INCOMPLETE_OR_GAPPED");

// The decision boundary cannot consume the candle that closes at the boundary + one interval.
const incomplete = classifyGoldMarketRegime({
  ...input,
  decisionAt: decisionAt - 1
});
assert.equal(incomplete.regime, "UNCERTAIN");
assert.equal(incomplete.eligible, false);

// Invalid OHLC must not be silently accepted.
const malformed = candlesM15.map((row, i) => i === 100 ? { ...row, high: row.low - 1 } : row);
assert.equal(classifyGoldMarketRegime({ ...input, candlesM15: malformed }).reason,
  "M15_HISTORY_INCOMPLETE_OR_GAPPED");

// No M15 context means no regime guess.
assert.equal(classifyGoldMarketRegime({ decisionAt, candlesH1 }).reason,
  "M15_HISTORY_INCOMPLETE_OR_GAPPED");

console.log("GOLD market regime tests passed: H1/M15 alignment, closed-candle boundary, future-row invariance, gap and invalid-OHLC rejection.");
