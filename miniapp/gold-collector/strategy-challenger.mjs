// Offline-only challenger for the GOLD shadow forecast model.
// Decisions use only candles fully closed at the requested five-minute boundary.
// No network, D1, Worker, order API, or production model mutation.
import { buildPaperForecast } from "./src/paper-cycle.js";

const M1 = 60_000;
const M5 = 300_000;

function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let value = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) value = values[i] * k + value * (1 - k);
  return value;
}

function median(values) {
  if (!values.length) return null;
  const a = [...values].sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

function validClosedRows(rows, step, slot) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(x => Number.isFinite(Number(x.open_time)) &&
    Number(x.open_time) + step <= slot)
    .sort((a, b) => Number(a.open_time) - Number(b.open_time));
}

function contiguous(rows, step, minimum) {
  return rows.length >= minimum && rows.every((x, i) =>
    Number.isFinite(Number(x.open)) && Number.isFinite(Number(x.high)) &&
    Number.isFinite(Number(x.low)) && Number.isFinite(Number(x.close)) &&
    Number.isFinite(Number(x.volume)) && Number(x.volume) >= 0 &&
    (i === 0 || Number(x.open_time) - Number(rows[i - 1].open_time) === step));
}

function atrPct(rows, period = 14) {
  if (rows.length < period + 1) return null;
  const ranges = rows.slice(1).map((c, i) => Math.max(
    Number(c.high) - Number(c.low),
    Math.abs(Number(c.high) - Number(rows[i].close)),
    Math.abs(Number(c.low) - Number(rows[i].close))
  ));
  const value = ranges.slice(-period).reduce((a, b) => a + b, 0) / period;
  const close = Number(rows.at(-1).close);
  return close > 0 ? value / close : null;
}

export function evaluateM5VolumeChallenger(input, overrides = {}) {
  const params = {
    minConviction: 0.30,
    minRelativeVolume: 0.80,
    maxAtrPct: 0.0040,
    ...overrides
  };
  const slot = Number(input?.slot);
  if (!Number.isFinite(slot) || slot % M5 !== 0) {
    return { eligible: false, reason: "INVALID_FORECAST_BOUNDARY" };
  }
  const m1 = validClosedRows(input.candlesM1, M1, slot);
  const m5 = validClosedRows(input.candlesM5, M5, slot);
  if (!contiguous(m1, M1, 55) || Number(m1.at(-1)?.open_time) !== slot - M1) {
    return { eligible: false, reason: "M1_INCOMPLETE_OR_GAPPED" };
  }
  if (!contiguous(m5, M5, 21) || Number(m5.at(-1)?.open_time) !== slot - M5) {
    return { eligible: false, reason: "M5_INCOMPLETE_OR_GAPPED" };
  }

  const incumbent = buildPaperForecast(m1, slot, input.quote, input.contractSpecs, slot + 30_000);
  if (!incumbent) return { eligible: false, reason: "NO_INCUMBENT_DIRECTION" };
  // A research filter may narrow executable incumbent forecasts, never bypass their safety gates.
  if (!incumbent.tradeAllowed) {
    return { eligible: false, reason: incumbent.noTradeReason ?? "INCUMBENT_EXECUTION_GATE", incumbent };
  }
  const conviction = Math.abs(Number(incumbent.score));
  if (conviction < params.minConviction) {
    return { eligible: false, reason: "LOW_CONVICTION", incumbent };
  }

  const m5Closes = m5.map(x => Number(x.close));
  const fast = ema(m5Closes, 9);
  const slow = ema(m5Closes, 21);
  const m5Direction = fast > slow ? "LONG" : fast < slow ? "SHORT" : null;
  if (!m5Direction || m5Direction !== incumbent.side) {
    return { eligible: false, reason: "M5_TREND_MISALIGNED", incumbent, features: { m5Direction, m5Ema9: fast, m5Ema21: slow } };
  }

  const priorVolumes = m1.slice(-21, -1).map(x => Number(x.volume));
  const volumeMedian = median(priorVolumes);
  const latestVolume = Number(m1.at(-1).volume);
  const relativeVolume = volumeMedian > 0 ? latestVolume / volumeMedian : null;
  if (!Number.isFinite(relativeVolume) || relativeVolume < params.minRelativeVolume) {
    return { eligible: false, reason: "LOW_RELATIVE_VOLUME", incumbent, features: { m5Direction, relativeVolume, volumeMedian } };
  }

  const volatility = atrPct(m1);
  if (!Number.isFinite(volatility) || volatility > params.maxAtrPct) {
    return { eligible: false, reason: "VOLATILITY_OUT_OF_RANGE", incumbent, features: { m5Direction, relativeVolume, atrPct: volatility } };
  }

  return {
    eligible: true,
    reason: null,
    side: incumbent.side,
    score: incumbent.score,
    modelVersion: "gold-m5-volume-challenger-v1",
    decisionAt: slot,
    features: {
      m5Direction, m5Ema9: fast, m5Ema21: slow,
      relativeVolume, volumeMedian, latestVolume,
      atrPct: volatility, conviction
    },
    parameters: params
  };
}
