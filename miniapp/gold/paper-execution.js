// Bid/Ask-aware paper execution arithmetic. No orders are sent to an exchange.
// Quantity, fee rate and slippage must be supplied explicitly; this module invents no sizing.
export function resolvePaperEntryQuote(side, quote) {
  if (!["LONG", "SHORT"].includes(side) || !quote ||
      !Number.isFinite(quote.bid) || !Number.isFinite(quote.ask) ||
      quote.bid <= 0 || quote.ask < quote.bid ||
      !Number.isFinite(quote.observedAt) || !Number.isFinite(quote.maxAgeMs) ||
      quote.maxAgeMs < 0 || !Number.isFinite(quote.maxSpread) || quote.maxSpread < 0 ||
      !Number.isFinite(quote.now) ||
      quote.now < quote.observedAt || quote.now - quote.observedAt > quote.maxAgeMs) {
    return { ready: false, reason: "INVALID_OR_STALE_BID_ASK" };
  }
  if (quote.ask - quote.bid > quote.maxSpread) {
    return { ready: false, reason: "SPREAD_TOO_WIDE", spread: quote.ask - quote.bid };
  }
  return {
    ready: true,
    price: side === "LONG" ? quote.ask : quote.bid,
    executionSide: side === "LONG" ? "ASK" : "BID",
    spread: quote.ask - quote.bid,
  };
}

export function calculatePaperClose(side, entryPrice, exitQuote, execution) {
  if (!["LONG", "SHORT"].includes(side) || !Number.isFinite(entryPrice) || entryPrice <= 0 ||
      !execution || !Number.isFinite(execution.quantity) || execution.quantity <= 0 ||
      !Number.isFinite(execution.feeRate) || execution.feeRate < 0 ||
      !Number.isFinite(execution.slippagePerUnit) || execution.slippagePerUnit < 0 ||
      !exitQuote || !Number.isFinite(exitQuote.bid) || !Number.isFinite(exitQuote.ask) ||
      exitQuote.bid <= 0 || exitQuote.ask < exitQuote.bid ||
      !Number.isFinite(exitQuote.observedAt) || !Number.isFinite(exitQuote.maxAgeMs) ||
      exitQuote.maxAgeMs < 0 || !Number.isFinite(exitQuote.maxSpread) || exitQuote.maxSpread < 0 ||
      !Number.isFinite(exitQuote.now) ||
      exitQuote.now < exitQuote.observedAt || exitQuote.now - exitQuote.observedAt > exitQuote.maxAgeMs) {
    return { ready: false, reason: "INVALID_EXECUTION_INPUT" };
  }

  if (exitQuote.ask - exitQuote.bid > exitQuote.maxSpread) {
    return { ready: false, reason: "SPREAD_TOO_WIDE", spread: exitQuote.ask - exitQuote.bid };
  }
  const exitPrice = side === "LONG" ? exitQuote.bid : exitQuote.ask;
  const direction = side === "LONG" ? 1 : -1;
  const grossPnlUsdt = (exitPrice - entryPrice) * direction * execution.quantity;
  const turnover = (entryPrice + exitPrice) * execution.quantity;
  const feesUsdt = turnover * execution.feeRate;
  const slippageUsdt = execution.slippagePerUnit * execution.quantity * 2;
  const costsUsdt = feesUsdt + slippageUsdt;
  return {
    ready: true,
    entryExecutionSide: side === "LONG" ? "ASK" : "BID",
    exitExecutionSide: side === "LONG" ? "BID" : "ASK",
    exitPrice,
    grossPnlUsdt,
    feesUsdt,
    slippageUsdt,
    costsUsdt,
    netPnlUsdt: grossPnlUsdt - costsUsdt,
    quantity: execution.quantity,
  };
}


export function evaluatePaperExitQuote(trade, quote) {
  if (!trade || !["LONG", "SHORT"].includes(trade.side) ||
      !Number.isFinite(trade.takeProfit) || !Number.isFinite(trade.stopLoss) ||
      !Number.isFinite(trade.expiresAt) || !Number.isFinite(trade.filledAt) ||
      !quote || !Number.isFinite(quote.bid) || !Number.isFinite(quote.ask) ||
      quote.bid <= 0 || quote.ask < quote.bid ||
      !Number.isFinite(quote.observedAt) || !Number.isFinite(quote.maxAgeMs) ||
      quote.maxAgeMs < 0 || !Number.isFinite(quote.maxSpread) || quote.maxSpread < 0 ||
      !Number.isFinite(quote.now) || quote.now < quote.observedAt ||
      quote.now - quote.observedAt > quote.maxAgeMs) {
    return { action: "REJECT", reason: "INVALID_OR_STALE_EXIT_QUOTE" };
  }
  if (quote.now < trade.filledAt) return { action: "IGNORE", reason: "QUOTE_BEFORE_ENTRY" };
  const spread = quote.ask - quote.bid;
  if (spread > quote.maxSpread) return { action: "HOLD_BLOCKED", reason: "SPREAD_TOO_WIDE", spread };
  // LONG exits execute on Bid; SHORT exits execute on Ask.
  const executable = trade.side === "LONG" ? quote.bid : quote.ask;
  const stopHit = trade.side === "LONG"
    ? executable <= trade.stopLoss : executable >= trade.stopLoss;
  const targetHit = trade.side === "LONG"
    ? executable >= trade.takeProfit : executable <= trade.takeProfit;
  if (stopHit) return { action: "CLOSE", reason: "SL", exitPrice: executable };
  if (targetHit) return { action: "CLOSE", reason: "TP", exitPrice: executable };
  if (quote.now >= trade.expiresAt) return { action: "CLOSE", reason: "TIME_EXIT", exitPrice: executable };
  return { action: "HOLD", executablePrice: executable, spread };
}
