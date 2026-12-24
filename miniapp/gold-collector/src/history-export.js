const SYMBOL = "NCCOGOLD2USD-USDT";
const MAX_RANGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_PAGE_SIZE = 1000;
const MAX_RUN_LOOKBACK_MS = 120_000;
export const MAX_COLLECTION_RUN_MS = 50_000;
const MIN_EXPORT_SETTLE_MS = 5 * 60_000;

function integerParam(value, name, { optional = false, fallback = null } = {}) {
  if (value == null || value === "") {
    if (optional) return fallback;
    throw new TypeError(name + " is required");
  }
  if (!/^\d+$/.test(String(value))) throw new TypeError(name + " must be a non-negative integer");
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new TypeError(name + " must be a safe integer");
  return parsed;
}

function cursorParam(url, name, from, to) {
  const value = integerParam(url.searchParams.get(name), name, {
    optional: true, fallback: from - 1
  });
  if (value < from - 1 || value >= to) throw new TypeError(name + " is outside the requested range");
  return value;
}
function runCursorParam(url, from, to) {
  const runFrom = Math.max(1, from - MAX_RUN_LOOKBACK_MS);
  const runQueryFrom = Math.max(1, runFrom - MAX_COLLECTION_RUN_MS);
  const value = integerParam(url.searchParams.get("runsAfter"), "runsAfter", {
    optional: true, fallback: from - 1
  });
  if (value < from - 1 || value >= to) throw new TypeError("runsAfter is outside the decision-time range");
  return { runFrom, runQueryFrom, runsAfter: value };
}

export function parseHistoryExportParams(url) {
  const from = integerParam(url.searchParams.get("from"), "from");
  const to = integerParam(url.searchParams.get("to"), "to");
  if (from <= 0 || to <= from || from > 8.64e15 || to > 8.64e15) {
    throw new TypeError("history range must contain positive epoch-millisecond timestamps");
  }
  if (to - from > MAX_RANGE_MS) throw new TypeError("history range cannot exceed 90 days");
  if (to > Date.now() - MIN_EXPORT_SETTLE_MS) {
    throw new TypeError("history export end must be at least five minutes in the past");
  }
  const requestedLimit = integerParam(url.searchParams.get("limit"), "limit", {
    optional: true, fallback: 500
  });
  if (requestedLimit < 1 || requestedLimit > MAX_PAGE_SIZE) {
    throw new TypeError("limit must be between 1 and " + MAX_PAGE_SIZE);
  }
  const { runFrom, runQueryFrom, runsAfter } = runCursorParam(url, from, to);
  const m1From = Math.max(1, runFrom - 22 * 60_000);
  const m5From = Math.max(1, runFrom - 22 * 300_000);
  const quotesAfterCollectedAt = cursorParam(url, "quotesAfterCollectedAt", runFrom, to);
  const quotesAfterObservedAt = integerParam(url.searchParams.get("quotesAfterObservedAt"), "quotesAfterObservedAt", {
    optional: true, fallback: 0
  });
  const runsAfterId = url.searchParams.get("runsAfterId") || "";
  if (runsAfterId.length > 256) throw new TypeError("runsAfterId is too long");
  return {
    symbol: SYMBOL, from, to, limit: requestedLimit,
    m1After: cursorParam(url, "m1After", m1From, to),
    m5After: cursorParam(url, "m5After", m5From, to),
    quotesAfterCollectedAt, quotesAfterObservedAt,
    specsAfter: cursorParam(url, "specsAfter", runFrom, to),
    runFrom, runQueryFrom, m1From, m5From, runsAfter, runsAfterId
  };
}

function rows(result) {
  if (!result || !Array.isArray(result.results)) {
    throw new TypeError("D1 returned an invalid history row set");
  }
  return result.results;
}
function count(result) {
  const row = rows(result)[0];
  if (!row || row.count == null) throw new TypeError("D1 omitted a required source count");
  const value = Number(row.count);
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError("D1 returned an invalid source count");
  return value;
}
function page(items, limit, cursorFromLast) {
  const hasMore = items.length > limit;
  const visible = items.slice(0, limit);
  return {
    items: visible,
    hasMore,
    next: hasMore && visible.length ? cursorFromLast(visible[visible.length - 1]) : null
  };
}

export async function exportHistoricalDataset(db, params) {
  if (!db || typeof db.batch !== "function") throw new TypeError("D1 batch binding is required");
  const { symbol, from, to, limit, runFrom, runQueryFrom, m1From, m5From } = params;
  const statements = [
    db.prepare("SELECT COUNT(*) AS count FROM collection_runs WHERE completed_at >= ? AND completed_at < ? AND decision_at IS NULL").bind(Math.max(1, from - MAX_COLLECTION_RUN_MS), to),
    db.prepare("SELECT COUNT(*) AS count FROM gold_candles WHERE symbol = ? AND interval = '1m' AND open_time >= ? AND open_time < ? AND open_time + 60000 >= ? AND open_time + 60000 <= ? AND collected_at < ?").bind(symbol, m1From, to, runFrom, to, to),
    db.prepare("SELECT COUNT(*) AS count FROM gold_candles WHERE symbol = ? AND interval = '5m' AND open_time >= ? AND open_time < ? AND open_time + 300000 >= ? AND open_time + 300000 <= ? AND collected_at < ?").bind(symbol, m5From, to, runFrom, to, to),
    db.prepare("SELECT COUNT(*) AS count FROM gold_quotes q WHERE q.symbol = ? AND q.collected_at >= ? AND q.collected_at < ? AND EXISTS (SELECT 1 FROM collection_runs r WHERE r.started_at >= ? AND r.started_at < ? AND r.completed_at < ? AND r.decision_at >= ? AND r.decision_at < ? AND q.collected_at >= r.started_at AND q.collected_at <= r.completed_at)").bind(symbol, runFrom, to, runQueryFrom, to, to, from, to),
    db.prepare("SELECT COUNT(*) AS count FROM contract_specs_history s WHERE s.symbol = ? AND s.collected_at >= ? AND s.collected_at < ? AND EXISTS (SELECT 1 FROM collection_runs r WHERE r.started_at >= ? AND r.started_at < ? AND r.completed_at < ? AND r.decision_at >= ? AND r.decision_at < ? AND s.collected_at >= r.started_at AND s.collected_at <= r.completed_at)").bind(symbol, runFrom, to, runQueryFrom, to, to, from, to),
    db.prepare("SELECT COUNT(*) AS count FROM collection_runs r WHERE r.started_at >= ? AND r.started_at < ? AND r.completed_at < ? AND r.decision_at >= ? AND r.decision_at < ?").bind(runQueryFrom, to, to, from, to),
    db.prepare("SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE symbol = ? AND interval = '1m' AND open_time >= ? AND open_time < ? AND open_time > ? AND open_time + 60000 >= ? AND open_time + 60000 <= ? AND collected_at < ? ORDER BY open_time ASC LIMIT ?").bind(symbol, m1From, to, params.m1After, runFrom, to, to, limit + 1),
    db.prepare("SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE symbol = ? AND interval = '5m' AND open_time >= ? AND open_time < ? AND open_time > ? AND open_time + 300000 >= ? AND open_time + 300000 <= ? AND collected_at < ? ORDER BY open_time ASC LIMIT ?").bind(symbol, m5From, to, params.m5After, runFrom, to, to, limit + 1),
    db.prepare("SELECT q.symbol, q.observed_at, q.bid, q.ask, q.bid_qty, q.ask_qty, q.collected_at FROM gold_quotes q WHERE q.symbol = ? AND q.collected_at >= ? AND q.collected_at < ? AND EXISTS (SELECT 1 FROM collection_runs r WHERE r.started_at >= ? AND r.started_at < ? AND r.completed_at < ? AND r.decision_at >= ? AND r.decision_at < ? AND q.collected_at >= r.started_at AND q.collected_at <= r.completed_at) AND (q.collected_at > ? OR (q.collected_at = ? AND q.observed_at > ?)) ORDER BY q.collected_at ASC, q.observed_at ASC LIMIT ?").bind(symbol, runFrom, to, runQueryFrom, to, to, from, to, params.quotesAfterCollectedAt, params.quotesAfterCollectedAt, params.quotesAfterObservedAt, limit + 1),
    db.prepare("SELECT s.symbol, s.collected_at, s.contract_size, s.quantity_precision, s.price_precision, s.maker_fee_rate, s.taker_fee_rate, s.min_quantity, s.min_notional_usdt FROM contract_specs_history s WHERE s.symbol = ? AND s.collected_at >= ? AND s.collected_at < ? AND EXISTS (SELECT 1 FROM collection_runs r WHERE r.started_at >= ? AND r.started_at < ? AND r.completed_at < ? AND r.decision_at >= ? AND r.decision_at < ? AND s.collected_at >= r.started_at AND s.collected_at <= r.completed_at) AND s.collected_at > ? ORDER BY s.collected_at ASC LIMIT ?").bind(symbol, runFrom, to, runQueryFrom, to, to, from, to, params.specsAfter, limit + 1),
    db.prepare("SELECT r.run_id, r.started_at, r.completed_at, r.decision_at, r.status, r.candles_seen, r.quotes_seen, r.contract_specs_seen, r.contract_specs_history_seen, r.error FROM collection_runs r WHERE r.started_at >= ? AND r.started_at < ? AND r.completed_at < ? AND r.decision_at >= ? AND r.decision_at < ? AND (r.decision_at > ? OR (r.decision_at = ? AND r.run_id > ?)) ORDER BY r.decision_at ASC, r.run_id ASC LIMIT ?").bind(runQueryFrom, to, to, from, to, params.runsAfter, params.runsAfter, params.runsAfterId, limit + 1)
  ];
  // Counts and page rows are read in one D1 batch transaction so the source
  // manifest and exported rows describe the same database snapshot.
  const result = await db.batch(statements);
  if (!Array.isArray(result) || result.length !== 11) {
    throw new TypeError("D1 returned an incomplete history export batch");
  }
  const missingDecisionAtCount = count(result[0]);
  if (missingDecisionAtCount > 0) throw new TypeError("collection runs in the requested decision window are missing decision_at");
  const m1Count = count(result[1]);
  const m5Count = count(result[2]);
  const quoteCount = count(result[3]);
  const specCount = count(result[4]);
  const runCount = count(result[5]);
  const m1 = page(rows(result[6]), limit, row => ({ m1After: Number(row.open_time) }));
  const m5 = page(rows(result[7]), limit, row => ({ m5After: Number(row.open_time) }));
  const quotes = page(rows(result[8]), limit, row => ({
    quotesAfterCollectedAt: Number(row.collected_at),
    quotesAfterObservedAt: Number(row.observed_at)
  }));
  const specs = page(rows(result[9]), limit, row => ({ specsAfter: Number(row.collected_at) }));
  const runs = page(rows(result[10]), limit, row => ({
    runsAfter: Number(row.decision_at), runsAfterId: String(row.run_id)
  }));
  return {
    symbol,
    decisionTimeBasis: "collection_runs.decision_at",
    range: { from, to, toExclusive: true, sourceLookbackFrom: runFrom, sourceRunLookbackFrom: runQueryFrom, m1WarmupFrom: m1From, m5WarmupFrom: m5From },
    limit,
    counts: {
      m1Candles: m1Count, m5Candles: m5Count, quotes: quoteCount,
      contractSpecsHistory: specCount, collectionRuns: runCount
    },
    sourceCounts: {
      gold_candles: m1Count + m5Count,
      gold_quotes: quoteCount,
      contract_specs_history: specCount,
      collection_runs: runCount
    },
    returnedCounts: {
      m1Candles: m1.items.length, m5Candles: m5.items.length,
      quotes: quotes.items.length, contractSpecsHistory: specs.items.length,
      collectionRuns: runs.items.length
    },
    hasMore: {
      m1Candles: m1.hasMore, m5Candles: m5.hasMore, quotes: quotes.hasMore,
      contractSpecsHistory: specs.hasMore, collectionRuns: runs.hasMore
    },
    nextCursor: {
      ...(m1.next ?? {}), ...(m5.next ?? {}), ...(quotes.next ?? {}),
      ...(specs.next ?? {}), ...(runs.next ?? {})
    },
    items: {
      m1Candles: m1.items, m5Candles: m5.items, quotes: quotes.items,
      contractSpecsHistory: specs.items, collectionRuns: runs.items
    },
    generatedAt: Date.now()
  };
}
