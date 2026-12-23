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
  const warmupM1 = dataset.m1Candles.filter(row => row.symbol === SYMBOL &&
    Number(row.open_time) + 60_000 <= boundary).length;
  const warmupM5 = dataset.m5Candles.filter(row => row.symbol === SYMBOL &&
    Number(row.open_time) + 300_000 <= boundary).length;
  const warmupSpecs = dataset.contractSpecsHistory.some(row =>
    row.symbol === SYMBOL && Number(row.collected_at) <= boundary);
  if (warmupM1 < 22 || warmupM5 < 22 || !warmupSpecs) {
    throw new RangeError("holdout boundary lacks 22 closed M1/M5 warm-up candles or prior contract metadata");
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
