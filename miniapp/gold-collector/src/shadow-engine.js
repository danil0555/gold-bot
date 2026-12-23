// Experimental server-side GOLD SCALPER shadow engine.
// It only consumes the dedicated research D1 and public market snapshots.
// It never calls an exchange order endpoint.
import {
  ACCOUNT_ID,
  expirePendingPaperTrade,
  getPaperSnapshot,
  markPaperFilled,
  markPaperNotFilled,
  closePaperTradeInD1,
  recordPaperForecast
} from "./paper-store.js";

export const ENGINE_VERSION = "gold-shadow-v1";
export const MAX_QUOTE_AGE_MS = 15_000;
export const MAX_SPECS_AGE_MS = 5 * 60_000;
export const MAX_HOLDING_MS = 10 * 60_000;
const SYMBOL = "NCCOGOLD2USD-USDT";

function finite(value) { return Number.isFinite(Number(value)); }
function roundTo(value, precision) {
  const scale = 10 ** precision;
  return Math.round(value * scale) / scale;
}
function ema(values, period) {
  if (!Array.isArray(values) || values.length < period) return null;
  const k = 2 / (period + 1);
  let result = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (const value of values.slice(period)) result = value * k + result * (1 - k);
  return result;
}
function atr(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length < period + 1) return null;
  const ranges = [];
  for (let i = 1; i < candles.length; i++) {
    const current = candles[i], previous = candles[i - 1];
    ranges.push(Math.max(
      current.high - current.low,
      Math.abs(current.high - previous.close),
      Math.abs(current.low - previous.close)
    ));
  }
  const tail = ranges.slice(-period);
  return tail.reduce((a, b) => a + b, 0) / tail.length;
}
function isContinuous(candles, step, count) {
  if (candles.length < count) return false;
  const selected = candles.slice(-count);
  for (let i = 1; i < selected.length; i++) {
    if (selected[i].open_time - selected[i - 1].open_time !== step) return false;
  }
  return true;
}
function roundLevels(side, center, atrValue, precision) {
  const halfZone = atrValue * 0.10;
  const entryMin = roundTo(center - halfZone, precision);
  const entryMax = roundTo(center + halfZone, precision);
  if (side === "LONG") {
    return {
      entryMin, entryMax,
      stopLoss: roundTo(entryMin - atrValue * 0.90, precision),
      takeProfit: roundTo(entryMax + atrValue * 1.25, precision)
    };
  }
  return {
    entryMin, entryMax,
    takeProfit: roundTo(entryMin - atrValue * 1.25, precision),
    stopLoss: roundTo(entryMax + atrValue * 0.90, precision)
  };
}

export function resolveBarExit(side, entryPrice, takeProfit, stopLoss, bar) {
  // Historical OHLC cannot reveal which level traded first.
  // If both are touched in one bar, always resolve conservatively as SL.
  if (side === "LONG") {
    const stop = bar.low <= stopLoss;
    const target = bar.high >= takeProfit;
    if (stop) return { reason: "SL", triggerPrice: stopLoss };
    if (target) return { reason: "TP", triggerPrice: takeProfit };
  } else {
    const stop = bar.high >= stopLoss;
    const target = bar.low <= takeProfit;
    if (stop) return { reason: "SL", triggerPrice: stopLoss };
    if (target) return { reason: "TP", triggerPrice: takeProfit };
  }
  return null;
}

export function buildForecastCandidate({ m1, m5, quote, specs, now }) {
  if (!Array.isArray(m1) || !Array.isArray(m5) || m1.length < 22 || m5.length < 22) {
    return { tradeAllowed: false, reason: "INSUFFICIENT_CLOSED_CANDLES" };
  }
  if (!quote || !specs) return { tradeAllowed: false, reason: "MARKET_DATA_UNAVAILABLE" };
  if (Number(quote.collected_at) > now ||
      Number(quote.observed_at) > now ||
      now - Number(quote.collected_at) > MAX_QUOTE_AGE_MS ||
      now - Number(quote.observed_at) > MAX_QUOTE_AGE_MS) {
    return { tradeAllowed: false, reason: "STALE_QUOTE" };
  }
  if (Number(specs.collected_at) > now ||
      now - Number(specs.collected_at) > MAX_SPECS_AGE_MS) {
    return { tradeAllowed: false, reason: "STALE_CONTRACT_SPECS" };
  }
  if (!isContinuous(m1, 60_000, 22) || !isContinuous(m5, 300_000, 22)) {
    return { tradeAllowed: false, reason: "CANDLE_GAP_OR_INSUFFICIENT_HISTORY" };
  }
  const m1Close = m1.map(c => Number(c.close));
  const m5Close = m5.map(c => Number(c.close));
  const fast1 = ema(m1Close, 5), slow1 = ema(m1Close, 13);
  const fast5 = ema(m5Close, 8), slow5 = ema(m5Close, 21);
  const atr1 = atr(m1, 14);
  if (![fast1, slow1, fast5, slow5, atr1].every(Number.isFinite) || atr1 <= 0) {
    return { tradeAllowed: false, reason: "INDICATORS_UNAVAILABLE" };
  }
  const spread = Number(quote.ask) - Number(quote.bid);
  if (spread <= 0 || spread > atr1 * 0.08) {
    return { tradeAllowed: false, reason: "SPREAD_TOO_WIDE_FOR_ATR" };
  }
  const last = m1[m1.length - 1], previous = m1[m1.length - 2];
  const averageVolume = m1.slice(-16, -1).reduce((sum, candle) => sum + Number(candle.volume), 0) / 15;
  const volumeRatio = averageVolume > 0 ? Number(last.volume) / averageVolume : 0;
  const longAligned = fast5 > slow5 && fast1 > slow1 &&
    Number(last.close) > fast1 && Number(last.close) > Number(previous.close) &&
    Number(last.close) > Number(last.open) && volumeRatio >= 1.05;
  const shortAligned = fast5 < slow5 && fast1 < slow1 &&
    Number(last.close) < fast1 && Number(last.close) < Number(previous.close) &&
    Number(last.close) < Number(last.open) && volumeRatio >= 1.05;
  if (!longAligned && !shortAligned) return { tradeAllowed: false, reason: "NO_ALIGNED_MOMENTUM_SETUP" };

  const side = longAligned ? "LONG" : "SHORT";
  const center = side === "LONG" ? Number(quote.ask) : Number(quote.bid);
  const levels = roundLevels(side, center, atr1, Number(specs.price_precision));
  if (levels.entryMin <= 0 || levels.stopLoss <= 0 || levels.takeProfit <= 0 ||
      (side === "LONG" && !(levels.stopLoss < levels.entryMin && levels.takeProfit > levels.entryMax)) ||
      (side === "SHORT" && !(levels.takeProfit < levels.entryMin && levels.stopLoss > levels.entryMax))) {
    return { tradeAllowed: false, reason: "ROUNDED_LEVELS_INVALID" };
  }
  const score = Math.min(95, 70 + Math.min(15, (volumeRatio - 1.05) * 20) +
    Math.min(10, Math.abs(fast1 - slow1) / atr1 * 100));
  return {
    tradeAllowed: true, side, score, modelVersion: ENGINE_VERSION,
    createdAt: now, expiresAt: now + 90_000,
    ...levels,
    sourceM1OpenTime: Number(last.open_time),
    sourceM5OpenTime: Number(m5[m5.length - 1].open_time),
    sourceQuoteObservedAt: Number(quote.observed_at),
    payload: {
      model: "M5 EMA8/21 trend + M1 EMA5/13 momentum + volume confirmation",
      atr1m: atr1, spread, volumeRatio,
      emaM1Fast: fast1, emaM1Slow: slow1,
      emaM5Fast: fast5, emaM5Slow: slow5,
      limitations: "Experimental shadow-only rule; not historically validated; minute quote snapshots cannot reconstruct intraminute execution."
    }
  };
}

async function loadMarket(db, now) {
  const [m1Rows, m5Rows, quote, specs] = await Promise.all([
    db.prepare("SELECT * FROM gold_candles WHERE symbol = ? AND interval = '1m' AND collected_at <= ? ORDER BY open_time DESC LIMIT 30").bind(SYMBOL, now).all(),
    db.prepare("SELECT * FROM gold_candles WHERE symbol = ? AND interval = '5m' AND collected_at <= ? ORDER BY open_time DESC LIMIT 26").bind(SYMBOL, now).all(),
    db.prepare("SELECT * FROM gold_quotes WHERE symbol = ? AND collected_at <= ? AND observed_at <= ? ORDER BY collected_at DESC LIMIT 1").bind(SYMBOL, now, now).first(),
    db.prepare("SELECT * FROM contract_specs WHERE symbol = ? AND collected_at <= ? LIMIT 1").bind(SYMBOL, now).first()
  ]);
  const m1 = (m1Rows.results ?? []).reverse();
  const m5 = (m5Rows.results ?? []).reverse();
  const candlesAvailable = m1.length >= 22 && m5.length >= 22;
  const lastM1 = m1[m1.length - 1], lastM5 = m5[m5.length - 1];
  const m1Age = now - (Number(lastM1?.open_time) + 60_000);
  const m5Age = now - (Number(lastM5?.open_time) + 300_000);
  const candlesFresh = candlesAvailable &&
    m1Age >= -5000 && m5Age >= -5000 &&
    m1Age <= 120_000 && m5Age <= 360_000;
  const quoteFresh = Boolean(quote) &&
    Number(quote.collected_at) <= now &&
    Number(quote.observed_at) <= now &&
    now - Number(quote.collected_at) <= MAX_QUOTE_AGE_MS &&
    now - Number(quote.observed_at) <= MAX_QUOTE_AGE_MS;
  const specsAge = now - Number(specs?.collected_at);
  const specsFresh = Boolean(specs) &&
    specsAge >= 0 && specsAge <= MAX_SPECS_AGE_MS &&
    specs.taker_fee_rate != null && finite(specs.taker_fee_rate) &&
    finite(specs.contract_size) && Number(specs.contract_size) > 0 &&
    Number.isInteger(Number(specs.price_precision)) &&
    Number.isInteger(Number(specs.quantity_precision));
  let reason = null;
  if (!candlesAvailable) reason = "INSUFFICIENT_CLOSED_CANDLES";
  else if (!candlesFresh) reason = "STALE_CANDLES";
  else if (!quoteFresh) reason = "STALE_QUOTE";
  else if (!specsFresh) reason = "CONTRACT_SPECS_UNAVAILABLE_OR_STALE";
  return { m1, m5, quote, specs, candlesFresh, quoteFresh, specsFresh, reason };
}

function executionPrice(trade, quote) {
  return trade.side === "LONG" ? Number(quote.bid) : Number(quote.ask);
}
function grossPnl(trade, exitPrice) {
  const direction = trade.side === "LONG" ? 1 : -1;
  return (exitPrice - Number(trade.entry_price)) * Number(trade.quantity) *
    Number(trade.contract_size) * direction;
}

async function manageActiveTrade(db, trade, market, now) {
  if (trade.status === "PENDING_ENTRY") {
    if (now >= Number(trade.expires_at)) {
      await expirePendingPaperTrade(db, now);
      return "PENDING_EXPIRED";
    }
    if (!market.quoteFresh || !market.specsFresh) return "PENDING_WAITING_FOR_FRESH_DATA";
    const entry = trade.side === "LONG" ? Number(market.quote.ask) : Number(market.quote.bid);
    if (entry >= Number(trade.entry_min) && entry <= Number(trade.entry_max)) {
      try {
        await markPaperFilled(db, trade.trade_id, {
          entryPrice: entry, filledAt: now, maxHoldingMs: MAX_HOLDING_MS
        });
        return "TRADE_FILLED";
      } catch (error) {
        if (String(error?.message).includes("paper_position_below_contract_minimum")) {
          await markPaperNotFilled(db, trade.trade_id, now, "CONTRACT_MINIMUM_REJECTION");
          return "PENDING_REJECTED_BY_CONTRACT_MINIMUM";
        }
        throw error;
      }
    }
    return "PENDING_ENTRY_WAITING";
  }
  if (trade.status !== "OPEN" || !market.quoteFresh) return "OPEN_WAITING_FOR_FRESH_DATA";
  const exit = executionPrice(trade, market.quote);
  let reason = null;
  if (trade.side === "LONG") {
    if (exit <= Number(trade.stop_loss)) reason = "SL";
    else if (exit >= Number(trade.take_profit)) reason = "TP";
  } else {
    if (exit >= Number(trade.stop_loss)) reason = "SL";
    else if (exit <= Number(trade.take_profit)) reason = "TP";
  }
  if (!reason && now >= Number(trade.timeout_at)) reason = "TIME_EXIT";
  if (!reason) return "OPEN";
  const gross = grossPnl(trade, exit);
  const entryNotional = Number(trade.entry_price) * Number(trade.quantity) * Number(trade.contract_size);
  const exitNotional = exit * Number(trade.quantity) * Number(trade.contract_size);
  const fees = (entryNotional + exitNotional) * Number(trade.taker_fee_rate);
  const tick = 10 ** -Number(trade.price_precision);
  const slippage = Number(trade.quantity) * Number(trade.contract_size) * tick * 2;
  const costs = fees + slippage;
  await closePaperTradeInD1(db, trade.trade_id, {
    closedAt: now, exitPrice: exit, grossPnlUsdt: gross,
    feesUsdt: fees, slippageUsdt: slippage, costsUsdt: costs,
    netPnlUsdt: gross - costs, reason
  });
  return "TRADE_CLOSED_" + reason;
}

export async function runShadowEngine(db, now = Date.now()) {
  if (!db) throw new TypeError("D1 binding is required");
  const paperTable = await db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'paper_accounts'"
  ).first();
  if (!paperTable) return { status: "skipped", reason: "PAPER_LEDGER_MIGRATION_NOT_APPLIED" };

  await expirePendingPaperTrade(db, now);
  const market = await loadMarket(db, now);
  const snapshot = await getPaperSnapshot(db, { forecastLimit: 2, tradeLimit: 2 });
  const active = snapshot.activeTrade;
  let tradeAction = "NO_ACTIVE_TRADE";
  if (active) tradeAction = await manageActiveTrade(db, active, market, now);

  if (market.reason) {
    return { status: "ok", tradeAction, forecastAction: "SKIPPED", dataReason: market.reason };
  }
  const candidate = buildForecastCandidate({ ...market, now });
  if (!candidate.tradeAllowed) {
    return { status: "ok", tradeAction, forecastAction: "NO_SETUP", dataReason: candidate.reason };
  }
  if (now % 300_000 >= 60_000) {
    return { status: "ok", tradeAction, forecastAction: "NOT_FIVE_MINUTE_BOUNDARY", dataReason: null };
  }
  const forecastId = ENGINE_VERSION + ":" + candidate.sourceM5OpenTime;
  const exists = await db.prepare("SELECT forecast_id FROM paper_forecasts WHERE forecast_id = ?").bind(forecastId).first();
  if (exists) return { status: "ok", tradeAction, forecastAction: "ALREADY_RECORDED" };
  const forecast = await recordPaperForecast(db, {
    id: forecastId, side: candidate.side, createdAt: candidate.createdAt,
    expiresAt: candidate.expiresAt, entryMin: candidate.entryMin,
    entryMax: candidate.entryMax, takeProfit: candidate.takeProfit,
    stopLoss: candidate.stopLoss, modelVersion: candidate.modelVersion,
    score: candidate.score, tradeAllowed: true,
    sourceM1OpenTime: candidate.sourceM1OpenTime,
    sourceM5OpenTime: candidate.sourceM5OpenTime,
    sourceQuoteObservedAt: candidate.sourceQuoteObservedAt,
    payload: candidate.payload
  });
  return { status: "ok", tradeAction, forecastAction: forecast.status, forecastId };
}
