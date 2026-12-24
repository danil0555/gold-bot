import assert from "node:assert/strict";
import { replayShadowHistory, validateFundingEvents } from "./src/historical-replay.js";

const now = 9_000_000;
const m1 = [], m5 = [];
for (let i = 0; i < 22; i++) {
  const close = 1000 + i * 0.2;
  m1.push({
    symbol: "NCCOGOLD2USD-USDT", interval: "1m",
    open_time: now - 22 * 60_000 + i * 60_000,
    open: close - 0.1, high: close + 0.5, low: close - 0.5,
    close, volume: i === 21 ? 130 : 100, collected_at: now
  });
  m5.push({
    symbol: "NCCOGOLD2USD-USDT", interval: "5m",
    open_time: now - 22 * 300_000 + i * 300_000,
    open: close - 0.1, high: close + 0.5, low: close - 0.5,
    close, volume: 500, collected_at: now
  });
}
const last = m1.at(-1).close;
const firstQuote = {
  symbol: "NCCOGOLD2USD-USDT", observed_at: now,
  bid: last - 0.02, ask: last + 0.02,
  bid_qty: 10, ask_qty: 10, collected_at: now
};
const run1 = { run_id: "run-1", started_at: now - 1000, completed_at: now + 10, decision_at: now + 20,
  status: "success", candles_seen: 54, quotes_seen: 1, contract_specs_seen: 1, contract_specs_history_seen: 1, error: null };
const specs = {
  symbol: "NCCOGOLD2USD-USDT", collected_at: now - 1000,
  contract_size: 1, quantity_precision: 4, price_precision: 2,
  maker_fee_rate: 0.0002, taker_fee_rate: 0.0005,
  min_quantity: 0.0001, min_notional_usdt: 2
};
const first = replayShadowHistory({
  m1Candles: m1, m5Candles: m5,
  quotes: [firstQuote], contractSpecsHistory: [specs], collectionRuns: [run1]
});
assert.equal(first.counts.candidates, 1);
assert.equal(first.forecasts[0].status, "PENDING_ENTRY");
assert.equal(first.counts.openAtEnd, 1);
assert.equal(first.counts.pendingEntriesAtEnd, 1);
assert.equal(first.counts.openPositionsAtEnd, 0);
assert.equal(first.counts.unresolvedTradesAtEnd, 1);
assert.equal(first.performance.finalBalanceUsdt, 100);
assert.equal(first.performance.balanceBasis, "realized_closed_trades_only");
assert.equal(first.performance.unrealizedPnlAtWindowEndUsdt, null);
assert.ok(first.limitations.some(item => item.includes("right-censored")));
assert.equal(first.dataRange.firstDecisionAt, now + 20);
assert.equal(first.dataRange.lastDecisionAt, now + 20);
assert.throws(() => replayShadowHistory({
  m1Candles: m1, m5Candles: m5,
  quotes: [{ ...firstQuote, decision_at: now + 21 }],
  contractSpecsHistory: [specs], collectionRuns: [run1]
}), /replay quote decision timestamp does not match its collection run/);


// Late-persisted closed candles were not available at the earlier decision
// timestamp and must not enter indicator warm-up or candidate generation.
const lateM1 = m1.map((row, index) => index === m1.length - 1
  ? { ...row, collected_at: now + 21 } : row);
const lateM5 = m5.map((row, index) => index === m5.length - 1
  ? { ...row, collected_at: now + 1 } : row);
const noLookahead = replayShadowHistory({
  m1Candles: lateM1, m5Candles: lateM5,
  quotes: [firstQuote], contractSpecsHistory: [specs], collectionRuns: [run1]
});
assert.equal(noLookahead.counts.candidates, 0,
  "replay must not use candles collected after the decision timestamp");
assert.equal(noLookahead.counts.filledTrades, 0);

// A quote observed even one millisecond after its collection/decision time
// is not available yet and must be excluded rather than tolerated by a clock
// skew allowance.
const futureObserved = replayShadowHistory({
  m1Candles: m1, m5Candles: m5,
  quotes: [{ ...firstQuote, observed_at: now + 21 }],
  contractSpecsHistory: [specs], collectionRuns: [run1]
});
assert.equal(futureObserved.counts.candidates, 0);
assert.equal(futureObserved.counts.staleQuotes, 1);


const secondQuote = {
  ...firstQuote, observed_at: now + 59_000,
  collected_at: now + 60_000
};
const run2 = { run_id: "run-2", started_at: now + 59_990, completed_at: now + 60_010, decision_at: now + 60_020,
  status: "success", candles_seen: 54, quotes_seen: 1, contract_specs_seen: 0, contract_specs_history_seen: 0, error: null };
const run3 = { run_id: "run-3", started_at: now + 119_990, completed_at: now + 120_010, decision_at: now + 120_020,
  status: "success", candles_seen: 54, quotes_seen: 1, contract_specs_seen: 0, contract_specs_history_seen: 0, error: null };
const run4 = { run_id: "run-4", started_at: now + 179_990, completed_at: now + 180_010, decision_at: now + 180_020,
  status: "success", candles_seen: 54, quotes_seen: 1, contract_specs_seen: 0, contract_specs_history_seen: 0, error: null };
const provisional = replayShadowHistory({
  m1Candles: m1, m5Candles: m5,
  quotes: [firstQuote, secondQuote], contractSpecsHistory: [specs], collectionRuns: [run1, run2]
});
assert.equal(provisional.counts.filledTrades, 1);
assert.equal(provisional.trades[0].statusAtEnd, "OPEN");
assert.equal(provisional.counts.pendingEntriesAtEnd, 0);
assert.equal(provisional.counts.openPositionsAtEnd, 1);
assert.equal(provisional.counts.unresolvedTradesAtEnd, 1);
assert.equal(provisional.forecasts[0].status, "OPEN");

// Locked/crossed/zero-price and future-observed snapshots are not executable.
// They must not trigger a stop, target, or fill in the replay.
const thirdQuote = { ...secondQuote, observed_at: now + 119_000, collected_at: now + 120_000 };
const malformedQuotes = [
  { ...secondQuote, observed_at: now + 179_000, collected_at: now + 180_000,
    bid: 900, ask: 900 },
  { ...secondQuote, observed_at: now + 179_000, collected_at: now + 180_000,
    bid: 901, ask: 900 },
  { ...secondQuote, observed_at: now + 179_000, collected_at: now + 180_000,
    bid: 0, ask: 0 },
  { ...secondQuote, observed_at: now + 186_000, collected_at: now + 180_000,
    bid: 900, ask: 901 }
];
for (const malformed of malformedQuotes) {
  const guarded = replayShadowHistory({
    m1Candles: m1, m5Candles: m5,
    quotes: [firstQuote, secondQuote, thirdQuote, malformed],
    contractSpecsHistory: [specs], collectionRuns: [run1, run2, run3, run4]
  });
  assert.equal(guarded.counts.closedTrades, 0,
    "non-executable quote snapshots must not close an open paper trade");
  assert.equal(guarded.counts.staleQuotes, 1);
  assert.equal(guarded.trades[0].statusAtEnd, "OPEN");
}


// Failed collection still advances the engine clock and expires a pending entry.
const failedRun = { run_id: "run-error", started_at: now + 89_990, completed_at: now + 90_010,
  decision_at: now + 90_020, status: "error", candles_seen: 0, quotes_seen: 0,
  contract_specs_seen: 0, contract_specs_history_seen: 0, error: "fixture collection failure" };
const expiredOnFailure = replayShadowHistory({
  m1Candles: m1, m5Candles: m5, quotes: [firstQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1, failedRun]
});
assert.equal(expiredOnFailure.counts.notFilled, 1);
assert.equal(expiredOnFailure.counts.collectionErrors, 1);
assert.equal(expiredOnFailure.counts.unresolvedTradesAtEnd, 0);
assert.equal(expiredOnFailure.performance.finalBalanceUsdt, 100);

const entryCandidate = provisional.forecasts[0];
const ambiguousBar = {
  ...m1.at(-1), open_time: now + 120_000,
  open: last, high: entryCandidate.takeProfit + 0.2,
  low: entryCandidate.stopLoss - 0.2, close: last,
  collected_at: now + 180_000
};
const postBarTpQuote = {
  ...secondQuote, observed_at: now + 179_000,
  collected_at: now + 180_000,
  bid: entryCandidate.takeProfit + 0.08,
  ask: entryCandidate.takeProfit + 0.12
};
const replay = replayShadowHistory({
  m1Candles: [...m1, ambiguousBar], m5Candles: m5,
  quotes: [firstQuote, secondQuote, thirdQuote, postBarTpQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1, run2, run3, run4]
});
assert.equal(replay.counts.closedTrades, 1);
assert.equal(replay.trades[0].closeReason, "SL_AMBIGUOUS_BAR");
assert.equal(replay.trades[0].exitSource, "M1_BAR_SL_FIRST_CONSERVATIVE_QUOTE_BOUND");
assert.equal(replay.trades[0].exitExecutionSide, "BID");
assert.equal(replay.trades[0].exitPrice, entryCandidate.stopLoss, "ambiguous bar must resolve SL-first even when the next quote is beyond TP");
assert.equal(replay.counts.ambiguousBars, 1);
assert.equal(replay.trades[0].entryExecutionSide, "ASK");
assert.equal(replay.trades[0].status, "CLOSED");
assert.equal(replay.forecasts[0].status, "CLOSED");
assert.ok(replay.trades[0].feesUsdt > 0);
assert.ok(replay.trades[0].slippageUsdt > 0);
assert.ok(replay.performance.finalBalanceUsdt < 100);
assert.ok(replay.performance.realizedMaxDrawdownUsdt > 0);
assert.equal(replay.performance.netProfitFactor, 0, "net profit factor is zero when the sample has losses but no net winning trades");
assert.ok(replay.counts.quoteGapsOver90s === 0);
assert.ok(replay.limitations.some(item => item.includes("one-minute quote snapshots")));

const adverseQuote = {
  ...secondQuote, observed_at: now + 179_000,
  collected_at: now + 180_000,
  bid: entryCandidate.stopLoss - 0.08,
  ask: entryCandidate.stopLoss - 0.04
};
const adverseReplay = replayShadowHistory({
  m1Candles: [...m1, ambiguousBar], m5Candles: m5,
  quotes: [firstQuote, secondQuote, thirdQuote, adverseQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1, run2, run3, run4]
});
assert.equal(adverseReplay.trades[0].closeReason, "SL_AMBIGUOUS_BAR");
assert.equal(adverseReplay.trades[0].exitPrice, adverseQuote.bid,
  "adverse post-bar Bid must worsen the stop-level estimate");

const noFee = replayShadowHistory({
  m1Candles: m1, m5Candles: m5, quotes: [firstQuote],
  contractSpecsHistory: [{ ...specs, taker_fee_rate: null }], collectionRuns: [run1]
});
assert.equal(noFee.counts.candidates, 1);
assert.equal(noFee.counts.noSetup, 1);
assert.equal(noFee.forecasts[0].status, "NO_TRADE");
assert.equal(noFee.performance.finalBalanceUsdt, 100);

assert.throws(() => replayShadowHistory({
  m1Candles: m1, m5Candles: m5, quotes: [firstQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1], initialBalanceUsdt: 5, positionNotionalUsdt: 10
}), /replay account parameters are invalid/);

 
// Historical funding events are matched to position-open intervals, but the
// direction-specific GOLD cashflow remains explicitly uncalculated.

const markFixture = Array.from({ length: 3 }, (_, i) => ({
  open_time: now + 60_000 + i * 60_000,
  close_time: now + 119_999 + i * 60_000,
  open: 1000, high: 1002, low: 998, close: 1001, volume: 0
}));
const markReplay = replayShadowHistory({
  m1Candles: m1, m5Candles: m5,
  quotes: [firstQuote, secondQuote, thirdQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1, run2, run3],
  markPriceCandles: markFixture
});
assert.ok(markReplay.markPriceResearch.suppliedCandles === 3);
assert.ok(markReplay.trades[0].markPriceObservations.length > 0);
assert.ok(markReplay.trades[0].markPriceObservations.every(row =>
  row.executionStatus === "REFERENCE_PRICE_ONLY_NOT_AN_EXECUTABLE_FILL_OR_POSITION_EXIT"));
assert.equal(markReplay.markPriceResearch.liquidationStatus,
  "NOT_SIMULATED_MARGIN_TIERS_AND_DUAL_PRICE_TRIGGER_RULES_UNAVAILABLE");
assert.equal(markReplay.performance.finalBalanceUsdt, 100,
  "Mark Price observations must not change replay balance");
assert.throws(() => replayShadowHistory({
  m1Candles: m1, m5Candles: m5, quotes: [firstQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1],
  markPriceCandles: [{ ...markFixture[0], high: 900 }]
}), /invalid/);
assert.throws(() => replayShadowHistory({
  m1Candles: m1, m5Candles: m5, quotes: [firstQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1],
  markPriceCandles: [markFixture[0], markFixture[0]]
}), /duplicate/);

const fundingFixture = [
  { symbol: "NCCOGOLD2USD-USDT", funding_time: now + 60_020, funding_rate: -0.00005, mark_price: 1000 },
  { symbol: "NCCOGOLD2USD-USDT", funding_time: now + 90_000, funding_rate: 0.0001, mark_price: 1001 },
  { symbol: "NCCOGOLD2USD-USDT", funding_time: now + 120_020, funding_rate: 0.0002, mark_price: 1002 }
];
assert.equal(validateFundingEvents(fundingFixture).length, 3);
assert.throws(() => validateFundingEvents([fundingFixture[0], fundingFixture[0]]), /duplicate/);
assert.throws(() => validateFundingEvents([{ ...fundingFixture[0], funding_rate: null }]), /invalid/);
assert.throws(() => validateFundingEvents([{ ...fundingFixture[0], symbol: "BTC-USDT" }]), /invalid/);
const fundingReplay = replayShadowHistory({
  m1Candles: m1, m5Candles: m5,
  quotes: [firstQuote, secondQuote, thirdQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1, run2, run3],
  fundingEvents: fundingFixture
});
assert.equal(fundingReplay.trades[0].statusAtEnd, "OPEN");
assert.deepEqual(fundingReplay.trades[0].fundingObservations.map(x => x.classification),
  ["BOUNDARY_AMBIGUOUS", "POSITION_OPEN_AT_EVENT", "BOUNDARY_AMBIGUOUS"]);
assert.equal(fundingReplay.fundingResearch.returnedEvents, 3);
assert.equal(fundingReplay.fundingResearch.assignedToOpenPositionIntervals, 1);
assert.equal(fundingReplay.fundingResearch.boundaryAmbiguous, 2);
assert.equal(fundingReplay.fundingResearch.cashflowStatus,
  "BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS");
assert.equal(fundingReplay.performance.finalBalanceUsdt, 100,
  "funding observations must never alter balance while cashflow semantics are blocked");
const noFunding = replayShadowHistory({
  m1Candles: m1, m5Candles: m5, quotes: [firstQuote],
  contractSpecsHistory: [specs], collectionRuns: [run1]
});
assert.equal(noFunding.fundingResearch.returnedEvents, 0);
console.log("GOLD historical replay tests passed: closed-candle candidate, pending expiry window, Ask fill, SL-first ambiguous bar with conservative executable quote bound, fees/slippage, lifecycle updates and fail-closed fee metadata.");
