// Deterministic paper-ledger state transitions. No exchange/order APIs are used.
const SIDES = new Set(["LONG", "SHORT"]);
const TERMINAL = new Set(["NO_TRADE", "NOT_FILLED", "CLOSED", "CANCELLED"]);

export const DEFAULT_PAPER_DEPOSIT_USDT = 100;
export const DEFAULT_PAPER_POSITION_NOTIONAL_USDT = 10;

export function createPaperLedger(initialDepositUsdt = DEFAULT_PAPER_DEPOSIT_USDT,
                                  positionNotionalUsdt = DEFAULT_PAPER_POSITION_NOTIONAL_USDT) {
  if (!Number.isFinite(initialDepositUsdt) || initialDepositUsdt <= 0) {
    throw new TypeError("initialDepositUsdt must be a positive finite number");
  }
  if (!Number.isFinite(positionNotionalUsdt) || positionNotionalUsdt <= 0 || positionNotionalUsdt > initialDepositUsdt) {
    throw new TypeError("positionNotionalUsdt must be positive and no greater than the deposit");
  }
  return {
    initialDepositUsdt,
    positionNotionalUsdt,
    balanceUsdt: initialDepositUsdt,
    forecasts: [],
    trades: [],
    activeTradeId: null,
  };
}

function validateForecast(forecast) {
  if (!forecast || typeof forecast.id !== "string" || !forecast.id.trim()) {
    throw new TypeError("forecast.id is required");
  }
  if (!SIDES.has(forecast.side)) throw new TypeError("forecast.side must be LONG or SHORT");
  if (!Number.isFinite(forecast.createdAt) || !Number.isFinite(forecast.expiresAt) ||
      forecast.expiresAt <= forecast.createdAt) {
    throw new TypeError("forecast timestamps are invalid");
  }
  if (![forecast.entryMin, forecast.entryMax, forecast.takeProfit, forecast.stopLoss]
      .every(Number.isFinite) || forecast.entryMin <= 0 ||
      forecast.entryMax < forecast.entryMin || forecast.takeProfit <= 0 ||
      forecast.stopLoss <= 0) {
    throw new TypeError("forecast price levels are invalid");
  }
  if (forecast.side === "LONG" &&
      !(forecast.stopLoss < forecast.entryMin && forecast.takeProfit > forecast.entryMax)) {
    throw new TypeError("LONG levels must bracket the entry zone");
  }
  if (forecast.side === "SHORT" &&
      !(forecast.takeProfit < forecast.entryMin && forecast.stopLoss > forecast.entryMax)) {
    throw new TypeError("SHORT levels must bracket the entry zone");
  }
}

export function recordForecast(ledger, forecast) {
  validateForecast(forecast);
  if (ledger.forecasts.some(item => item.id === forecast.id)) {
    throw new Error("duplicate_forecast_id");
  }

  const item = Object.freeze({ ...forecast });
  let status;
  let reason = null;

  if (forecast.tradeAllowed !== true) {
    status = "NO_TRADE";
    reason = forecast.noTradeReason || "TRADE_PERMISSION_NOT_GRANTED";
  } else if (ledger.activeTradeId !== null) {
    const active = ledger.trades.find(trade => trade.id === ledger.activeTradeId);
    status = "OBSERVATION_ONLY";
    reason = active && active.side !== forecast.side
      ? "OPPOSITE_FORECAST_WHILE_ACTIVE"
      : "ONE_ACTIVE_TRADE_LIMIT";
  } else {
    status = "PENDING_ENTRY";
  }

  const stored = Object.freeze({ ...item, status, statusReason: reason });
  ledger.forecasts.push(stored);

  if (status === "PENDING_ENTRY") {
    const trade = {
      id: forecast.id,
      side: forecast.side,
      status: "PENDING_ENTRY",
      createdAt: forecast.createdAt,
      expiresAt: forecast.expiresAt,
      entryMin: forecast.entryMin,
      entryMax: forecast.entryMax,
      takeProfit: forecast.takeProfit,
      stopLoss: forecast.stopLoss,
      modelVersion: forecast.modelVersion || "unspecified",
      positionNotionalUsdt: ledger.positionNotionalUsdt,
      entryPrice: null,
      exitPrice: null,
      grossPnlUsdt: 0,
      costsUsdt: 0,
      netPnlUsdt: 0,
    };
    ledger.trades.push(trade);
    ledger.activeTradeId = trade.id;
  }

  return stored;
}

export function markNotFilled(ledger, tradeId, reason = "ENTRY_NOT_EXECUTABLE") {
  const trade = ledger.trades.find(item => item.id === tradeId);
  if (!trade || trade.status !== "PENDING_ENTRY") throw new Error("trade_not_pending");
  trade.status = "NOT_FILLED";
  trade.statusReason = reason;
  if (ledger.activeTradeId === tradeId) ledger.activeTradeId = null;
  const index = ledger.forecasts.findIndex(item => item.id === tradeId);
  if (index >= 0) ledger.forecasts[index] = Object.freeze({
    ...ledger.forecasts[index], status: "NOT_FILLED", statusReason: reason,
  });
  return trade;
}

export function getPaperLedgerStats(ledger) {
  const closed = ledger.trades.filter(item => item.status === "CLOSED");
  const wins = closed.filter(item => item.netPnlUsdt > 0);
  const losses = closed.filter(item => item.netPnlUsdt < 0);
  const grossProfit = wins.reduce((sum, item) => sum + item.netPnlUsdt, 0);
  const grossLoss = Math.abs(losses.reduce((sum, item) => sum + item.netPnlUsdt, 0));
  let peak = ledger.initialDepositUsdt;
  let equity = ledger.initialDepositUsdt;
  let maxDrawdownUsdt = 0;
  for (const trade of closed) {
    equity += trade.netPnlUsdt;
    peak = Math.max(peak, equity);
    maxDrawdownUsdt = Math.max(maxDrawdownUsdt, peak - equity);
  }
  return {
    initialDepositUsdt: ledger.initialDepositUsdt,
    balanceUsdt: ledger.balanceUsdt,
    netPnlUsdt: ledger.balanceUsdt - ledger.initialDepositUsdt,
    returnPct: (ledger.balanceUsdt / ledger.initialDepositUsdt - 1) * 100,
    forecastCount: ledger.forecasts.length,
    executedTradeCount: closed.length,
    winRatePct: closed.length ? wins.length / closed.length * 100 : null,
    expectancyUsdt: closed.length
      ? closed.reduce((sum, item) => sum + item.netPnlUsdt, 0) / closed.length : null,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null,
    maxDrawdownUsdt,
    activeTradeId: ledger.activeTradeId,
  };
}

export function markPaperTradeFilled(ledger, tradeId, execution) {
  const trade = ledger.trades.find(item => item.id === tradeId);
  if (!trade || trade.status !== "PENDING_ENTRY") throw new Error("trade_not_pending");
  if (ledger.activeTradeId !== tradeId) throw new Error("trade_not_active");
  if (!execution || !Number.isFinite(execution.entryPrice) ||
      !Number.isFinite(execution.filledAt) || execution.entryPrice <= 0 ||
      execution.filledAt < trade.createdAt || execution.filledAt >= trade.expiresAt ||
      execution.entryPrice < trade.entryMin || execution.entryPrice > trade.entryMax) {
    throw new TypeError("entry execution is outside the valid forecast window or zone");
  }
  trade.status = "OPEN";
  trade.entryPrice = execution.entryPrice;
  trade.filledAt = execution.filledAt;
  trade.entryExecutionSide = trade.side === "LONG" ? "ASK" : "BID";
  return trade;
}

export function closePaperTrade(ledger, tradeId, result) {
  const trade = ledger.trades.find(item => item.id === tradeId);
  if (!trade || trade.status !== "OPEN") {
    throw new Error("trade_not_open");
  }
  if (ledger.activeTradeId !== tradeId) throw new Error("trade_not_active");
  if (!result || !Number.isFinite(result.exitPrice) || result.exitPrice <= 0 ||
      !Number.isFinite(result.grossPnlUsdt) || !Number.isFinite(result.costsUsdt) ||
      result.costsUsdt < 0 || !Number.isFinite(result.closedAt) ||
      result.closedAt < trade.filledAt) {
    throw new TypeError("close result is invalid");
  }
  const net = result.grossPnlUsdt - result.costsUsdt;
  trade.status = "CLOSED";
  trade.exitPrice = result.exitPrice;
  trade.grossPnlUsdt = result.grossPnlUsdt;
  trade.costsUsdt = result.costsUsdt;
  trade.netPnlUsdt = net;
  trade.closedAt = result.closedAt;
  trade.closeReason = result.reason || "TIME_EXIT";
  ledger.balanceUsdt += net;
  ledger.activeTradeId = null;
  const index = ledger.forecasts.findIndex(item => item.id === tradeId);
  if (index >= 0) ledger.forecasts[index] = Object.freeze({
    ...ledger.forecasts[index], status: "CLOSED", closeReason: trade.closeReason,
  });
  return trade;
}
