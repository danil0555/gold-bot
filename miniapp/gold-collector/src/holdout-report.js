import { replayShadowHistory } from "./historical-replay.js";

const REQUIRED_ARRAYS = ["m1Candles", "m5Candles", "quotes", "contractSpecsHistory"];
const SYMBOL = "NCCOGOLD2USD-USDT";

function timestamp(value) {
  const parsed = typeof value === "string" && !/^\d+(\.\d+)?$/.test(value)
    ? Date.parse(value) : Number(value);
  if (!Number.isFinite(parsed)) throw new TypeError("holdoutStartMs must be epoch milliseconds or ISO-8601");
  return parsed;
}

function summary(result) {
  return {
    dataRange: result.dataRange,
    counts: result.counts,
    performance: result.performance,
    limitations: result.limitations
  };
}

export function buildChronologicalHoldoutReport(dataset, holdoutStart) {
  if (!dataset || typeof dataset !== "object" ||
      !REQUIRED_ARRAYS.every(key => Array.isArray(dataset[key]))) {
    throw new TypeError("dataset must contain m1Candles, m5Candles, quotes and contractSpecsHistory arrays");
  }
  const boundary = timestamp(holdoutStart);
  const quotes = dataset.quotes
    .filter(row => row.symbol === SYMBOL)
    .sort((a, b) => Number(a.collected_at) - Number(b.collected_at));
  const developmentQuotes = quotes.filter(row => Number(row.collected_at) < boundary);
  const holdoutQuotes = quotes.filter(row => Number(row.collected_at) >= boundary);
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
  const replayInputs = {
    m1Candles: dataset.m1Candles,
    m5Candles: dataset.m5Candles,
    contractSpecsHistory: dataset.contractSpecsHistory,
    initialBalanceUsdt: dataset.initialBalanceUsdt ?? 100,
    positionNotionalUsdt: dataset.positionNotionalUsdt ?? 10
  };
  const development = replayShadowHistory({ ...replayInputs, quotes: developmentQuotes });
  const holdout = replayShadowHistory({ ...replayInputs, quotes: holdoutQuotes });
  return {
    reportVersion: "gold-scalper-chronological-holdout-v1",
    symbol: SYMBOL,
    modelVersion: "gold-shadow-v1",
    split: {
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
    interpretation: [
      "The holdout window is strictly later than the development window; quotes at the split timestamp belong only to holdout.",
      "Pre-holdout candles and contract metadata are available for indicator warm-up, but replay decisions are made only at timestamps represented by the selected window's quotes.",
      "This is a chronological evaluation of a frozen experimental model, not evidence of profitable deployment. Do not tune parameters against holdout results.",
      "One-minute Bid/Ask snapshots cannot reconstruct tick-level fills, intraminute spread changes, queue position or exact TP/SL ordering."
    ]
  };
}
