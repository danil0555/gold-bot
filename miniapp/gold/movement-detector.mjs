// Shared pure M1 movement-event detector. Used by research and the read-only Mini App observation panel.
// It discovers price-action events; it does not authorize entries or estimate PnL.

export const MOVEMENT_DETECTOR_VERSION = "gold-m1-movement-events-v2";

export const DEFAULT_MOVEMENT_THRESHOLDS = Object.freeze({
  baselineLookback: 20,
  rangeLookback: 15,
  expansionRatio: 1.8,
  impulseBodyFraction: 0.55,
  impulseCloseLocation: 0.75,
  breakoutBodyFraction: 0.45,
  breakoutCloseLocation: 0.70,
  failedWickFraction: 0.45,
  compressionRatio: 0.65,
  boundaryProximity: 0.20
});

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function normalizeCandles(candles) {
  if (!Array.isArray(candles) || candles.length < 2) {
    throw new TypeError("movement_detector_requires_m1_history");
  }
  const rows = candles.map((row, index) => {
    const candle = {
      open_time: Number(row?.open_time), open: Number(row?.open),
      high: Number(row?.high), low: Number(row?.low),
      close: Number(row?.close), volume: Number(row?.volume)
    };
    if (!Object.values(candle).every(Number.isFinite) ||
        !Number.isSafeInteger(candle.open_time) || candle.open_time <= 0 ||
        candle.open_time % 60_000 !== 0 ||
        [candle.open, candle.high, candle.low, candle.close].some(value => value <= 0) ||
        candle.volume < 0 || candle.high < Math.max(candle.open, candle.close, candle.low) ||
        candle.low > Math.min(candle.open, candle.close, candle.high)) {
      throw new TypeError("movement_detector_invalid_m1_candle_at_" + index);
    }
    if (index > 0 && candle.open_time - Number(candles[index - 1].open_time) !== 60_000) {
      throw new TypeError("movement_detector_gapped_or_unsorted_m1_history");
    }
    return candle;
  });
  return rows;
}

function trueRange(current, previous) {
  return Math.max(current.high - current.low,
    Math.abs(current.high - previous.close), Math.abs(current.low - previous.close));
}

/**
 * Detect closed-M1 pre-breakout compression, impulse, range-breakout and failed-breakout events.
 * All baselines use bars strictly before the event bar (no look-ahead).
 * Missing/zero volume is diagnostic only and never hides a price event.
 */
export function detectMovementCandidates(candles, overrides = {}) {
  const rows = normalizeCandles(candles);
  const config = { ...DEFAULT_MOVEMENT_THRESHOLDS, ...overrides };
  const integerKeys = ["baselineLookback", "rangeLookback"];
  for (const key of integerKeys) {
    if (!Number.isInteger(config[key]) || config[key] < 2 || config[key] > 240) {
      throw new TypeError("movement_detector_invalid_" + key);
    }
  }
  for (const key of Object.keys(DEFAULT_MOVEMENT_THRESHOLDS).filter(key => !integerKeys.includes(key))) {
    if (!Number.isFinite(config[key]) || config[key] <= 0 || config[key] >= 1 && key !== "expansionRatio") {
      throw new TypeError("movement_detector_invalid_" + key);
    }
  }
  const requiredHistory = Math.max(config.baselineLookback, config.rangeLookback) + 1;
  if (rows.length < requiredHistory) return [];

  const events = [];
  for (let index = requiredHistory; index < rows.length; index++) {
    const current = rows[index];
    const previous = rows[index - 1];
    const baseline = rows.slice(index - config.baselineLookback, index);
    const priorRange = rows.slice(index - config.rangeLookback, index);
    const priorRanges = baseline.slice(1).map((candle, offset) =>
      trueRange(candle, baseline[offset]));
    const typicalRange = median(priorRanges.filter(value => value > 0));
    if (!Number.isFinite(typicalRange) || typicalRange <= 0) continue;

    const range = current.high - current.low;
    if (range <= 0) continue;
    const body = Math.abs(current.close - current.open);
    const bodyFraction = body / range;
    const closeLocation = (current.close - current.low) / range;
    const expansionRatio = range / typicalRange;
    const priorHigh = Math.max(...priorRange.map(candle => candle.high));
    const priorLow = Math.min(...priorRange.map(candle => candle.low));
    const priorVolumes = baseline.map(candle => candle.volume).filter(value => value > 0);
    const recent = rows.slice(index - 5, index);
    const recentRanges = recent.slice(1).map((candle, offset) => trueRange(candle, recent[offset]));
    const recentTypicalRange = median(recentRanges.filter(value => value > 0));
    const compressionRatio = Number.isFinite(recentTypicalRange) ? recentTypicalRange / typicalRange : null;
    const channelWidth = priorHigh - priorLow;
    const upperBoundaryDistance = channelWidth > 0 ? (priorHigh - current.close) / channelWidth : null;
    const lowerBoundaryDistance = channelWidth > 0 ? (current.close - priorLow) / channelWidth : null;
    const drift = current.close - rows[index - 3].close;
    const priorDrift = rows[index - 3].close - rows[index - 5].close;
    const typicalVolume = median(priorVolumes);
    const volumeRatio = Number.isFinite(typicalVolume) && typicalVolume > 0
      ? current.volume / typicalVolume : null;
    const common = {
      barOpenTime: current.open_time,
      detectedAt: current.open_time + 60_000,
      priceClose: current.close,
      range,
      typicalPriorRange: typicalRange,
      expansionRatio,
      bodyFraction,
      closeLocation,
      volumeRatio,
      volumeEvidence: volumeRatio == null ? "UNAVAILABLE" : "OBSERVED_DIAGNOSTIC_ONLY",
      compressionRatio,
      upperBoundaryDistance,
      lowerBoundaryDistance,
      detectorVersion: MOVEMENT_DETECTOR_VERSION
    };
    const add = (family, side, reason, extra = {}) => events.push({
      eventId: [current.open_time, family, side].join(":"),
      family, side, reason, ...common, ...extra
    });

    // Pre-breakout watch: a compressed five-bar range is pressing toward a prior
    // channel edge with directional drift. This is a watch candidate, not a breakout
    // prediction; the future move is never consulted.
    if (Number.isFinite(compressionRatio) && compressionRatio <= config.compressionRatio &&
        channelWidth > 0) {
      if (upperBoundaryDistance >= 0 && upperBoundaryDistance <= config.boundaryProximity &&
          drift > 0 && priorDrift >= 0) {
        add("PRE_BREAKOUT_COMPRESSION", "LONG", "COMPRESSED_RANGE_PRESSING_UPPER_BOUNDARY", {
          compressionRatio, boundaryDistanceRatio: upperBoundaryDistance
        });
      } else if (lowerBoundaryDistance >= 0 && lowerBoundaryDistance <= config.boundaryProximity &&
          drift < 0 && priorDrift <= 0) {
        add("PRE_BREAKOUT_COMPRESSION", "SHORT", "COMPRESSED_RANGE_PRESSING_LOWER_BOUNDARY", {
          compressionRatio, boundaryDistanceRatio: lowerBoundaryDistance
        });
      }
    }

    if (expansionRatio >= config.expansionRatio &&
        bodyFraction >= config.impulseBodyFraction) {
      if (current.close > current.open && closeLocation >= config.impulseCloseLocation) {
        add("IMPULSE_EXPANSION", "LONG", "RANGE_EXPANSION_WITH_STRONG_UP_CLOSE");
      } else if (current.close < current.open && closeLocation <= 1 - config.impulseCloseLocation) {
        add("IMPULSE_EXPANSION", "SHORT", "RANGE_EXPANSION_WITH_STRONG_DOWN_CLOSE");
      }
    }

    if (current.close > priorHigh && bodyFraction >= config.breakoutBodyFraction &&
        closeLocation >= config.breakoutCloseLocation) {
      add("RANGE_BREAKOUT", "LONG", "CLOSED_M1_ABOVE_PRIOR_RANGE");
    } else if (current.close < priorLow && bodyFraction >= config.breakoutBodyFraction &&
        closeLocation <= 1 - config.breakoutCloseLocation) {
      add("RANGE_BREAKOUT", "SHORT", "CLOSED_M1_BELOW_PRIOR_RANGE");
    }

    const upperWick = current.high - Math.max(current.open, current.close);
    const lowerWick = Math.min(current.open, current.close) - current.low;
    if (current.high > priorHigh && current.close < priorHigh &&
        upperWick / range >= config.failedWickFraction) {
      add("FAILED_BREAKOUT_REVERSAL", "SHORT", "UPPER_WICK_REJECTED_PRIOR_RANGE_HIGH");
    }
    if (current.low < priorLow && current.close > priorLow &&
        lowerWick / range >= config.failedWickFraction) {
      add("FAILED_BREAKOUT_REVERSAL", "LONG", "LOWER_WICK_RECLAIMED_PRIOR_RANGE_LOW");
    }
  }
  return events;
}
