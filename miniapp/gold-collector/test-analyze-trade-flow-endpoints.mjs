import assert from "node:assert/strict";
import { analyzeEndpointReturnCaptures } from "./research/analyze-trade-flow-endpoints.mjs";

const base = 1_800_000_000_000;
const trades = [];
for (let i = 0; i <= 30; i++) trades.push({
  tradeId: "t-" + i, eventTime: base + i * 10_000,
  price: 100 + (i >= 11 ? 1 : 0), quantity: 1, buyerIsMaker: false
});
const flowSamples = [0, 1].map(i => ({
  anchorAt: base + (5 + i) * 10_000,
  lastPriceAtAnchor: 100,
  flow: {
    "1m": { aggressorImbalance: i === 0 ? 1 : -1 },
    "3m": { aggressorImbalance: i === 0 ? 1 : -1 },
    "5m": { aggressorImbalance: i === 0 ? 1 : -1 }
  }
}));
const capture = { id: "fixture", trades, flowSamples, anchorStepMs: 15_000 };
const result = analyzeEndpointReturnCaptures([capture]);
assert.equal(result.captureCount, 1);
assert.equal(result.perCapture[0].horizons["5m"].n, 2);
assert.equal(result.pooled["5m"].n, 2);
assert.equal(result.pooledNonOverlappingCount, 1);
assert.equal(result.pooled["5m"].zeroEndpointReturns, 0);
assert.throws(() => analyzeEndpointReturnCaptures([capture, capture]), /duplicate_capture_id/);
assert.throws(() => analyzeEndpointReturnCaptures([]), /captures_required/);
console.log("analyze-trade-flow-endpoints: all tests passed");
