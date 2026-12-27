#!/usr/bin/env node
// Reproducible, offline point-in-time replay over an existing M1 archive.
// Input: GOLD history.json (top-level candles) or crypto JSON ({symbol:[candles]}),
// optionally gzip-compressed JSON. No network, exchange, Worker, D1 or account access.
import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates } from "../../gold/movement-detector.mjs";
import { interpretM1PriceAction } from "../movement-context.mjs";
import { buildMultiHorizonContext } from "../multi-horizon-context.mjs";

const MINUTE = 60_000;
const HORIZON = 5;

function parseArchive(filePath, asset) {
  let bytes = fs.readFileSync(filePath);
  if (filePath.endsWith(".gz")) bytes = gunzipSync(bytes);
  const parsed = JSON.parse(bytes.toString("utf8"));
  let rows;
  if (Array.isArray(parsed)) rows = parsed;
  else if (Array.isArray(parsed.candles)) rows = parsed.candles;
  else if (asset && Array.isArray(parsed[asset])) rows = parsed[asset];
  else throw new TypeError("archive_shape_not_supported");
  return rows.map((row, index) => {
    const candle = {
      open_time: Number(row.open_time ?? row.openTime),
      open: Number(row.open), high: Number(row.high), low: Number(row.low),
      close: Number(row.close), volume: Number(row.volume)
    };
    if (!Object.values(candle).every(Number.isFinite) ||
        !Number.isSafeInteger(candle.open_time) || candle.open_time <= 0 ||
        candle.open_time % MINUTE !== 0 || candle.open <= 0 || candle.close <= 0 ||
        candle.high < Math.max(candle.open, candle.close, candle.low) ||
        candle.low > Math.min(candle.open, candle.close, candle.high) || candle.volume < 0) {
      throw new TypeError("invalid_archive_candle_" + index);
    }
    return candle;
  }).sort((a,b) => a.open_time-b.open_time);
}

function splitSegments(candles) {
  const segments = [];
  let start = 0;
  for (let i=1;i<candles.length;i++) {
    if (candles[i].open_time-candles[i-1].open_time !== MINUTE) {
      segments.push(candles.slice(start,i));
      start=i;
    }
  }
  if (candles.length) segments.push(candles.slice(start));
  return segments;
}

function firstBarrierTouch(event,future,favorableBps,adverseBps) {
  const entry=event.priceClose;
  const favorableLevel=event.side==="LONG"
    ? entry*(1+favorableBps/10_000) : entry*(1-favorableBps/10_000);
  const adverseLevel=event.side==="LONG"
    ? entry*(1-adverseBps/10_000) : entry*(1+adverseBps/10_000);
  for(const candle of future) {
    const favorableHit=event.side==="LONG"
      ? candle.high>=favorableLevel : candle.low<=favorableLevel;
    const adverseHit=event.side==="LONG"
      ? candle.low<=adverseLevel : candle.high>=adverseLevel;
    if(favorableHit&&adverseHit)return "AMBIGUOUS_SAME_CANDLE";
    if(favorableHit)return "FAVORABLE_FIRST";
    if(adverseHit)return "ADVERSE_FIRST";
  }
  return "NO_BARRIER_WITHIN_5M";
}

function excursion(event,future) {
  const entry=event.priceClose;
  if(!(entry>0)||future.length!==HORIZON)return null;
  let favorable=0,adverse=0;
  for(const candle of future) {
    if(event.side==="LONG") {
      favorable=Math.max(favorable,(candle.high-entry)/entry*10_000);
      adverse=Math.max(adverse,(entry-candle.low)/entry*10_000);
    } else {
      favorable=Math.max(favorable,(entry-candle.low)/entry*10_000);
      adverse=Math.max(adverse,(candle.high-entry)/entry*10_000);
    }
  }
  return {
    mfeBps:favorable,maeBps:adverse,mfe10:favorable>=10,mae5:adverse>=5,
    firstTouch:firstBarrierTouch(event,future,10,5),
    firstTouchSymmetric5:firstBarrierTouch(event,future,5,5),
    firstTouchSymmetric10:firstBarrierTouch(event,future,10,10)
  };
}

export function replayAssetCandles({asset,candles}) {
  const segments=splitSegments(candles);
  const events=[];
  let detectorEventCount=0, contextMissing=0, outcomeMissing=0;
  const multiHorizonCache=new Map();
  for (const segment of segments) {
    if (segment.length < 22) continue;
    const detected=detectMovementCandidates(segment);
    detectorEventCount+=detected.length;
    const indexByTime=new Map(segment.map((c,i)=>[c.open_time,i]));
    for (const event of detected) {
      const index=indexByTime.get(event.barOpenTime);
      if (index == null || index < 31) { contextMissing++; continue; }
      const context=interpretM1PriceAction({
        asset,candles:segment.slice(index-31,index+1),decisionAt:event.detectedAt
      });
      let multiHorizonContext=multiHorizonCache.get(event.detectedAt);
      if(!multiHorizonContext){
        multiHorizonContext=buildMultiHorizonContext({
          candles:segment.slice(Math.max(0,index-779),index+1),decisionAt:event.detectedAt
        });
        multiHorizonCache.set(event.detectedAt,multiHorizonContext);
      }
      const future=segment.slice(index+1,index+1+HORIZON);
      const label=excursion(event,future);
      if (!label) outcomeMissing++;
      events.push({
        asset,eventId:event.eventId,family:event.family,side:event.side,
        detectedAt:event.detectedAt,priceClose:event.priceClose,
        context,multiHorizonContext,label
      });
    }
  }
  return {asset,sourceBars:candles.length,segmentCount:segments.length,
    detectorEventCount,contextMissing,outcomeMissing,events};
}

function median(values) {
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
}

function bucket(value, edges, names) {
  if (!Number.isFinite(value)) return "UNAVAILABLE";
  for (let i=0;i<edges.length;i++) if (value<edges[i]) return names[i];
  return names[names.length-1];
}

export function summarizeReplay(result) {
  const dated=result.events.filter(e=>e.label).sort((a,b)=>a.detectedAt-b.detectedAt);
  if (!dated.length) return {asset:result.asset,sourceBars:result.sourceBars,
    segmentCount:result.segmentCount,detectorEventCount:result.detectorEventCount,
    contextMissing:result.contextMissing,outcomeMissing:result.outcomeMissing,groups:[]};
  const cutoff=dated[0].detectedAt+(dated.at(-1).detectedAt-dated[0].detectedAt)*0.7;
  const groups=new Map();
  for (const event of dated) {
    const phase=event.detectedAt<cutoff?"FIRST_70":"LAST_30";
    const ctx=event.context;
    const strata=[
      [phase,event.family,event.side,"ALL"],
      [phase,event.family,event.side,"REGIME:"+ctx.regime],
      [phase,event.family,event.side,"CHANNEL:"+bucket(ctx.structure.channelPosition,[1/3,2/3],["LOW","MID","HIGH"])],
      [phase,event.family,event.side,"MOMENTUM:"+bucket(ctx.pressure.momentum3Bps,[-2,2],["DOWN","FLAT","UP"])],
      [phase,event.family,event.side,"EXPANSION:"+bucket(ctx.volatility.expansionRatio,[0.8,1.8],["CONTRACTED","NORMAL","EXPANDED"])]
    ];
    for (const key of strata) {
      const id=key.join("|");
      let g=groups.get(id);
      if (!g) groups.set(id,g={phase,family:event.family,side:event.side,stratum:key[3],n:0,mfe10:0,mae5:0,
        favorableFirst:0,adverseFirst:0,ambiguousSameCandle:0,noBarrier:0,
        symmetric5:{FAVORABLE_FIRST:0,ADVERSE_FIRST:0,AMBIGUOUS_SAME_CANDLE:0,NO_BARRIER_WITHIN_5M:0},
        symmetric10:{FAVORABLE_FIRST:0,ADVERSE_FIRST:0,AMBIGUOUS_SAME_CANDLE:0,NO_BARRIER_WITHIN_5M:0}});
      g.n++;g.mfe10+=Number(event.label.mfe10);g.mae5+=Number(event.label.mae5);
      if(event.label.firstTouch==="FAVORABLE_FIRST")g.favorableFirst++;
      else if(event.label.firstTouch==="ADVERSE_FIRST")g.adverseFirst++;
      else if(event.label.firstTouch==="AMBIGUOUS_SAME_CANDLE")g.ambiguousSameCandle++;
      else g.noBarrier++;
      g.symmetric5[event.label.firstTouchSymmetric5]++;
      g.symmetric10[event.label.firstTouchSymmetric10]++;
    }
  }
  const rows=[...groups.values()].map(g=>({...g,mfe10Rate:g.mfe10/g.n,mae5Rate:g.mae5/g.n,
    favorableFirstRate:g.favorableFirst/g.n,adverseFirstRate:g.adverseFirst/g.n,
    ambiguousSameCandleRate:g.ambiguousSameCandle/g.n,noBarrierRate:g.noBarrier/g.n,
    symmetric5:Object.fromEntries(Object.entries(g.symmetric5).map(([k,v])=>[k,v/g.n])),
    symmetric10:Object.fromEntries(Object.entries(g.symmetric10).map(([k,v])=>[k,v/g.n]))}));
  const multiGroups=new Map();
  for(const event of dated){
    const phase=event.detectedAt<cutoff?"FIRST_70":"LAST_30";
    for(const [horizon,ctx] of Object.entries(event.multiHorizonContext?.horizons??{})){
      const id=[phase,event.family,event.side,horizon,ctx.status].join("|");
      let g=multiGroups.get(id);
      if(!g)multiGroups.set(id,g={phase,family:event.family,side:event.side,horizon,status:ctx.status,
        n:0,netMoves:[],efficiencies:[],channelPositions:[],rangeRatios:[],directions:{UP:0,DOWN:0,FLAT:0}});
      g.n++;
      if(ctx.status==="AVAILABLE"){
        g.netMoves.push(ctx.netMoveBps);
        g.efficiencies.push(ctx.pathEfficiency);
        g.channelPositions.push(ctx.channelPosition);
        if(Number.isFinite(ctx.lastRangeVsMedian))g.rangeRatios.push(ctx.lastRangeVsMedian);
        g.directions[ctx.netDirection]++;
      }
    }
  }
  const multiHorizonGroups=[...multiGroups.values()].map(g=>({
    phase:g.phase,family:g.family,side:g.side,horizon:g.horizon,status:g.status,n:g.n,
    medianNetMoveBps:median(g.netMoves),medianPathEfficiency:median(g.efficiencies),
    medianChannelPosition:median(g.channelPositions),medianLastRangeVsMedian:median(g.rangeRatios),
    directionCounts:g.directions
  }));
  const alignmentMap=new Map();
  for(const event of dated){
    const phase=event.detectedAt<cutoff?"FIRST_70":"LAST_30";
    for(const [horizon,ctx] of Object.entries(event.multiHorizonContext?.horizons??{})){
      const alignment=ctx.status!=="AVAILABLE"?"UNAVAILABLE":
        ctx.netDirection==="FLAT"?"FLAT":
        ((event.side==="LONG"&&ctx.netDirection==="UP")||(event.side==="SHORT"&&ctx.netDirection==="DOWN"))
          ?"ALIGNED":"OPPOSED";
      const id=[phase,event.family,event.side,horizon,ctx.status,alignment].join("|");
      let g=alignmentMap.get(id);
      if(!g)alignmentMap.set(id,g={phase,family:event.family,side:event.side,horizon,
        status:ctx.status,alignment,n:0,mfe10:0,mae5:0,
        symmetric5:{FAVORABLE_FIRST:0,ADVERSE_FIRST:0,AMBIGUOUS_SAME_CANDLE:0,NO_BARRIER_WITHIN_5M:0},
        symmetric10:{FAVORABLE_FIRST:0,ADVERSE_FIRST:0,AMBIGUOUS_SAME_CANDLE:0,NO_BARRIER_WITHIN_5M:0}});
      g.n++;g.mfe10+=Number(event.label.mfe10);g.mae5+=Number(event.label.mae5);
      g.symmetric5[event.label.firstTouchSymmetric5]++;
      g.symmetric10[event.label.firstTouchSymmetric10]++;
    }
  }
  const multiHorizonAlignmentGroups=[...alignmentMap.values()].map(g=>({
    ...g,mfe10Rate:g.mfe10/g.n,mae5Rate:g.mae5/g.n,
    symmetric5:Object.fromEntries(Object.entries(g.symmetric5).map(([k,v])=>[k,v/g.n])),
    symmetric10:Object.fromEntries(Object.entries(g.symmetric10).map(([k,v])=>[k,v/g.n]))
  }));
  return {asset:result.asset,sourceBars:result.sourceBars,segmentCount:result.segmentCount,
    detectorEventCount:result.detectorEventCount,contextMissing:result.contextMissing,outcomeMissing:result.outcomeMissing,horizonMinutes:HORIZON,
    labelType:"OVERLAPPING_LAST_PRICE_MFE_MAE_NOT_EXECUTABLE_OUTCOMES",
    chronologicalCutoffAt:cutoff,groups:rows,multiHorizonGroups,multiHorizonAlignmentGroups};
}

function main(argv) {
  const [filePath,asset="UNKNOWN",outputPath] = argv;
  if (!filePath) throw new Error("usage: node replay-context-archive.mjs <archive.json[.gz]> [ASSET] [output.json]");
  const candles=parseArchive(filePath,asset);
  const replay=replayAssetCandles({asset,candles});
  const summary=summarizeReplay(replay);
  const output=JSON.stringify({summary,events:replay.events.map(({multiHorizonContext,...event})=>event)},null,2)+"\n";
  if (outputPath) fs.writeFileSync(path.resolve(outputPath),output);
  else process.stdout.write(output);
}

if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(String(error?.stack??error)+"\n"); process.exitCode=1; }
}
