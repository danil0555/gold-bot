#!/usr/bin/env node
// Multi-asset M1 opportunity screen for GOLD SCALPER research.
// Public BingX market data only. No credentials, D1 writes, Telegram, or orders.
// Reuses the frozen GOLD v2 detector without retuning its thresholds.
import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates, MOVEMENT_DETECTOR_VERSION } from "./movement-event-detector.mjs";

const BASE = "https://open-api.bingx.com";
const MINUTE = 60_000;
const LIMIT = 1440;
const DEFAULT_DAYS = 30;
const HORIZON = 5;
const MERGE = 5;
const THRESHOLD_BPS = 10;
const OUT = process.env.MULTIASSET_OUT || "artifacts/gold-multiasset-screen";
export const DEFAULT_SCREEN_SYMBOLS = Object.freeze([
  "NCCOGOLD2USD-USDT",
  "BTC-USDT", "ETH-USDT", "SOL-USDT", "XRP-USDT", "DOGE-USDT", "SUI-USDT", "AVAX-USDT",
  "ADA-USDT", "BCH-USDT", "BNB-USDT", "DOT-USDT", "LINK-USDT", "LTC-USDT", "TRX-USDT"
]);

export function resolveScreenConfig(env = {}) {
  const days = Number(env.MULTIASSET_DAYS ?? DEFAULT_DAYS);
  if (!Number.isInteger(days) || days < 1 || days > 180) {
    throw new Error("MULTIASSET_DAYS must be an integer from 1 to 180");
  }
  const symbols = String(env.MULTIASSET_SYMBOLS ?? DEFAULT_SCREEN_SYMBOLS.join(","))
    .split(",").map(value => value.trim()).filter(Boolean);
  if (!symbols.length || new Set(symbols).size !== symbols.length ||
      symbols.some(symbol => !DEFAULT_SCREEN_SYMBOLS.includes(symbol))) {
    throw new Error("MULTIASSET_SYMBOLS must be a non-empty, unique subset of the frozen screen universe");
  }
  return Object.freeze({ days, symbols: Object.freeze(symbols) });
}

const { days: DAYS, symbols: SCREEN_SYMBOLS } = resolveScreenConfig(process.env);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function getJson(url) {
  let lastError;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(20_000)
      });
      const body = await response.json();
      if (!response.ok || String(body?.code) !== "0") {
        const error = new Error(`BingX HTTP ${response.status} code=${body?.code ?? "missing"} msg=${String(body?.msg ?? "").slice(0,120)}`);
        error.status = response.status;
        error.code = body?.code;
        throw error;
      }
      return body.data;
    } catch (error) {
      lastError = error;
      if (attempt === 4) break;
      // 100410 is an explicit throttle signal: cool down rather than burst/retry.
      const throttled = String(error?.code) === "100410" || /100410|too many requests/i.test(String(error?.message));
      await sleep(throttled ? 12_000 * (attempt + 1) : 1_000 * (attempt + 1));
    }
  }
  throw lastError;
}

export function normalizeCandle(row, now = Date.now()) {
  const open_time = Number(row?.time ?? row?.openTime ?? row?.t);
  const open = Number(row?.open ?? row?.o), high = Number(row?.high ?? row?.h);
  const low = Number(row?.low ?? row?.l), close = Number(row?.close ?? row?.c);
  const volume = Number(row?.volume ?? row?.v);
  if (![open_time,open,high,low,close,volume].every(Number.isFinite) ||
      !Number.isSafeInteger(open_time) || open_time <= 0 || open_time % MINUTE !== 0 ||
      open_time + MINUTE > now || [open,high,low,close].some(x => x <= 0) || volume < 0 ||
      high < Math.max(open,close,low) || low > Math.min(open,close,high)) return null;
  return { open_time, open, high, low, close, volume };
}

export function splitContinuousSegments(rows) {
  const segments = [];
  let start = 0;
  for (let i = 1; i <= rows.length; i++) {
    if (i === rows.length || rows[i].open_time - rows[i - 1].open_time !== MINUTE) {
      if (i - start >= 30) segments.push(rows.slice(start, i));
      start = i;
    }
  }
  return segments;
}

export function assessHistoryCoverage(rows, start, end, options = {}) {
  const minimumCoverage = options.minimumCoverage ?? 0.80;
  const edgeToleranceMinutes = options.edgeToleranceMinutes ?? 1_440;
  const expectedMinutes = Math.ceil((end - start) / MINUTE);
  const timestamps = rows.map(row => row.open_time);
  const uniqueCount = new Set(timestamps).size;
  const firstOpenTime = timestamps.length ? timestamps[0] : null;
  const lastOpenTime = timestamps.length ? timestamps[timestamps.length - 1] : null;
  const coverage = expectedMinutes > 0 ? uniqueCount / expectedMinutes : 0;
  const startsNearWindow = firstOpenTime != null && firstOpenTime <= start + edgeToleranceMinutes * MINUTE;
  const endsNearWindow = lastOpenTime != null && lastOpenTime + MINUTE >= end - edgeToleranceMinutes * MINUTE;
  return { expectedMinutes, observedUniqueMinutes: uniqueCount, coverage, firstOpenTime, lastOpenTime,
    startsNearWindow, endsNearWindow, minimumCoverage, edgeToleranceMinutes,
    passes: coverage >= minimumCoverage && startsNearWindow && endsNearWindow };
}

function classifyEpisodes(candles, events, side) {
  let episodes = 0, early = 0, ambiguous = 0, late = 0, missed = 0;
  let nextAllowed = 0;
  const ordered = [...events].filter(e => e.side === side).sort((a,b) => a.detectedAt - b.detectedAt);
  let cursor = 0;
  for (let i = 0; i <= candles.length - HORIZON - 1; i++) {
    if (i < nextAllowed) continue;
    const base = candles[i].close;
    let crossingIndex = -1;
    for (let j = i + 1; j <= i + HORIZON; j++) {
      const extreme = side === "LONG" ? candles[j].high : candles[j].low;
      const move = (extreme / base - 1) * 10_000 * (side === "LONG" ? 1 : -1);
      if (move >= THRESHOLD_BPS) { crossingIndex = j; break; }
    }
    if (crossingIndex < 0) continue;
    episodes++;
    const anchorAt = candles[i].open_time + MINUTE;
    const crossingAt = candles[crossingIndex].open_time + MINUTE;
    while (cursor < ordered.length && ordered[cursor].detectedAt < anchorAt) cursor++;
    let hasEarly = false, hasAt = false, hasLate = false;
    for (let k = cursor; k < ordered.length && ordered[k].detectedAt <= candles[i + HORIZON].open_time + MINUTE; k++) {
      if (ordered[k].detectedAt < crossingAt) hasEarly = true;
      else if (ordered[k].detectedAt === crossingAt) hasAt = true;
      else hasLate = true;
    }
    if (hasEarly) early++;
    else if (hasAt) ambiguous++;
    else if (hasLate) late++;
    else missed++;
    nextAllowed = crossingIndex + MERGE;
  }
  return {
    episodes, early, ambiguous, late, missed,
    earlyRecall: episodes ? early / episodes : null,
    anyDetectionRate: episodes ? (early + ambiguous + late) / episodes : null
  };
}

export function candidateExcursions(segments, eventGroups) {
  const values = [];
  for (let s = 0; s < segments.length; s++) {
    const candles = segments[s], events = eventGroups[s];
    // detectedAt is the trigger candle close and therefore the next candle's open_time.
    const byTime = new Map(candles.map((c,i) => [c.open_time, i]));
    for (const event of events) {
      const index = byTime.get(event.detectedAt);
      if (index == null || index + HORIZON > candles.length) continue;
      // detectedAt maps to the first candle available after the event bar.
      // Include that candle and the next HORIZON - 1 bars: exactly five M1 bars.
      const future = candles.slice(index, index + HORIZON);
      const mfe = event.side === "LONG"
        ? (Math.max(...future.map(c => c.high)) / event.priceClose - 1) * 10_000
        : (1 - Math.min(...future.map(c => c.low)) / event.priceClose) * 10_000;
      const mae = event.side === "LONG"
        ? (1 - Math.min(...future.map(c => c.low)) / event.priceClose) * 10_000
        : (Math.max(...future.map(c => c.high)) / event.priceClose - 1) * 10_000;
      if (Number.isFinite(mfe) && Number.isFinite(mae)) values.push({ side:event.side, family:event.family, mfeBps:mfe, maeBps:mae });
    }
  }
  const summarize = rows => {
    const sorted = rows.map(x => x.mfeBps).sort((a,b)=>a-b);
    const median = sorted.length ? sorted[Math.floor((sorted.length-1)/2)] : null;
    return {
      candidates: rows.length,
      mfe10Rate: rows.length ? rows.filter(x=>x.mfeBps>=10).length/rows.length : null,
      mae5Rate: rows.length ? rows.filter(x=>x.maeBps>=5).length/rows.length : null,
      medianMfeBps: median
    };
  };
  return {
    all: summarize(values),
    LONG: summarize(values.filter(x=>x.side==="LONG")),
    SHORT: summarize(values.filter(x=>x.side==="SHORT")),
    byFamily: Object.fromEntries([...new Set(values.map(x=>x.family))].sort().map(f=>[f,summarize(values.filter(x=>x.family===f))]))
  };
}



export function candidateVolatilityNormalizedOutcomes(segments, eventGroups, options = {}) {
  const lookback = options.lookback ?? 20;
  const horizon = options.horizon ?? HORIZON;
  const thresholdAtr = options.thresholdAtr ?? 1;
  if (!Number.isInteger(lookback) || lookback < 5 || lookback > 240 ||
      !Number.isInteger(horizon) || horizon < 1 || horizon > 30 ||
      !Number.isFinite(thresholdAtr) || thresholdAtr <= 0 || thresholdAtr > 10) {
    throw new TypeError("invalid_volatility_normalized_outcome_options");
  }
  const median = values => {
    if (!values.length) return null;
    const sorted = [...values].sort((a,b)=>a-b);
    const mid = Math.floor(sorted.length/2);
    return sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
  };
  const rows = [];
  for (let s=0;s<segments.length;s++) {
    const candles=segments[s], events=eventGroups[s];
    // detectedAt is the trigger candle close and therefore the next candle's open_time.
    const byTime=new Map(candles.map((c,i)=>[c.open_time,i]));
    for (const event of events) {
      const index=byTime.get(event.detectedAt);
      if (index==null || index<lookback+2 || index+horizon>candles.length) continue;
      // ATR proxy uses only bars strictly before signal availability.
      const prior=[];
      for(let i=index-lookback-1;i<index-1;i++){
        const c=candles[i], p=candles[i-1];
        if(!p) continue;
        prior.push(Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close)));
      }
      const atr=median(prior.filter(x=>Number.isFinite(x)&&x>0));
      if(!Number.isFinite(atr)||atr<=0) continue;
      const future=candles.slice(index,index+horizon);
      const favorable=event.side==="LONG"
        ? Math.max(...future.map(c=>c.high))-event.priceClose
        : event.priceClose-Math.min(...future.map(c=>c.low));
      const adverse=event.side==="LONG"
        ? event.priceClose-Math.min(...future.map(c=>c.low))
        : Math.max(...future.map(c=>c.high))-event.priceClose;
      const signedClose=(future.at(-1).close-event.priceClose)*(event.side==="LONG"?1:-1);
      rows.push({side:event.side,family:event.family,atrPrice:atr,
        mfeAtr:favorable/atr,maeAtr:adverse/atr,signedCloseAtr:signedClose/atr,
        favorableReached: favorable/atr>=thresholdAtr,
        adverseReached: adverse/atr>=thresholdAtr});
    }
  }
  const summarize=items=>({
    candidates:items.length,
    favorableAtThresholdRate:items.length?items.filter(x=>x.favorableReached).length/items.length:null,
    adverseAtThresholdRate:items.length?items.filter(x=>x.adverseReached).length/items.length:null,
    medianMfeAtr:median(items.map(x=>x.mfeAtr)),
    medianMaeAtr:median(items.map(x=>x.maeAtr)),
    medianSignedCloseAtr:median(items.map(x=>x.signedCloseAtr))
  });
  return {lookback,horizon,thresholdAtr,all:summarize(rows),
    LONG:summarize(rows.filter(x=>x.side==="LONG")),
    SHORT:summarize(rows.filter(x=>x.side==="SHORT")),
    byFamily:Object.fromEntries([...new Set(rows.map(x=>x.family))].sort().map(f=>[f,summarize(rows.filter(x=>x.family===f))]))};
}

function quantile(values, q) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted[Math.floor((sorted.length-1)*q)];
}

function movementProfile(segments) {
  const abs1m = [], range5m = [], daily = new Map();
  for (const segment of segments) {
    for (let i=0;i<segment.length;i++) {
      const candle = segment[i];
      const day = new Date(candle.open_time).toISOString().slice(0,10);
      const bucket = daily.get(day) ?? {bars:0,high:-Infinity,low:Infinity,first:candle.open};
      bucket.bars++; bucket.high=Math.max(bucket.high,candle.high); bucket.low=Math.min(bucket.low,candle.low);
      daily.set(day,bucket);
      if (i>0) abs1m.push(Math.abs(candle.close/segment[i-1].close-1)*10_000);
      if (i>=4) {
        const window = segment.slice(i-4,i+1);
        range5m.push((Math.max(...window.map(x=>x.high))-Math.min(...window.map(x=>x.low)))/window[0].close*10_000);
      }
    }
  }
  const completeDays = [...daily.values()].filter(x=>x.bars>=1_430)
    .map(x=>(x.high-x.low)/x.first*10_000);
  return {
    medianAbs1mReturnBps:quantile(abs1m,0.5),
    p95Abs1mReturnBps:quantile(abs1m,0.95),
    median5mRangeBps:quantile(range5m,0.5),
    p95_5mRangeBps:quantile(range5m,0.95),
    completeUtcDays:completeDays.length,
    medianCompleteDayRangeBps:quantile(completeDays,0.5)
  };
}

export function analyzeSymbolCandles(symbol, rows) {
  const segments = splitContinuousSegments(rows);
  const eventGroups = segments.map(segment => detectMovementCandidates(segment));
  const events = eventGroups.flat();
  const unique = new Set(events.map(e => `${e.detectedAt}:${e.side}`));
  const observedMinutes = segments.reduce((n,s)=>n+s.length,0);
  const observedHours = observedMinutes / 60;
  const long = segments.map((segment,i)=>classifyEpisodes(segment,eventGroups[i],"LONG"));
  const short = segments.map((segment,i)=>classifyEpisodes(segment,eventGroups[i],"SHORT"));
  const aggregate = list => {
    const sum = key => list.reduce((n,x)=>n+x[key],0);
    const episodes=sum("episodes"), early=sum("early"), ambiguous=sum("ambiguous"), late=sum("late"), missed=sum("missed");
    return {episodes,early,ambiguous,late,missed,earlyRecall:episodes?early/episodes:null,
      anyDetectionRate:episodes?(early+ambiguous+late)/episodes:null};
  };
  return {
    symbol, rawCandles:rows.length, observedBars:observedMinutes, observedHours,
    segmentCount:segments.length, rawEvents:events.length, uniqueTimestampSideCandidates:unique.size,
    rawEventsPerObservedHour:observedHours?events.length/observedHours:null,
    uniqueCandidatesPerObservedHour:observedHours?unique.size/observedHours:null,
    LONG:aggregate(long), SHORT:aggregate(short),
    movementProfile:movementProfile(segments),
    excursions:candidateExcursions(segments,eventGroups),
    volatilityNormalizedOutcomes:candidateVolatilityNormalizedOutcomes(segments,eventGroups),
    familyCounts:Object.fromEntries([...new Set(events.map(e=>e.family))].sort().map(f=>[f,events.filter(e=>e.family===f).length])),
    limitation:"LAST_PRICE M1 OHLCV only; excursions are not executable fills or net PnL. Historical Bid/Ask, spread, depth, funding and slippage are not reconstructed."
  };
}

async function downloadSymbol(symbol, start, end, now) {
  const contractsUrl = new URL("/openApi/swap/v2/quote/contracts", BASE);
  contractsUrl.searchParams.set("symbol", symbol);
  const contracts = await getJson(contractsUrl);
  if (!Array.isArray(contracts) || !contracts.some(row=>row?.symbol===symbol)) {
    return { status:"NOT_LISTED", symbol, rows:[] };
  }
  const candles = new Map();
  let requests = 0, emptyPages = 0;
  for (let cursor=start; cursor<end;) {
    const chunkEnd = Math.min(end, cursor + LIMIT * MINUTE);
    const url = new URL("/openApi/swap/v3/quote/klines", BASE);
    url.searchParams.set("symbol",symbol);
    url.searchParams.set("interval","1m");
    url.searchParams.set("startTime",String(cursor));
    url.searchParams.set("endTime",String(chunkEnd));
    url.searchParams.set("limit",String(LIMIT));
    const data = await getJson(url);
    requests++;
    if (!data.length) emptyPages++;
    for (const raw of data) {
      const candle = normalizeCandle(raw,now);
      if (candle && candle.open_time>=cursor && candle.open_time<chunkEnd) candles.set(candle.open_time,candle);
    }
    cursor = chunkEnd;
    // Conservative pacing; no concurrent symbol fan-out.
    await sleep(600);
  }
  return { status:"OK", symbol, requests, emptyPages, rows:[...candles.values()].sort((a,b)=>a.open_time-b.open_time) };
}

async function main() {
  const now = Date.now();
  const end = Math.floor(now / MINUTE) * MINUTE;
  const start = end - DAYS * 86_400_000;
  const results = [];
  const allRows = {};
  for (const symbol of SCREEN_SYMBOLS) {
    process.stdout.write(`Downloading ${symbol} ...\n`);
    const downloaded = await downloadSymbol(symbol,start,end,now);
    if (downloaded.status !== "OK") {
      results.push({symbol,status:downloaded.status,rows:downloaded.rows.length,requests:downloaded.requests??0});
      continue;
    }
    allRows[symbol] = downloaded.rows;
    const coverage = assessHistoryCoverage(downloaded.rows,start,end);
    if (downloaded.rows.length < 1_000 || !coverage.passes) {
      results.push({symbol,status:"INSUFFICIENT_90D_COVERAGE",rows:downloaded.rows.length,
        requests:downloaded.requests??0,coverage});
      continue;
    }
    const analysis = analyzeSymbolCandles(symbol,downloaded.rows);
    results.push({status:"ANALYZED",requests:downloaded.requests,emptyPages:downloaded.emptyPages,...analysis});
    process.stdout.write(`  bars=${analysis.observedBars} gaps/segments=${analysis.segmentCount} unique_candidates_per_hour=${analysis.uniqueCandidatesPerObservedHour?.toFixed(2)} early_LONG=${analysis.LONG.earlyRecall?.toFixed(3)} early_SHORT=${analysis.SHORT.earlyRecall?.toFixed(3)}\n`);
  }
  const summary = {
    format:"bingx-multiasset-m1-opportunity-screen-v1",
    generatedAt:new Date(now).toISOString(),
    window:{days:DAYS,start,end,interval:"1m",minimumCoverage:0.80,edgeToleranceMinutes:1_440,
      horizonMinutes:HORIZON,episodeThresholdBps:THRESHOLD_BPS,mergeMinutes:MERGE},
    detectorVersion:MOVEMENT_DETECTOR_VERSION,
    symbols:results,
    globalLimitations:[
      "This is a first-pass historical screen, not an out-of-sample profitability test.",
      "The same frozen GOLD detector thresholds are applied unchanged; no symbol-specific tuning is performed.",
      "LAST_PRICE M1 OHLCV cannot establish executable Bid/Ask fills, spread, depth impact, fees, funding or slippage.",
      "10 bps is a common movement diagnostic, not a common net-profit hurdle across instruments.",
      "No candidate is an entry instruction; no Paper Engine, Telegram, D1 or production path is invoked."
    ]
  };
  await fs.mkdir(OUT,{recursive:true});
  await fs.writeFile(path.join(OUT,"summary.json"),JSON.stringify(summary,null,2)+"\n");
  await fs.writeFile(path.join(OUT,"candles.json.gz"),gzipSync(Buffer.from(JSON.stringify(allRows))));
  process.stdout.write(JSON.stringify(summary,null,2)+"\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error=>{ process.stderr.write(String(error?.stack||error)+"\n"); process.exitCode=1; });
}
