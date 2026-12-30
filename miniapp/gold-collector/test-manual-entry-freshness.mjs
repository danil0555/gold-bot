import assert from "node:assert/strict";
import { validateManualEntry, validateManualEntryNetEdge, estimateDepthExecution, validateDepthSnapshot, validateManualEntrySnapshot, calculateManualOrderSizing } from "./manual-entry-freshness.mjs";

const now = 1_000_000;
const base = {
  createdAt: now - 1_000, expiresAt: now + 30_000,
  entryMin: 99, entryMax: 101, takeProfit: 104, stopLoss: 97,
  side: "LONG"
};
const quote = { bid: 100, ask: 100.2, observedAt: now - 100, receivedAt: now - 50 };
const valid = validateManualEntry(base, quote, now, { maxSpread: 0.5 });
assert.equal(valid.ok, true);
assert.equal(valid.executableEntry, 100.2, "LONG must enter at Ask");
assert.equal(valid.quoteAgeMs, 50);
assert.equal(validateManualEntry(base, { ...quote, observedAt: now + 5 },
  now, { maxSpread: 0.5 }).ok, true, "bounded exchange clock lead must be tolerated");

assert.equal(validateManualEntry({ ...base, side: "SHORT", takeProfit: 96, stopLoss: 103 },
  quote, now, { maxSpread: 0.5 }).executableEntry, 100, "SHORT must enter at Bid");
assert.equal(validateManualEntry(base, { ...quote, receivedAt: now - 2_001 },
  now, { maxSpread: 0.5 }).reason, "QUOTE_STALE");
assert.equal(validateManualEntry(base, { ...quote, observedAt: now - 2_500 },
  now, { maxSpread: 0.5 }).reason, "QUOTE_EVENT_STALE");
assert.equal(validateManualEntry(base, { ...quote, receivedAt: now + 1 },
  now, { maxSpread: 0.5 }).reason, "QUOTE_RECEIPT_FROM_FUTURE");
assert.equal(validateManualEntry(base, quote, base.expiresAt,
  { maxSpread: 0.5 }).reason, "FORECAST_EXPIRED");
assert.equal(validateManualEntry(base, { ...quote, ask: 101.1 },
  now, { maxSpread: 2 }).reason, "PRICE_OUTSIDE_ENTRY_ZONE");
assert.equal(validateManualEntry(base, { ...quote, ask: 100.8 },
  now, { maxSpread: 0.5 }).reason, "SPREAD_TOO_WIDE");
assert.equal(validateManualEntry(base, { ...quote, observedAt: now - 20_000 },
  now, { maxSpread: 0.5 }).reason, "EXCHANGE_CLOCK_SKEW");
assert.equal(validateManualEntry({ ...base, stopLoss: 100.2 },
  quote, now, { maxSpread: 0.5 }).reason, "INVALID_TP_SL_GEOMETRY");
assert.equal(validateManualEntry(base, quote, now, {}).reason, "INVALID_QUOTE");


const depthNow = now + 500;
const matchedDepth = {
  receivedAt: depthNow - 100,
  observedAt: depthNow - 200,
  bids: [[100, 2], [99, 3]],
  asks: [[101, 2], [102, 3]]
};
const matchedQuote = {
  receivedAt: depthNow - 50,
  observedAt: depthNow - 150,
  bid: 100,
  ask: 101
};
const snapshot = validateManualEntrySnapshot(base, matchedQuote, matchedDepth, depthNow, {
  quote: { maxSpread: 2 }
});
assert.equal(snapshot.ok, true);
assert.equal(snapshot.state, "ENTRY_SNAPSHOT_VALIDATED");
assert.equal(snapshot.executionScope, "FRESH_QUOTE_AND_DEPTH_VALIDATED");
assert.equal(validateManualEntrySnapshot(base, matchedQuote, {
  ...matchedDepth, observedAt: depthNow + 5
}, depthNow, { quote: { maxSpread: 2 } }).ok, true,
  "bounded depth clock lead must be tolerated");
assert.equal(validateManualEntrySnapshot(base, matchedQuote, {
  ...matchedDepth, asks: [[101.1, 2]]
}, depthNow, { quote: { maxSpread: 2 } }).reason, "DEPTH_QUOTE_MISMATCH");

const costs = {
  entryFeeRate: 0.0005, exitFeeRate: 0.0005,
  entrySlippagePerUnit: 0.02, targetExitSlippagePerUnit: 0.02,
  stopExitSlippagePerUnit: 0.03, fundingCostPerUnit: 0.01,
  fundingCoverage: "COMPLETE", capturedAt: now - 1_000,
  feeScheduleId: "fixture-fee-schedule", costModelVersion: "fixture-v1"
};
const net = validateManualEntryNetEdge(snapshot, base, costs, depthNow, {
  minNetRewardRiskRatio: 0.1
});
assert.equal(net.ok, true);
assert.equal(net.state, "NET_EDGE_PASSED");
assert.equal(validateManualEntryNetEdge({
  ...snapshot, rewardDistance: snapshot.rewardDistance + 1
}, base, costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason,
  "ENTRY_GEOMETRY_MISMATCH", "caller-supplied reward distance must match forecast geometry");
assert.equal(validateManualEntryNetEdge({
  ...snapshot, side: "SHORT"
}, base, costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason,
  "COST_INPUTS_INCOMPLETE", "quote side must match forecast side");
assert.equal(validateManualEntryNetEdge({
  ...snapshot, entryPrice: 102
}, base, costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason,
  "COST_INPUTS_INCOMPLETE", "VWAP entry must remain inside the approved band");
assert.equal(validateManualEntryNetEdge(snapshot, { ...base, expiresAt: depthNow },
  costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason,
  "COST_INPUTS_INCOMPLETE", "expired forecasts cannot pass net edge");
assert.equal(validateManualEntryNetEdge({
  ...snapshot, receivedAt: depthNow - 2_500
}, base, costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason,
  "COST_INPUTS_INCOMPLETE", "stale quote snapshots cannot pass net edge");
assert.equal(validateManualEntryNetEdge(snapshot, {
  ...base, expiresAt: base.expiresAt + 1_000
}, costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason,
  "COST_INPUTS_INCOMPLETE", "snapshot must remain bound to the exact forecast expiry");
assert.equal(validateManualEntryNetEdge(valid, base, costs, depthNow, { minNetRewardRiskRatio: 0.1 }).reason, "INVALID_NET_EDGE_INPUT");
assert.equal(validateManualEntryNetEdge(snapshot, base, costs, depthNow, { minNetRewardRiskRatio: 10 }).reason, "NET_EDGE_TOO_LOW");
assert.ok(net.netReward < snapshot.rewardDistance, "fees, slippage and funding must reduce net reward");
assert.ok(net.netRisk > snapshot.riskDistance, "round-trip costs must increase conservative stop risk");
assert.equal(validateManualEntryNetEdge(snapshot, base, {}, depthNow,
  { minNetRewardRiskRatio: 0.1 }).reason, "COST_INPUTS_INCOMPLETE");
assert.equal(validateManualEntryNetEdge(snapshot, base, {
  ...costs, capturedAt: now - 1_001
}, depthNow, { minNetRewardRiskRatio: 0.1, maxCostAgeMs: 1_000 }).reason, "COST_MODEL_STALE");
assert.equal(validateManualEntryNetEdge(snapshot, base, {
  ...costs, fundingCoverage: "NOT_APPLICABLE", fundingCostPerUnit: 0.01
}, depthNow, { minNetRewardRiskRatio: 0.1 }).reason, "COST_INPUTS_INCOMPLETE");
assert.equal(validateManualEntryNetEdge(snapshot, base, {
  ...costs, entryFeeRate: 0.02, exitFeeRate: 0.02
}, depthNow, { minNetRewardRiskRatio: 0.1 }).reason, "NET_REWARD_NON_POSITIVE");
assert.equal(validateManualEntryNetEdge(snapshot, base, costs, depthNow, {}).reason,
  "INVALID_NET_EDGE_INPUT");



const longDepth = estimateDepthExecution({
  receivedAt: depthNow - 100,
  asks: [[100, 2], [101, 3]],
  bids: [[99, 2], [98, 3]]
}, "LONG", 3, depthNow);
assert.equal(longDepth.ok, true);
assert.equal(longDepth.bestPrice, 100);
assert.equal(longDepth.worstFillPrice, 101);
assert.ok(Math.abs(longDepth.averagePrice - (301 / 3)) < 1e-10);
assert.ok(Math.abs(longDepth.slippagePerUnit - (1 / 3)) < 1e-10);

const shortDepth = estimateDepthExecution({
  receivedAt: depthNow - 100,
  asks: [[101, 2], [102, 3]],
  bids: [[100, 2], [99, 3]]
}, "SHORT", 3, depthNow);
assert.equal(shortDepth.ok, true);
assert.ok(Math.abs(shortDepth.averagePrice - (299 / 3)) < 1e-10);
assert.ok(Math.abs(shortDepth.slippagePerUnit - (1 / 3)) < 1e-10);

assert.equal(estimateDepthExecution({
  receivedAt: depthNow - 100, asks: [[100, 1]], bids: [[99, 1]]
}, "LONG", 2, depthNow).reason, "INSUFFICIENT_BOOK_DEPTH");
assert.equal(estimateDepthExecution({
  receivedAt: depthNow - 2_500, asks: [[100, 3]], bids: [[99, 3]]
}, "LONG", 1, depthNow).reason, "DEPTH_STALE");
assert.equal(estimateDepthExecution({
  receivedAt: depthNow - 100, asks: [[101, 1], [100, 2]], bids: [[99, 3]]
}, "LONG", 1, depthNow).reason, "DEPTH_UNSORTED");



assert.equal(validateDepthSnapshot(matchedDepth, matchedQuote, depthNow).ok, true);
assert.equal(validateDepthSnapshot({ ...matchedDepth, bids: [[99.99, 2]] }, matchedQuote, depthNow).reason, "DEPTH_QUOTE_MISMATCH");
assert.equal(validateDepthSnapshot({ ...matchedDepth, receivedAt: depthNow - 2_500 }, matchedQuote, depthNow).reason, "DEPTH_STALE");
assert.equal(validateDepthSnapshot({ ...matchedDepth, observedAt: depthNow - 2_500 }, matchedQuote, depthNow).reason, "DEPTH_EVENT_STALE");
assert.equal(validateDepthSnapshot({ ...matchedDepth, receivedAt: depthNow - 2_000, observedAt: depthNow - 2_000 }, { ...matchedQuote, receivedAt: depthNow - 100 }, depthNow).reason, "DEPTH_QUOTE_TIME_SKEW");



const sizing = calculateManualOrderSizing(10, 3645.82, 0.0001, 4, 0.0006, 2);
assert.equal(sizing.ok, true);
assert.ok(Math.abs(sizing.depthBaseAssetQuantity - sizing.orderQuantity * 0.0001) < 1e-12);
assert.ok(sizing.actualNotionalUsdt <= 10);
assert.ok(sizing.actualNotionalUsdt >= 2);
assert.equal(calculateManualOrderSizing(1, 3645.82, 0.0001, 4, 0.0006, 2).reason,
  "POSITION_BELOW_MIN_NOTIONAL");
assert.equal(calculateManualOrderSizing(10, 3645.82, 0.0001, 4, 100, 2).reason,
  "POSITION_BELOW_MIN_QUANTITY");
assert.equal(calculateManualOrderSizing(10, 3645.82, 0.0001, 14, 0.0006, 2).reason,
  "INVALID_ORDER_SIZING_INPUT");

console.log("Manual-entry freshness tests passed.");
