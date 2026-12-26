// Experimental countertrend-transition candidate detector.
// Separate from frozen v2: research-only, past-only inputs, no entry authorization.
export const COUNTERTREND_TRANSITION_VERSION = "gold-countertrend-transition-v1";

const DEFAULTS = Object.freeze({
  lookbackBars: 5,
  minimumCountertrendBps: 3,
  minimumBodyFraction: 0.35,
  minimumCloseLocation: 0.62,
  maximumRangeRatio: 1.6
});

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function validate(rows) {
  if (!Array.isArray(rows) || rows.length < 8) throw new TypeError("countertrend_requires_m1_history");
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i];
    const values = [c?.open_time, c?.open, c?.high, c?.low, c?.close, c?.volume].map(Number);
    if (!values.every(Number.isFinite) || !Number.isSafeInteger(values[0]) ||
      values[0] <= 0 || values[0] % 60_000 !== 0 ||
      values.slice(1, 5).some(x => x <= 0) || values[5] < 0 ||
      values[2] < Math.max(values[1], values[4], values[3]) ||
      values[3] > Math.min(values[1], values[4], values[2])) {
      throw new TypeError("countertrend_invalid_candle_at_" + i);
    }
    if (i && values[0] - Number(rows[i - 1].open_time) !== 60_000) {
      throw new TypeError("countertrend_gapped_or_unsorted_history");
    }
  }
}

/**
 * Finds a modest directional reversal candle after a countertrend drift.
 * All values are known at the event candle close. No future bars are read.
 * It is a candidate marker only, never a trade signal.
 */
export function detectCountertrendTransitions(candles, overrides = {}) {
  validate(candles);
  const config = { ...DEFAULTS, ...overrides };
  if (!Number.isInteger(config.lookbackBars) || config.lookbackBars < 3 || config.lookbackBars > 30 ||
    !Number.isFinite(config.minimumCountertrendBps) || config.minimumCountertrendBps <= 0 ||
    !Number.isFinite(config.minimumBodyFraction) || config.minimumBodyFraction <= 0 || config.minimumBodyFraction >= 1 ||
    !Number.isFinite(config.minimumCloseLocation) || config.minimumCloseLocation <= 0.5 || config.minimumCloseLocation >= 1 ||
    !Number.isFinite(config.maximumRangeRatio) || config.maximumRangeRatio < 0.5 || config.maximumRangeRatio > 4) {
    throw new TypeError("countertrend_invalid_config");
  }
  const events = [];
  for (let i = Math.max(config.lookbackBars, 20); i < candles.length; i++) {
    const current = candles[i];
    const prior = candles.slice(i - config.lookbackBars, i);
    const previous = candles[i - 1];
    const range = Number(current.high) - Number(current.low);
    if (!(range > 0)) continue;
    const body = Math.abs(Number(current.close) - Number(current.open));
    const bodyFraction = body / range;
    const closeLocation = (Number(current.close) - Number(current.low)) / range;
    const priorRanges = prior.slice(1).map((c, j) => Math.max(
      Number(c.high) - Number(c.low),
      Math.abs(Number(c.high) - Number(prior[j].close)),
      Math.abs(Number(c.low) - Number(prior[j].close))
    ));
    const typicalRange = median(priorRanges.filter(x => x > 0));
    if (!(typicalRange > 0) || range / typicalRange > config.maximumRangeRatio) continue;
    if (bodyFraction < config.minimumBodyFraction) continue;
    const priorReturnBps = (Number(previous.close) / Number(prior[0].close) - 1) * 10_000;
    const midpoint = (Number(previous.open) + Number(previous.close)) / 2;
    const common = {
      eventId: [Number(current.open_time), "COUNTERTREND_TRANSITION"].join(":"),
      family: "COUNTERTREND_TRANSITION",
      barOpenTime: Number(current.open_time),
      detectedAt: Number(current.open_time) + 60_000,
      priceClose: Number(current.close),
      priorReturnBps,
      rangeRatio: range / typicalRange,
      bodyFraction,
      closeLocation,
      detectorVersion: COUNTERTREND_TRANSITION_VERSION
    };
    if (priorReturnBps <= -config.minimumCountertrendBps &&
      Number(current.close) > Number(current.open) &&
      closeLocation >= config.minimumCloseLocation &&
      Number(current.close) > midpoint) {
      events.push({ ...common, side: "LONG", reason: "BULLISH_RECLAIM_AFTER_DOWNTREND" });
    }
    if (priorReturnBps >= config.minimumCountertrendBps &&
      Number(current.close) < Number(current.open) &&
      closeLocation <= 1 - config.minimumCloseLocation &&
      Number(current.close) < midpoint) {
      events.push({ ...common, side: "SHORT", reason: "BEARISH_REJECTION_AFTER_UPTREND" });
    }
  }
  return events;
}
