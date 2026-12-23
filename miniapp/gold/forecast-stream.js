// Local-only five-minute directional shadow forecast stream.
// No paper fills, PnL, exchange orders, or claims of predictive accuracy.
import { analyze } from "./engine.js";

export const FORECAST_KEY = "gold-scalper.forecasts.v1";
export const FORECAST_MODEL_VERSION = "technical-bias-shadow-v2";
const SLOT_MS = 5 * 60 * 1000;
const CANDLE_MS = 60 * 1000;
const CLOSE_GRACE_MS = 30_000;
const MAX_ROWS = 2000;

function validCandle(c) {
  return c && [c.time,c.open,c.high,c.low,c.close,c.volume].every(Number.isFinite) &&
    c.time > 0 && c.open > 0 && c.high >= Math.max(c.open,c.close,c.low) &&
    c.low <= Math.min(c.open,c.close) && c.volume >= 0;
}
function readRows(storage) {
  try {
    const value = JSON.parse(storage?.getItem(FORECAST_KEY) || "[]");
    return Array.isArray(value) ? value.filter(x => x && typeof x.id === "string") : [];
  } catch { return []; }
}
function writeRows(storage, rows) {
  try { storage.setItem(FORECAST_KEY, JSON.stringify(rows.slice(-MAX_ROWS))); return true; }
  catch { return false; }
}
export function directionFromScore(score) {
  if (!Number.isFinite(score)) return "NEUTRAL";
  return score > 0 ? "LONG" : score < 0 ? "SHORT" : "NEUTRAL";
}
export function forecastSlot(now) {
  if (!Number.isFinite(now) || now < 0) throw new TypeError("invalid_now");
  return Math.floor(now / SLOT_MS) * SLOT_MS;
}
export function createDirectionalForecast({ candles, analysis, now, storage }) {
  if (!Array.isArray(candles) || !Number.isFinite(now)) {
    return { ok:false, reason:"INSUFFICIENT_CLOSED_MARKET_DATA" };
  }
  const slot = forecastSlot(now);
  if (now - slot > CLOSE_GRACE_MS) return { ok:false, reason:"MISSED_FORECAST_BOUNDARY" };
  const closed = candles.filter(validCandle).filter(c => c.time + CANDLE_MS <= slot).sort((a,b)=>a.time-b.time);
  if (closed.length < 55) return { ok:false, reason:"INSUFFICIENT_CLOSED_1M_CANDLES" };
  const closedAnalysis = analyze(closed);
  if (!closedAnalysis.ready || !Number.isFinite(closedAnalysis.atr) || closedAnalysis.atr <= 0 || !Number.isFinite(closedAnalysis.combined)) return { ok:false, reason:"CLOSED_CANDLE_ANALYSIS_NOT_READY" };
  const last = closed.at(-1);
  if (slot - (last.time + CANDLE_MS) > 120000) return { ok:false, reason:"LATEST_CANDLE_TOO_OLD" };
  const rows = readRows(storage);
  if (rows.some(x => x.slot === slot)) return { ok:true, created:false, forecast:rows.find(x=>x.slot===slot), rows };
  // Test mode deliberately emits a direction for every non-zero score; this is not a calibrated trade signal.
  const side = directionFromScore(closedAnalysis.combined);
  const distance = Math.max(closedAnalysis.atr * 0.8, last.close * 0.0005);
  const forecast = {
    id: "gold-" + slot,
    slot,
    createdAt: slot,
    expiresAt: slot + SLOT_MS,
    horizonMinutes: 5,
    side,
    referencePrice: last.close,
    takeProfit: side === "LONG" ? last.close + distance : side === "SHORT" ? last.close - distance : null,
    stopLoss: side === "LONG" ? last.close - distance : side === "SHORT" ? last.close + distance : null,
    modelVersion: FORECAST_MODEL_VERSION,
    mode: "SHADOW_TEST_ONLY",
    score: closedAnalysis.combined,
    status: "PENDING",
    outcome: null,
    resolvedAt: null,
    outcomePrice: null,
    outcomeReason: null,
    execution: "NOT_SIMULATED",
  };
  rows.push(forecast);
  if (!writeRows(storage, rows)) return { ok:false, reason:"LOCAL_STORAGE_UNAVAILABLE" };
  return { ok:true, created:true, forecast, rows:rows.slice(-MAX_ROWS) };
}
export function resolveDirectionalForecasts({ candles, now, storage }) {
  const rows = readRows(storage);
  if (!Array.isArray(candles) || !Number.isFinite(now)) return { ok:false, reason:"INVALID_INPUT" };
  let changed = false;
  const closed = candles.filter(validCandle).sort((a,b)=>a.time-b.time);
  const byTime = new Map(closed.map(c=>[c.time,c]));
  for (const f of rows) {
    if (f.status !== "PENDING") continue;
    const expectedCount = Math.max(1, Math.round((f.expiresAt - f.createdAt) / CANDLE_MS));
    let complete = true;
    for (let i=0;i<expectedCount;i++) {
      const candleTime = f.createdAt + i*CANDLE_MS;
      const candle = byTime.get(candleTime);
      if (!candle || candle.time + CANDLE_MS + CLOSE_GRACE_MS > now) {
        complete = false;
        break;
      }
      if (f.side !== "NEUTRAL") {
        const stop = f.side === "LONG" ? candle.low <= f.stopLoss : candle.high >= f.stopLoss;
        const target = f.side === "LONG" ? candle.high >= f.takeProfit : candle.low <= f.takeProfit;
        // Conservative same-candle ambiguity: stop is assumed first.
        if (stop || target) {
          f.status = "RESOLVED";
          f.outcomeReason = stop ? "SL" : "TP";
          f.outcomePrice = stop ? f.stopLoss : f.takeProfit;
          f.resolvedAt = candle.time + CANDLE_MS;
          f.outcome = f.side === "LONG" ? Math.sign(f.outcomePrice - f.referencePrice) :
            Math.sign(f.referencePrice - f.outcomePrice);
          changed = true;
          break;
        }
      }
      if (i === expectedCount - 1) {
        f.status = "RESOLVED";
        f.outcomeReason = "HORIZON_CLOSE";
        f.outcomePrice = candle.close;
        f.resolvedAt = candle.time + CANDLE_MS;
        f.outcome = f.side === "LONG" ? Math.sign(candle.close - f.referencePrice) :
          f.side === "SHORT" ? Math.sign(f.referencePrice - candle.close) : Math.sign(candle.close - f.referencePrice);
        changed = true;
      }
    }
    if (f.status === "PENDING" && now >= f.expiresAt + CLOSE_GRACE_MS) {
      f.status = "UNRESOLVED";
      f.outcomeReason = "DATA_GAP";
      f.resolvedAt = f.expiresAt;
      changed = true;
    }
  }
  if (changed && !writeRows(storage, rows)) return { ok:false, reason:"LOCAL_STORAGE_UNAVAILABLE" };
  return { ok:true, rows:rows.slice(-MAX_ROWS), changed };
}
export function summarizeForecasts(rows) {
  const resolved = rows.filter(x => x.status === "RESOLVED" && x.side !== "NEUTRAL");
  const wins = resolved.filter(x => x.outcome > 0).length;
  return {
    total: rows.length,
    pending: rows.filter(x => x.status === "PENDING").length,
    unresolvedDataGaps: rows.filter(x => x.status === "UNRESOLVED" && x.outcomeReason === "DATA_GAP").length,
    resolved: resolved.length,
    directional: rows.filter(x => x.side !== "NEUTRAL").length,
    hitRatePct: resolved.length ? wins / resolved.length * 100 : null,
    localOnly: true,
  };
}
