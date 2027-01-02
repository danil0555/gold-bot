// Pure manual-entry freshness primitives shared by the read-only Worker and Mini App checks.
export const DEFAULT_MAX_QUOTE_AGE_MS = 2_000;

export function validateManualEntry(forecast, quote, now = Date.now(), options = {}) {
  const maxQuoteAgeMs = options.maxQuoteAgeMs ?? DEFAULT_MAX_QUOTE_AGE_MS;
  const maxSpread = options.maxSpread;
  const reject = reason => ({ ok: false, state: "NO_ENTRY", reason });

  if (!forecast || !["LONG", "SHORT"].includes(forecast.side) ||
      ![forecast.createdAt, forecast.expiresAt, forecast.entryMin, forecast.entryMax,
        forecast.takeProfit, forecast.stopLoss].every(Number.isFinite) ||
      forecast.expiresAt <= forecast.createdAt ||
      forecast.entryMin <= 0 || forecast.entryMax < forecast.entryMin ||
      forecast.takeProfit <= 0 || forecast.stopLoss <= 0 ||
      !Number.isFinite(now)) return reject("INVALID_FORECAST");

  if (now < forecast.createdAt) return reject("FORECAST_FROM_FUTURE");
  if (now >= forecast.expiresAt) return reject("FORECAST_EXPIRED");

  if (!quote || ![quote.bid, quote.ask, quote.observedAt, quote.receivedAt].every(Number.isFinite) ||
      quote.bid <= 0 || quote.ask < quote.bid ||
      !Number.isFinite(maxQuoteAgeMs) || maxQuoteAgeMs < 0 ||
      !Number.isFinite(maxSpread) || maxSpread < 0) return reject("INVALID_QUOTE");

  const quoteAgeMs = now - quote.receivedAt;
  const quoteEventAgeMs = now - quote.observedAt;
  const maxClockDeltaMs = options.maxClockDeltaMs ?? 15_000;
  if (quoteAgeMs < 0) return reject("QUOTE_RECEIPT_FROM_FUTURE");
  if (quoteAgeMs > maxQuoteAgeMs) return reject("QUOTE_STALE");
  if (Math.abs(quote.receivedAt - quote.observedAt) > maxClockDeltaMs) {
    return reject("EXCHANGE_CLOCK_SKEW");
  }
  if (quoteEventAgeMs < -maxClockDeltaMs) return reject("QUOTE_EVENT_FROM_FUTURE");
  if (quoteEventAgeMs > maxQuoteAgeMs) return reject("QUOTE_EVENT_STALE");

  const spread = quote.ask - quote.bid;
  if (spread > maxSpread) return reject("SPREAD_TOO_WIDE");

  // A manual LONG buys at Ask; a manual SHORT sells at Bid.
  const executableEntry = forecast.side === "LONG" ? quote.ask : quote.bid;
  if (executableEntry < forecast.entryMin || executableEntry > forecast.entryMax) {
    return reject("PRICE_OUTSIDE_ENTRY_ZONE");
  }

  const reward = forecast.side === "LONG"
    ? forecast.takeProfit - executableEntry
    : executableEntry - forecast.takeProfit;
  const risk = forecast.side === "LONG"
    ? executableEntry - forecast.stopLoss
    : forecast.stopLoss - executableEntry;
  if (!(reward > 0) || !(risk > 0)) return reject("INVALID_TP_SL_GEOMETRY");

  return {
    ok: true,
    state: "ENTRY_CHECK_PASSED",
    side: forecast.side,
    executableEntry,
    bid: quote.bid,
    ask: quote.ask,
    spread,
    quoteAgeMs,
    quoteEventAgeMs,
    observedAt: quote.observedAt,
    receivedAt: quote.receivedAt,
    expiresAt: forecast.expiresAt,
    rewardDistance: reward,
    riskDistance: risk,
    grossRewardRiskRatio: reward / risk,
    // This is a quote/geometry check only. Fees, slippage, funding, fill probability
    // and Telegram/UI transit delay still require separate conservative validation.
    executionScope: "FRESH_QUOTE_AND_ENTRY_GEOMETRY_ONLY"
  };
}


/**
 * Second-stage, research-only net-edge gate.
 * Costs are conservative per-unit price amounts plus fee rates; they must come
 * from a versioned, current contract-specific cost model. This does not predict
 * fills or turn a quote check into a guaranteed execution.
 */
export function validateManualEntryNetEdge(quoteCheck, forecast, costs, now = Date.now(), options = {}) {
  const reject = reason => ({ ok: false, state: "NO_ENTRY", reason });
  const maxCostAgeMs = options.maxCostAgeMs ?? 24 * 60 * 60 * 1000;
  const minNetRewardRiskRatio = options.minNetRewardRiskRatio;
  const maxQuoteAgeMs = options.maxQuoteAgeMs ?? DEFAULT_MAX_QUOTE_AGE_MS;
  const maxClockDeltaMs = options.maxClockDeltaMs ?? 15_000;

  if (!quoteCheck?.ok || quoteCheck.executionScope !== "FRESH_QUOTE_AND_DEPTH_VALIDATED" ||
      !forecast || !costs || !Number.isFinite(now) ||
      !Number.isFinite(minNetRewardRiskRatio) || minNetRewardRiskRatio <= 0 ||
      !Number.isFinite(maxCostAgeMs) || maxCostAgeMs < 0) {
    return reject("INVALID_NET_EDGE_INPUT");
  }

  const entryPrice = quoteCheck.entryPrice ?? quoteCheck.executableEntry;
  const numeric = [
    costs.entryFeeRate, costs.exitFeeRate,
    costs.entrySlippagePerUnit, costs.targetExitSlippagePerUnit,
    costs.stopExitSlippagePerUnit, costs.fundingCostPerUnit,
    costs.capturedAt, forecast.createdAt, forecast.expiresAt,
    forecast.entryMin, forecast.entryMax, forecast.takeProfit, forecast.stopLoss,
    quoteCheck.executableEntry, entryPrice, quoteCheck.rewardDistance, quoteCheck.riskDistance,
    quoteCheck.receivedAt, quoteCheck.observedAt, quoteCheck.expiresAt,
    maxQuoteAgeMs, maxClockDeltaMs
  ];
  if (!numeric.every(Number.isFinite) ||
      numeric.some(x => x < 0) ||
      costs.entryFeeRate > 1 || costs.exitFeeRate > 1 ||
      !['LONG', 'SHORT'].includes(forecast.side) || quoteCheck.side !== forecast.side ||
      forecast.expiresAt <= now || forecast.createdAt > now ||
      quoteCheck.expiresAt !== forecast.expiresAt ||
      !Number.isFinite(maxQuoteAgeMs) || maxQuoteAgeMs < 0 ||
      !Number.isFinite(maxClockDeltaMs) || maxClockDeltaMs < 0 ||
      now - quoteCheck.receivedAt < 0 || now - quoteCheck.receivedAt > maxQuoteAgeMs ||
      now - quoteCheck.observedAt > maxQuoteAgeMs ||
      now - quoteCheck.observedAt < -maxClockDeltaMs ||
      forecast.entryMin <= 0 || forecast.entryMax < forecast.entryMin ||
      entryPrice < forecast.entryMin || entryPrice > forecast.entryMax ||
      !['COMPLETE', 'NOT_APPLICABLE'].includes(costs.fundingCoverage) ||
      (costs.fundingCoverage === 'NOT_APPLICABLE' && costs.fundingCostPerUnit !== 0) ||
      typeof costs.feeScheduleId !== 'string' || !costs.feeScheduleId.trim() ||
      typeof costs.costModelVersion !== 'string' || !costs.costModelVersion.trim()) {
    return reject('COST_INPUTS_INCOMPLETE');
  }

  const expectedReward = forecast.side === 'LONG'
    ? forecast.takeProfit - entryPrice : entryPrice - forecast.takeProfit;
  const expectedRisk = forecast.side === 'LONG'
    ? entryPrice - forecast.stopLoss : forecast.stopLoss - entryPrice;
  const tolerance = Math.max(1e-8, entryPrice * 1e-9);
  if (!(expectedReward > 0) || !(expectedRisk > 0) ||
      Math.abs(quoteCheck.rewardDistance - expectedReward) > tolerance ||
      Math.abs(quoteCheck.riskDistance - expectedRisk) > tolerance) {
    return reject('ENTRY_GEOMETRY_MISMATCH');
  }

  if (costs.capturedAt > now) return reject('COST_MODEL_FROM_FUTURE');
  if (now - costs.capturedAt > maxCostAgeMs) return reject('COST_MODEL_STALE');

  const entryFee = entryPrice * costs.entryFeeRate;
  const targetExitFee = forecast.takeProfit * costs.exitFeeRate;
  const stopExitFee = forecast.stopLoss * costs.exitFeeRate;
  const targetCosts = entryFee + targetExitFee + costs.entrySlippagePerUnit +
    costs.targetExitSlippagePerUnit + costs.fundingCostPerUnit;
  const stopCosts = entryFee + stopExitFee + costs.entrySlippagePerUnit +
    costs.stopExitSlippagePerUnit + costs.fundingCostPerUnit;
  const netReward = expectedReward - targetCosts;
  const netRisk = expectedRisk + stopCosts;
  if (!(netReward > 0) || !(netRisk > 0)) return reject("NET_REWARD_NON_POSITIVE");

  const netRewardRiskRatio = netReward / netRisk;
  if (netRewardRiskRatio < minNetRewardRiskRatio) return reject("NET_EDGE_TOO_LOW");

  return {
    ok: true,
    state: "NET_EDGE_PASSED",
    netReward,
    netRisk,
    netRewardRiskRatio,
    targetRoundTripCosts: targetCosts,
    stopRoundTripCosts: stopCosts,
    feeScheduleId: costs.feeScheduleId,
    costModelVersion: costs.costModelVersion,
    costModelCapturedAt: costs.capturedAt,
    fundingCoverage: costs.fundingCoverage,
    executionScope: "COST_ADJUSTED_ESTIMATE_NOT_FILL_GUARANTEE"
  };
}


/**
 * Estimate a market order against a captured depth snapshot.
 * orderQuantity MUST use exactly the same quantity unit as the depth levels.
 * This function deliberately does not convert USDT notional into contracts.
 */
export function estimateDepthExecution(book, side, orderQuantity, now = Date.now(), options = {}) {
  const reject = reason => ({ ok: false, state: "NO_ENTRY", reason });
  const maxBookAgeMs = options.maxBookAgeMs ?? 2_000;
  if (!book || !["LONG", "SHORT"].includes(side) ||
      !Number.isFinite(orderQuantity) || orderQuantity <= 0 ||
      !Number.isFinite(book.receivedAt) || !Number.isFinite(now) ||
      !Number.isFinite(maxBookAgeMs) || maxBookAgeMs < 0) {
    return reject("INVALID_DEPTH_INPUT");
  }
  const bookAgeMs = now - book.receivedAt;
  if (bookAgeMs < 0) return reject("DEPTH_FROM_FUTURE");
  if (bookAgeMs > maxBookAgeMs) return reject("DEPTH_STALE");

  const levels = side === "LONG" ? book.asks : book.bids;
  if (!Array.isArray(levels) || levels.length === 0) return reject("DEPTH_MISSING");
  const parsed = [];
  let previousPrice = null;
  for (const level of levels) {
    if (!Array.isArray(level) || level.length < 2) return reject("DEPTH_MALFORMED");
    const price = Number(level[0]), quantity = Number(level[1]);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
      return reject("DEPTH_MALFORMED");
    }
    if (previousPrice !== null &&
        (side === "LONG" ? price < previousPrice : price > previousPrice)) {
      return reject("DEPTH_UNSORTED");
    }
    previousPrice = price;
    parsed.push({ price, quantity });
  }

  let remaining = orderQuantity;
  let totalCost = 0;
  let worstFillPrice = null;
  for (const level of parsed) {
    const filled = Math.min(remaining, level.quantity);
    totalCost += filled * level.price;
    remaining -= filled;
    if (filled > 0) worstFillPrice = level.price;
    if (remaining <= Math.max(orderQuantity * 1e-12, Number.EPSILON)) break;
  }
  if (remaining > Math.max(orderQuantity * 1e-12, Number.EPSILON)) {
    return {
      ...reject("INSUFFICIENT_BOOK_DEPTH"),
      availableQuantity: parsed.reduce((sum, level) => sum + level.quantity, 0),
      requestedQuantity: orderQuantity
    };
  }

  const bestPrice = parsed[0].price;
  const averagePrice = totalCost / orderQuantity;
  const slippagePerUnit = side === "LONG"
    ? averagePrice - bestPrice
    : bestPrice - averagePrice;
  if (!Number.isFinite(averagePrice) || !Number.isFinite(slippagePerUnit) || slippagePerUnit < 0) {
    return reject("INVALID_DEPTH_EXECUTION_ESTIMATE");
  }
  return {
    ok: true,
    state: "DEPTH_EXECUTION_ESTIMATED",
    side,
    requestedQuantity: orderQuantity,
    bestPrice,
    averagePrice,
    worstFillPrice,
    slippagePerUnit,
    bookAgeMs,
    executionScope: "DEPTH_VWAP_ESTIMATE_NOT_FILL_GUARANTEE"
  };
}


/**
 * Require a fresh REST depth snapshot to agree with the separately captured
 * bookTicker top of book before using depth for market-impact estimation.
 */
export function validateDepthSnapshot(depth, quote, now = Date.now(), options = {}) {
  const reject = reason => ({ ok: false, state: "NO_ENTRY", reason });
  const maxDepthAgeMs = options.maxDepthAgeMs ?? 2_000;
  const maxSnapshotSkewMs = options.maxSnapshotSkewMs ?? 1_500;
  const maxClockDeltaMs = options.maxClockDeltaMs ?? 15_000;
  const priceTolerance = options.priceTolerance ?? 1e-8;

  if (!depth || !quote || !Number.isFinite(now) ||
      ![depth.receivedAt, depth.observedAt, quote.receivedAt, quote.observedAt,
        quote.bid, quote.ask].every(Number.isFinite) ||
      !Array.isArray(depth.bids) || !Array.isArray(depth.asks) ||
      depth.bids.length === 0 || depth.asks.length === 0 ||
      ![maxDepthAgeMs, maxSnapshotSkewMs, maxClockDeltaMs, priceTolerance].every(Number.isFinite) ||
      maxDepthAgeMs < 0 || maxSnapshotSkewMs < 0 || maxClockDeltaMs < 0 || priceTolerance < 0) {
    return reject("INVALID_DEPTH_SNAPSHOT");
  }

  const depthAgeMs = now - depth.receivedAt;
  const depthEventAgeMs = now - depth.observedAt;
  if (depthAgeMs < 0) return reject("DEPTH_FROM_FUTURE");
  if (depthAgeMs > maxDepthAgeMs) return reject("DEPTH_STALE");
  if (Math.abs(depth.receivedAt - depth.observedAt) > maxClockDeltaMs) {
    return reject("DEPTH_CLOCK_SKEW");
  }
  if (depthEventAgeMs < -maxClockDeltaMs) return reject("DEPTH_EVENT_FROM_FUTURE");
  if (depthEventAgeMs > maxDepthAgeMs) return reject("DEPTH_EVENT_STALE");
  const snapshotSkewMs = Math.abs(depth.receivedAt - quote.receivedAt);
  if (snapshotSkewMs > maxSnapshotSkewMs) return reject("DEPTH_QUOTE_TIME_SKEW");

  const bestBid = Number(depth.bids[0]?.[0]);
  const bestAsk = Number(depth.asks[0]?.[0]);
  if (!Number.isFinite(bestBid) || !Number.isFinite(bestAsk) ||
      Math.abs(bestBid - quote.bid) > priceTolerance ||
      Math.abs(bestAsk - quote.ask) > priceTolerance) {
    return reject("DEPTH_QUOTE_MISMATCH");
  }
  return {
    ok: true,
    state: "DEPTH_QUOTE_MATCHED",
    bestBid,
    bestAsk,
    depthAgeMs,
    depthEventAgeMs,
    snapshotSkewMs,
    executionScope: "FRESH_REST_DEPTH_MATCHED_TO_BOOK_TICKER"
  };
}


/**
 * Compose the point-in-time forecast, best bid/ask and depth checks.
 * Net-edge validation must consume this combined snapshot, not quote-only data.
 */
export function validateManualEntrySnapshot(forecast, quote, depth, now = Date.now(), options = {}) {
  const quoteCheck = validateManualEntry(forecast, quote, now, options.quote ?? options);
  if (!quoteCheck.ok) return quoteCheck;
  const depthCheck = validateDepthSnapshot(depth, quote, now, options.depth ?? {});
  if (!depthCheck.ok) return depthCheck;
  return {
    ...quoteCheck,
    state: "ENTRY_SNAPSHOT_VALIDATED",
    depthSnapshot: depthCheck,
    executionScope: "FRESH_QUOTE_AND_DEPTH_VALIDATED"
  };
}


/**
 * Convert a USDT notional into BingX contract quantity and matching depth
 * base-asset quantity. contractSize converts contract units to base-asset
 * units; REST depth quantities are already base-asset quantities.
 */
export function calculateManualOrderSizing(notionalUsdt, price, contractSize,
  quantityPrecision, minQuantity, minNotionalUsdt) {
  const reject = reason => ({ ok: false, state: "NO_ENTRY", reason });
  if (![notionalUsdt, price, contractSize, minQuantity, minNotionalUsdt].every(Number.isFinite) ||
      notionalUsdt <= 0 || price <= 0 || contractSize <= 0 ||
      !Number.isInteger(quantityPrecision) || quantityPrecision < 0 || quantityPrecision > 12 ||
      minQuantity <= 0 || minNotionalUsdt <= 0) {
    return reject("INVALID_ORDER_SIZING_INPUT");
  }
  const scale = 10 ** quantityPrecision;
  const rawOrderQuantity = notionalUsdt / (price * contractSize);
  const orderQuantity = Math.floor(rawOrderQuantity * scale + 1e-10) / scale;
  if (!(orderQuantity > 0) || orderQuantity < minQuantity) {
    return reject("POSITION_BELOW_MIN_QUANTITY");
  }
  const depthBaseAssetQuantity = orderQuantity * contractSize;
  const actualNotionalUsdt = depthBaseAssetQuantity * price;
  if (!(actualNotionalUsdt >= minNotionalUsdt)) {
    return reject("POSITION_BELOW_MIN_NOTIONAL");
  }
  return {
    ok: true,
    state: "ORDER_SIZE_VALIDATED",
    requestedNotionalUsdt: notionalUsdt,
    orderQuantity,
    depthBaseAssetQuantity,
    actualNotionalUsdt,
    contractSize,
    quantityPrecision,
    executionScope: "SIZING_ONLY_NOT_FILL_GUARANTEE"
  };
}
