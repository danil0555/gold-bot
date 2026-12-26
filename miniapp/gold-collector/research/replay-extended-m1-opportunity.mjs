#!/usr/bin/env node
// Replay the immutable extended M1 artifact without bridging missing intervals.
// Research only: LAST_PRICE OHLC opportunity coverage, never executable PnL.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates } from "./movement-event-detector.mjs";

const MINUTE = 60_000;
const HORIZON = 5;
const MERGE = 5;
const THRESHOLD_BPS = 10;

function normalizeArtifact(artifact) {
  const source = Array.isArray(artifact?.candles) ? artifact.candles : artifact?.intervals?.["1m"]?.candles;
  if (!Array.isArray(source) || source.length < 30) throw new TypeError("extended_history_missing_or_too_short");
  const rows = source.map((row, i) => {
    const candle = {
      open_time: Number(row?.openTime ?? row?.open_time),
      open: Number(row?.open), high: Number(row?.high), low: Number(row?.low),
      close: Number(row?.close), volume: Number(row?.volume)
    };
    if (!Object.values(candle).every(Number.isFinite) || !Number.isSafeInteger(candle.open_time) ||
      candle.open_time <= 0 || candle.open_time % MINUTE !== 0 ||
      [candle.open, candle.high, candle.low, candle.close].some(x => x <= 0) ||
      candle.volume < 0 || candle.high < Math.max(candle.open, candle.close, candle.low) ||
      candle.low > Math.min(candle.open, candle.close, candle.high)) {
      throw new TypeError("extended_history_invalid_candle_at_" + i);
    }
    if (i && candle.open_time <= Number(source[i - 1].openTime ?? source[i - 1].open_time)) {
      throw new TypeError("extended_history_duplicate_or_unsorted_at_" + i);
    }
    return candle;
  });
  return rows;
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

function lowerBound(events, timestamp) {
  let lo = 0, hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].detectedAt < timestamp) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function emptyEpisodeSummary() {
  return {
    episodes: 0, detectedBeforeCrossing: 0, atCrossingAmbiguous: 0,
    detectedLate: 0, missed: 0, earlyRecall: null, anyDetectionRate: null,
    candidateFamiliesOnEarly: {}, candidateFamiliesAtCrossing: {}, candidateFamiliesLate: {},
    firstCandidateFamiliesOnEarly: {}, firstCandidateFamiliesAtCrossing: {}, firstCandidateFamiliesLate: {},
    exclusiveFirstCandidateFamiliesOnEarly: {}, exclusiveFirstCandidateFamiliesAtCrossing: {}, exclusiveFirstCandidateFamiliesLate: {},
    coFirstFamilyTies: { early: 0, atCrossing: 0, late: 0 },
    exclusiveFirstEarlyLeadMinutesByFamily: {},
    coFirstEarlyLeadMinutesByFamily: {}
  };
}

const monthKey = timestamp => new Date(timestamp).toISOString().slice(0, 7);
function ensureMonth(monthly, key) {
  if (!monthly[key]) monthly[key] = {
    observedBars: 0, rawEvents: 0, uniqueTimestampSideSet: new Set(),
    eventsByFamily: {}, eventsBySide: { LONG: 0, SHORT: 0 },
    coverage: { LONG: emptyEpisodeSummary(), SHORT: emptyEpisodeSummary() }
  };
  return monthly[key];
}

function summarizeEpisodes(candles, events, side, monthlyBuckets) {
  const summary = emptyEpisodeSummary();
  for (let i = 0; i <= candles.length - HORIZON - 1; i++) {
    if (i < (summary.nextAllowed ?? 0)) continue;
    const base = candles[i].close;
    let extreme = base, crossingIndex = -1;
    for (let j = i + 1; j <= i + HORIZON; j++) {
      extreme = side === "LONG" ? Math.max(extreme, candles[j].high) : Math.min(extreme, candles[j].low);
      const moveBps = (extreme / base - 1) * 10_000 * (side === "LONG" ? 1 : -1);
      if (moveBps >= THRESHOLD_BPS) { crossingIndex = j; break; }
    }
    if (crossingIndex < 0) continue;
    const crossingAt = candles[crossingIndex].open_time + MINUTE;
    const from = candles[i].open_time + MINUTE;
    const through = candles[i + HORIZON].open_time + MINUTE;
    let early = false, at = false, late = false;
    const familyEarly = new Set(), familyAt = new Set(), familyLate = new Set();
    const firstEarlyFamilies = new Set(), firstAtFamilies = new Set(), firstLateFamilies = new Set();
    let firstEarlyAt = null, firstLateAt = null;
    for (let k = lowerBound(events, from); k < events.length && events[k].detectedAt <= through; k++) {
      const event = events[k];
      if (event.detectedAt < crossingAt) {
        early = true; familyEarly.add(event.family);
        if (firstEarlyAt === null || event.detectedAt < firstEarlyAt) {
          firstEarlyAt = event.detectedAt; firstEarlyFamilies.clear();
        }
        if (event.detectedAt === firstEarlyAt) firstEarlyFamilies.add(event.family);
      } else if (event.detectedAt === crossingAt) {
        at = true; familyAt.add(event.family); firstAtFamilies.add(event.family);
      } else {
        late = true; familyLate.add(event.family);
        if (firstLateAt === null || event.detectedAt < firstLateAt) {
          firstLateAt = event.detectedAt; firstLateFamilies.clear();
        }
        if (event.detectedAt === firstLateAt) firstLateFamilies.add(event.family);
      }
    }
    const addFamilies = (target, values) => { for (const family of values) target[family] = (target[family] ?? 0) + 1; };
    const record = target => {
      const addExclusive = (destination, values) => {
        if (values.size === 1) addFamilies(destination, values);
      };
      target.episodes++;
      if (early) {
        target.detectedBeforeCrossing++;
        addFamilies(target.candidateFamiliesOnEarly, familyEarly);
        addFamilies(target.firstCandidateFamiliesOnEarly, firstEarlyFamilies);
        addExclusive(target.exclusiveFirstCandidateFamiliesOnEarly, firstEarlyFamilies);
        const leadMinutes = (crossingAt - firstEarlyAt) / MINUTE;
        if (firstEarlyFamilies.size > 1) {
          target.coFirstFamilyTies.early++;
          for (const family of firstEarlyFamilies) {
            (target.coFirstEarlyLeadMinutesByFamily[family] ??= []).push(leadMinutes);
          }
        } else if (firstEarlyFamilies.size === 1) {
          const family = [...firstEarlyFamilies][0];
          (target.exclusiveFirstEarlyLeadMinutesByFamily[family] ??= []).push(leadMinutes);
        }
      } else if (at) {
        target.atCrossingAmbiguous++;
        addFamilies(target.candidateFamiliesAtCrossing, familyAt);
        addFamilies(target.firstCandidateFamiliesAtCrossing, firstAtFamilies);
        addExclusive(target.exclusiveFirstCandidateFamiliesAtCrossing, firstAtFamilies);
        if (firstAtFamilies.size > 1) target.coFirstFamilyTies.atCrossing++;
      } else if (late) {
        target.detectedLate++;
        addFamilies(target.candidateFamiliesLate, familyLate);
        addFamilies(target.firstCandidateFamiliesLate, firstLateFamilies);
        addExclusive(target.exclusiveFirstCandidateFamiliesLate, firstLateFamilies);
        if (firstLateFamilies.size > 1) target.coFirstFamilyTies.late++;
      } else target.missed++;
    };
    record(summary);
    const month = monthlyBuckets?.[monthKey(candles[i].open_time)];
    if (month) record(month.coverage[side]);
    summary.nextAllowed = crossingIndex + MERGE;
  }
  delete summary.nextAllowed;
  summary.earlyRecall = summary.episodes ? summary.detectedBeforeCrossing / summary.episodes : null;
  summary.anyDetectionRate = summary.episodes
    ? (summary.detectedBeforeCrossing + summary.atCrossingAmbiguous + summary.detectedLate) / summary.episodes : null;
  return summary;
}

function quantile(values, q) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * q)];
}

function leadTimeSummaryByFamily(valuesByFamily) {
  return Object.fromEntries(Object.entries(valuesByFamily).map(([family, values]) => [family, {
    n: values.length,
    medianMinutes: quantile(values, 0.5),
    p25Minutes: quantile(values, 0.25),
    p75Minutes: quantile(values, 0.75),
    minMinutes: Math.min(...values),
    maxMinutes: Math.max(...values)
  }]));
}

function excursionSummary(values) {
  return {
    candidates: values.length,
    reached5Bps: values.filter(x => x >= 5).length,
    reached10Bps: values.filter(x => x >= 10).length,
    reached20Bps: values.filter(x => x >= 20).length,
    medianMfeBps: quantile(values, 0.5),
    p75MfeBps: quantile(values, 0.75)
  };
}

function analyzeCompression(segments, eventGroups) {
  const result = {};
  for (const side of ["LONG", "SHORT"]) {
    const raw = [];
    const clusterFirstMfe = [];
    let detectedCandidates = 0;
    let clusterCount = 0;
    for (let s = 0; s < segments.length; s++) {
      const candles = segments[s];
      const indexByTime = new Map(candles.map((c, i) => [c.open_time, i]));
      const events = eventGroups[s].filter(e => e.family === "PRE_BREAKOUT_COMPRESSION" && e.side === side)
        .sort((a, b) => a.detectedAt - b.detectedAt);
      detectedCandidates += events.length;
      const segmentItems = [];
      for (const event of events) {
        const index = indexByTime.get(event.barOpenTime);
        if (index == null || index + HORIZON >= candles.length) continue;
        const future = candles.slice(index + 1, index + HORIZON + 1);
        const mfe = side === "LONG"
          ? (Math.max(...future.map(c => c.high)) / event.priceClose - 1) * 10_000
          : (1 - Math.min(...future.map(c => c.low)) / event.priceClose) * 10_000;
        const item = { event, mfe };
        raw.push(item);
        segmentItems.push(item);
      }
      // Never cluster across a data gap: each continuous segment starts a fresh grouping.
      let currentCluster = [];
      for (const item of segmentItems) {
        const previous = currentCluster.at(-1);
        if (!previous || item.event.detectedAt - previous.event.detectedAt > HORIZON * MINUTE) {
          if (currentCluster.length) clusterFirstMfe.push(currentCluster[0].mfe);
          currentCluster = [item];
          clusterCount++;
        } else currentCluster.push(item);
      }
      if (currentCluster.length) clusterFirstMfe.push(currentCluster[0].mfe);
    }
    result[side] = {
      detectedCandidates,
      candidatesWithCompleteForwardWindow: raw.length,
      rawForwardExcursion: excursionSummary(raw.map(x => x.mfe)),
      fiveMinuteClusters: clusterCount,
      clusterFirstForwardExcursion: excursionSummary(clusterFirstMfe)
    };
  }
  return result;
}

export function replayExtendedHistory(artifact) {
  const rows = normalizeArtifact(artifact);
  const segments = splitSegments(rows);
  const usable = segments.filter(segment => segment.length >= 30);
  const allEvents = [];
  const eventGroups = [];
  const episodeTotals = { LONG: emptyEpisodeSummary(), SHORT: emptyEpisodeSummary() };
  const familyCounts = {};
  const sideCounts = { LONG: 0, SHORT: 0 };
  const monthlyBuckets = {};
  let uniqueTimeSide = 0;
  let observedBars = 0;
  const segmentStats = [];
  for (const candles of usable) {
    observedBars += candles.length;
    for (const candle of candles) ensureMonth(monthlyBuckets, monthKey(candle.open_time)).observedBars++;
    const events = detectMovementCandidates(candles);
    eventGroups.push(events);
    for (const event of events) allEvents.push(event);
    const unique = new Set(events.map(e => e.detectedAt + ":" + e.side));
    uniqueTimeSide += unique.size;
    for (const event of events) {
      familyCounts[event.family] = (familyCounts[event.family] ?? 0) + 1;
      sideCounts[event.side]++;
      const month = ensureMonth(monthlyBuckets, monthKey(event.barOpenTime));
      month.rawEvents++;
      month.uniqueTimestampSideSet.add(event.detectedAt + ":" + event.side);
      month.eventsByFamily[event.family] = (month.eventsByFamily[event.family] ?? 0) + 1;
      month.eventsBySide[event.side]++;
    }
    for (const side of ["LONG", "SHORT"]) {
      const current = summarizeEpisodes(candles, events.filter(e => e.side === side), side, monthlyBuckets);
      const total = episodeTotals[side];
      for (const key of ["episodes", "detectedBeforeCrossing", "atCrossingAmbiguous", "detectedLate", "missed"]) total[key] += current[key];
      for (const key of [
        "candidateFamiliesOnEarly", "candidateFamiliesAtCrossing", "candidateFamiliesLate",
        "firstCandidateFamiliesOnEarly", "firstCandidateFamiliesAtCrossing", "firstCandidateFamiliesLate",
        "exclusiveFirstCandidateFamiliesOnEarly", "exclusiveFirstCandidateFamiliesAtCrossing", "exclusiveFirstCandidateFamiliesLate"
      ]) {
        for (const [family, count] of Object.entries(current[key])) total[key][family] = (total[key][family] ?? 0) + count;
      }
      for (const key of ["exclusiveFirstEarlyLeadMinutesByFamily", "coFirstEarlyLeadMinutesByFamily"]) {
        for (const [family, values] of Object.entries(current[key])) {
          (total[key][family] ??= []).push(...values);
        }
      }
      for (const key of ["early", "atCrossing", "late"]) total.coFirstFamilyTies[key] += current.coFirstFamilyTies[key];
    }
    segmentStats.push({ candles: candles.length, oldestOpenTime: candles[0].open_time, newestOpenTime: candles.at(-1).open_time });
  }
  for (const side of ["LONG", "SHORT"]) {
    const x = episodeTotals[side];
    x.earlyRecall = x.episodes ? x.detectedBeforeCrossing / x.episodes : null;
    x.anyDetectionRate = x.episodes ? (x.detectedBeforeCrossing + x.atCrossingAmbiguous + x.detectedLate) / x.episodes : null;
  }
  const compression = analyzeCompression(usable, eventGroups);
  const monthlyBreakdown = Object.entries(monthlyBuckets).sort(([a], [b]) => a.localeCompare(b)).map(([monthKeyValue, bucket]) => {
    const observedHours = bucket.observedBars / 60;
    const coverage = {};
    for (const side of ["LONG", "SHORT"]) {
      const x = bucket.coverage[side];
      x.earlyRecall = x.episodes ? x.detectedBeforeCrossing / x.episodes : null;
      x.anyDetectionRate = x.episodes
        ? (x.detectedBeforeCrossing + x.atCrossingAmbiguous + x.detectedLate) / x.episodes : null;
      coverage[side] = {
        ...x,
        exclusiveFirstEarlyLeadTimeByFamily: leadTimeSummaryByFamily(x.exclusiveFirstEarlyLeadMinutesByFamily),
        coFirstEarlyLeadTimeByFamily: leadTimeSummaryByFamily(x.coFirstEarlyLeadMinutesByFamily),
        lowN: x.episodes < 30
      };
      delete coverage[side].exclusiveFirstEarlyLeadMinutesByFamily;
      delete coverage[side].coFirstEarlyLeadMinutesByFamily;
    }
    return {
      month: monthKeyValue, observedBars: bucket.observedBars, observedHours,
      rawEvents: bucket.rawEvents, uniqueTimestampSideEvents: bucket.uniqueTimestampSideSet.size,
      uniqueEventsPerObservedHour: observedHours ? bucket.uniqueTimestampSideSet.size / observedHours : null,
      eventsByFamily: bucket.eventsByFamily, eventsBySide: bucket.eventsBySide, coverage
    };
  });
  const expectedIntervals = Math.floor((rows.at(-1).open_time - rows[0].open_time) / MINUTE) + 1;
  const missingIntervals = expectedIntervals - rows.length;
  const observedHours = observedBars / 60;
  const uniqueRate = observedHours ? uniqueTimeSide / observedHours : null;
  return {
    schemaVersion: 1,
    method: "SEGMENTED_M1_LAST_PRICE_OHLC_MOVEMENT_COVERAGE_NOT_EXECUTABLE_PNL",
    source: {
      symbol: artifact.symbol ?? "UNKNOWN",
      candlePriceType: artifact.candlePriceType ?? "UNKNOWN",
      generatedAt: artifact.generatedAt ?? null,
      candles: rows.length,
      oldestOpenTime: rows[0].open_time,
      newestOpenTime: rows.at(-1).open_time,
      calendarSpanDays: (rows.at(-1).open_time - rows[0].open_time) / 86_400_000,
      observedBars: observedBars,
      observedHours,
      missingMinuteIntervalsBetweenFirstAndLast: missingIntervals,
      gapCount: segments.length - 1,
      sourceReportedGapCount: artifact.gapCount ?? null,
      emptyPages: artifact.emptyPages ?? null,
      historyPages: artifact.pages ?? null,
      invalidRowsReported: artifact.invalidCount ?? null
    },
    segmentation: {
      allSegments: segments.length,
      usableSegments: usable.length,
      ignoredSegmentsUnder30Bars: segments.length - usable.length,
      longestSegmentBars: Math.max(...usable.map(x => x.length)),
      segmentStats
    },
    detector: {
      version: allEvents[0]?.detectorVersion ?? "gold-m1-movement-events-v2",
      rawEvents: allEvents.length,
      uniqueTimestampSideEvents: uniqueTimeSide,
      uniqueTimestampSideEventsPerObservedHour: uniqueRate,
      eventsByFamily: familyCounts,
      eventsBySide: sideCounts
    },
    monthlyBreakdown,
    coverage: {
      thresholdBps: THRESHOLD_BPS,
      horizonMinutes: HORIZON,
      mergeMinutes: MERGE,
      long: {
        ...episodeTotals.LONG,
        exclusiveFirstEarlyLeadTimeByFamily: leadTimeSummaryByFamily(episodeTotals.LONG.exclusiveFirstEarlyLeadMinutesByFamily),
        coFirstEarlyLeadTimeByFamily: leadTimeSummaryByFamily(episodeTotals.LONG.coFirstEarlyLeadMinutesByFamily)
      },
      short: {
        ...episodeTotals.SHORT,
        exclusiveFirstEarlyLeadTimeByFamily: leadTimeSummaryByFamily(episodeTotals.SHORT.exclusiveFirstEarlyLeadMinutesByFamily),
        coFirstEarlyLeadTimeByFamily: leadTimeSummaryByFamily(episodeTotals.SHORT.coFirstEarlyLeadMinutesByFamily)
      }
    },
    preBreakoutCompression: compression,
    limitations: [
      "LAST_PRICE OHLC only; not historical Bid/Ask, depth, fills, fees, slippage or executable PnL.",
      "M1 OHLC cannot determine intrabar ordering; same-close detections are ambiguous.",
      "Forward MFE uses future candle highs/lows and is an excursion diagnostic, not an achievable fill.",
      "Episodes are merged by the fixed five-minute diagnostic rule; counts are not trade counts.",
      "No feature or detector threshold was tuned on this history; this is a retrospective coverage audit, not an untouched prospective holdout."
    ]
  };
}

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) throw new Error("usage: node replay-extended-m1-opportunity.mjs /path/to/history.json");
  const artifact = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const report = replayExtendedHistory(artifact);
  const outDir = "artifacts/gold-extended-m1-replay";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outDir + "/summary.json", JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
