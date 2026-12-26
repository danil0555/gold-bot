import assert from 'node:assert/strict';
import { computeTradeFlowFeatures } from './research/trade-flow-features.mjs';

const trades = [
  { tradeId:'1', eventTime:1000, price:100, quantity:2, buyerIsMaker:false },
  { tradeId:'2', eventTime:1100, price:100.1, quantity:1, buyerIsMaker:false },
  { tradeId:'3', eventTime:1200, price:100.2, quantity:3, buyerIsMaker:true },
  { tradeId:'3', eventTime:1200, price:100.2, quantity:3, buyerIsMaker:true },
  { tradeId:'4', eventTime:1600, price:100.3, quantity:4, buyerIsMaker:true },
  { tradeId:'5', eventTime:2100, price:100.4, quantity:9, buyerIsMaker:false }
];
const x = computeTradeFlowFeatures(trades, 2000, 1100);
assert.equal(x.tradeCount, 4);
assert.equal(x.buyAggressorQty, 3);
assert.equal(x.sellAggressorQty, 7);
assert.equal(x.signedAggressorDelta, -4);
assert.equal(x.aggressorImbalance, -0.4);
assert.equal(x.duplicateTradeIds, 1);
assert.equal(x.firstPrice, 100);
assert.equal(x.lastPrice, 100.3);
assert.ok(Math.abs(x.priceChangeBps - 30) < 1e-9);
assert.equal(x.eventTimeSpanMs, 600);
assert.equal(computeTradeFlowFeatures(trades, 2000, 1000).tradeCount, 3, 'window excludes its start boundary');
assert.equal(computeTradeFlowFeatures(trades, 2000, 1100).tradeCount, 4, 'future trades are excluded');
assert.throws(() => computeTradeFlowFeatures([{ ...trades[0], price: NaN }], 2000, 1000), /invalid_normalized_trade/);
const outOfOrder = [trades[1], trades[0]];
assert.equal(computeTradeFlowFeatures(outOfOrder, 1200, 1000).outOfOrderCount, 1);
assert.equal(computeTradeFlowFeatures([], 2000, 1000).aggressorImbalance, null);
console.log('trade-flow-features: all tests passed');
