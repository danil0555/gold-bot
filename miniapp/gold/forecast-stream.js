// Local-only five-minute directional shadow forecast stream.
// No paper fills, PnL, exchange orders, or claims of predictive accuracy.
import { analyze } from "./engine.js";

export const FORECAST_KEY = "gold-scalper.forecasts.v1";
export const FORECAST_MODEL_VERSION = "technical-bias-v1";
const SLOT_MS = 5 * 60 * 1000;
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
export function forecastSlot(now) {
  if (!Number.isFinite(now) || now < 0) throw new TypeError("invalid_now");
  return Math.floor(now / SLOT_MS) * SLOT_MS;
}
export function createDirectionalForecast({ candles, analysis, now, storage }) {
  if (!Array.isArray(candles) || !Number.isFinite(now)) {
    return { ok:false, reason:"INSUFFICIENT_CLOSED_MARKET_DATA" };
  }
  const slot = forecastSlot(now);
  if (now - slot > 30000) return { ok:false, reason:"MISSED_FORECAST_BOUNDARY" };
  const closed = candles.filter(validCandle).filter(c => c.time + 60000 <= slot).sort((a,b)=>a.time-b.time);
  if (closed.length < 55) return { ok:false, reason:"INSUFFICIENT_CLOSED_1M_CANDLES" };
  const closedAnalysis = analyze(closed);
  if (!closedAnalysis.ready || !Number.isFinite(closedAnalysis.atr) || closedAnalysis.atr <= 0 || !Number.isFinite(closedAnalysis.combined)) return { ok:false, reason:"CLOSED_CANDLE_ANALYSIS_NOT_READY" };
  const last = closed.at(-1);
  if (slot - (last.time + 60000) > 120000) return { ok:false, reason:"LATEST_CANDLE_TOO_OLD" };
  const rows = readRows(storage);
  if (rows.some(x => x.slot === slot)) return { ok:true, created:false, forecast:rows.find(x=>x.slot===slot), rows };
  const side = closedAnalysis.combined >= 0.2 ? "LONG" : closedAnalysis.combined <= -0.2 ? "SHORT" : "NEUTRAL";
  const distance = Math.max(closedAnalysis.atr * 0.8, last.close * 0.0005);
  const forecast = {
    id: "gold-" + slot,
    slot,
    createdAt: slot,
    expiresAt: slot + SLOT_MS,
    side,
    referencePrice: last.close,
    takeProfit: side === "LONG" ? last.close + distance : side === "SHORT" ? last.close - distance : null,
    stopLoss: side === "LONG" ? last.close - distance : side === "SHORT" ? last.close + distance : null,
    modelVersion: FORECAST_MODEL_VERSION,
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
  for (const f of rows) {
    if (f.status !== "PENDING" || now < f.expiresAt + 30000) continue;
    const window = closed.filter(c => c.time >= f.createdAt && c.time + 60000 <= f.expiresAt && c.time + 60000 <= now);
    const expectedTimes = Array.from({length:5},(_,i)=>f.createdAt+i*60000);
    const uniqueTimes = new Set(window.map(c=>c.time));
    if (window.length !== 5 || uniqueTimes.size !== 5 || !expectedTimes.every(t=>uniqueTimes.has(t))) {
      f.status = "UNRESOLVED";
      f.outcomeReason = "DATA_GAP";
      f.resolvedAt = f.expiresAt;
      changed = true;
      continue;
    }
    let reason = "HORIZON_CLOSE", price = window.at(-1).close;
    if (f.side !== "NEUTRAL") {
      for (const c of window) {
        const stop = f.side === "LONG" ? c.low <= f.stopLoss : c.high >= f.stopLoss;
        const target = f.side === "LONG" ? c.high >= f.takeProfit : c.low <= f.takeProfit;
        if (stop) { reason = "SL"; price = f.stopLoss; break; }
        if (target) { reason = "TP"; price = f.takeProfit; break; }
      }
    }
    f.status = "RESOLVED";
    f.outcomeReason = reason;
    f.outcomePrice = price;
    f.resolvedAt = f.expiresAt;
    f.outcome = f.side === "LONG" ? Math.sign(price - f.referencePrice) :
      f.side === "SHORT" ? Math.sign(f.referencePrice - price) : Math.sign(price - f.referencePrice);
    changed = true;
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
