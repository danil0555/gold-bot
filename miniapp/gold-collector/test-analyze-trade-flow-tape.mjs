import assert from "node:assert/strict";
import { analyzeTradeFlowTape } from "./research/analyze-trade-flow-tape.mjs";

const start = 1_800_000_000_000;
const trades = [];
for (let i = 0; i < 180; i++) {
  trades.push({
    tradeId: "t-" + i,
    eventTime: start + i * 10_000,
    price: 100 + i * 0.001,
    quantity: 1 + (i % 3) * 0.1,
    buyerIsMaker: i % 4 === 0
  });
}
trades.push({ ...trades[0] });
const result = analyzeTradeFlowTape(trades);
assert.equal(result.rawTrades, 181);
assert.equal(result.uniqueTrades, 180);
assert.equal(result.duplicateTradeIds, 1);
assert.equal(result.sampleCount, 80);
assert.equal(result.samples[0].featureCutoffAt, result.samples[0].anchorAt);
assert.ok(result.samples[0].flow["5m"].tradeCount >= 29);
assert.ok(result.samples[0].forward["1m"].long.mfeBps > 0);
assert.ok(result.samples[0].forward["5m"].long.mfeBps > 0);
assert.ok(result.samples[0].forward["5m"].long.maeBps >= 0);
assert.ok(result.samples[0].flow["5m"].aggressorImbalance !== null);
const reordered = [trades[1], trades[0], ...trades.slice(2, 180)];
const diagnostic = analyzeTradeFlowTape(reordered);
assert.equal(diagnostic.outOfOrderArrivalCount, 1);
assert.throws(() => analyzeTradeFlowTape([{ ...trades[0], price: NaN }]), /invalid_trade/);
console.log("analyze-trade-flow-tape: all tests passed");
