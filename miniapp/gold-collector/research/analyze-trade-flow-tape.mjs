import { computeTradeFlowFeatures } from "./trade-flow-features.mjs";

const MINUTE = 60_000;
const positive = value => Number.isFinite(value) && value > 0;
const upperBound = (trades, timestamp) => {
  let lo = 0, hi = trades.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (trades[mid].eventTime <= timestamp) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

function excursion(base, future) {
  if (!future.length) return { tradeCount: 0, long: null, short: null };
  let high = -Infinity, low = Infinity;
  for (const trade of future) {
    high = Math.max(high, trade.price);
    low = Math.min(low, trade.price);
  }
  return {
    tradeCount: future.length,
    long: {
      mfeBps: Math.max(0, (high / base - 1) * 10_000),
      maeBps: Math.max(0, (base - low) / base * 10_000)
    },
    short: {
      mfeBps: Math.max(0, (1 - low / base) * 10_000),
      maeBps: Math.max(0, (high / base - 1) * 10_000)
    }
  };
}

/**
 * Builds strictly past-only aggressor-flow features and later trade-price markouts.
 * Overlapping 15s anchors are descriptive samples, not independent observations.
 * LAST_PRICE trades do not provide executable Bid/Ask fills or costs.
 */
export function analyzeTradeFlowTape(inputTrades, options = {}) {
  if (!Array.isArray(inputTrades)) throw new TypeError("trade_flow_tape_requires_array");
  const anchorStepMs = options.anchorStepMs ?? 15_000;
  const warmupMs = options.warmupMs ?? 5 * MINUTE;
  const forward1mMs = options.forward1mMs ?? MINUTE;
  const forward5mMs = options.forward5mMs ?? 5 * MINUTE;
  if (![anchorStepMs, warmupMs, forward1mMs, forward5mMs].every(Number.isSafeInteger) ||
      anchorStepMs <= 0 || warmupMs <= 0 || forward1mMs <= 0 || forward5mMs < forward1mMs) {
    throw new TypeError("trade_flow_tape_invalid_options");
  }
  let previousArrivalTime = null, outOfOrderArrivalCount = 0;
  const seen = new Set(), unique = [];
  for (let i = 0; i < inputTrades.length; i++) {
    const trade = inputTrades[i];
    if (!trade || typeof trade.tradeId !== "string" || !trade.tradeId ||
        !Number.isSafeInteger(trade.eventTime) || trade.eventTime <= 0 ||
        !positive(trade.price) || !positive(trade.quantity) ||
        typeof trade.buyerIsMaker !== "boolean") throw new TypeError("trade_flow_tape_invalid_trade_at_" + i);
    if (previousArrivalTime !== null && trade.eventTime < previousArrivalTime) outOfOrderArrivalCount++;
    previousArrivalTime = trade.eventTime;
    if (seen.has(trade.tradeId)) continue;
    seen.add(trade.tradeId);
    unique.push({ ...trade, _inputIndex: i });
  }
  const trades = unique.sort((a, b) => a.eventTime - b.eventTime || a._inputIndex - b._inputIndex);
  for (const trade of trades) delete trade._inputIndex;
  if (trades.length < 2) {
    return {
      rawTrades: inputTrades.length, uniqueTrades: trades.length,
      duplicateTradeIds: inputTrades.length - trades.length, outOfOrderArrivalCount,
      firstTradeTime: trades[0]?.eventTime ?? null, lastTradeTime: trades.at(-1)?.eventTime ?? null,
      anchorStepMs, warmupMs, forward1mMs, forward5mMs, sampleCount: 0, samples: []
    };
  }
  const firstTradeTime = trades[0].eventTime;
  const lastTradeTime = trades.at(-1).eventTime;
  const firstAnchor = firstTradeTime + warmupMs;
  const lastAnchor = lastTradeTime - forward5mMs;
  const samples = [];
  let baseIndex = -1;
  for (let anchorAt = firstAnchor; anchorAt <= lastAnchor; anchorAt += anchorStepMs) {
    while (baseIndex + 1 < trades.length && trades[baseIndex + 1].eventTime <= anchorAt) baseIndex++;
    if (baseIndex < 0) continue;
    const base = trades[baseIndex];
    const end1 = upperBound(trades, anchorAt + forward1mMs);
    const end5 = upperBound(trades, anchorAt + forward5mMs);
    const future1 = trades.slice(baseIndex + 1, end1);
    const future5 = trades.slice(baseIndex + 1, end5);
    samples.push({
      anchorAt,
      featureCutoffAt: anchorAt,
      lastPriceAtAnchor: base.price,
      flow: {
        "1m": computeTradeFlowFeatures(trades, anchorAt, MINUTE),
        "3m": computeTradeFlowFeatures(trades, anchorAt, 3 * MINUTE),
        "5m": computeTradeFlowFeatures(trades, anchorAt, 5 * MINUTE)
      },
      forward: {
        "1m": excursion(base.price, future1),
        "5m": excursion(base.price, future5)
      }
    });
  }
  return {
    rawTrades: inputTrades.length,
    uniqueTrades: trades.length,
    duplicateTradeIds: inputTrades.length - trades.length,
    outOfOrderArrivalCount,
    firstTradeTime,
    lastTradeTime,
    observedSpanMs: lastTradeTime - firstTradeTime,
    anchorStepMs, warmupMs, forward1mMs, forward5mMs,
    sampleCount: samples.length,
    samples
  };
}
