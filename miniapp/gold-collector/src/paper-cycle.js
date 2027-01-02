import { enqueueForecastAlert } from "./telegram-alerts.js";
import { evaluateForecastOutcome, isTerminalForecastOutcome } from "../forecast-outcomes.mjs";
// Server-side five-minute GOLD shadow cycle. Public market data only; no exchange orders.
import {
  getPaperSnapshot,
  recordPaperForecast,
  markPaperNotFilled,
  markPaperFilled,
  closePaperTradeInD1
} from "./paper-store.js";

export const PAPER_MODEL_VERSION = "gold-shadow-ema-atr-v1";
export const MAX_QUOTE_RECEIPT_AGE_MS = 90_000;
export const MAX_EXCHANGE_CLOCK_DELTA_MS = 15_000;
export const PAPER_POSITION_NOTIONAL_USDT = 10;

function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let value = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) value = values[i] * k + value * (1 - k);
  return value;
}

function atr(candles, period = 14) {
  if (candles.length < period + 1) return null;
  const ranges = candles.slice(1).map((c, i) => Math.max(
    c.high - c.low,
    Math.abs(c.high - candles[i].close),
    Math.abs(c.low - candles[i].close)
  ));
  let value = ranges.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < ranges.length; i++) value = (value * (period - 1) + ranges[i]) / period;
  return value;
}

export function isFreshPaperQuote(quote, now, maxReceiptAgeMs = MAX_QUOTE_RECEIPT_AGE_MS, maxSpread = 0) {
  if (!quote || !Number.isFinite(now) ||
      !Number.isFinite(Number(quote.bid)) || !Number.isFinite(Number(quote.ask)) ||
      Number(quote.bid) <= 0 || Number(quote.ask) < Number(quote.bid) ||
      !Number.isFinite(maxSpread) || maxSpread < 0 ||
      Number(quote.ask) - Number(quote.bid) > maxSpread ||
      !Number.isFinite(Number(quote.observed_at)) ||
      !Number.isFinite(Number(quote.collected_at))) return false;
  const receiptAge = now - Number(quote.collected_at);
  const exchangeClockDelta = Number(quote.collected_at) - Number(quote.observed_at);
  return receiptAge >= 0 && receiptAge <= maxReceiptAgeMs &&
    Math.abs(exchangeClockDelta) <= MAX_EXCHANGE_CLOCK_DELTA_MS;
}

export function findLatestForecastBoundary(candles, now) {
  if (!Array.isArray(candles) || !Number.isFinite(now)) return null;
  for (let i = candles.length - 1; i >= 0; i--) {
    const closedAt = Number(candles[i].open_time) + 60_000;
    if (Number.isFinite(closedAt) && closedAt % 300_000 === 0 && closedAt <= now && now - closedAt <= MAX_QUOTE_RECEIPT_AGE_MS) return closedAt;
  }
  return null;
}
export function buildPaperForecast(candles, slot, quote, contractSpecs, now = slot + 30_000) {
  if (!Array.isArray(candles) || candles.length < 55 || !Number.isFinite(slot)) return null;
  const rows = [...candles].sort((a, b) => Number(a.open_time) - Number(b.open_time));
  if (rows.some((c, i) => ![c.open_time,c.open,c.high,c.low,c.close,c.volume].every(v => Number.isFinite(Number(v))) ||
      Number(c.open_time) + 60_000 > slot || (i > 0 && Number(c.open_time) - Number(rows[i - 1].open_time) !== 60_000))) return null;
  const closes = rows.map(c => Number(c.close));
  const price = closes.at(-1);
  const atrValue = atr(rows);
  const fast = ema(closes, 9), slow = ema(closes, 21), long = ema(closes, 50);
  if (![price, atrValue, fast, slow, long].every(Number.isFinite) || price <= 0 || atrValue <= 0) return null;

  const momentumDelta = fast - slow;
  const numericTolerance = Math.max(Math.abs(price) * 1e-12, Number.EPSILON);
  const momentum = Math.abs(momentumDelta) <= numericTolerance ? 0 :
    Math.sign(momentumDelta) * Math.min(1, Math.abs(momentumDelta) / atrValue);
  const trendDelta = price - long;
  const trend = trendDelta > numericTolerance ? 1 : trendDelta < -numericTolerance ? -1 : 0;
  const prior = rows.slice(-31, -1);
  const priorHigh = Math.max(...prior.map(c => Number(c.high)));
  const priorLow = Math.min(...prior.map(c => Number(c.low)));
  const breakout = price > priorHigh ? 1 : price < priorLow ? -1 : 0;
  const score = momentum * 0.55 + trend * 0.30 + breakout * 0.15;
  // Match the browser forecast stream: a zero composite score has no direction.
  // Do not persist a fabricated LONG merely because zero is non-negative.
  if (!Number.isFinite(score) || score === 0) return null;
  const side = score > 0 ? "LONG" : "SHORT";
  const direction = side === "LONG" ? 1 : -1;
  const pricePrecision = Number.isInteger(Number(contractSpecs?.price_precision)) &&
    Number(contractSpecs.price_precision) >= 0 && Number(contractSpecs.price_precision) <= 12
    ? Number(contractSpecs.price_precision) : 8;
  const roundPrice = value => Number(Number(value).toFixed(pricePrecision));
  const entryMin = roundPrice(price - atrValue * 0.10);
  const entryMax = roundPrice(price + atrValue * 0.10);
  const takeProfit = roundPrice(price + direction * atrValue * 1.25);
  const stopLoss = roundPrice(price - direction * atrValue * 0.80);
  if (entryMax < entryMin ||
      (side === "LONG" && !(stopLoss < entryMin && takeProfit > entryMax)) ||
      (side === "SHORT" && !(takeProfit < entryMin && stopLoss > entryMax))) return null;
  const strength = Math.abs(score);
  const horizonMinutes = strength >= 0.65 ? 5 : strength >= 0.50 ? 7 : strength >= 0.40 ? 10 : 15;
  const expiresAt = slot + horizonMinutes * 60_000;
  const quotePrecision = contractSpecs ? Number(contractSpecs.price_precision) : NaN;
  const maxSpread = Number.isInteger(quotePrecision) && quotePrecision >= 0 && quotePrecision <= 12
    ? 5 * (10 ** -quotePrecision) : 0;
  const quoteFresh = isFreshPaperQuote(quote, now, MAX_QUOTE_RECEIPT_AGE_MS, maxSpread);
  const spreadTooWide = quote && Number(quote.ask) - Number(quote.bid) > maxSpread;
  const specsAge = contractSpecs ? Math.abs(slot - Number(contractSpecs.collected_at)) : Infinity;
  const specsReady = contractSpecs && contractSpecs.taker_fee_rate != null &&
    Number.isFinite(Number(contractSpecs.collected_at)) && specsAge <= 24 * 60 * 60 * 1000 &&
    Number(contractSpecs.contract_size) > 0 &&
    Number.isInteger(Number(contractSpecs.quantity_precision)) &&
    Number.isInteger(Number(contractSpecs.price_precision)) &&
    Number(contractSpecs.min_quantity) > 0 && Number(contractSpecs.min_notional_usdt) > 0 &&
    Number.isFinite(Number(contractSpecs.taker_fee_rate)) && Number(contractSpecs.taker_fee_rate) >= 0;
  const rawQuantity = specsReady
    ? PAPER_POSITION_NOTIONAL_USDT / (price * Number(contractSpecs.contract_size)) : 0;
  const quantityScale = specsReady ? 10 ** Number(contractSpecs.quantity_precision) : 1;
  const roundedQuantity = Math.floor(rawQuantity * quantityScale + 1e-10) / quantityScale;
  const contractMinimumMet = specsReady && roundedQuantity >= Number(contractSpecs.min_quantity) &&
    roundedQuantity * price * Number(contractSpecs.contract_size) >= Number(contractSpecs.min_notional_usdt);
  const tradeAllowed = strength >= 0.30 && quoteFresh && specsReady && contractMinimumMet;
  const noTradeReason = strength < 0.30 ? "LOW_CONVICTION" :
    !specsReady ? "CONTRACT_SPECS_UNAVAILABLE" :
    spreadTooWide ? "SPREAD_TOO_WIDE" : !quoteFresh ? "STALE_BID_ASK" :
    !contractMinimumMet ? "POSITION_BELOW_CONTRACT_MINIMUM" : null;

  return {
    id: "gold-" + slot,
    side, createdAt: slot, expiresAt,
    entryMin, entryMax, takeProfit, stopLoss,
    tradeAllowed, noTradeReason, modelVersion: PAPER_MODEL_VERSION,
    score,
    sourceM1OpenTime: Number(rows.at(-1).open_time),
    sourceM5OpenTime: null,
    sourceQuoteObservedAt: quote ? Number(quote.observed_at) : null,
    payload: {
      referencePrice: price, atr: atrValue, momentum, trend, breakout,
      horizonMinutes, executionMode: "BID_ASK_SNAPSHOT",
      quoteSampling: "ONE_SNAPSHOT_PER_MINUTE",
      note: "Research heuristic; not OOS-validated. One-minute snapshots cannot reconstruct intraminute fills."
    }
  };
}

export function findPaperBarrierTrigger(trade, candles, now = Number(trade?.filled_at)) {
  if (!trade || !Array.isArray(candles)) return null;
  const side = trade.side;
  const filledAt = Number(trade.filled_at);
  const entryMarketTime = Number(trade.entry_observed_at ?? trade.filled_at);
  // Only inspect complete M1 candles that began at or after the exchange entry time.
  // The candle containing the entry timestamp includes pre-entry price action and
  // must never trigger this position's TP/SL.
  // A quote may be older than the Worker cycle that accepts it. Never evaluate
  // a candle that began before the simulated fill was actually recorded, even
  // when the exchange timestamp is earlier than the Worker timestamp.
  const effectiveEntryTime = Math.max(entryMarketTime, filledAt);
  const expectedFirstOpen = Math.ceil(effectiveEntryTime / 60_000) * 60_000;
  const afterEntry = candles.filter(c => Number(c.open_time) >= expectedFirstOpen);
  if (!afterEntry.length) {
    return Number.isFinite(now) && now - filledAt > 60_000
      ? { reason: "DATA_GAP", candleOpenTime: null, ambiguous: false } : null;
  }
  if (Number(afterEntry[0].open_time) !== expectedFirstOpen) {
    return { reason: "DATA_GAP", candleOpenTime: Number(afterEntry[0].open_time), ambiguous: false };
  }
  for (let i = 0; i < afterEntry.length; i++) {
    const candle = afterEntry[i];
    if (i > 0 && Number(candle.open_time) - Number(afterEntry[i - 1].open_time) !== 60_000) {
      return { reason: "DATA_GAP", candleOpenTime: Number(candle.open_time), ambiguous: false };
    }
    const high = Number(candle.high), low = Number(candle.low);
    const stopHit = side === "LONG" ? low <= Number(trade.stop_loss) : high >= Number(trade.stop_loss);
    const targetHit = side === "LONG" ? high >= Number(trade.take_profit) : low <= Number(trade.take_profit);
    if (stopHit) return { reason: "SL", candleOpenTime: Number(candle.open_time), ambiguous: targetHit };
    if (targetHit) return { reason: "TP", candleOpenTime: Number(candle.open_time), ambiguous: false };
  }
  const lastClosedAt = Number(afterEntry.at(-1).open_time) + 60_000;
  if (Number.isFinite(now) && now - lastClosedAt > 75_000) {
    return { reason: "DATA_GAP", candleOpenTime: lastClosedAt, ambiguous: false };
  }
  return null;
}

export function conservativePaperExitPrice(trade, quote, reason) {
  const executable = trade.side === "LONG" ? Number(quote.bid) : Number(quote.ask);
  const barrier = reason === "SL" ? Number(trade.stop_loss) :
    reason === "TP" ? Number(trade.take_profit) : null;
  if (!Number.isFinite(executable) || executable <= 0) throw new TypeError("invalid_executable_exit_quote");
  if (barrier == null) return executable;
  if (!Number.isFinite(barrier) || barrier <= 0) throw new TypeError("invalid_exit_barrier");
  return trade.side === "LONG"
    ? Math.min(executable, barrier)
    : Math.max(executable, barrier);
}

export function calculatePaperCloseAccounting(trade, exitPrice, reason, closedAt) {
  const contractSize = Number(trade.contract_size);
  const quantity = Number(trade.quantity);
  const entryPrice = Number(trade.entry_price);
  const feeRate = Number(trade.taker_fee_rate);
  const precision = Number(trade.price_precision);
  if (!["LONG", "SHORT"].includes(trade.side) ||
      ![contractSize, quantity, entryPrice, feeRate, precision, exitPrice, closedAt].every(Number.isFinite) ||
      contractSize <= 0 || quantity <= 0 || entryPrice <= 0 || exitPrice <= 0 ||
      feeRate < 0 || !Number.isInteger(precision) || precision < 0 || precision > 12) {
    throw new TypeError("invalid_paper_close_accounting_input");
  }
  const direction = trade.side === "LONG" ? 1 : -1;
  const multiplier = quantity * contractSize;
  const grossPnlUsdt = (exitPrice - entryPrice) * direction * multiplier;
  const feesUsdt = (entryPrice + exitPrice) * multiplier * feeRate;
  // Explicit provisional execution-cost assumption: one contract price tick per side.
  const tickSize = 10 ** -precision;
  const slippageUsdt = tickSize * multiplier * 2;
  const costsUsdt = feesUsdt + slippageUsdt;
  return {
    closedAt, exitPrice, grossPnlUsdt, feesUsdt, slippageUsdt, costsUsdt,
    netPnlUsdt: grossPnlUsdt - costsUsdt, reason,
    accountingModel: "linear_contract_one_tick_slippage_per_side"
  };
}

async function latestRows(db, interval, limit) {
  const result = await db.prepare(
    "SELECT open_time, open, high, low, close, volume FROM gold_candles WHERE symbol = 'NCCOGOLD2USD-USDT' AND interval = ? ORDER BY open_time DESC LIMIT ?"
  ).bind(interval, limit).all();
  return (result?.results ?? []).reverse();
}

export async function resolvePendingForecastOutcomes(db, now = Date.now()) {
  const pending = await db.prepare(
    "SELECT forecast_id, created_at, expires_at, side, status, entry_min, entry_max, take_profit, stop_loss FROM gold_forecasts WHERE outcome_status = 'PENDING' ORDER BY created_at ASC LIMIT 100"
  ).all();
  let resolved = 0, stillPending = 0;
  for (const forecast of pending?.results ?? []) {
    const candles = await db.prepare(
      "SELECT open_time, open, high, low, close FROM gold_candles WHERE symbol = 'NCCOGOLD2USD-USDT' AND interval = '1m' AND open_time >= ? AND open_time < ? AND open_time + 60000 <= ? ORDER BY open_time ASC"
    ).bind(Number(forecast.created_at), Number(forecast.expires_at), now).all();
    const outcome = evaluateForecastOutcome(forecast, candles?.results ?? [], now);
    if (!isTerminalForecastOutcome(outcome.status)) { stillPending++; continue; }
    let captureId = null;
    if (Number.isFinite(Number(outcome.candleOpenTime))) {
      const capture = await db.prepare(
        "SELECT ccr.capture_id FROM gold_candle_capture_rows ccr JOIN gold_capture_provenance cp ON cp.capture_id = ccr.capture_id WHERE ccr.symbol = 'NCCOGOLD2USD-USDT' AND ccr.interval = '1m' AND ccr.open_time = ? ORDER BY cp.captured_at DESC, ccr.capture_id DESC LIMIT 1"
      ).bind(outcome.candleOpenTime).first();
      captureId = capture?.capture_id ?? null;
    }
    await db.prepare(
      "UPDATE gold_forecasts SET outcome_status = ?, outcome_at = ?, outcome_price = ?, outcome_candle_open_time = ?, outcome_reason = ?, outcome_capture_id = ? WHERE forecast_id = ? AND outcome_status = 'PENDING'"
    ).bind(outcome.status, outcome.outcomeAt ?? now, outcome.outcomePrice ?? null,
      outcome.candleOpenTime ?? null, outcome.reason ?? null, captureId, forecast.forecast_id).run();
    resolved++;
  }
  return { resolved, stillPending };
}

export async function runForecastOnlyCycle(db, now = Date.now(), evaluationRunId = null) {
  if (!db) throw new TypeError("D1 binding is required");
  const [quote, candles, m5, specs] = await Promise.all([
    db.prepare(`SELECT q.*,
      (SELECT qcr.capture_id FROM gold_quote_capture_rows qcr
       JOIN gold_capture_provenance cp ON cp.capture_id = qcr.capture_id
       WHERE qcr.symbol = q.symbol AND qcr.observed_at = q.observed_at
       ORDER BY cp.captured_at DESC, qcr.capture_id DESC LIMIT 1) AS source_quote_capture_id
      FROM gold_quotes q WHERE q.symbol = 'NCCOGOLD2USD-USDT'
      ORDER BY q.collected_at DESC LIMIT 1`).first(),
    latestRows(db, "1m", 180),
    latestRows(db, "5m", 60),
    db.prepare(`SELECT cs.*,
      (SELECT h.capture_id FROM gold_contract_specs_history h
       JOIN gold_capture_provenance cp ON cp.capture_id = h.capture_id
       WHERE h.symbol = cs.symbol AND h.collected_at = cs.collected_at
       ORDER BY cp.captured_at DESC, h.capture_id DESC LIMIT 1) AS source_contract_capture_id
      FROM contract_specs cs WHERE cs.symbol = 'NCCOGOLD2USD-USDT' LIMIT 1`).first()
  ]);
  await resolvePendingForecastOutcomes(db, now);
  const slot = findLatestForecastBoundary(candles, now);
  if (!slot) return { ok: true, forecastAction: "NOT_BOUNDARY", alertQueued: 0 };
  const closedM1 = candles.filter(c => Number(c.open_time) + 60_000 <= slot);
  const closedM5 = m5.filter(c => Number(c.open_time) + 300_000 <= slot);
  const m5Continuous = closedM5.length >= 2 && closedM5.every((c, i) =>
    i === 0 || Number(c.open_time) - Number(closedM5[i - 1].open_time) === 300_000
  );
  if (closedM1.length < 55 || !m5Continuous ||
      Number(closedM5.at(-1)?.open_time) !== slot - 300_000) {
    return { ok: true, forecastAction: "INSUFFICIENT_OR_GAPPED_CANDLES", alertQueued: 0 };
  }
  const id = "gold-" + slot;
  const existing = await db.prepare("SELECT forecast_id FROM gold_forecasts WHERE forecast_id = ?").bind(id).first();
  if (existing) return { ok: true, forecastAction: "ALREADY_RECORDED", alertQueued: 0 };
  const forecast = buildPaperForecast(closedM1, slot, quote, specs, now);
  if (!forecast) return { ok: true, forecastAction: "NO_DIRECTIONAL_FORECAST", alertQueued: 0 };
  const status = forecast.tradeAllowed ? "SIGNAL" : "OBSERVATION";
  const statusReason = forecast.tradeAllowed ? null : forecast.noTradeReason;
  const sourceM1OpenTime = Number(forecast.sourceM1OpenTime);
  const sourceM5OpenTime = Number(closedM5.at(-1).open_time);
  const [sourceM1Capture, sourceM5Capture] = await Promise.all([
    db.prepare(`SELECT ccr.capture_id FROM gold_candle_capture_rows ccr
      JOIN gold_capture_provenance cp ON cp.capture_id = ccr.capture_id
      WHERE ccr.symbol = 'NCCOGOLD2USD-USDT' AND ccr.interval = '1m' AND ccr.open_time = ?
      ORDER BY cp.captured_at DESC, ccr.capture_id DESC LIMIT 1`).bind(sourceM1OpenTime).first(),
    db.prepare(`SELECT ccr.capture_id FROM gold_candle_capture_rows ccr
      JOIN gold_capture_provenance cp ON cp.capture_id = ccr.capture_id
      WHERE ccr.symbol = 'NCCOGOLD2USD-USDT' AND ccr.interval = '5m' AND ccr.open_time = ?
      ORDER BY cp.captured_at DESC, ccr.capture_id DESC LIMIT 1`).bind(sourceM5OpenTime).first()
  ]);
  const evaluatedAt = Date.now();
  await db.prepare(
    `INSERT OR IGNORE INTO gold_forecasts
      (forecast_id, created_at, expires_at, side, status, status_reason,
       entry_min, entry_max, take_profit, stop_loss, model_version, score,
       source_m1_open_time, source_m5_open_time, source_quote_observed_at, payload_json,
       evaluated_at, evaluation_run_id, source_m1_capture_id, source_m5_capture_id,
       source_quote_capture_id, source_contract_capture_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, forecast.createdAt, forecast.expiresAt, forecast.side, status, statusReason,
    forecast.entryMin, forecast.entryMax, forecast.takeProfit, forecast.stopLoss,
    forecast.modelVersion, forecast.score, sourceM1OpenTime, sourceM5OpenTime,
    forecast.sourceQuoteObservedAt, JSON.stringify(forecast.payload),
    evaluatedAt, evaluationRunId, sourceM1Capture?.capture_id ?? null, sourceM5Capture?.capture_id ?? null,
    quote?.source_quote_capture_id ?? null, specs?.source_contract_capture_id ?? null).run();
  const alertQueued = await enqueueForecastAlert(db, {
    ...forecast, id, status, statusReason
  }, now);
  return {
    ok: true,
    forecastAction: status,
    alertQueued,
    forecastId: id,
    side: forecast.side,
    modelVersion: forecast.modelVersion
  };
}

export async function runPaperCycle(db, now = Date.now()) {
  if (!db) throw new TypeError("D1 binding is required");
  const [snapshot, quote, candles, m5, specs] = await Promise.all([
    getPaperSnapshot(db, { forecastLimit: 10, tradeLimit: 10 }),
    db.prepare("SELECT * FROM gold_quotes WHERE symbol = 'NCCOGOLD2USD-USDT' ORDER BY collected_at DESC LIMIT 1").first(),
    latestRows(db, "1m", 180),
    latestRows(db, "5m", 60),
    db.prepare("SELECT * FROM contract_specs WHERE symbol = 'NCCOGOLD2USD-USDT' LIMIT 1").first()
  ]);
  const active = snapshot.activeTrade;
  const executionPrecision = active ? Number(active.price_precision) : Number(specs?.price_precision);
  const maxSpread = Number.isInteger(executionPrecision) && executionPrecision >= 0 && executionPrecision <= 12
    ? 5 * (10 ** -executionPrecision) : 0;
  const fresh = isFreshPaperQuote(quote, now, MAX_QUOTE_RECEIPT_AGE_MS, maxSpread);
  let tradeAction = "NONE";

  if (active?.status === "PENDING_ENTRY") {
    if (now >= Number(active.expires_at)) {
      try {
        await markPaperNotFilled(db, active.trade_id, now, fresh ? "ENTRY_WINDOW_EXPIRED" : "ENTRY_WINDOW_EXPIRED_WITH_STALE_QUOTE");
        tradeAction = "NOT_FILLED";
      } catch (error) {
        if (error?.message === "trade_not_pending_or_not_active") tradeAction = "ALREADY_TRANSITIONED";
        else throw error;
      }
    } else if (fresh) {
      const entryPrice = active.side === "LONG" ? Number(quote.ask) : Number(quote.bid);
      if (entryPrice >= Number(active.entry_min) && entryPrice <= Number(active.entry_max)) {
        try {
          await markPaperFilled(db, active.trade_id, {
            entryPrice, filledAt: now, entryObservedAt: Number(quote.observed_at),
            maxHoldingMs: Math.max(300_000, Number(active.expires_at) - Number(active.created_at))
          });
          tradeAction = "FILLED";
        } catch (error) {
          if (error?.message === "paper_position_below_contract_minimum") {
            try {
              await markPaperNotFilled(db, active.trade_id, now, "CONTRACT_MINIMUM_NOT_MET_AT_FILL");
              tradeAction = "NOT_FILLED_CONTRACT_MINIMUM";
            } catch (releaseError) {
              if (releaseError?.message === "trade_not_pending_or_not_active") tradeAction = "ALREADY_TRANSITIONED";
              else throw releaseError;
            }
          } else if (error?.message === "trade_not_pending_or_not_active") tradeAction = "ALREADY_TRANSITIONED";
          else throw error;
        }
      }
    }  } else if (active?.status === "OPEN" && fresh) {
    const trigger = findPaperBarrierTrigger(active, candles, now);
    const timedOut = now >= Number(active.timeout_at);
    if (trigger || timedOut) {
      const reason = trigger?.reason ?? "TIME_EXIT";
      const exitPrice = conservativePaperExitPrice(active, quote, reason);
      const accounting = calculatePaperCloseAccounting(active, exitPrice, reason, now);
      if (trigger) {
        accounting.triggerCandleOpenTime = trigger.candleOpenTime;
        accounting.ambiguousBarrier = Boolean(trigger.ambiguous);
      }
      try {
        await closePaperTradeInD1(db, active.trade_id, accounting);
        tradeAction = "CLOSED_" + reason + (trigger?.ambiguous ? "_SL_FIRST" : "");
      } catch (error) {
        if (error?.message === "trade_not_open_or_not_active") tradeAction = "ALREADY_CLOSED";
        else throw error;
      }
    }
  }

  const forecastSlot = findLatestForecastBoundary(candles, now);
  const forecastCandles = forecastSlot ? candles.filter(c => Number(c.open_time) + 60_000 <= forecastSlot) : [];
  const closedM5 = forecastSlot ? m5.filter(c => Number(c.open_time) + 300_000 <= forecastSlot) : [];
  const m5Continuous = closedM5.length >= 2 && closedM5.every((c, i) =>
    i === 0 || Number(c.open_time) - Number(closedM5[i - 1].open_time) === 300_000
  );
  let forecastAction = "NOT_BOUNDARY";
  if (forecastSlot && forecastCandles.length >= 55 &&
      m5Continuous && Number(closedM5.at(-1).open_time) === forecastSlot - 300_000) {
    const id = "gold-" + forecastSlot;
    const existing = await db.prepare("SELECT forecast_id FROM paper_forecasts WHERE forecast_id = ?").bind(id).first();
    if (!existing) {
      const forecast = buildPaperForecast(forecastCandles, forecastSlot, quote, specs, now);
      if (forecast) {
        forecast.sourceM5OpenTime = Number(closedM5.at(-1).open_time);
        await recordPaperForecast(db, forecast);
        forecastAction = forecast.tradeAllowed ? "FORECAST_RECORDED" : "NO_TRADE_" + forecast.noTradeReason;
      } else forecastAction = "INSUFFICIENT_OR_GAPPED_CANDLES";
    } else forecastAction = "ALREADY_RECORDED";
  }

  const latest = await getPaperSnapshot(db, { forecastLimit: 10, tradeLimit: 10 });
  return {
    ok: true, quoteFresh: fresh, tradeAction, forecastAction,
    activeTradeId: latest.activeTrade?.trade_id ?? null,
    modelVersion: PAPER_MODEL_VERSION,
    observedAt: Number(quote?.observed_at) || null
  };
}
