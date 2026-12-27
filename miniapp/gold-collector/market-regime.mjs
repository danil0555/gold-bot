// Offline-only, fail-closed market-regime classifier for GOLD strategy research.
// Uses fully closed H1/M15 candles only. No Worker, D1, network, order API or production wiring.
const H1 = 60 * 60_000;
const M15 = 15 * 60_000;
const MODEL_VERSION = "gold-market-regime-v1";

function finiteCandle(row, step) {
  const values = ["open_time", "open", "high", "low", "close", "volume"].map(k => Number(row?.[k]));
  const [time, open, high, low, close, volume] = values;
  return values.every(Number.isFinite) && time % step === 0 &&
    open > 0 && high >= Math.max(open, close, low) &&
    low <= Math.min(open, close, high) && close > 0 && volume >= 0;
}

function closedContiguousTail(rows, step, decisionAt, minimum) {
  if (!Array.isArray(rows) || !Number.isFinite(decisionAt)) return null;
  const closed = rows.filter(row => Number.isFinite(Number(row?.open_time)) &&
    Number(row.open_time) + step <= decisionAt)
    .sort((a, b) => Number(a.open_time) - Number(b.open_time));
  if (closed.length < minimum) return null;
  const tail = closed.slice(-minimum);
  const expectedLast = Math.floor(decisionAt / step) * step - step;
  if (Number(tail.at(-1)?.open_time) !== expectedLast) return null;
  for (let i = 0; i < tail.length; i++) {
    if (!finiteCandle(tail[i], step)) return null;
    if (i > 0 && Number(tail[i].open_time) - Number(tail[i - 1].open_time) !== step) return null;
  }
  return tail;
}

function emaSeries(values, period) {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let current = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const out = Array(period - 1).fill(null);
  out.push(current);
  for (let i = period; i < values.length; i++) {
    current = values[i] * k + current * (1 - k);
    out.push(current);
  }
  return out;
}

function trueRanges(rows) {
  return rows.slice(1).map((row, i) => Math.max(
    Number(row.high) - Number(row.low),
    Math.abs(Number(row.high) - Number(rows[i].close)),
    Math.abs(Number(row.low) - Number(rows[i].close))
  ));
}

function adxWilder(rows, period = 14) {
  if (rows.length < period * 2 + 1) return null;
  const tr = [], plus = [], minus = [];
  for (let i = 1; i < rows.length; i++) {
    const up = Number(rows[i].high) - Number(rows[i - 1].high);
    const down = Number(rows[i - 1].low) - Number(rows[i].low);
    tr.push(Math.max(
      Number(rows[i].high) - Number(rows[i].low),
      Math.abs(Number(rows[i].high) - Number(rows[i - 1].close)),
      Math.abs(Number(rows[i].low) - Number(rows[i - 1].close))
    ));
    plus.push(up > down && up > 0 ? up : 0);
    minus.push(down > up && down > 0 ? down : 0);
  }
  let smoothTr = tr.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothPlus = plus.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothMinus = minus.slice(0, period).reduce((a, b) => a + b, 0);
  const dx = [];
  const pushDx = () => {
    const pdi = smoothTr > 0 ? 100 * smoothPlus / smoothTr : 0;
    const mdi = smoothTr > 0 ? 100 * smoothMinus / smoothTr : 0;
    const sum = pdi + mdi;
    dx.push({ value: sum > 0 ? 100 * Math.abs(pdi - mdi) / sum : 0, pdi, mdi });
  };
  pushDx();
  for (let i = period; i < tr.length; i++) {
    smoothTr = smoothTr - smoothTr / period + tr[i];
    smoothPlus = smoothPlus - smoothPlus / period + plus[i];
    smoothMinus = smoothMinus - smoothMinus / period + minus[i];
    pushDx();
  }
  if (dx.length < period) return null;
  let adx = dx.slice(0, period).reduce((a, x) => a + x.value, 0) / period;
  for (let i = period; i < dx.length; i++) adx = (adx * (period - 1) + dx[i].value) / period;
  const latest = dx.at(-1);
  return { adx, plusDi: latest.pdi, minusDi: latest.mdi };
}

function atrPercentile(rows, period = 14, window = 100) {
  const tr = trueRanges(rows);
  const values = [];
  for (let end = period; end <= tr.length; end++) {
    const atr = tr.slice(end - period, end).reduce((a, b) => a + b, 0) / period;
    const close = Number(rows[end].close);
    if (close > 0) values.push(atr / close);
  }
  if (values.length < window) return null;
  const sample = values.slice(-window);
  const latest = sample.at(-1);
  return sample.filter(x => x <= latest).length / sample.length;
}

function features(rows, fastPeriod, slowPeriod, slopeLookback, adxPeriod = 14) {
  const closes = rows.map(x => Number(x.close));
  const fast = emaSeries(closes, fastPeriod);
  const slow = emaSeries(closes, slowPeriod);
  const long = slowPeriod === 200 ? emaSeries(closes, 200) : null;
  const adx = adxWilder(rows, adxPeriod);
  const atr = trueRanges(rows).slice(-adxPeriod).reduce((a, b) => a + b, 0) / adxPeriod;
  const index = closes.length - 1;
  const slopeBase = fast[index - slopeLookback];
  if (!adx || !Number.isFinite(atr) || atr <= 0 ||
      !Number.isFinite(fast[index]) || !Number.isFinite(fast[index - slopeLookback]) ||
      !Number.isFinite(slow[index]) || (long && !Number.isFinite(long[index]))) return null;
  return {
    close: closes[index], emaFast: fast[index], emaSlow: slow[index],
    emaLong: long ? long[index] : null,
    fastSlopeAtr: (fast[index] - slopeBase) / atr,
    emaSpreadAtr: Math.abs(fast[index] - slow[index]) / atr,
    atr, adx: adx.adx, plusDi: adx.plusDi, minusDi: adx.minusDi
  };
}

/**
 * Initial, deliberately conservative rule-based regime labels.
 * Thresholds are research defaults, not tuned values or probabilities.
 * Required: 220 contiguous closed H1 bars and 120 contiguous closed M15 bars.
 */
export function classifyGoldMarketRegime(input) {
  const decisionAt = Number(input?.decisionAt);
  if (!Number.isFinite(decisionAt) || decisionAt <= 0) {
    return { regime: "UNCERTAIN", eligible: false, reason: "INVALID_DECISION_TIME", modelVersion: MODEL_VERSION };
  }
  const h1 = closedContiguousTail(input.candlesH1, H1, decisionAt, 220);
  if (!h1) return { regime: "UNCERTAIN", eligible: false, reason: "H1_HISTORY_INCOMPLETE_OR_GAPPED", modelVersion: MODEL_VERSION };
  const m15 = closedContiguousTail(input.candlesM15, M15, decisionAt, 120);
  if (!m15) return { regime: "UNCERTAIN", eligible: false, reason: "M15_HISTORY_INCOMPLETE_OR_GAPPED", modelVersion: MODEL_VERSION };

  const h1f = features(h1, 20, 50, 5);
  const m15f = features(m15, 20, 50, 5);
  const h1Long = emaSeries(h1.map(x => Number(x.close)), 200).at(-1);
  const h1AtrPctRank = atrPercentile(h1);
  if (!h1f || !m15f || !Number.isFinite(h1Long) || !Number.isFinite(h1AtrPctRank)) {
    return { regime: "UNCERTAIN", eligible: false, reason: "FEATURE_HISTORY_INSUFFICIENT", modelVersion: MODEL_VERSION };
  }

  const latestH1Tr = trueRanges(h1).at(-1);
  const h1VolatilityShock = latestH1Tr / h1f.atr;
  const common = {
    h1: { ...h1f, ema200: h1Long, atrPercentile: h1AtrPctRank, latestRangeAtr: h1VolatilityShock },
    m15: m15f
  };
  if (h1AtrPctRank >= 0.90 || h1VolatilityShock >= 2.5) {
    return { regime: "HIGH_VOLATILITY", eligible: true, reason: "ATR_PERCENTILE_OR_RANGE_SHOCK", modelVersion: MODEL_VERSION, decisionAt, features: common };
  }

  const h1Up = h1f.close > h1Long && h1f.emaFast > h1f.emaSlow &&
    h1f.fastSlopeAtr > 0.10 && h1f.adx >= 20 && h1f.plusDi > h1f.minusDi;
  const h1Down = h1f.close < h1Long && h1f.emaFast < h1f.emaSlow &&
    h1f.fastSlopeAtr < -0.10 && h1f.adx >= 20 && h1f.minusDi > h1f.plusDi;
  const m15Up = m15f.emaFast > m15f.emaSlow && m15f.fastSlopeAtr > 0 && m15f.plusDi > m15f.minusDi;
  const m15Down = m15f.emaFast < m15f.emaSlow && m15f.fastSlopeAtr < 0 && m15f.minusDi > m15f.plusDi;

  if (h1Up && m15Up) return { regime: "TREND_UP", eligible: true, reason: "H1_M15_TREND_ALIGNMENT", modelVersion: MODEL_VERSION, decisionAt, features: common };
  if (h1Down && m15Down) return { regime: "TREND_DOWN", eligible: true, reason: "H1_M15_TREND_ALIGNMENT", modelVersion: MODEL_VERSION, decisionAt, features: common };

  const h1Range = h1f.adx <= 18 && h1f.emaSpreadAtr <= 0.35;
  const m15Range = m15f.adx <= 20 && m15f.emaSpreadAtr <= 0.35;
  if (h1Range && m15Range) {
    return { regime: "RANGE", eligible: true, reason: "LOW_ADX_AND_COMPRESSED_EMA_SPREAD", modelVersion: MODEL_VERSION, decisionAt, features: common };
  }
  const state = { h1: h1Up ? "UP" : h1Down ? "DOWN" : h1Range ? "RANGE" : "NEUTRAL",
    m15: m15Up ? "UP" : m15Down ? "DOWN" : m15Range ? "RANGE" : "NEUTRAL" };
  const diagnostics = { ...state, h1Adx: h1f.adx, m15Adx: m15f.adx,
    h1EmaSpreadAtr: h1f.emaSpreadAtr, m15EmaSpreadAtr: m15f.emaSpreadAtr,
    h1SlopeAtr: h1f.fastSlopeAtr, m15SlopeAtr: m15f.fastSlopeAtr };
  return { regime: "UNCERTAIN", eligible: false, reason: "TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME", modelVersion: MODEL_VERSION, decisionAt, features: common, diagnostics };
}

export const GOLD_REGIME_MODEL_VERSION = MODEL_VERSION;
