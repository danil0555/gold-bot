import { replayShadowHistory, validateFundingEvents, validateMarkPriceCandles } from "./historical-replay.js";

const REQUIRED_ARRAYS = ["m1Candles", "m5Candles", "quotes", "contractSpecsHistory"];
const SYMBOL = "NCCOGOLD2USD-USDT";
const MIN_WINDOW_QUOTES = 60;
const MIN_WINDOW_M1_CLOSES = 60;
const MIN_WINDOW_M5_CLOSES = 12;
const MIN_QUOTE_COVERAGE_PCT = 90;
const MIN_FRESH_SPEC_COVERAGE_PCT = 90;
const MAX_QUOTE_GAP_MS = 90_000;
const MAX_COLLECTION_RUN_DURATION_MS = 50_000;
const MAX_DECISION_DELAY_MS = 15_000;
const MAX_SPECS_AGE_MS = 5 * 60_000;

function timestamp(value) {
  const parsed = typeof value === "string" && !/^\d+(\.\d+)?$/.test(value)
    ? Date.parse(value) : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 8.64e15) {
    throw new TypeError("holdoutStartMs must resolve to a positive safe-integer epoch millisecond timestamp");
  }
  return parsed;
}

function summary(result) {
  return {
    dataRange: result.dataRange,
    counts: result.counts,
    performance: result.performance,
    endOfWindow: {
      pendingEntries: result.counts.pendingEntriesAtEnd,
      openPositions: result.counts.openPositionsAtEnd,
      unresolvedTrades: result.counts.unresolvedTradesAtEnd,
      rightCensored: result.counts.unresolvedTradesAtEnd > 0
    },
    limitations: result.limitations,
    fundingResearch: result.fundingResearch,
    markPriceResearch: result.markPriceResearch
  };
}

function validateNormalizedRows(dataset) {
  // Every exported row must identify its market. Silently filtering null,
  // malformed or symbol-less rows would hide an incomplete/corrupt export.
  for (const key of REQUIRED_ARRAYS) {
    for (const row of dataset[key]) {
      if (!row || typeof row !== "object" || Array.isArray(row) ||
          typeof row.symbol !== "string" || !row.symbol.trim()) {
        throw new TypeError("normalized " + key + " row must be an object with a non-empty symbol");
      }
    }
  }
  const symbolRows = key => dataset[key].filter(row => row.symbol === SYMBOL);
  const candles = [
    ...symbolRows("m1Candles").map(row => ({ row, interval: "1m", step: 60_000 })),
    ...symbolRows("m5Candles").map(row => ({ row, interval: "5m", step: 300_000 }))
  ];
  const candleKeys = new Set();
  for (const { row, interval, step } of candles) {
    const openTime = Number(row.open_time), collectedAt = Number(row.collected_at);
    const open = Number(row.open), high = Number(row.high);
    const low = Number(row.low), close = Number(row.close), volume = Number(row.volume);
    const key = interval + ":" + openTime;
    if (row.interval !== interval ||
        ![row.open_time, row.collected_at, row.open, row.high, row.low, row.close, row.volume]
          .every(value => typeof value === "number" && Number.isFinite(value)) ||
        !Number.isSafeInteger(openTime) || openTime <= 0 || openTime % step !== 0 ||
        !Number.isSafeInteger(collectedAt) || collectedAt < openTime + step ||
        ![open, high, low, close, volume].every(Number.isFinite) ||
        open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0 ||
        high < Math.max(open, low, close) || low > Math.min(open, high, close)) {
      throw new TypeError("normalized candle row is invalid for " + interval);
    }
    if (candleKeys.has(key)) throw new TypeError("duplicate normalized candle timestamp: " + key);
    candleKeys.add(key);
  }

  const quoteTimes = new Set(), observedTimes = new Set();
  for (const row of symbolRows("quotes")) {
    const collectedAt = Number(row.collected_at), observedAt = Number(row.observed_at);
    const bid = Number(row.bid), ask = Number(row.ask);
    const bidQty = Number(row.bid_qty), askQty = Number(row.ask_qty);
    if (![row.collected_at, row.observed_at, row.bid, row.ask, row.bid_qty, row.ask_qty]
          .every(value => typeof value === "number" && Number.isFinite(value)) ||
        !Number.isSafeInteger(collectedAt) || collectedAt <= 0 ||
        !Number.isSafeInteger(observedAt) || observedAt <= 0 ||
        observedAt > collectedAt || collectedAt - observedAt > 15_000 ||
        ![bid, ask, bidQty, askQty].every(Number.isFinite) ||
        bid <= 0 || ask <= bid || bidQty <= 0 || askQty <= 0) {
      throw new TypeError("normalized quote row is invalid");
    }
    if (quoteTimes.has(collectedAt) || observedTimes.has(observedAt)) {
      throw new TypeError("duplicate normalized quote timestamp");
    }
    quoteTimes.add(collectedAt);
    observedTimes.add(observedAt);
  }

  const specTimes = new Set();
  for (const row of symbolRows("contractSpecsHistory")) {
    const collectedAt = Number(row.collected_at);
    const contractSize = Number(row.contract_size);
    const quantityPrecision = Number(row.quantity_precision);
    const pricePrecision = Number(row.price_precision);
    const minQuantity = Number(row.min_quantity);
    const minNotional = Number(row.min_notional_usdt);
    const fee = row.taker_fee_rate == null ? null : Number(row.taker_fee_rate);
    const makerFee = row.maker_fee_rate == null ? null : Number(row.maker_fee_rate);
    const numericFields = [row.collected_at, row.contract_size, row.quantity_precision,
      row.price_precision, row.min_quantity, row.min_notional_usdt];
    if (!numericFields.every(value => typeof value === "number" && Number.isFinite(value)) ||
        (row.taker_fee_rate != null && (typeof row.taker_fee_rate !== "number" || !Number.isFinite(fee))) ||
        (row.maker_fee_rate != null && (typeof row.maker_fee_rate !== "number" || !Number.isFinite(makerFee))) ||
        !Number.isSafeInteger(collectedAt) || collectedAt <= 0 ||
        !Number.isFinite(contractSize) || contractSize <= 0 ||
        !Number.isInteger(quantityPrecision) || quantityPrecision < 0 || quantityPrecision > 12 ||
        !Number.isInteger(pricePrecision) || pricePrecision < 0 || pricePrecision > 12 ||
        !Number.isFinite(minQuantity) || minQuantity <= 0 ||
        !Number.isFinite(minNotional) || minNotional <= 0 ||
        (fee !== null && (!Number.isFinite(fee) || fee < 0)) ||
        (makerFee !== null && (!Number.isFinite(makerFee) || makerFee < 0))) {
      throw new TypeError("normalized contract metadata row is invalid");
    }
    if (specTimes.has(collectedAt)) throw new TypeError("duplicate normalized contract metadata timestamp");
    specTimes.add(collectedAt);
  }
}


function windowCoverage(quotes, m1Candles, m5Candles, contractSpecsHistory, decisionAtByQuote) {
  const orderedQuotes = quotes.map(quote => {
    const decisionAt = decisionAtByQuote.get(Number(quote.collected_at));
    if (!Number.isSafeInteger(decisionAt)) {
      throw new TypeError("quote snapshot has no reconciled engine decision timestamp");
    }
    return { quote, decisionAt };
  }).sort((a, b) => a.decisionAt - b.decisionAt);
  const firstDecisionAt = orderedQuotes[0]?.decisionAt ?? 0;
  const lastDecisionAt = orderedQuotes[orderedQuotes.length - 1]?.decisionAt ?? 0;
  const firstAt = Math.floor(firstDecisionAt / 60_000) * 60_000;
  const lastAt = Math.floor(lastDecisionAt / 60_000) * 60_000;
  const inWindow = (rows, step) => rows
    .filter(row => row.symbol === SYMBOL)
    .map(row => ({ row, closeAt: Number(row.open_time) + step }))
    .filter(item => item.closeAt >= firstAt && item.closeAt <= lastAt)
    .sort((a, b) => a.closeAt - b.closeAt);
  const expectedM1 = inWindow(m1Candles, 60_000);
  const expectedM5 = inWindow(m5Candles, 300_000);
  const quoteMinutes = new Set(orderedQuotes.map(item =>
    Math.floor(item.decisionAt / 60_000) * 60_000));
  const expectedM1ByClose = new Map(expectedM1.map(item => [item.closeAt, item.row]));
  const expectedM5ByClose = new Map(expectedM5.map(item => [item.closeAt, item.row]));
  const matchedM1CloseTimes = new Set();
  const matchedM5CloseTimes = new Set();
  for (const { decisionAt } of orderedQuotes) {
    const closeMinute = Math.floor(decisionAt / 60_000) * 60_000;
    const m1 = expectedM1ByClose.get(closeMinute);
    const m5 = expectedM5ByClose.get(closeMinute);
    // Availability is measured at the actual engine decision, not quote-fetch time.
    if (m1 && Number(m1.collected_at) <= decisionAt) matchedM1CloseTimes.add(closeMinute);
    if (m5 && Number(m5.collected_at) <= decisionAt) matchedM5CloseTimes.add(closeMinute);
  }
  const matchedM1Closes = matchedM1CloseTimes.size;
  const matchedM5Closes = matchedM5CloseTimes.size;
  const m1BarCoveragePct = quoteMinutes.size
    ? matchedM1CloseTimes.size / quoteMinutes.size * 100 : 0;

  const specs = contractSpecsHistory
    .filter(row => row.symbol === SYMBOL)
    .sort((a, b) => Number(a.collected_at) - Number(b.collected_at));
  let specIndex = 0, latestSpec = null, freshSpecQuotes = 0;
  for (const { decisionAt } of orderedQuotes) {
    while (specIndex < specs.length && Number(specs[specIndex].collected_at) <= decisionAt) {
      latestSpec = specs[specIndex++];
    }
    if (latestSpec && decisionAt - Number(latestSpec.collected_at) <= MAX_SPECS_AGE_MS &&
        latestSpec.taker_fee_rate != null && Number.isFinite(Number(latestSpec.taker_fee_rate)) &&
        Number(latestSpec.taker_fee_rate) >= 0) freshSpecQuotes++;
  }

  const gapStats = (rows, step) => {
    const times = rows.map(item => item.closeAt);
    let gaps = 0, maxGapMs = 0;
    for (let i = 1; i < times.length; i++) {
      const gap = times[i] - times[i - 1];
      if (gap > step) gaps++;
      maxGapMs = Math.max(maxGapMs, gap);
    }
    return { gaps, maxGapMs };
  };
  let quoteGapsOver90s = 0, maxQuoteGapMs = 0;
  for (let i = 1; i < orderedQuotes.length; i++) {
    const gap = orderedQuotes[i].decisionAt - orderedQuotes[i - 1].decisionAt;
    if (gap > MAX_QUOTE_GAP_MS) quoteGapsOver90s++;
    maxQuoteGapMs = Math.max(maxQuoteGapMs, gap);
  }
  const m1Gaps = gapStats(expectedM1, 60_000);
  const m5Gaps = gapStats(expectedM5, 300_000);
  const quoteCoveragePct = expectedM1.length
    ? matchedM1Closes / expectedM1.length * 100 : 0;
  const m5CloseCoveragePct = expectedM5.length
    ? matchedM5Closes / expectedM5.length * 100 : 0;
  const freshSpecCoveragePct = orderedQuotes.length
    ? freshSpecQuotes / orderedQuotes.length * 100 : 0;
  return {
    quoteSnapshots: orderedQuotes.length,
    expectedM1Closes: expectedM1.length,
    matchedM1Closes,
    quoteCoveragePct: Number(quoteCoveragePct.toFixed(2)),
    quoteMinuteCount: quoteMinutes.size,
    m1BarCoveragePct: Number(m1BarCoveragePct.toFixed(2)),
    expectedM5Closes: expectedM5.length,
    matchedM5Closes,
    m5CloseCoveragePct: Number(m5CloseCoveragePct.toFixed(2)),
    freshContractSpecQuotes: freshSpecQuotes,
    freshContractSpecCoveragePct: Number(freshSpecCoveragePct.toFixed(2)),
    quoteGapsOver90s,
    maxQuoteGapMs,
    m1CandleGaps: m1Gaps.gaps,
    maxM1CandleGapMs: m1Gaps.maxGapMs,
    m5CandleGaps: m5Gaps.gaps,
    maxM5CandleGapMs: m5Gaps.maxGapMs
  };
}


function validateFundingEvidence(evidence, firstDecisionAt, lastDecisionAt) {
  if (evidence == null) return { records: [], manifest: null };
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence) ||
      evidence.schema !== "gold-scalper-funding-schedule-evidence-v2" ||
      evidence.symbol !== SYMBOL || !Number.isSafeInteger(evidence.capturedAt) ||
      !evidence.requestedRange || !Number.isSafeInteger(evidence.requestedRange.from) ||
      !Number.isSafeInteger(evidence.requestedRange.to) ||
      evidence.requestedRange.to <= evidence.requestedRange.from ||
      evidence.requestedRange.toExclusive !== true ||
      !evidence.funding || !Array.isArray(evidence.funding.records) ||
      evidence.funding.returned !== evidence.funding.records.length) {
    throw new TypeError("fundingEvidence must be a complete v2 GOLD evidence bundle");
  }
  const records = validateFundingEvents(evidence.funding.records);
  for (const row of records) {
    if (row.funding_time < evidence.requestedRange.from ||
        row.funding_time >= evidence.requestedRange.to) {
      throw new RangeError("funding event falls outside evidence requestedRange");
    }
  }
  if (records.length && (evidence.requestedRange.from > firstDecisionAt ||
      evidence.requestedRange.to <= lastDecisionAt)) {
    throw new RangeError("funding evidence range does not cover the complete replay decision window");
  }
  return { records, manifest: {
    schema: evidence.schema, symbol: evidence.symbol, capturedAt: evidence.capturedAt,
    requestedRange: evidence.requestedRange, returned: records.length,
    endpoint: evidence.funding.endpoint ?? null,
    cashflowStatus: "OBSERVATIONS_ONLY_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS_UNCONFIRMED"
  }};
}


function validateMarkPriceEvidence(evidence, firstDecisionAt, lastDecisionAt) {
  if (evidence == null) return { candles: [], manifest: null };
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence) ||
      evidence.schema !== "gold-scalper-mark-m1-backfill-candidate-v1" ||
      evidence.symbol !== SYMBOL || evidence.interval !== "1m" ||
      evidence.priceType !== "MARK_PRICE" || !Number.isSafeInteger(evidence.generatedAt) ||
      !evidence.range || !Number.isSafeInteger(evidence.range.from) ||
      !Number.isSafeInteger(evidence.range.to) || evidence.range.toExclusive !== true ||
      evidence.range.to <= evidence.range.from || evidence.generatedAt < evidence.range.to ||
      evidence.range.from % 60_000 || evidence.range.to % 60_000 ||
      !evidence.counts || !Number.isSafeInteger(evidence.counts.expected) ||
      !Number.isSafeInteger(evidence.counts.returned) || evidence.counts.missing !== 0 ||
      !Array.isArray(evidence.missingOpenTimes) || evidence.missingOpenTimes.length !== 0 ||
      !Array.isArray(evidence.candles) ||
      evidence.counts.expected !== (evidence.range.to - evidence.range.from) / 60_000 ||
      evidence.counts.returned !== evidence.candles.length) {
    throw new TypeError("markPriceEvidence must be a complete gap-free Mark Price M1 candidate");
  }
  const candles = validateMarkPriceCandles(evidence.candles);
  if (candles.length !== evidence.counts.expected) {
    throw new RangeError("Mark Price candle count does not match declared range");
  }
  for (let i = 0; i < candles.length; i++) {
    if (candles[i].open_time !== evidence.range.from + i * 60_000) {
      throw new RangeError("Mark Price candidate is not a complete consecutive M1 series");
    }
  }
  if (evidence.range.from > firstDecisionAt ||
      evidence.range.to <= lastDecisionAt) {
    throw new RangeError("Mark Price evidence range does not cover the complete replay decision window");
  }
  return { candles, manifest: {
    schema: evidence.schema, symbol: evidence.symbol, interval: evidence.interval,
    priceType: evidence.priceType, generatedAt: evidence.generatedAt,
    range: evidence.range, expected: evidence.counts.expected,
    returned: evidence.counts.returned, missing: 0,
    endpoint: evidence.source?.endpoint ?? null,
    interpretation: "SEPARATE_REFERENCE_PRICE_SERIES_NOT_EXECUTABLE_FILL"
  }};
}

function normalizedInputCounts(dataset) {
  return Object.fromEntries(REQUIRED_ARRAYS.map(key => {
    const target = dataset[key].filter(row => row.symbol === SYMBOL).length;
    return [key, { total: dataset[key].length, targetSymbol: target, otherSymbols: dataset[key].length - target }];
  }));
}

function validateSourceCounts(dataset) {
  const counts = dataset.sourceCounts;
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) {
    throw new TypeError("dataset must include sourceCounts from the same D1 export snapshot");
  }
  const actual = {
    gold_candles: dataset.m1Candles.length + dataset.m5Candles.length,
    gold_quotes: dataset.quotes.length,
    contract_specs_history: dataset.contractSpecsHistory.length,
    collection_runs: dataset.collectionRuns.length
  };
  for (const [table, expected] of Object.entries(actual)) {
    const reported = counts[table];
    if (typeof reported !== "number" || !Number.isSafeInteger(reported) || reported < 0) {
      throw new TypeError("sourceCounts." + table + " must be a non-negative safe integer");
    }
    if (reported !== expected) {
      throw new RangeError("source table row count mismatch for " + table +
        ": manifest=" + reported + ", exported=" + expected);
    }
  }
  return actual;
}

function validateCollectionRuns(rows, quotes, contractSpecsHistory, boundary) {
  if (!Array.isArray(rows) || !rows.length) {
    throw new TypeError("dataset must contain non-empty collectionRuns source history");
  }
  const ids = new Set(), decisionTimes = new Set();
  const ordered = [...rows].sort((a, b) => Number(a?.decision_at) - Number(b?.decision_at));
  for (const row of ordered) {
    if (!row || typeof row !== "object" || Array.isArray(row) ||
        typeof row.run_id !== "string" || !row.run_id.trim() ||
        !["success", "error"].includes(row.status) ||
        ![row.started_at, row.completed_at, row.decision_at, row.candles_seen, row.quotes_seen,
          row.contract_specs_seen, row.contract_specs_history_seen]
          .every(value => typeof value === "number" && Number.isSafeInteger(value)) ||
        row.started_at <= 0 || row.completed_at < row.started_at ||
        row.decision_at < row.completed_at ||
        row.decision_at - row.completed_at > MAX_DECISION_DELAY_MS ||
        row.candles_seen < 0 || row.quotes_seen < 0 ||
        ![0, 1].includes(row.contract_specs_seen) ||
        ![0, 1].includes(row.contract_specs_history_seen) ||
        row.contract_specs_history_seen !== row.contract_specs_seen ||
        (row.error != null && typeof row.error !== "string")) {
      throw new TypeError("collection run source row or decision timestamp is invalid");
    }
    if (row.completed_at - row.started_at > MAX_COLLECTION_RUN_DURATION_MS) {
      throw new RangeError("collection run source interval exceeds 50 seconds");
    }
    if (ids.has(row.run_id)) throw new TypeError("duplicate collection run id");
    if (decisionTimes.has(row.decision_at)) throw new TypeError("duplicate collection decision timestamp");
    ids.add(row.run_id);
    decisionTimes.add(row.decision_at);
    if (row.status === "success") {
      if (row.candles_seen < 4 || row.candles_seen > 56 ||
          row.quotes_seen !== 1 || row.error != null) {
        throw new TypeError("successful collection run source counts are inconsistent");
      }
    } else if (row.candles_seen !== 0 || row.quotes_seen !== 0 ||
               row.contract_specs_seen !== 0 || row.contract_specs_history_seen !== 0 ||
               typeof row.error !== "string" || !row.error.trim()) {
      throw new TypeError("failed collection run source counts are inconsistent");
    }
  }

  const byStart = [...ordered].sort((a, b) => a.started_at - b.started_at);
  let maxRunStartGapMs = 0, maxDecisionGapMs = 0;
  for (let i = 1; i < byStart.length; i++) {
    if (byStart[i].started_at < byStart[i - 1].completed_at) {
      throw new TypeError("collection run source intervals overlap");
    }
    maxRunStartGapMs = Math.max(maxRunStartGapMs,
      byStart[i].started_at - byStart[i - 1].started_at);
  }
  for (let i = 1; i < ordered.length; i++) {
    maxDecisionGapMs = Math.max(maxDecisionGapMs,
      ordered[i].decision_at - ordered[i - 1].decision_at);
  }
  if (maxRunStartGapMs > 120_000 || maxDecisionGapMs > 120_000) {
    throw new RangeError("collection decision source history has a gap over 120 seconds");
  }

  const specs = contractSpecsHistory.filter(row => row.symbol === SYMBOL);
  const matchedSpecTimes = new Set();
  const matchedQuoteIds = new Set();
  const decisionAtByQuote = new Map();
  for (const run of ordered) {
    const matched = quotes.filter(quote =>
      Number(quote.collected_at) >= run.started_at &&
      Number(quote.collected_at) <= run.completed_at);
    const matchedSpecs = specs.filter(spec =>
      Number(spec.collected_at) >= run.started_at &&
      Number(spec.collected_at) <= run.completed_at);
    if (matchedSpecs.length > 1) {
      throw new TypeError("multiple contract metadata rows match one collection run");
    }
    if (matchedSpecs.length !== run.contract_specs_history_seen) {
      throw new TypeError("collection run contract metadata history count does not match persisted rows");
    }
    if (run.status === "success") {
      if (matched.length !== 1) {
        throw new TypeError("successful collection run does not reconcile to exactly one stored quote");
      }
      const quoteAt = Number(matched[0].collected_at);
      if (matchedQuoteIds.has(quoteAt)) throw new TypeError("quote snapshot is assigned to multiple collection runs");
      matchedQuoteIds.add(quoteAt);
      decisionAtByQuote.set(quoteAt, run.decision_at);
      if (matchedSpecs.length) {
        const specAt = Number(matchedSpecs[0].collected_at);
        if (matchedSpecTimes.has(specAt)) throw new TypeError("contract metadata row is assigned to multiple collection runs");
        matchedSpecTimes.add(specAt);
      }
    } else if (matched.length) {
      throw new TypeError("failed collection run unexpectedly reconciles to a stored quote");
    }
  }
  if (matchedQuoteIds.size !== quotes.length) {
    throw new TypeError("stored quote snapshots do not reconcile to successful collection runs");
  }
  if (matchedSpecTimes.size !== specs.length) {
    throw new TypeError("contract metadata history rows do not reconcile to successful collection runs");
  }

  const inWindow = (run, name) =>
    name === "development" ? run.decision_at < boundary : run.decision_at >= boundary;
  const countWindow = name => {
    const selected = ordered.filter(run => inWindow(run, name));
    return {
      totalRuns: selected.length,
      successfulRuns: selected.filter(run => run.status === "success").length,
      failedRuns: selected.filter(run => run.status === "error").length,
      contractSpecsPersistedRuns: selected.filter(run => run.contract_specs_seen === 1).length,
      contractSpecsHistoryPersistedRuns: selected.filter(run => run.contract_specs_history_seen === 1).length
    };
  };
  return {
    summary: {
      totalRuns: ordered.length,
      successfulRuns: ordered.filter(row => row.status === "success").length,
      failedRuns: ordered.filter(row => row.status === "error").length,
      contractSpecsPersistedRuns: ordered.filter(row => row.contract_specs_seen === 1).length,
      contractSpecsHistoryPersistedRuns: ordered.filter(row => row.contract_specs_history_seen === 1).length,
      reconciledQuoteSnapshots: matchedQuoteIds.size,
      reconciledContractSpecHistoryRows: matchedSpecTimes.size,
      maxRunStartGapMs,
      maxDecisionGapMs,
      development: countWindow("development"),
      holdout: countWindow("holdout")
    },
    decisionAtByQuote
  };
}

export function buildChronologicalHoldoutReport(dataset, holdoutStart) {
  if (!dataset || typeof dataset !== "object" ||
      !REQUIRED_ARRAYS.every(key => Array.isArray(dataset[key])) ||
      !Array.isArray(dataset.collectionRuns)) {
    throw new TypeError("dataset must contain m1Candles, m5Candles, quotes, contractSpecsHistory and collectionRuns arrays");
  }
  const boundary = timestamp(holdoutStart);
  const sourceCounts = validateSourceCounts(dataset);
  validateNormalizedRows(dataset);
  const quotes = dataset.quotes
    .filter(row => row.symbol === SYMBOL)
    .sort((a, b) => Number(a.collected_at) - Number(b.collected_at));
  const sourceValidation = validateCollectionRuns(dataset.collectionRuns, quotes, dataset.contractSpecsHistory, boundary);
  const sourceReconciliation = sourceValidation.summary;
  const decisionAtByQuote = sourceValidation.decisionAtByQuote;
  const quotesWithDecisionAt = quotes.map(row => ({
    ...row,
    decision_at: decisionAtByQuote.get(Number(row.collected_at))
  }));
  const developmentQuotes = quotesWithDecisionAt.filter(row => row.decision_at < boundary);
  const holdoutQuotes = quotesWithDecisionAt.filter(row => row.decision_at >= boundary);
  const developmentRuns = dataset.collectionRuns.filter(row => Number(row.decision_at) < boundary);
  const holdoutRuns = dataset.collectionRuns.filter(row => Number(row.decision_at) >= boundary);
  if (!developmentQuotes.length || !holdoutQuotes.length) {
    throw new RangeError("both development and holdout windows must contain quote snapshots");
  }
  // Match the live engine's actual warm-up contract: the latest closed bars
  // at the split must be valid, recent and consecutive, not merely 22 scattered rows.
  function continuousWarmup(rows, step, maxAge, interval) {
    const eligible = rows.filter(row => {
      const open = Number(row.open), high = Number(row.high);
      const low = Number(row.low), close = Number(row.close);
      const volume = Number(row.volume);
      return row.symbol === SYMBOL && row.interval === interval &&
        Number.isFinite(Number(row.open_time)) &&
        Number(row.open_time) + step <= boundary &&
        Number.isSafeInteger(Number(row.collected_at)) &&
        Number(row.collected_at) <= boundary &&
        [open, high, low, close, volume].every(Number.isFinite) &&
        open > 0 && high > 0 && low > 0 && close > 0 && volume >= 0 &&
        high >= Math.max(open, low, close) &&
        low <= Math.min(open, high, close);
    }).sort((a, b) => Number(a.open_time) - Number(b.open_time));
    if (!eligible.length) return 0;
    const latest = eligible[eligible.length - 1];
    const age = boundary - (Number(latest.open_time) + step);
    if (age < -5000 || age > maxAge) return 0;
    let count = 1;
    for (let i = eligible.length - 1; i > 0; i--) {
      if (Number(eligible[i].open_time) - Number(eligible[i - 1].open_time) !== step) break;
      count++;
    }
    return count;
  }
  const warmupM1 = continuousWarmup(dataset.m1Candles, 60_000, 120_000, "1m");
  const warmupM5 = continuousWarmup(dataset.m5Candles, 300_000, 360_000, "5m");
  const warmupSpecs = dataset.contractSpecsHistory.some(row =>
    row.symbol === SYMBOL && Number.isFinite(Number(row.collected_at)) &&
    Number(row.collected_at) <= boundary && Number(row.collected_at) >= boundary - 5 * 60_000 &&
    Number.isFinite(Number(row.contract_size)) && Number(row.contract_size) > 0 &&
    Number.isFinite(Number(row.taker_fee_rate)) && Number(row.taker_fee_rate) >= 0 &&
    Number.isInteger(Number(row.price_precision)) &&
    Number.isInteger(Number(row.quantity_precision)));
  if (warmupM1 < 22 || warmupM5 < 22 || !warmupSpecs) {
    throw new RangeError("holdout boundary lacks 22 recent continuous closed M1/M5 warm-up candles or fresh valid contract metadata");
  }
  const coverage = {
    development: windowCoverage(developmentQuotes, dataset.m1Candles, dataset.m5Candles, dataset.contractSpecsHistory, decisionAtByQuote),
    holdout: windowCoverage(holdoutQuotes, dataset.m1Candles, dataset.m5Candles, dataset.contractSpecsHistory, decisionAtByQuote)
  };
  for (const [windowName, metrics] of Object.entries(coverage)) {
    if (metrics.quoteSnapshots < MIN_WINDOW_QUOTES) {
      throw new RangeError(windowName + " window requires at least " + MIN_WINDOW_QUOTES + " quote snapshots");
    }
    if (metrics.maxQuoteGapMs > MAX_QUOTE_GAP_MS) {
      throw new RangeError(windowName + " window has a quote snapshot gap over 90 seconds");
    }
    if (metrics.expectedM1Closes < MIN_WINDOW_M1_CLOSES ||
        metrics.quoteCoveragePct < MIN_QUOTE_COVERAGE_PCT ||
        metrics.m1BarCoveragePct < MIN_QUOTE_COVERAGE_PCT) {
      throw new RangeError(windowName + " window has insufficient M1 candle/quote coverage");
    }
    if (metrics.expectedM5Closes < MIN_WINDOW_M5_CLOSES ||
        metrics.m5CloseCoveragePct < MIN_QUOTE_COVERAGE_PCT) {
      throw new RangeError(windowName + " window has insufficient M5 close/quote coverage");
    }
    if (metrics.freshContractSpecCoveragePct < MIN_FRESH_SPEC_COVERAGE_PCT) {
      throw new RangeError(windowName + " window has insufficient fresh contract metadata coverage");
    }
  }
  const allDecisionTimes = [...developmentQuotes, ...holdoutQuotes].map(row => row.decision_at);
  const fundingEvidence = validateFundingEvidence(dataset.fundingEvidence, Math.min(...allDecisionTimes), Math.max(...allDecisionTimes));
  const developmentFunding = fundingEvidence.records.filter(row => row.funding_time < boundary);
  const markPriceEvidence = validateMarkPriceEvidence(dataset.markPriceEvidence, Math.min(...allDecisionTimes), Math.max(...allDecisionTimes));
  const developmentMark = markPriceEvidence.candles.filter(row => row.open_time < boundary);
  const holdoutMark = markPriceEvidence.candles.filter(row => row.open_time >= boundary);
  const holdoutFunding = fundingEvidence.records.filter(row => row.funding_time >= boundary);
  const initialBalanceUsdt = dataset.initialBalanceUsdt ?? 100;
  const positionNotionalUsdt = dataset.positionNotionalUsdt ?? 10;
  const replayInputs = {
    m1Candles: dataset.m1Candles,
    m5Candles: dataset.m5Candles,
    contractSpecsHistory: dataset.contractSpecsHistory,
    initialBalanceUsdt,
    positionNotionalUsdt
  };
  const development = replayShadowHistory({
    ...replayInputs, quotes: developmentQuotes, collectionRuns: developmentRuns, fundingEvents: developmentFunding, markPriceCandles: developmentMark
  });
  const holdout = replayShadowHistory({
    ...replayInputs, quotes: holdoutQuotes, collectionRuns: holdoutRuns, fundingEvents: holdoutFunding, markPriceCandles: holdoutMark
  });
  return {
    reportVersion: "gold-scalper-chronological-holdout-v8",
    symbol: SYMBOL,
    modelVersion: "gold-shadow-v1",
    accounting: {
      mode: "independent_window_replay",
      initialBalanceUsdt,
      positionNotionalUsdt,
      developmentStartsWithFreshBalance: true,
      holdoutStartsWithFreshBalance: true,
      carryOpenTradeAcrossSplit: false,
      carryDevelopmentPnlIntoHoldout: false,
      explanation: "Development and holdout are replayed independently from the same configured starting balance; no position or realized PnL is carried across the split."
    },
    inputCounts: normalizedInputCounts(dataset),
    sourceCounts,
    sourceReconciliation,
    fundingEvidence: fundingEvidence.manifest,
    markPriceEvidence: markPriceEvidence.manifest,
    coverage,
    split: {
      decisionTimeBasis: "collection_runs.decision_at",
      holdoutStartMs: boundary,
      holdoutStartIso: new Date(boundary).toISOString(),
      developmentQuoteCount: developmentQuotes.length,
      holdoutQuoteCount: holdoutQuotes.length,
      warmupClosedM1Candles: warmupM1,
      warmupClosedM5Candles: warmupM5,
      priorContractMetadataAvailable: warmupSpecs
    },
    development: summary(development),
    holdout: summary(holdout),
    executionReadiness: {
      schemaVersion: 1,
      signalResearch: "READY_WITHIN_VALIDATED_INPUT_COVERAGE",
      quoteSnapshotReplay: "RESEARCH_ONLY_LIMITED",
      financiallyFaithfulExecutionSimulation: "BLOCKED",
      positionNotionalSemantics: "EXPOSURE_CAP_NOT_INITIAL_MARGIN_OR_MAX_LOSS",
      availableEvidence: [
        "Chronologically reconciled one-minute Last Price M1/M5 candles.",
        "Timestamped sampled Bid/Ask snapshots and public contract fee/size metadata.",
        "Separately validated historical Mark Price M1 reference candles, kept distinct from Last Price and executable quotes.",
        "Conservative two-tick slippage proxy and explicit fee arithmetic."
      ],
      blockers: [
        "No historical tick-level Bid/Ask stream, order-book depth, trades or queue data; one-minute snapshots cannot establish executable fills or intraminute spread paths.",
        "The two-tick slippage proxy is a sensitivity assumption, not calibrated historical execution evidence.",
        "Historical Mark Price M1 observations can be supplied separately and aligned to position intervals; they do not establish executable fills or liquidation without historical margin tiers and dual-price trigger evidence.",
        "Historical funding observations may be aligned to replay position intervals when a v2 evidence bundle is supplied; direction-specific funding cashflows and payment accounting remain blocked.",
        "Timestamped initial-margin and maintenance-margin tier schedules, maintenance amounts, liquidation fees and closing-fee rules are not modeled.",
        "No dual-price Mark/Last-price liquidation trigger simulation or atomic liquidation accounting is implemented.",
        "No historical contract trading-hours schedule or temporary suspension/status timeline is included; do not infer exchange closure or tradability from flat candles alone."
      ],
      requiredBeforeFinanciallyFaithfulReplay: [
        "Retain the separately validated Mark Price series and add timestamped margin tiers plus the dual-price liquidation trigger; never substitute Mark Price for Last Price or executable Bid/Ask.",
        "Obtain historical execution-side Bid/Ask or trade/order-book evidence at sufficient resolution and define conservative fill/latency assumptions.",
        "Confirm authoritative GOLD-specific LONG/SHORT funding settlement semantics or realized settlement records before calculating funding cashflows; current evidence only supports event-to-position observation matching.",
        "Add timestamped leverage, initial-margin, maintenance-margin tiers and maintenance amounts, liquidation/closing fees, and the exchange's liquidation trigger rules.",
        "Implement and test the dual-price Mark/Last liquidation trigger, margin depletion and atomic close accounting against official contract rules.",
        "Reconcile the historical contract trading schedule and temporary suspension/status intervals before classifying flat bars, tradability or executable entry/exit windows."
      ],
      interpretation: "The current replay may be used for signal research and limited quote-snapshot scenario analysis only. It must not be described as a financially faithful futures backtest, paper-trading validation or deployment-readiness result."
    },
    interpretation: [
      "The holdout window is strictly later than the development window; quotes at the split timestamp belong only to holdout.",
      "Pre-holdout candles and contract metadata are available for indicator warm-up, but replay decisions are made only at timestamps represented by the selected window's quotes.",
      "This is a chronological evaluation of a frozen experimental model, not evidence of profitable deployment. Do not tune parameters against holdout results.",
      "Each split must contain at least 60 quote snapshots, at least 60 closed M1 intervals, at least 12 closed M5 intervals, at least 90% bidirectional M1 quote/candle coverage, at least 90% M5 close/quote coverage, and at least 90% fresh contract-metadata coverage. These are minimum integrity gates, not statistical-power thresholds.",
      "One-minute Bid/Ask snapshots cannot reconstruct tick-level fills, intraminute spread changes, queue position or exact TP/SL ordering."
    ]
  };
}
