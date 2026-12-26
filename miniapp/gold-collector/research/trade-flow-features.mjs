// Research-only order-flow features. This does not emit signals or alter entry validation.
export function computeTradeFlowFeatures(trades, endTime, windowMs) {
  if (!Array.isArray(trades) || !Number.isSafeInteger(endTime) || endTime <= 0 ||
      !Number.isSafeInteger(windowMs) || windowMs <= 0) throw new TypeError('invalid_trade_flow_window');
  const startTime = endTime - windowMs;
  const seen = new Set();
  const eligible = [];
  let outOfOrderCount = 0;
  let previousTime = null;
  for (const trade of trades) {
    if (!trade || typeof trade.tradeId !== 'string' || !trade.tradeId ||
        !Number.isSafeInteger(trade.eventTime) || trade.eventTime <= 0 ||
        !Number.isFinite(trade.price) || trade.price <= 0 ||
        !Number.isFinite(trade.quantity) || trade.quantity <= 0 ||
        typeof trade.buyerIsMaker !== 'boolean') throw new TypeError('invalid_normalized_trade');
    if (previousTime !== null && trade.eventTime < previousTime) outOfOrderCount++;
    previousTime = trade.eventTime;
    if (seen.has(trade.tradeId)) continue;
    seen.add(trade.tradeId);
    if (trade.eventTime > startTime && trade.eventTime <= endTime) eligible.push(trade);
  }
  eligible.sort((a,b) => a.eventTime - b.eventTime);
  let buyAggressorQty = 0, sellAggressorQty = 0, notional = 0;
  let buyAggressorTrades = 0, sellAggressorTrades = 0;
  for (const trade of eligible) {
    notional += trade.price * trade.quantity;
    // BingX m=true means buyer is maker, so the aggressing side is SELL.
    if (trade.buyerIsMaker) {
      sellAggressorQty += trade.quantity;
      sellAggressorTrades++;
    } else {
      buyAggressorQty += trade.quantity;
      buyAggressorTrades++;
    }
  }
  const totalAggressorQty = buyAggressorQty + sellAggressorQty;
  const first = eligible[0] ?? null, last = eligible.at(-1) ?? null;
  return {
    windowStart: startTime, windowEnd: endTime, windowMs,
    tradeCount: eligible.length, buyAggressorTrades, sellAggressorTrades,
    buyAggressorQty, sellAggressorQty,
    signedAggressorDelta: buyAggressorQty - sellAggressorQty,
    aggressorImbalance: totalAggressorQty > 0 ? (buyAggressorQty - sellAggressorQty) / totalAggressorQty : null,
    totalAggressorQty,
    vwap: totalAggressorQty > 0 ? notional / totalAggressorQty : null,
    firstPrice: first?.price ?? null, lastPrice: last?.price ?? null,
    priceChangeBps: first && last ? ((last.price - first.price) / first.price) * 10_000 : null,
    eventTimeSpanMs: first && last ? last.eventTime - first.eventTime : null,
    outOfOrderCount,
    duplicateTradeIds: trades.length - seen.size
  };
}
