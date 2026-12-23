// Deterministic research horizon selection. This is a rule-based estimate, not a probability.
export const ALLOWED_HORIZONS_MINUTES = Object.freeze([5, 7, 10, 15]);

export function selectForecastHorizon(input) {
  if (!input || !Number.isFinite(input.distanceToTarget) || input.distanceToTarget <= 0 ||
      !Number.isFinite(input.expectedMovePerMinute) || input.expectedMovePerMinute <= 0 ||
      !Number.isFinite(input.structureValidForMinutes) || input.structureValidForMinutes <= 0 ||
      !Number.isFinite(input.dataAgeSeconds) || input.dataAgeSeconds < 0) {
    return { ready: false, reason: "INVALID_OR_MISSING_HORIZON_INPUT" };
  }
  if (input.dataAgeSeconds > 30) {
    return { ready: false, reason: "STALE_MARKET_DATA" };
  }

  const estimatedMinutesToTarget = input.distanceToTarget / input.expectedMovePerMinute;
  const structuralCap = Math.min(15, input.structureValidForMinutes);
  const candidates = ALLOWED_HORIZONS_MINUTES.filter(
    minutes => minutes <= structuralCap && minutes >= estimatedMinutesToTarget * 1.15
  );
  if (!candidates.length) {
    return {
      ready: false,
      reason: "TARGET_NOT_FEASIBLE_WITHIN_VALID_STRUCTURE",
      estimatedMinutesToTarget,
    };
  }

  // Choose the shortest horizon that gives the estimated move a small execution buffer.
  const horizonMinutes = candidates[0];
  return {
    ready: true,
    horizonMinutes,
    estimatedMinutesToTarget,
    rationale: "SHORTEST_ALLOWED_HORIZON_WITH_15_PERCENT_TARGET_BUFFER",
  };
}

// Evaluate one completed OHLC candle. If TP and SL are both touched, SL wins.
// Caller must supply candles in chronological order and must not replay future data.
export function evaluatePaperTradeCandle(trade, candle) {
  if (!trade || !["LONG", "SHORT"].includes(trade.side) ||
      !Number.isFinite(trade.entryPrice) || trade.entryPrice <= 0 ||
      !Number.isFinite(trade.takeProfit) || !Number.isFinite(trade.stopLoss) ||
      !Number.isFinite(trade.expiresAt) || !candle ||
      ![candle.time, candle.open, candle.high, candle.low, candle.close]
        .every(Number.isFinite) || candle.low <= 0 ||
      candle.high < Math.max(candle.open, candle.close) ||
      candle.low > Math.min(candle.open, candle.close)) {
    return { action: "REJECT", reason: "INVALID_TRADE_OR_CANDLE" };
  }
  if (candle.time < (trade.filledAt ?? trade.createdAt)) return { action: "IGNORE", reason: "CANDLE_BEFORE_ENTRY" };

  const long = trade.side === "LONG";
  const stopHit = long ? candle.low <= trade.stopLoss : candle.high >= trade.stopLoss;
  const targetHit = long ? candle.high >= trade.takeProfit : candle.low <= trade.takeProfit;

  if (stopHit) {
    const gapExit = long
      ? (candle.open < trade.stopLoss ? candle.open : trade.stopLoss)
      : (candle.open > trade.stopLoss ? candle.open : trade.stopLoss);
    return { action: "CLOSE", reason: "SL", exitPrice: gapExit, conservativeAmbiguousBar: targetHit };
  }
  if (targetHit) {
    const gapExit = long
      ? (candle.open > trade.takeProfit ? candle.open : trade.takeProfit)
      : (candle.open < trade.takeProfit ? candle.open : trade.takeProfit);
    return { action: "CLOSE", reason: "TP", exitPrice: gapExit, conservativeAmbiguousBar: false };
  }
  if (candle.time >= trade.expiresAt) {
    return { action: "CLOSE", reason: "TIME_EXIT", exitPrice: candle.close, conservativeAmbiguousBar: false };
  }
  return { action: "HOLD" };
}
