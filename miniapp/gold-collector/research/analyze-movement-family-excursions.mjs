#!/usr/bin/env node
// Research-only candidate-level forward excursion audit by detector family.
// Future OHLC is used only for outcome diagnostics, never for event detection.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates } from "./movement-event-detector.mjs";

const MINUTE = 60_000;
const HORIZON = 5;
const BPS = 10_000;

function normalizeArtifact(artifact) {
  const source = Array.isArray(artifact?.candles) ? artifact.candles : artifact?.intervals?.["1m"]?.candles;
  if (!Array.isArray(source) || source.length < 30) throw new TypeError("family_excursion_requires_30_m1_candles");
  return source.map((row, i) => {
    const candle = {
      open_time: Number(row?.openTime ?? row?.open_time),
      open: Number(row?.open), high: Number(row?.high), low: Number(row?.low),
      close: Number(row?.close), volume: Number(row?.volume)
    };
    if (!Object.values(candle).every(Number.isFinite) || !Number.isSafeInteger(candle.open_time) ||
        candle.open_time <= 0 || candle.open_time % MINUTE !== 0 ||
        [candle.open, candle.high, candle.low, candle.close].some(value => value <= 0) ||
        candle.volume < 0 || candle.high < Math.max(candle.open, candle.close, candle.low) ||
        candle.low > Math.min(candle.open, candle.close, candle.high)) {
      throw new TypeError("family_excursion_invalid_candle_at_" + i);
    }
    if (i && candle.open_time <= Number(source[i - 1].openTime ?? source[i - 1].open_time)) {
      throw new TypeError("family_excursion_duplicate_or_unsorted_at_" + i);
    }
    return candle;
  });
}

function splitSegments(rows) {
  const segments = [];
  let start = 0;
  for (let i = 1; i <= rows.length; i++) {
    if (i === rows.length || rows[i].open_time - rows[i - 1].open_time !== MINUTE) {
      segments.push(rows.slice(start, i));
      start = i;
    }
  }
  return segments;
}

function quantile(values, q) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * q)];
}

function volumeBucket(ratio) {
  if (!Number.isFinite(ratio)) return "UNAVAILABLE";
  if (ratio < 0.5) return "LT_0_5";
  if (ratio < 1) return "0_5_TO_1";
  if (ratio < 2) return "1_TO_2";
  return "GE_2";
}

function summarize(values) {
  const mfe = values.map(value => value.mfeBps);
  const mae = values.map(value => value.maeBps);
  const count = values.length;
  const rate = predicate => count ? values.filter(predicate).length / count : null;
  return {
    candidates: count,
    reached5BpsMfe: values.filter(value => value.mfeBps >= 5).length,
    reached10BpsMfe: values.filter(value => value.mfeBps >= 10).length,
    reached20BpsMfe: values.filter(value => value.mfeBps >= 20).length,
    reached5BpsMae: values.filter(value => value.maeBps >= 5).length,
    reached10BpsMae: values.filter(value => value.maeBps >= 10).length,
    bothMfe10AndMae5: values.filter(value => value.mfeBps >= 10 && value.maeBps >= 5).length,
    rates: {
      mfe5: rate(value => value.mfeBps >= 5),
      mfe10: rate(value => value.mfeBps >= 10),
      mfe20: rate(value => value.mfeBps >= 20),
      mae5: rate(value => value.maeBps >= 5),
      mae10: rate(value => value.maeBps >= 10),
      bothMfe10AndMae5: rate(value => value.mfeBps >= 10 && value.maeBps >= 5)
    },
    medianMfeBps: quantile(mfe, 0.5),
    p75MfeBps: quantile(mfe, 0.75),
    medianMaeBps: quantile(mae, 0.5)
  };
}

export function analyzeMovementFamilyExcursions(artifact) {
  const rows = normalizeArtifact(artifact);
  const segments = splitSegments(rows).filter(segment => segment.length >= 30);
  const groups = new Map();
  const volumeGroups = new Map();
  const chronologicalVolumeGroups = new Map();
  const cutoffTime = rows[Math.floor(rows.length * 0.7)].open_time;
  let rawEvents = 0, eventsWithoutCompleteForwardWindow = 0;
  const familyNames = new Set();
  for (const candles of segments) {
    const indexByTime = new Map(candles.map((candle, index) => [candle.open_time, index]));
    const events = detectMovementCandidates(candles);
    rawEvents += events.length;
    for (const event of events) {
      familyNames.add(event.family);
      const index = indexByTime.get(event.barOpenTime);
      if (index == null || index + HORIZON >= candles.length) {
        eventsWithoutCompleteForwardWindow++;
        continue;
      }
      const future = candles.slice(index + 1, index + HORIZON + 1);
      const maxHigh = Math.max(...future.map(candle => candle.high));
      const minLow = Math.min(...future.map(candle => candle.low));
      const base = event.priceClose;
      const mfeBps = event.side === "LONG"
        ? (maxHigh / base - 1) * BPS
        : (1 - minLow / base) * BPS;
      const maeBps = event.side === "LONG"
        ? (1 - minLow / base) * BPS
        : (maxHigh / base - 1) * BPS;
      const key = event.family + ":" + event.side;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ mfeBps, maeBps });
      const volumeKey = key + ":" + volumeBucket(event.volumeRatio);
      if (!volumeGroups.has(volumeKey)) volumeGroups.set(volumeKey, []);
      volumeGroups.get(volumeKey).push({ mfeBps, maeBps });
      const period = event.barOpenTime < cutoffTime ? "FIRST70" : "LAST30";
      const chronologicalKey = key + ":" + period + ":" + volumeBucket(event.volumeRatio);
      if (!chronologicalVolumeGroups.has(chronologicalKey)) chronologicalVolumeGroups.set(chronologicalKey, []);
      chronologicalVolumeGroups.get(chronologicalKey).push({ mfeBps, maeBps });
    }
  }
  const byFamilySide = {};
  const byFamily = {};
  const byFamilyVolumeRatio = {};
  const byFamilyVolumeRatioChronology = {};
  for (const family of [...familyNames].sort()) {
    const combined = [];
    for (const side of ["LONG", "SHORT"]) {
      const values = groups.get(family + ":" + side) ?? [];
      byFamilySide[family] ??= {};
      byFamilySide[family][side] = summarize(values);
      combined.push(...values);
    }
    byFamily[family] = summarize(combined);
    byFamilyVolumeRatio[family] = { ALL: {}, LONG: {}, SHORT: {} };
    byFamilyVolumeRatioChronology[family] = { FIRST70: {}, LAST30: {} };
    for (const bucket of ["LT_0_5", "0_5_TO_1", "1_TO_2", "GE_2", "UNAVAILABLE"]) {
      const allValues = [];
      for (const side of ["LONG", "SHORT"]) {
        const values = volumeGroups.get(family + ":" + side + ":" + bucket) ?? [];
        byFamilyVolumeRatio[family][side][bucket] = summarize(values);
        allValues.push(...values);
      }
      byFamilyVolumeRatio[family].ALL[bucket] = summarize(allValues);
      for (const period of ["FIRST70", "LAST30"]) {
        const periodValues = [];
        for (const side of ["LONG", "SHORT"]) {
          periodValues.push(...(chronologicalVolumeGroups.get(family + ":" + side + ":" + period + ":" + bucket) ?? []));
        }
        byFamilyVolumeRatioChronology[family][period][bucket] = summarize(periodValues);
      }
    }
  }
  return {
    schemaVersion: 1,
    method: "M1_LAST_PRICE_CANDIDATE_FORWARD_MFE_MAE_NOT_EXECUTABLE_PNL",
    symbol: artifact.symbol ?? "UNKNOWN",
    candlePriceType: artifact.candlePriceType ?? "UNKNOWN",
    inputCandles: rows.length,
    usableSegments: segments.length,
    horizonMinutes: HORIZON,
    rawDetectorEvents: rawEvents,
    candidatesWithCompleteForwardWindow: rawEvents - eventsWithoutCompleteForwardWindow,
    eventsWithoutCompleteForwardWindow,
    byFamily,
    byFamilySide,
    volumeRatioBins: "descriptive only: <0.5, 0.5-1, 1-2, >=2; not tuned thresholds",
    byFamilyVolumeRatio,
    chronologicalSplit: { method: "first 70% / last 30% by source candle chronology; same-history stability diagnostic, not independent OOS", cutoffTime },
    byFamilyVolumeRatioChronology,
    limitations: [
      "MFE and MAE are both measured over the same next five complete M1 candles; OHLC cannot determine which occurred first.",
      "Candidate events overlap and are not independent trades; family counts are not trade counts.",
      "LAST_PRICE OHLC only; no historical Bid/Ask, spread, depth, fees, slippage, funding, fills or executable PnL.",
      "This is descriptive candidate burden/forward excursion analysis, not a threshold-tuned holdout or strategy test."
    ]
  };
}

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) throw new Error("usage: node analyze-movement-family-excursions.mjs /path/to/history.json");
  const artifact = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const report = analyzeMovementFamilyExcursions(artifact);
  const outDir = "artifacts/gold-family-excursions";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outDir + "/summary.json", JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
