import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildChronologicalHoldoutReport } from "./src/holdout-report.js";

const boundary = 12_000_000;
const symbol = "NCCOGOLD2USD-USDT";
const m1Candles = Array.from({ length: 207 }, (_, i) => {
  const openTime = boundary - 87 * 60_000 + i * 60_000;
  const close = 1000 + i * 0.2;
  return {
    symbol, interval: "1m",
    open_time: openTime,
    open: close - 0.1, high: close + 0.5, low: close - 0.5,
    close, volume: i === 206 ? 130 : 100, collected_at: openTime + 60_000
  };
});
const m5Candles = Array.from({ length: 35 }, (_, i) => {
  const openTime = boundary - 23 * 300_000 + i * 300_000;
  const close = 1000 + i * 0.2;
  return {
    symbol, interval: "5m",
    open_time: openTime,
    open: close - 0.1, high: close + 0.5, low: close - 0.5,
    close, volume: 500, collected_at: openTime + 300_000
  };
});
const quotes = [
  ...Array.from({ length: 60 }, (_, i) => {
    const collectedAt = boundary - 60 * 60_000 + i * 60_000;
    return { symbol, observed_at: collectedAt, collected_at: collectedAt,
      bid: 1004.98 + i * 0.01, ask: 1005.02 + i * 0.01, bid_qty: 10, ask_qty: 10 };
  }),
  ...Array.from({ length: 60 }, (_, i) => {
    const collectedAt = boundary + i * 60_000;
    return { symbol, observed_at: collectedAt, collected_at: collectedAt,
      bid: 1005.18 + i * 0.01, ask: 1005.22 + i * 0.01, bid_qty: 10, ask_qty: 10 };
  })
];
const contractSpecsHistory = quotes.map(quote => ({
  symbol, collected_at: quote.collected_at, contract_size: 1,
  quantity_precision: 4, price_precision: 2, taker_fee_rate: 0.0005,
  min_quantity: 0.0001, min_notional_usdt: 2
}));

function runsForQuotes(rows, specs = contractSpecsHistory) {
  return rows.filter(row => row.symbol === symbol)
    .sort((a, b) => a.collected_at - b.collected_at)
    .map((quote, index) => {
      const start = quote.collected_at - 10;
      const end = quote.collected_at + 10;
      const hasSpec = specs.some(spec => spec.symbol === symbol &&
        spec.collected_at >= start && spec.collected_at <= end);
      return {
        run_id: "test-run-" + index,
        started_at: start,
        completed_at: end,
        decision_at: end + 20,
        status: "success",
        candles_seen: 54,
        quotes_seen: 1,
        contract_specs_seen: hasSpec ? 1 : 0,
        contract_specs_history_seen: hasSpec ? 1 : 0,
        error: null
      };
    });
}
function sourceCountsFor(dataset) {
  return {
    gold_candles: dataset.m1Candles.length + dataset.m5Candles.length,
    gold_quotes: dataset.quotes.length,
    contract_specs_history: dataset.contractSpecsHistory.length,
    collection_runs: (dataset.collectionRuns ?? []).length
  };
}
function buildReport(dataset, holdoutStart) {
  const normalized = {
    ...dataset,
    collectionRuns: dataset.collectionRuns ??
      runsForQuotes(dataset.quotes ?? quotes, dataset.contractSpecsHistory ?? contractSpecsHistory)
  };
  normalized.sourceCounts = dataset.sourceCounts ?? sourceCountsFor(normalized);
  return buildChronologicalHoldoutReport(normalized, holdoutStart);
}

const report = buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory
}, new Date(boundary).toISOString());
assert.equal(report.reportVersion, "gold-scalper-chronological-holdout-v8");
assert.equal(report.executionReadiness.schemaVersion, 1);
assert.equal(report.executionReadiness.signalResearch, "READY_WITHIN_VALIDATED_INPUT_COVERAGE");
assert.equal(report.executionReadiness.quoteSnapshotReplay, "RESEARCH_ONLY_LIMITED");
assert.equal(report.executionReadiness.financiallyFaithfulExecutionSimulation, "BLOCKED");
assert.equal(report.executionReadiness.positionNotionalSemantics,
  "EXPOSURE_CAP_NOT_INITIAL_MARGIN_OR_MAX_LOSS");
assert.ok(report.executionReadiness.blockers.some(item => item.includes("Historical funding observations may be aligned")));
assert.ok(report.executionReadiness.requiredBeforeFinanciallyFaithfulReplay.some(item =>
  item.includes("maintenance-margin tiers")));
assert.ok(report.executionReadiness.blockers.some(item => item.includes("historical contract trading-hours schedule")));
assert.ok(report.executionReadiness.requiredBeforeFinanciallyFaithfulReplay.some(item =>
  item.includes("dual-price Mark/Last liquidation trigger")));
assert.equal(report.split.holdoutStartMs, boundary);
assert.equal(report.split.developmentQuoteCount, 60);
assert.equal(report.split.holdoutQuoteCount, 60);
assert.deepEqual(report.accounting, {
  mode: "independent_window_replay",
  initialBalanceUsdt: 100,
  positionNotionalUsdt: 10,
  developmentStartsWithFreshBalance: true,
  holdoutStartsWithFreshBalance: true,
  carryOpenTradeAcrossSplit: false,
  carryDevelopmentPnlIntoHoldout: false,
  explanation: "Development and holdout are replayed independently from the same configured starting balance; no position or realized PnL is carried across the split."
});
assert.ok(report.split.warmupClosedM1Candles >= 22);
assert.ok(report.split.warmupClosedM5Candles >= 22);
assert.equal(report.development.dataRange.firstDecisionAt, boundary - 60 * 60_000 + 30);
assert.equal(report.holdout.dataRange.firstDecisionAt, boundary + 30);
assert.equal(report.coverage.development.quoteCoveragePct, 100);
assert.equal(report.coverage.holdout.quoteCoveragePct, 100);
assert.equal(report.coverage.development.m1BarCoveragePct, 100);
assert.equal(report.coverage.holdout.m1BarCoveragePct, 100);
assert.equal(report.coverage.development.m5CloseCoveragePct, 100);
assert.equal(report.coverage.holdout.m5CloseCoveragePct, 100);
assert.equal(report.coverage.development.expectedM5Closes, 12);
assert.equal(report.coverage.holdout.expectedM5Closes, 12);
assert.equal(report.coverage.development.freshContractSpecCoveragePct, 100);
assert.equal(report.coverage.holdout.freshContractSpecCoveragePct, 100);
assert.equal(report.coverage.development.expectedM1Closes, 60);
assert.equal(report.coverage.holdout.expectedM1Closes, 60);
assert.equal(report.inputCounts.m1Candles.targetSymbol, m1Candles.length);
const boundaryCrossQuotes = quotes.map((row, index) => index === 59
  ? { ...row, collected_at: boundary - 1_000, observed_at: boundary - 1_000 }
  : row);
boundaryCrossQuotes.push({
  ...quotes[58], collected_at: boundary - 30_000, observed_at: boundary - 30_000
});
const boundaryCrossSpecs = boundaryCrossQuotes.map(quote => ({
  ...contractSpecsHistory[0], collected_at: quote.collected_at
}));
const shiftedQuoteAt = boundary - 1_000;
const boundaryCrossRuns = runsForQuotes(boundaryCrossQuotes, boundaryCrossSpecs).map(run =>
  run.started_at === shiftedQuoteAt - 10
    ? { ...run, decision_at: boundary + 10 }
    : run);
const decisionSplitReport = buildReport({
  m1Candles, m5Candles, quotes: boundaryCrossQuotes,
  contractSpecsHistory: boundaryCrossSpecs,
  collectionRuns: boundaryCrossRuns
}, boundary);
assert.equal(decisionSplitReport.split.decisionTimeBasis, "collection_runs.decision_at");
assert.equal(decisionSplitReport.split.developmentQuoteCount, 60);
assert.equal(decisionSplitReport.split.holdoutQuoteCount, 61);
assert.equal(decisionSplitReport.holdout.dataRange.firstDecisionAt, boundary + 10);




const markPriceEvidence = {
  schema: "gold-scalper-mark-m1-backfill-candidate-v1",
  symbol, interval: "1m", priceType: "MARK_PRICE",
  generatedAt: boundary + 2 * 60 * 60_000,
  range: { from: boundary - 60 * 60_000, to: boundary + 60 * 60_000, toExclusive: true },
  source: { endpoint: "https://open-api.bingx.com/openApi/swap/v1/market/markPriceKlines" },
  counts: { expected: 120, returned: 120, missing: 0 },
  missingOpenTimes: [],
  candles: Array.from({ length: 120 }, (_, i) => {
    const open_time = boundary - 60 * 60_000 + i * 60_000;
    return { open_time, close_time: open_time + 59_999,
      open: 1005, high: 1006, low: 1004, close: 1005.5, volume: 0 };
  })
};

const fundingEvidence = {
  schema: "gold-scalper-funding-schedule-evidence-v2",
  symbol,
  capturedAt: boundary + 120_000,
  requestedRange: { from: boundary - 60 * 60_000, to: boundary + 60 * 60_000, toExclusive: true },
  funding: {
    endpoint: "https://open-api.bingx.com/openApi/swap/v2/quote/fundingRate",
    returned: 2,
    records: [
      { symbol, funding_time: boundary - 30 * 60_000, funding_rate: -0.00005, mark_price: 1000 },
      { symbol, funding_time: boundary + 30 * 60_000, funding_rate: 0.0001, mark_price: 1001 }
    ]
  }
};
const fundingReport = buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory, fundingEvidence, markPriceEvidence
}, boundary);
assert.equal(fundingReport.fundingEvidence.returned, 2);
assert.equal(fundingReport.fundingEvidence.cashflowStatus,
  "OBSERVATIONS_ONLY_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS_UNCONFIRMED");
assert.equal(fundingReport.development.fundingResearch.returnedEvents, 1);
assert.equal(fundingReport.holdout.fundingResearch.returnedEvents, 1);
assert.equal(fundingReport.markPriceEvidence.returned, 120);
assert.equal(fundingReport.development.markPriceResearch.suppliedCandles, 60);
assert.equal(fundingReport.holdout.markPriceResearch.suppliedCandles, 60);
assert.equal(fundingReport.development.fundingResearch.cashflowStatus,
  "BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS");
assert.equal(fundingReport.holdout.fundingResearch.cashflowStatus,
  "BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS");
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  fundingEvidence: { ...fundingEvidence, funding: { ...fundingEvidence.funding,
    records: [...fundingEvidence.funding.records, fundingEvidence.funding.records[0]], returned: 3 } }
}, boundary), /duplicate/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  fundingEvidence: { ...fundingEvidence, requestedRange: { ...fundingEvidence.requestedRange, to: boundary + 40 * 60_000 } }
}, boundary), /does not cover the complete replay decision window/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory, fundingEvidence,
  markPriceEvidence: { ...markPriceEvidence,
    candles: markPriceEvidence.candles.map((row, index) => index === 0
      ? { ...row, open_time: row.open_time - 60_000, close_time: row.close_time - 60_000 } : row) }
}, boundary), /complete consecutive M1 series/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory, fundingEvidence,
  markPriceEvidence: { ...markPriceEvidence, generatedAt: markPriceEvidence.range.to - 1 }
}, boundary), /complete gap-free Mark Price M1 candidate/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory, fundingEvidence,
  markPriceEvidence: { ...markPriceEvidence,
    range: { ...markPriceEvidence.range, to: boundary + 30 * 60_000 },
    counts: { expected: 90, returned: 90, missing: 0 },
    candles: markPriceEvidence.candles.slice(0, 90) }
}, boundary), /does not cover the complete replay decision window/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  fundingEvidence: { ...fundingEvidence, schema: "unknown" }
}, boundary), /complete v2 GOLD evidence bundle/);

const customAccountReport = buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  initialBalanceUsdt: 250, positionNotionalUsdt: 25
}, boundary);
assert.equal(customAccountReport.accounting.initialBalanceUsdt, 250);
assert.equal(customAccountReport.accounting.positionNotionalUsdt, 25);
assert.equal(customAccountReport.development.performance.initialBalanceUsdt, 250);
assert.equal(customAccountReport.holdout.performance.initialBalanceUsdt, 250);
assert.ok(report.interpretation.some(line => line.includes("Do not tune parameters")));

assert.throws(() => buildReport({
  m1Candles: m1Candles.slice(-10), m5Candles: m5Candles.slice(-10),
  quotes, contractSpecsHistory
}, boundary), /lacks 22 recent continuous closed M1\/M5 warm-up candles/);

// A raw row count is not enough: the live engine needs a fresh, continuous
// tail of closed candles at the holdout boundary.
assert.throws(() => buildReport({
  m1Candles: m1Candles.filter((_, index) => index !== 85),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /22 recent continuous closed M1\/M5 warm-up candles/);
assert.throws(() => buildReport({
  m1Candles: m1Candles.map(row => ({ ...row, open_time: row.open_time - 600_000 })),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /22 recent continuous closed M1\/M5 warm-up candles/);

// Candles that were closed before the split but only persisted after it
// were not available to the model at the boundary and cannot count as warm-up.
assert.throws(() => buildReport({
  m1Candles: m1Candles.map((row, index) => index >= 65 && index <= 86
    ? { ...row, collected_at: boundary + 1 } : row),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /22 recent continuous closed M1\/M5 warm-up candles/);
assert.throws(() => buildReport({
  m1Candles,
  m5Candles: m5Candles.map((row, index) => index >= 21 && index <= 22
    ? { ...row, collected_at: boundary + 1 } : row),
  quotes, contractSpecsHistory
}, boundary), /22 recent continuous closed M1\/M5 warm-up candles/);

// Warm-up rows must match the declared timeframe and contain a coherent
// positive OHLC envelope; malformed rows cannot satisfy the boundary contract.
assert.throws(() => buildReport({
  m1Candles: m1Candles.map(row => ({ ...row, interval: "5m" })),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /normalized candle row is invalid/);
assert.throws(() => buildReport({
  m1Candles: m1Candles.map((row, index) => index >= 22
    ? { ...row, open: -1 } : row),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /normalized candle row is invalid/);
assert.throws(() => buildReport({
  m1Candles: m1Candles.map((row, index) => index >= 22
    ? { ...row, high: row.close - 1 } : row),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /normalized candle row is invalid/);
const staleSpec = {
  ...contractSpecsHistory[54], collected_at: boundary - 6 * 60_000
};
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: [staleSpec],
  collectionRuns: runsForQuotes(quotes, [staleSpec])
}, boundary), /fresh valid contract metadata/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes, [])
}, boundary), /collection run contract metadata history count does not match persisted rows/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes: [quotes[0]],
  contractSpecsHistory: [],
  collectionRuns: runsForQuotes([quotes[0]], [])
}, boundary), /both development and holdout windows|contract metadata history rows do not reconcile to successful collection runs/);
const underreportedSpecRunCounts = runsForQuotes(quotes).map((run, index) =>
  index === 54 ? { ...run, contract_specs_seen: 0, contract_specs_history_seen: 0 } : run);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: [contractSpecsHistory[54]],
  collectionRuns: underreportedSpecRunCounts
}, boundary), /collection run contract metadata history count does not match persisted rows/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory
}, "not-a-date"), /positive safe-integer epoch millisecond timestamp/);
for (const invalidBoundary of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "1.5"]) {
  assert.throws(() => buildReport({
    m1Candles, m5Candles, quotes, contractSpecsHistory
  }, invalidBoundary), /positive safe-integer epoch millisecond timestamp/);
}

// Imported normalized exports are validated in full, not only at the split warm-up tail.
assert.throws(() => buildReport({
  m1Candles: m1Candles.map((row, index) => index === 0
    ? { ...row, high: row.close - 1 } : row),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /normalized candle row is invalid/);
assert.throws(() => buildReport({
  m1Candles, m5Candles,
  quotes: quotes.map((row, index) => index === 0 ? { ...row, ask: row.bid } : row),
  contractSpecsHistory
}, boundary), /normalized quote row is invalid/);
assert.throws(() => buildReport({
  m1Candles, m5Candles,
  quotes: quotes.map((row, index) => index === 0 ? { ...row, observed_at: row.collected_at + 1 } : row),
  contractSpecsHistory
}, boundary), /normalized quote row is invalid/,
"normalized exports must reject even one-millisecond future quote observations");
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes: [...quotes, { ...quotes[0] }],
  contractSpecsHistory
}, boundary), /duplicate normalized quote timestamp/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: contractSpecsHistory.map(row => ({ ...row, contract_size: 0 }))
}, boundary), /normalized contract metadata row is invalid/);
assert.throws(() => buildReport({
  m1Candles: m1Candles.map((row, index) => index === 0 ? { ...row, close: String(row.close) } : row),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /normalized candle row is invalid/,
"normalized JSON candle fields must be numeric, not numeric strings");
assert.throws(() => buildReport({
  m1Candles, m5Candles,
  quotes: quotes.map((row, index) => index === 0 ? { ...row, bid: String(row.bid) } : row),
  contractSpecsHistory
}, boundary), /normalized quote row is invalid/,
"normalized JSON quote fields must be numeric, not numeric strings");
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: contractSpecsHistory.map((row, index) => index === 0 ? { ...row, maker_fee_rate: -0.01 } : row)
}, boundary), /normalized contract metadata row is invalid/,
"optional maker fee metadata must be non-negative when present");

// Missing candle rows cannot be hidden by otherwise continuous quote snapshots.
assert.throws(() => buildReport({
  m1Candles: m1Candles.filter((_, index) => index < 30 || index > 39),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /development window has insufficient M1 candle\/quote coverage/);
assert.throws(() => buildReport({
  m1Candles, m5Candles: m5Candles.filter((_, index) => index !== 24 && index !== 25),
  quotes, contractSpecsHistory
}, boundary), /holdout window has insufficient M5 close\/quote coverage/);
assert.throws(() => buildReport({
  m1Candles: m1Candles.map(row => row.open_time >= boundary
    ? { ...row, collected_at: row.open_time + 180_000 } : row),
  m5Candles, quotes, contractSpecsHistory
}, boundary), /holdout window has insufficient M1 candle\/quote coverage/);
assert.throws(() => buildReport({
  m1Candles,
  m5Candles: m5Candles.map(row => row.open_time >= boundary
    ? { ...row, collected_at: row.open_time + 420_000 } : row),
  quotes, contractSpecsHistory
}, boundary), /holdout window has insufficient M5 close\/quote coverage/);

// Sparse quote feeds and stale contract metadata must not produce holdout metrics.
// One 120-second gap preserves >=90% M1/M5 coverage, so the explicit
// max-gap guard—not a lower-priority coverage gate—must reject this window.
const sparseHoldoutQuotes = [
  ...quotes.filter(row => row.collected_at < boundary),
  ...Array.from({ length: 60 }, (_, index) => {
    const minute = index + (index >= 30 ? 1 : 0);
    const collectedAt = boundary + minute * 60_000;
    return { ...quotes[60], collected_at: collectedAt, observed_at: collectedAt };
  })
];
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes: sparseHoldoutQuotes,
  contractSpecsHistory: contractSpecsHistory.filter(spec =>
    sparseHoldoutQuotes.some(quote => quote.collected_at === spec.collected_at))
}, boundary), /quote snapshot gap over 90 seconds/);
assert.throws(() => buildReport({
  m1Candles, m5Candles,
  quotes: quotes.filter(row => row.collected_at < boundary).slice(0, 59).concat(quotes.filter(row => row.collected_at >= boundary)),
  contractSpecsHistory: contractSpecsHistory.filter(spec =>
    quotes.filter(row => row.collected_at < boundary).slice(0, 59)
      .concat(quotes.filter(row => row.collected_at >= boundary))
      .some(quote => quote.collected_at === spec.collected_at))
}, boundary), /development window requires at least 60 quote snapshots/);
const delayedQuoteRows = quotes.map((row, index) => index === 20
  ? { ...row, collected_at: row.collected_at + 31_000, observed_at: row.observed_at + 31_000 }
  : row);
const delayedSpecRows = contractSpecsHistory.map((row, index) => index === 20
  ? { ...row, collected_at: row.collected_at + 31_000 } : row);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes: delayedQuoteRows,
  contractSpecsHistory: delayedSpecRows
}, boundary), /quote snapshot gap over 90 seconds/);

assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: [contractSpecsHistory[0], contractSpecsHistory[60]]
}, boundary), /development window has insufficient fresh contract metadata coverage/);

// Conflicting duplicate candle/spec keys must fail closed instead of making
// the replay depend on input ordering or silently choosing one row.
assert.throws(() => buildReport({
  m1Candles: [...m1Candles, { ...m1Candles[0], volume: m1Candles[0].volume + 1 }],
  m5Candles, quotes, contractSpecsHistory
}, boundary), /duplicate normalized candle timestamp/);
assert.throws(() => buildReport({
  m1Candles, m5Candles: [...m5Candles, { ...m5Candles[0], volume: m5Candles[0].volume + 1 }],
  quotes, contractSpecsHistory
}, boundary), /duplicate normalized candle timestamp/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: [...contractSpecsHistory, {
    ...contractSpecsHistory[0], contract_size: contractSpecsHistory[0].contract_size + 1
  }]
}, boundary), /duplicate normalized contract metadata timestamp/);

// Unique timestamp keys make output independent of JSON row order.
const shuffledReport = buildReport({
  m1Candles: [...m1Candles].reverse(),
  m5Candles: [...m5Candles].reverse(),
  quotes: [...quotes].reverse(),
  contractSpecsHistory: [...contractSpecsHistory].reverse()
}, boundary);
assert.deepEqual(shuffledReport, report);

// A malformed row must never disappear through target-symbol filtering.
for (const key of ["m1Candles", "m5Candles", "quotes", "contractSpecsHistory"]) {
  for (const malformedRow of [null, {}, { symbol: "" }, { symbol: "   " }, { symbol: 7 }]) {
    const dataset = { m1Candles, m5Candles, quotes, contractSpecsHistory, collectionRuns: runsForQuotes(quotes) };
    dataset[key] = [...dataset[key], malformedRow];
    dataset.sourceCounts = sourceCountsFor(dataset);
    assert.throws(() => buildChronologicalHoldoutReport(dataset, boundary),
      new RegExp("normalized " + key + " row must be an object with a non-empty symbol"));
  }
}
// Well-formed rows for unrelated symbols remain valid and are excluded from
// this fixed-instrument replay rather than being mistaken for malformed data.
const otherSymbolReport = buildReport({
  m1Candles: [...m1Candles, { ...m1Candles[0], symbol: "OTHER-USDT", open_time: m1Candles[0].open_time + 1_000_000_000 }],
  m5Candles, quotes: [...quotes, { ...quotes[0], symbol: "OTHER-USDT", collected_at: quotes[0].collected_at + 1 }],
  contractSpecsHistory: [...contractSpecsHistory, { ...contractSpecsHistory[0], symbol: "OTHER-USDT", collected_at: contractSpecsHistory[0].collected_at + 1 }]
}, boundary);
assert.deepEqual(otherSymbolReport.development, report.development);
assert.deepEqual(otherSymbolReport.holdout, report.holdout);
assert.deepEqual(otherSymbolReport.coverage, report.coverage);
assert.equal(otherSymbolReport.inputCounts.m1Candles.otherSymbols, 1);
assert.equal(report.sourceReconciliation.reconciledQuoteSnapshots, quotes.length);
assert.equal(report.sourceReconciliation.successfulRuns, quotes.length);
assert.equal(report.sourceReconciliation.contractSpecsPersistedRuns, quotes.length);
assert.equal(report.sourceReconciliation.contractSpecsHistoryPersistedRuns, quotes.length);
assert.equal(report.sourceReconciliation.reconciledContractSpecHistoryRows, contractSpecsHistory.length);
assert.deepEqual(report.sourceCounts, sourceCountsFor({
  m1Candles, m5Candles, quotes, contractSpecsHistory, collectionRuns: runsForQuotes(quotes)
}));
for (const table of ["gold_candles", "gold_quotes", "contract_specs_history", "collection_runs"]) {
  const sourceCounts = sourceCountsFor({
    m1Candles, m5Candles, quotes, contractSpecsHistory, collectionRuns: runsForQuotes(quotes)
  });
  sourceCounts[table] += 1;
  assert.throws(() => buildReport({
    m1Candles, m5Candles, quotes, contractSpecsHistory,
    sourceCounts
  }, boundary), new RegExp("source table row count mismatch for " + table));
}
assert.throws(() => buildChronologicalHoldoutReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes)
}, boundary), /dataset must include sourceCounts/);

assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: contractSpecsHistory.slice(1),
  collectionRuns: runsForQuotes(quotes)
}, boundary), /collection run contract metadata history count does not match persisted rows/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes,
  contractSpecsHistory: [...contractSpecsHistory, {
    ...contractSpecsHistory[0], collected_at: contractSpecsHistory[0].collected_at + 5
  }],
  collectionRuns: runsForQuotes(quotes)
}, boundary), /multiple contract metadata rows match one collection run/);

assert.equal(report.sourceReconciliation.development.contractSpecsHistoryPersistedRuns, 60);
assert.equal(report.sourceReconciliation.holdout.contractSpecsHistoryPersistedRuns, 60);
assert.throws(() => buildChronologicalHoldoutReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  sourceCounts: sourceCountsFor({ m1Candles, m5Candles, quotes, contractSpecsHistory })
}, boundary), /collectionRuns arrays/);
assert.throws(() => buildChronologicalHoldoutReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: [],
  sourceCounts: sourceCountsFor({ m1Candles, m5Candles, quotes, contractSpecsHistory, collectionRuns: [] })
}, boundary), /non-empty collectionRuns source history/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes.slice(1))
}, boundary), /stored quote snapshots do not reconcile to successful collection runs/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes).map((run, index) =>
    index === 0 ? { ...run, quotes_seen: 0 } : run)
}, boundary), /successful collection run source counts are inconsistent/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes).map((run, index) =>
    index === 0 ? { ...run, contract_specs_seen: undefined } : run)
}, boundary), /collection run source row or decision timestamp is invalid/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes).map((run, index) =>
    index === 0 ? { ...run, contract_specs_seen: 0, contract_specs_history_seen: 1 } : run)
}, boundary), /collection run source row or decision timestamp is invalid/);
const runRowsWithFailure = runsForQuotes(quotes);
runRowsWithFailure.splice(1, 0, {
  run_id: "test-error-run", started_at: quotes[0].collected_at + 20,
  completed_at: quotes[0].collected_at + 30, decision_at: quotes[0].collected_at + 50, status: "error",
  candles_seen: 0, quotes_seen: 0,
  contract_specs_seen: 0, contract_specs_history_seen: 0,
  error: "temporary_public_api_error"
});
const failureRunReport = buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runRowsWithFailure
}, boundary);
assert.equal(failureRunReport.sourceReconciliation.failedRuns, 1);
assert.equal(failureRunReport.sourceReconciliation.development.failedRuns, 1);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runRowsWithFailure.map((run, index) =>
    run.status === "error" ? { ...run, quotes_seen: 1 } : run)
}, boundary), /failed collection run source counts are inconsistent/);

assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: [...runsForQuotes(quotes), {
    ...runsForQuotes(quotes)[0], run_id: "overlap", started_at: quotes[0].collected_at,
    completed_at: quotes[0].collected_at + 100, decision_at: quotes[0].collected_at + 120
  }]
}, boundary), /collection run source intervals overlap/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes).map((run, index) => index === 0
    ? { ...run, completed_at: run.started_at + 50_001, decision_at: run.started_at + 50_010 } : run)
}, boundary), /collection run source interval exceeds 50 seconds/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes).map((run, index) => index === 0
    ? { ...run, decision_at: undefined } : run)
}, boundary), /collection run source row or decision timestamp is invalid/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: runsForQuotes(quotes).map((run, index) => index === 0
    ? { ...run, decision_at: run.completed_at + 15_001 } : run)
}, boundary), /collection run source row or decision timestamp is invalid/);
assert.throws(() => buildReport({
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  collectionRuns: [
    ...runsForQuotes(quotes),
    {
      ...runsForQuotes(quotes)[0], run_id: "duplicate-decision",
      started_at: runsForQuotes(quotes)[0].started_at + 1,
      completed_at: runsForQuotes(quotes)[0].completed_at + 1
    }
  ]
}, boundary), /duplicate collection decision timestamp/);



// Exercise the actual CLI file-in/file-out path with an isolated temporary bundle.
const tempDir = mkdtempSync(join(tmpdir(), "gold-scalper-holdout-"));
try {
  const inputPath = join(tempDir, "dataset.json");
  const outputPath = join(tempDir, "report.json");
  const inputContent = JSON.stringify({
    m1Candles, m5Candles, quotes, contractSpecsHistory,
    collectionRuns: runsForQuotes(quotes), fundingEvidence, markPriceEvidence,
    sourceCounts: sourceCountsFor({ m1Candles, m5Candles, quotes, contractSpecsHistory,
      collectionRuns: runsForQuotes(quotes) })
  });
  writeFileSync(inputPath, inputContent);
  const cliPath = fileURLToPath(new URL("./run-historical-holdout.mjs", import.meta.url));
  const cli = spawnSync(process.execPath, [
    cliPath, "--input", inputPath,
    "--holdout-start", new Date(boundary).toISOString(),
    "--output", outputPath
  ], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  const cliReport = JSON.parse(readFileSync(outputPath, "utf8"));
  assert.deepEqual(cliReport.sourceReconciliation, {
    totalRuns: 120, successfulRuns: 120, failedRuns: 0,
    contractSpecsPersistedRuns: 120, contractSpecsHistoryPersistedRuns: 120,
    reconciledQuoteSnapshots: 120, reconciledContractSpecHistoryRows: 120,
    maxRunStartGapMs: 60_000, maxDecisionGapMs: 60_000,
    development: {
      totalRuns: 60, successfulRuns: 60, failedRuns: 0,
      contractSpecsPersistedRuns: 60, contractSpecsHistoryPersistedRuns: 60
    },
    holdout: {
      totalRuns: 60, successfulRuns: 60, failedRuns: 0,
      contractSpecsPersistedRuns: 60, contractSpecsHistoryPersistedRuns: 60
    }
  });
  assert.deepEqual(cliReport.sourceCounts, sourceCountsFor({
    m1Candles, m5Candles, quotes, contractSpecsHistory,
    collectionRuns: runsForQuotes(quotes)
  }));
  assert.equal(cliReport.reportVersion, "gold-scalper-chronological-holdout-v8");
  assert.equal(cliReport.fundingEvidence.returned, 2);
  assert.equal(cliReport.development.fundingResearch.returnedEvents, 1);
  assert.equal(cliReport.holdout.fundingResearch.returnedEvents, 1);
  assert.equal(cliReport.markPriceEvidence.returned, 120);
  assert.equal(cliReport.development.markPriceResearch.suppliedCandles, 60);
  assert.equal(cliReport.holdout.markPriceResearch.suppliedCandles, 60);
  assert.equal(cliReport.split.holdoutStartMs, boundary);
  assert.equal(cliReport.provenance.inputSha256,
    createHash("sha256").update(inputContent).digest("hex"));
  assert.equal(cliReport.provenance.inputBytes, Buffer.byteLength(inputContent));

  // Holdout reports are immutable outputs: a rerun must never replace an
  // existing report (which may already have been reviewed or archived).
  const originalReportBytes = readFileSync(outputPath);
  const duplicateOutput = spawnSync(process.execPath, [
    cliPath, "--input", inputPath,
    "--holdout-start", new Date(boundary).toISOString(),
    "--output", outputPath
  ], { encoding: "utf8" });
  assert.equal(duplicateOutput.status, 1);
  assert.match(duplicateOutput.stderr, /EEXIST/);
  assert.deepEqual(readFileSync(outputPath), originalReportBytes,
    "a second CLI run must not overwrite the original holdout report");

  const runnerBytes = readFileSync(cliPath);
  const reportBuilderBytes = readFileSync(new URL("./src/holdout-report.js", import.meta.url));
  const replayBytes = readFileSync(new URL("./src/historical-replay.js", import.meta.url));
  assert.deepEqual(cliReport.provenance.implementationSha256, {
    runner: createHash("sha256").update(runnerBytes).digest("hex"),
    holdoutReport: createHash("sha256").update(reportBuilderBytes).digest("hex"),
    historicalReplay: createHash("sha256").update(replayBytes).digest("hex")
  });
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

console.log("GOLD chronological holdout tests passed: strict quote split, pre-boundary candle/spec warm-up, no-overlap windows, fail-closed inputs and CLI JSON export.");
