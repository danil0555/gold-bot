#!/usr/bin/env node
// Reproducible offline replay for the immutable BingX historical probe artifact.
// Usage: node replay-movement-coverage.mjs /path/to/history.json
// Output is LAST_PRICE OHLC diagnostic data, never executable PnL.
import fs from "node:fs";
import { auditMovementCoverage } from "./movement-coverage-audit.mjs";
import { detectMovementCandidates } from "./movement-event-detector.mjs";

const inputPath = process.argv[2];
if (!inputPath) throw new Error("usage: node replay-movement-coverage.mjs /path/to/history.json");
const artifact = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const source = artifact?.intervals?.["1m"]?.candles;
if (!Array.isArray(source)) throw new TypeError("history_artifact_missing_intervals_1m_candles");
const candles = source.map(row => ({
  open_time: Number(row.openTime), open: Number(row.open), high: Number(row.high),
  low: Number(row.low), close: Number(row.close), volume: Number(row.volume)
}));
const events = detectMovementCandidates(candles);
const audit = auditMovementCoverage(candles, { thresholdBps: 10, horizonMinutes: 5, mergeMinutes: 5 });
const compression = events.filter(event => event.family === "PRE_BREAKOUT_COMPRESSION");
const forward = { LONG: [], SHORT: [] };
const clusters = { LONG: [], SHORT: [] };
for (const side of ["LONG", "SHORT"]) {
  const sorted = compression.filter(event => event.side === side).sort((a, b) => a.detectedAt - b.detectedAt);
  for (const event of sorted) {
    const sideClusters = clusters[side];
    const last = sideClusters.at(-1);
    if (!last || event.detectedAt - last.at(-1).detectedAt > 5 * 60_000) sideClusters.push([event]);
    else last.push(event);
  }
}
for (const event of compression) {
  const index = candles.findIndex(candle => candle.open_time + 60_000 === event.detectedAt);
  const future = candles.slice(index + 1, index + 6);
  if (index < 0 || future.length !== 5) continue;
  const base = event.priceClose;
  const mfeBps = event.side === "LONG"
    ? (Math.max(...future.map(candle => candle.high)) / base - 1) * 10_000
    : (1 - Math.min(...future.map(candle => candle.low)) / base) * 10_000;
  forward[event.side].push(mfeBps);
}
const quantile = (values, fraction) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * fraction))];
};
const excursionSummary = values => ({
  candidates: values.length,
  reached5Bps: values.filter(value => value >= 5).length,
  reached10Bps: values.filter(value => value >= 10).length,
  reached20Bps: values.filter(value => value >= 20).length,
  medianMfeBps: quantile(values, 0.5),
  p75MfeBps: quantile(values, 0.75)
});
const clusterSummary = side => {
  const firstEvents = clusters[side].map(group => group[0]);
  const excursions = firstEvents.map(event => {
    const index = candles.findIndex(candle => candle.open_time + 60_000 === event.detectedAt);
    const future = candles.slice(index + 1, index + 6);
    if (index < 0 || future.length !== 5) return null;
    return side === "LONG"
      ? (Math.max(...future.map(candle => candle.high)) / event.priceClose - 1) * 10_000
      : (1 - Math.min(...future.map(candle => candle.low)) / event.priceClose) * 10_000;
  }).filter(Number.isFinite);
  return { clusters: clusters[side].length, excursionFromFirstCandidate: excursionSummary(excursions) };
};
console.log(JSON.stringify({
  artifact: {
    symbol: artifact.symbol, candlePriceType: artifact.candlePriceType,
    generatedAt: artifact.generatedAt, inputCandles: candles.length,
    oldestOpenTime: candles[0]?.open_time, newestOpenTime: candles.at(-1)?.open_time
  },
  detectorVersion: events[0]?.detectorVersion ?? "no_events",
  detectorEvents: events.length,
  eventsByFamily: audit.eventsByFamily,
  movementEpisodes: { long: audit.long, short: audit.short },
  compressionCandidates: {
    total: compression.length,
    long: excursionSummary(forward.LONG),
    short: excursionSummary(forward.SHORT),
    fiveMinuteClusters: { long: clusterSummary("LONG"), short: clusterSummary("SHORT") }
  },
  limitations: [
    "LAST_PRICE OHLC only; not historical Bid/Ask, depth, fills, fees or executable PnL.",
    "M1 OHLC cannot determine intrabar ordering; same-close detections are ambiguous.",
    "Forward MFE uses future candle highs/lows and is an excursion diagnostic, not an achievable fill."
  ]
}, null, 2));
