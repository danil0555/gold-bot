const SYMBOL = "NCCOGOLD2USD-USDT";
const MAX_RANGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_PAGE_SIZE = 1000;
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
  const quotesAfterCollectedAt = cursorParam(url, "quotesAfterCollectedAt", from, to);
  const quotesAfterObservedAt = integerParam(url.searchParams.get("quotesAfterObservedAt"), "quotesAfterObservedAt", {
    optional: true, fallback: 0
  });
  const runsAfter = cursorParam(url, "runsAfter", from, to);
  const runsAfterId = url.searchParams.get("runsAfterId") || "";
  if (runsAfterId.length > 256) throw new TypeError("runsAfterId is too long");
  return {
    symbol: SYMBOL, from, to, limit: requestedLimit,
    m1After: cursorParam(url, "m1After", from, to),
    m5After: cursorParam(url, "m5After", from, to),
    quotesAfterCollectedAt, quotesAfterObservedAt,
    specsAfter: cursorParam(url, "specsAfter", from, to),
    runsAfter, runsAfterId
  };
}

function rows(result) {
  if (!result || !Array.isArray(result.results)) {
    throw new TypeError("D1 returned an invalid history row set");
  }
  return result.results;
}
function count(result) {
  if (!result || result.count == null) throw new TypeError("D1 omitted a required source count");
  const value = Number(result.count);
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
  if (!db) throw new TypeError("D1 binding is required");
  const { symbol, from, to, limit } = params;
  const [m1Count, m5Count, quoteCount, specCount, runCount,
    m1Result, m5Result, quoteResult, specResult, runResult] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS count FROM gold_candles WHERE symbol = ? AND interval = '1m' AND open_time >= ? AND open_time < ? AND collected_at < ?").bind(symbol, from, to, to).first(),
    db.prepare("SELECT COUNT(*) AS count FROM gold_candles WHERE symbol = ? AND interval = '5m' AND open_time >= ? AND open_time < ? AND collected_at < ?").bind(symbol, from, to, to).first(),
    db.prepare("SELECT COUNT(*) AS count FROM gold_quotes WHERE symbol = ? AND collected_at >= ? AND collected_at < ?").bind(symbol, from, to).first(),
    db.prepare("SELECT COUNT(*) AS count FROM contract_specs_history WHERE symbol = ? AND collected_at >= ? AND collected_at < ?").bind(symbol, from, to).first(),
    db.prepare("SELECT COUNT(*) AS count FROM collection_runs WHERE started_at >= ? AND started_at < ? AND completed_at < ?").bind(from, to, to).first(),
    db.prepare("SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE symbol = ? AND interval = '1m' AND open_time >= ? AND open_time < ? AND collected_at < ? AND open_time > ? ORDER BY open_time ASC LIMIT ?").bind(symbol, from, to, to, params.m1After, limit + 1).all(),
    db.prepare("SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE symbol = ? AND interval = '5m' AND open_time >= ? AND open_time < ? AND collected_at < ? AND open_time > ? ORDER BY open_time ASC LIMIT ?").bind(symbol, from, to, to, params.m5After, limit + 1).all(),
    db.prepare("SELECT symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at FROM gold_quotes WHERE symbol = ? AND collected_at >= ? AND collected_at < ? AND (collected_at > ? OR (collected_at = ? AND observed_at > ?)) ORDER BY collected_at ASC, observed_at ASC LIMIT ?").bind(symbol, from, to, params.quotesAfterCollectedAt, params.quotesAfterCollectedAt, params.quotesAfterObservedAt, limit + 1).all(),
    db.prepare("SELECT symbol, collected_at, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt FROM contract_specs_history WHERE symbol = ? AND collected_at >= ? AND collected_at < ? AND collected_at > ? ORDER BY collected_at ASC LIMIT ?").bind(symbol, from, to, params.specsAfter, limit + 1).all(),
    db.prepare("SELECT run_id, started_at, completed_at, status, candles_seen, quotes_seen, contract_specs_seen, contract_specs_history_seen, error FROM collection_runs WHERE started_at >= ? AND started_at < ? AND completed_at < ? AND (started_at > ? OR (started_at = ? AND run_id > ?)) ORDER BY started_at ASC, run_id ASC LIMIT ?").bind(from, to, to, params.runsAfter, params.runsAfter, params.runsAfterId, limit + 1).all()
  ]);

  const m1 = page(rows(m1Result), limit, row => ({ m1After: Number(row.open_time) }));
  const m5 = page(rows(m5Result), limit, row => ({ m5After: Number(row.open_time) }));
  const quotes = page(rows(quoteResult), limit, row => ({
    quotesAfterCollectedAt: Number(row.collected_at),
    quotesAfterObservedAt: Number(row.observed_at)
  }));
  const specs = page(rows(specResult), limit, row => ({ specsAfter: Number(row.collected_at) }));
  const runs = page(rows(runResult), limit, row => ({
    runsAfter: Number(row.started_at), runsAfterId: String(row.run_id)
  }));
  return {
    symbol, range: { from, to, toExclusive: true }, limit,
    counts: {
      m1Candles: count(m1Count), m5Candles: count(m5Count),
      quotes: count(quoteCount), contractSpecsHistory: count(specCount),
      collectionRuns: count(runCount)
    },
    sourceCounts: {
      gold_candles: count(m1Count) + count(m5Count),
      gold_quotes: count(quoteCount),
      contract_specs_history: count(specCount),
      collection_runs: count(runCount)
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
