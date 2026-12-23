// Persistent D1 repository for the isolated GOLD SCALPER virtual ledger.
// All mutations use D1 batch transactions; no exchange or order API is called.
const ACCOUNT_ID = "gold-scalper-default";
const ACTIVE = "('PENDING_ENTRY', 'OPEN')";

function requiredText(value, name) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(name + " is required");
  return value.trim();
}
function finitePositive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new TypeError(name + " must be positive and finite");
  return value;
}
function makeEvent(db, eventKey, eventType, forecastId, tradeId, occurredAt, payload) {
  return db.prepare(
    "INSERT OR IGNORE INTO paper_events (event_id, event_key, event_type, forecast_id, trade_id, occurred_at, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), eventKey, eventType, forecastId, tradeId, occurredAt, JSON.stringify(payload ?? {}));
}

export async function getPaperSnapshot(db, { forecastLimit = 30, tradeLimit = 30 } = {}) {
  if (!db) throw new TypeError("D1 binding is required");
  const [account, activeTrade, forecasts, trades, totals] = await Promise.all([
    db.prepare("SELECT * FROM paper_accounts WHERE account_id = ?").bind(ACCOUNT_ID).first(),
    db.prepare("SELECT * FROM paper_trades WHERE status IN " + ACTIVE + " ORDER BY created_at LIMIT 1").first(),
    db.prepare("SELECT * FROM paper_forecasts ORDER BY created_at DESC LIMIT ?").bind(Math.max(1, Math.min(100, forecastLimit))).all(),
    db.prepare("SELECT * FROM paper_trades ORDER BY created_at DESC LIMIT ?").bind(Math.max(1, Math.min(100, tradeLimit))).all(),
    db.prepare("SELECT COUNT(*) AS closed_count, SUM(CASE WHEN net_pnl_usdt > 0 THEN 1 ELSE 0 END) AS wins, COALESCE(SUM(net_pnl_usdt), 0) AS net_pnl, COALESCE(MAX(CASE WHEN status = 'CLOSED' THEN closed_at END), 0) AS last_close_at FROM paper_trades WHERE status = 'CLOSED'").first()
  ]);
  if (!account) throw new Error("paper_account_not_initialized");
  const closedCount = Number(totals?.closed_count ?? 0);
  const wins = Number(totals?.wins ?? 0);
  return {
    account,
    activeTrade: activeTrade ?? null,
    forecasts: forecasts?.results ?? [],
    trades: trades?.results ?? [],
    stats: {
      closedTrades: closedCount,
      wins,
      losses: closedCount - wins,
      winRatePct: closedCount ? wins / closedCount * 100 : null,
      netPnlUsdt: Number(totals?.net_pnl ?? 0),
      lastCloseAt: Number(totals?.last_close_at ?? 0) || null
    }
  };
}

export async function recordPaperForecast(db, input) {
  if (!db) throw new TypeError("D1 binding is required");
  const id = requiredText(input?.id, "forecast.id");
  const side = input?.side;
  if (side !== "LONG" && side !== "SHORT") throw new TypeError("forecast.side must be LONG or SHORT");
  const createdAt = finitePositive(input.createdAt, "forecast.createdAt");
  const expiresAt = finitePositive(input.expiresAt, "forecast.expiresAt");
  if (expiresAt <= createdAt) throw new TypeError("forecast expiry must follow creation");
  const entryMin = finitePositive(input.entryMin, "forecast.entryMin");
  const entryMax = finitePositive(input.entryMax, "forecast.entryMax");
  const takeProfit = finitePositive(input.takeProfit, "forecast.takeProfit");
  const stopLoss = finitePositive(input.stopLoss, "forecast.stopLoss");
  if (entryMax < entryMin ||
      (side === "LONG" && !(stopLoss < entryMin && takeProfit > entryMax)) ||
      (side === "SHORT" && !(takeProfit < entryMin && stopLoss > entryMax))) {
    throw new TypeError("forecast price levels are invalid");
  }
  const tradeAllowed = input.tradeAllowed === true;
  const modelVersion = requiredText(input.modelVersion ?? "gold-shadow-v1", "forecast.modelVersion");
  const statusReason = tradeAllowed ? null : (input.noTradeReason || "TRADE_PERMISSION_NOT_GRANTED");
  const payload = JSON.stringify(input.payload ?? {});
  const score = Number.isFinite(input.score) ? input.score : null;

  const statements = [
    db.prepare(
      "INSERT INTO paper_forecasts (forecast_id, created_at, expires_at, side, status, status_reason, entry_min, entry_max, take_profit, stop_loss, model_version, score, source_m1_open_time, source_m5_open_time, source_quote_observed_at, payload_json) VALUES (?, ?, ?, ?, CASE WHEN ? = 0 THEN 'NO_TRADE' WHEN NOT EXISTS (SELECT 1 FROM paper_accounts WHERE account_id = ? AND balance_usdt >= position_notional_usdt) THEN 'NO_TRADE' WHEN NOT EXISTS (SELECT 1 FROM contract_specs WHERE symbol = 'NCCOGOLD2USD-USDT' AND taker_fee_rate IS NOT NULL) THEN 'NO_TRADE' WHEN EXISTS (SELECT 1 FROM paper_trades WHERE status IN " + ACTIVE + ") THEN 'OBSERVATION_ONLY' ELSE 'PENDING_ENTRY' END, CASE WHEN ? = 0 THEN ? WHEN NOT EXISTS (SELECT 1 FROM paper_accounts WHERE account_id = ? AND balance_usdt >= position_notional_usdt) THEN 'INSUFFICIENT_PAPER_BALANCE' WHEN NOT EXISTS (SELECT 1 FROM contract_specs WHERE symbol = 'NCCOGOLD2USD-USDT' AND taker_fee_rate IS NOT NULL) THEN 'CONTRACT_SPECS_UNAVAILABLE' WHEN EXISTS (SELECT 1 FROM paper_trades WHERE status IN " + ACTIVE + ") THEN CASE WHEN EXISTS (SELECT 1 FROM paper_trades WHERE status IN " + ACTIVE + " AND side != ?) THEN 'OPPOSITE_FORECAST_WHILE_ACTIVE' ELSE 'ONE_ACTIVE_TRADE_LIMIT' END ELSE NULL END, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, createdAt, expiresAt, side, tradeAllowed ? 1 : 0, ACCOUNT_ID,
      tradeAllowed ? 1 : 0, statusReason, ACCOUNT_ID, side,
      entryMin, entryMax, takeProfit, stopLoss, modelVersion, score,
      input.sourceM1OpenTime ?? null, input.sourceM5OpenTime ?? null,
      input.sourceQuoteObservedAt ?? null, payload),
    db.prepare(
      "INSERT INTO paper_trades (trade_id, forecast_id, side, status, created_at, expires_at, position_notional_usdt, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, entry_min, entry_max, take_profit, stop_loss, model_version) SELECT f.forecast_id, f.forecast_id, f.side, 'PENDING_ENTRY', f.created_at, f.expires_at, a.position_notional_usdt, c.contract_size, c.quantity_precision, c.price_precision, c.maker_fee_rate, c.taker_fee_rate, c.min_quantity, c.min_notional_usdt, f.entry_min, f.entry_max, f.take_profit, f.stop_loss, f.model_version FROM paper_forecasts f JOIN paper_accounts a ON a.account_id = ? JOIN contract_specs c ON c.symbol = 'NCCOGOLD2USD-USDT' WHERE f.forecast_id = ? AND f.status = 'PENDING_ENTRY' AND a.balance_usdt >= a.position_notional_usdt AND c.taker_fee_rate IS NOT NULL AND NOT EXISTS (SELECT 1 FROM paper_trades WHERE status IN " + ACTIVE + ")"
    ).bind(ACCOUNT_ID, id),
    db.prepare(
      "UPDATE paper_accounts SET active_trade_id = ?, state_version = state_version + 1, updated_at = ? WHERE account_id = ? AND active_trade_id IS NULL AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'PENDING_ENTRY')"
    ).bind(id, createdAt, ACCOUNT_ID, id),
    makeEvent(db, "forecast:" + id + ":created", "FORECAST_CREATED", id, null, createdAt, { side, tradeAllowed })
  ];
  await db.batch(statements);
  return db.prepare("SELECT * FROM paper_forecasts WHERE forecast_id = ?").bind(id).first();
}

export async function markPaperNotFilled(db, tradeId, occurredAt, reason = "ENTRY_NOT_EXECUTABLE") {
  const id = requiredText(tradeId, "tradeId");
  finitePositive(occurredAt, "occurredAt");
  const statements = [
    db.prepare("UPDATE paper_trades SET status = 'NOT_FILLED', status_reason = ? WHERE trade_id = ? AND status = 'PENDING_ENTRY' AND EXISTS (SELECT 1 FROM paper_accounts WHERE account_id = ? AND active_trade_id = ?)").bind(reason, id, ACCOUNT_ID, id),
    db.prepare("UPDATE paper_accounts SET active_trade_id = NULL, state_version = state_version + 1, updated_at = ? WHERE account_id = ? AND active_trade_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'NOT_FILLED')").bind(occurredAt, ACCOUNT_ID, id, id),
    db.prepare("UPDATE paper_forecasts SET status = 'NOT_FILLED', status_reason = ? WHERE forecast_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'NOT_FILLED')").bind(reason, id, id),
    db.prepare("INSERT OR IGNORE INTO paper_events (event_id, event_key, event_type, forecast_id, trade_id, occurred_at, payload_json) SELECT ?, ?, 'TRADE_NOT_FILLED', forecast_id, trade_id, ?, ? FROM paper_trades WHERE trade_id = ? AND status = 'NOT_FILLED'").bind(crypto.randomUUID(), "trade:" + id + ":not-filled", occurredAt, JSON.stringify({ reason }), id)
  ];
  const results = await db.batch(statements);
  if (!Number(results?.[0]?.meta?.changes ?? 0)) throw new Error("trade_not_pending_or_not_active");
  return db.prepare("SELECT * FROM paper_trades WHERE trade_id = ?").bind(id).first();
}

export async function expirePendingPaperTrade(db, now) {
  finitePositive(now, "now");
  const trade = await db.prepare(
    "SELECT t.* FROM paper_trades t JOIN paper_accounts a ON a.account_id = ? AND a.active_trade_id = t.trade_id WHERE t.status = 'PENDING_ENTRY' AND t.expires_at <= ?"
  ).bind(ACCOUNT_ID, now).first();
  if (!trade) return null;
  const id = trade.trade_id;
  const statements = [
    db.prepare("UPDATE paper_trades SET status = 'NOT_FILLED', status_reason = 'ENTRY_WINDOW_EXPIRED' WHERE trade_id = ? AND status = 'PENDING_ENTRY' AND expires_at <= ? AND EXISTS (SELECT 1 FROM paper_accounts WHERE account_id = ? AND active_trade_id = ?)").bind(id, now, ACCOUNT_ID, id),
    db.prepare("UPDATE paper_accounts SET active_trade_id = NULL, state_version = state_version + 1, updated_at = ? WHERE account_id = ? AND active_trade_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'NOT_FILLED' AND status_reason = 'ENTRY_WINDOW_EXPIRED')").bind(now, ACCOUNT_ID, id, id),
    db.prepare("UPDATE paper_forecasts SET status = 'NOT_FILLED', status_reason = 'ENTRY_WINDOW_EXPIRED' WHERE forecast_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'NOT_FILLED' AND status_reason = 'ENTRY_WINDOW_EXPIRED')").bind(id, id),
    db.prepare("INSERT OR IGNORE INTO paper_events (event_id, event_key, event_type, forecast_id, trade_id, occurred_at, payload_json) SELECT ?, ?, 'ENTRY_WINDOW_EXPIRED', forecast_id, trade_id, ?, '{}' FROM paper_trades WHERE trade_id = ? AND status = 'NOT_FILLED' AND status_reason = 'ENTRY_WINDOW_EXPIRED'").bind(crypto.randomUUID(), "trade:" + id + ":entry-expired", now, id)
  ];
  const results = await db.batch(statements);
  if (!Number(results?.[0]?.meta?.changes ?? 0)) return null;
  return db.prepare("SELECT * FROM paper_trades WHERE trade_id = ?").bind(id).first();
}

export async function markPaperFilled(db, tradeId, execution) {
  const id = requiredText(tradeId, "tradeId");
  const entryPrice = finitePositive(execution?.entryPrice, "execution.entryPrice");
  const filledAt = finitePositive(execution?.filledAt, "execution.filledAt");
  const trade = await db.prepare("SELECT * FROM paper_trades WHERE trade_id = ? AND status = 'PENDING_ENTRY'").bind(id).first();
  if (!trade) throw new Error("trade_not_pending");
  if (filledAt < Number(trade.created_at) || filledAt >= Number(trade.expires_at) ||
      entryPrice < Number(trade.entry_min) || entryPrice > Number(trade.entry_max)) {
    throw new TypeError("entry execution is outside the valid forecast window or zone");
  }
  const scale = 10 ** Number(trade.quantity_precision);
  const rawQuantity = Number(trade.position_notional_usdt) / (entryPrice * Number(trade.contract_size));
  const quantity = Math.floor(rawQuantity * scale + 1e-10) / scale;
  if (!Number.isFinite(quantity) || quantity < Number(trade.min_quantity) ||
      quantity * entryPrice * Number(trade.contract_size) < Number(trade.min_notional_usdt)) {
    throw new Error("paper_position_below_contract_minimum");
  }
  const maxHoldingMs = Number.isFinite(execution.maxHoldingMs) && execution.maxHoldingMs > 0
    ? Math.min(execution.maxHoldingMs, 60 * 60 * 1000) : 15 * 60 * 1000;
  const timeoutAt = filledAt + maxHoldingMs;
  const statements = [
    db.prepare("UPDATE paper_trades SET status = 'OPEN', filled_at = ?, timeout_at = ?, entry_price = ?, entry_execution_side = CASE WHEN side = 'LONG' THEN 'ASK' ELSE 'BID' END, quantity = ? WHERE trade_id = ? AND status = 'PENDING_ENTRY' AND filled_at IS NULL AND ? >= created_at AND ? < expires_at AND ? BETWEEN entry_min AND entry_max AND EXISTS (SELECT 1 FROM paper_accounts WHERE account_id = ? AND active_trade_id = ?)").bind(filledAt, timeoutAt, entryPrice, quantity, id, filledAt, filledAt, entryPrice, ACCOUNT_ID, id),
    db.prepare("UPDATE paper_accounts SET state_version = state_version + 1, updated_at = ? WHERE account_id = ? AND active_trade_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'OPEN')").bind(filledAt, ACCOUNT_ID, id, id),
    db.prepare("UPDATE paper_forecasts SET status = 'OPEN' WHERE forecast_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'OPEN')").bind(id, id),
    db.prepare("INSERT OR IGNORE INTO paper_events (event_id, event_key, event_type, forecast_id, trade_id, occurred_at, payload_json) SELECT ?, ?, 'TRADE_FILLED', forecast_id, trade_id, ?, ? FROM paper_trades WHERE trade_id = ? AND status = 'OPEN'").bind(crypto.randomUUID(), "trade:" + id + ":filled", filledAt, JSON.stringify({ entryPrice, filledAt, timeoutAt, quantity }), id)
  ];
  const results = await db.batch(statements);
  if (!Number(results?.[0]?.meta?.changes ?? 0)) throw new Error("trade_not_pending_or_not_active");
  return db.prepare("SELECT * FROM paper_trades WHERE trade_id = ?").bind(id).first();
}

export async function closePaperTradeInD1(db, tradeId, result) {
  const id = requiredText(tradeId, "tradeId");
  const closedAt = finitePositive(result?.closedAt, "result.closedAt");
  const exitPrice = finitePositive(result?.exitPrice, "result.exitPrice");
  for (const key of ["grossPnlUsdt", "feesUsdt", "slippageUsdt", "costsUsdt", "netPnlUsdt"]) {
    if (!Number.isFinite(result[key])) throw new TypeError(key + " must be finite");
  }
  if ([result.feesUsdt, result.slippageUsdt, result.costsUsdt].some(value => value < 0)) {
    throw new TypeError("execution costs cannot be negative");
  }
  if (Math.abs(result.netPnlUsdt - (result.grossPnlUsdt - result.costsUsdt)) > 1e-8) {
    throw new TypeError("net PnL must equal gross PnL minus costs");
  }
  const statements = [
    db.prepare("UPDATE paper_trades SET status = 'CLOSED', closed_at = ?, exit_price = ?, exit_execution_side = CASE WHEN side = 'LONG' THEN 'BID' ELSE 'ASK' END, gross_pnl_usdt = ?, fees_usdt = ?, slippage_usdt = ?, costs_usdt = ?, net_pnl_usdt = ?, close_reason = ? WHERE trade_id = ? AND status = 'OPEN' AND ? >= filled_at AND EXISTS (SELECT 1 FROM paper_accounts WHERE account_id = ? AND active_trade_id = ?)").bind(closedAt, exitPrice, result.grossPnlUsdt, result.feesUsdt, result.slippageUsdt, result.costsUsdt, result.netPnlUsdt, result.reason || "TIME_EXIT", id, closedAt, ACCOUNT_ID, id),
    db.prepare("UPDATE paper_accounts SET balance_usdt = balance_usdt + ?, active_trade_id = NULL, state_version = state_version + 1, updated_at = ? WHERE account_id = ? AND active_trade_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'CLOSED' AND closed_at = ?)").bind(result.netPnlUsdt, closedAt, ACCOUNT_ID, id, id, closedAt),
    db.prepare("UPDATE paper_forecasts SET status = 'CLOSED' WHERE forecast_id = ? AND EXISTS (SELECT 1 FROM paper_trades WHERE trade_id = ? AND status = 'CLOSED')").bind(id, id),
    db.prepare("INSERT OR IGNORE INTO paper_events (event_id, event_key, event_type, forecast_id, trade_id, occurred_at, payload_json) SELECT ?, ?, 'TRADE_CLOSED', forecast_id, trade_id, ?, ? FROM paper_trades WHERE trade_id = ? AND status = 'CLOSED'").bind(crypto.randomUUID(), "trade:" + id + ":closed", closedAt, JSON.stringify(result), id)
  ];
  const results = await db.batch(statements);
  if (!Number(results?.[0]?.meta?.changes ?? 0)) throw new Error("trade_not_open_or_not_active");
  return db.prepare("SELECT * FROM paper_trades WHERE trade_id = ?").bind(id).first();
}

export { ACCOUNT_ID };
