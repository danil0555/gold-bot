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
function validForecastRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row) ||
      typeof row.id !== "string" || !row.id ||
      !Number.isFinite(row.slot) || row.slot < 0 ||
      !Number.isFinite(row.createdAt) || row.createdAt < 0 ||
      !Number.isFinite(row.expiresAt) || row.expiresAt <= row.createdAt ||
      !Number.isFinite(row.horizonMinutes) || row.horizonMinutes <= 0 ||
      !["LONG", "SHORT", "NEUTRAL"].includes(row.side) ||
      !Number.isFinite(row.referencePrice) || row.referencePrice <= 0 ||
      typeof row.modelVersion !== "string" || !row.modelVersion ||
      row.mode !== "SHADOW_TEST_ONLY" ||
      !Number.isFinite(row.score) ||
      !["PENDING", "RESOLVED", "UNRESOLVED"].includes(row.status) ||
      row.execution !== "NOT_SIMULATED") return false;
  if (row.side === "NEUTRAL") {
    if (row.takeProfit !== null || row.stopLoss !== null) return false;
  } else if (!Number.isFinite(row.takeProfit) || row.takeProfit <= 0 ||
      !Number.isFinite(row.stopLoss) || row.stopLoss <= 0 ||
      (row.side === "LONG" && !(row.stopLoss < row.referencePrice && row.takeProfit > row.referencePrice)) ||
      (row.side === "SHORT" && !(row.takeProfit < row.referencePrice && row.stopLoss > row.referencePrice))) {
    return false;
  }
  if (row.status === "PENDING") {
    return row.outcome === null && row.resolvedAt === null &&
      row.outcomePrice === null && row.outcomeReason === null;
  }
  if (row.status === "UNRESOLVED") {
    return row.outcome === null && Number.isFinite(row.resolvedAt) &&
      row.outcomePrice === null && row.outcomeReason === "DATA_GAP";
  }
  return Number.isFinite(row.outcome) && [-1, 0, 1].includes(row.outcome) &&
    Number.isFinite(row.resolvedAt) && Number.isFinite(row.outcomePrice) &&
    row.outcomePrice > 0 && ["TP", "SL", "HORIZON_CLOSE"].includes(row.outcomeReason);
}
function readRows(storage) {
  try {
    const raw = storage?.getItem(FORECAST_KEY);
    if (raw === null || raw === undefined) return { ok:true, rows:[] };
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return { ok:false, reason:"INVALID_FORECAST_HISTORY" };
    const ids = new Set(), slots = new Set();
    for (const row of value) {
      if (!validForecastRow(row) || ids.has(row.id) || slots.has(row.slot)) {
        return { ok:false, reason:"INVALID_FORECAST_HISTORY" };
      }
      ids.add(row.id);
      slots.add(row.slot);
    }
    return { ok:true, rows:value.slice(-MAX_ROWS) };
  } catch { return { ok:false, reason:"INVALID_FORECAST_HISTORY" }; }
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
  const history = readRows(storage);
  if (!history.ok) return { ok:false, reason:history.reason };
  const rows = history.rows;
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
  if (!Array.isArray(candles) || !Number.isFinite(now)) return { ok:false, reason:"INVALID_INPUT" };
  const history = readRows(storage);
  if (!history.ok) return { ok:false, reason:history.reason };
  const rows = history.rows;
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
  const directional = rows.filter(x => x.side === "LONG" || x.side === "SHORT");
  const resolved = directional.filter(x => x.status === "RESOLVED");
  const correct = resolved.filter(x => x.outcome > 0).length;
  const incorrect = resolved.filter(x => x.outcome < 0).length;
  const flat = resolved.filter(x => x.outcome === 0).length;
  const decisive = correct + incorrect;
  const bySide = side => {
    const sample = resolved.filter(x => x.side === side);
    const wins = sample.filter(x => x.outcome > 0).length;
    const losses = sample.filter(x => x.outcome < 0).length;
    const decided = wins + losses;
    return {
      total: directional.filter(x => x.side === side).length,
      resolved: sample.length,
      correct: wins,
      incorrect: losses,
      flat: sample.filter(x => x.outcome === 0).length,
      sampleSize: decided,
      hitRatePct: decided ? wins / decided * 100 : null,
    };
  };
  return {
    total: rows.length,
    directional: directional.length,
    neutral: rows.filter(x => x.side === "NEUTRAL").length,
    pending: rows.filter(x => x.status === "PENDING").length,
    unresolvedDataGaps: rows.filter(x => x.status === "UNRESOLVED" && x.outcomeReason === "DATA_GAP").length,
    resolved: resolved.length,
    closedTotal: rows.filter(x => x.status === "RESOLVED").length,
    correct,
    incorrect,
    flat,
    accuracySampleSize: decisive,
    hitRatePct: decisive ? correct / decisive * 100 : null,
    long: bySide("LONG"),
    short: bySide("SHORT"),
    tpHits: resolved.filter(x => x.outcomeReason === "TP").length,
    slHits: resolved.filter(x => x.outcomeReason === "SL").length,
    horizonCloses: resolved.filter(x => x.outcomeReason === "HORIZON_CLOSE").length,
    localOnly: true,
  };
}
