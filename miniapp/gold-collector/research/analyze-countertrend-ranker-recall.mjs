#!/usr/bin/env node
// Measures how score cohorts retain strict countertrend rescues of v2-missed episodes.
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {detectMovementCandidates} from "./movement-event-detector.mjs";
import {detectCountertrendTransitions} from "./countertrend-transition-detector.mjs";
import {rankCountertrendCandidate,deduplicateRankedCandidates} from "./countertrend-candidate-ranker.mjs";
const MIN=60_000,H=5,MERGE=5,THRESHOLD=10;
const names=["ALL_DEDUPED","TOP_75_PERCENT","TOP_50_PERCENT","TOP_25_PERCENT"];
function segments(rows){const out=[];let s=0;for(let i=1;i<=rows.length;i++)if(i===rows.length||rows[i].open_time-rows[i-1].open_time!==MIN){if(i-s>=30)out.push(rows.slice(s,i));s=i;}return out;}
function quantile(a,p){return a.length?a[Math.floor((a.length-1)*p)]:null;}
function blank(){return {candidates:0,episodes:0,baseEarly:0,baseMissed:0,strictRescues:0,combinedEarly:0};}
function normalize(artifact){
 const raw=artifact.candles??artifact.intervals?.["1m"]?.candles;
 if(!Array.isArray(raw))throw new TypeError("ranker_recall_missing_history");
 return raw.map((x,i)=>{const c={open_time:Number(x.openTime??x.open_time),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)};
  if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||c.open_time%MIN||[c.open,c.high,c.low,c.close].some(v=>v<=0)||c.volume<0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||(i&&c.open_time-Number(raw[i-1].openTime??raw[i-1].open_time)<=0))throw new TypeError("ranker_recall_invalid_row_"+i);
  return c;});
}
function finish(x,hours,allRescues){
 x.candidatesPerObservedHour=Number((x.candidates/hours).toFixed(2));
 x.strictRescueRetentionPct=allRescues?Number((100*x.strictRescues/allRescues).toFixed(2)):null;
 x.incrementalRecallOfEpisodesPct=x.episodes?Number((100*x.strictRescues/x.episodes).toFixed(2)):null;
 x.combinedEarlyPct=x.episodes?Number((100*x.combinedEarly/x.episodes).toFixed(2)):null;
 x.remainingTrueMisses=x.baseMissed-x.strictRescues;
 x.remainingTrueMissesPct=x.episodes?Number((100*x.remainingTrueMisses/x.episodes).toFixed(2)):null;
 return x;
}
function makeEpisodes(candles,side){
 const episodes=[];let nextAllowed=0;
 for(let i=0;i<=candles.length-H-1;i++){
  if(i<nextAllowed)continue;
  const anchor=candles[i].close;let extreme=anchor,cross=-1;
  for(let j=i+1;j<=i+H;j++){extreme=side==="LONG"?Math.max(extreme,candles[j].high):Math.min(extreme,candles[j].low);
   if((extreme/anchor-1)*10_000*(side==="LONG"?1:-1)>=THRESHOLD){cross=j;break;}}
  if(cross<0)continue;
  episodes.push({from:candles[i].open_time+MIN,crossingAt:candles[cross].open_time+MIN,through:candles[i+H].open_time+MIN});
  nextAllowed=cross+MERGE;
 }
 return episodes;
}
function countWindow(events,start,episode){
 while(start.index<events.length&&events[start.index].detectedAt<episode.from)start.index++;
 let any=false,early=false;
 for(let i=start.index;i<events.length&&events[i].detectedAt<=episode.through;i++){
  any=true;if(events[i].detectedAt<episode.crossingAt)early=true;
 }
 return {any,early};
}
function summarize(chunks,thresholds,hours){
 const result={};for(const name of names)result[name]={overall:blank(),bySide:{LONG:blank(),SHORT:blank()}};
 for(const candles of chunks){
  const base=detectMovementCandidates(candles);
  const addon=deduplicateRankedCandidates(detectCountertrendTransitions(candles).map(rankCountertrendCandidate));
  for(const name of names){
   const threshold=thresholds[name],selected=name==="ALL_DEDUPED"?addon:addon.filter(e=>e.discoveryScore>=threshold);
   const policy=result[name];policy.overall.candidates+=selected.length;
   for(const side of ["LONG","SHORT"]){
    const b=base.filter(e=>e.side===side).sort((a,z)=>a.detectedAt-z.detectedAt);
    const a=selected.filter(e=>e.side===side).sort((x,y)=>x.detectedAt-y.detectedAt);
    const bucket=policy.bySide[side];bucket.candidates+=a.length;
    const episodes=makeEpisodes(candles,side),baseCursor={index:0},addonCursor={index:0};
    for(const episode of episodes){
     const baseWindow=countWindow(b,baseCursor,episode),addonWindow=countWindow(a,addonCursor,episode);
     const strictRescue=!baseWindow.any&&addonWindow.early;
     for(const target of [bucket,policy.overall]){
      target.episodes++;
      if(baseWindow.early)target.baseEarly++;
      if(!baseWindow.any)target.baseMissed++;
      if(strictRescue)target.strictRescues++;
      if(baseWindow.early||addonWindow.early)target.combinedEarly++;
     }
    }
   }
  }
 }
 const allRescues=result.ALL_DEDUPED.overall.strictRescues;
 const allBySide={LONG:result.ALL_DEDUPED.bySide.LONG.strictRescues,SHORT:result.ALL_DEDUPED.bySide.SHORT.strictRescues};
 for(const name of names){
  result[name].overall=finish(result[name].overall,hours,allRescues);
  for(const side of ["LONG","SHORT"])result[name].bySide[side]=finish(result[name].bySide[side],hours,allBySide[side]);
 }
 return {byPolicy:result,allDedupedStrictRescues:allRescues,allDedupedStrictRescuesBySide:allBySide};
}
export function analyzeCountertrendRankerRecall(artifact){
 const rows=normalize(artifact),chunks=segments(rows),hours=chunks.reduce((n,x)=>n+x.length,0)/60;
 const candidates=chunks.flatMap(c=>deduplicateRankedCandidates(detectCountertrendTransitions(c).map(rankCountertrendCandidate)));
 if(!candidates.length||!hours)throw new Error("ranker_recall_no_candidates_or_hours");
 const scores=candidates.map(x=>x.discoveryScore).sort((a,b)=>a-b);
 const thresholds={ALL_DEDUPED:-Infinity,TOP_75_PERCENT:quantile(scores,.25),TOP_50_PERCENT:quantile(scores,.5),TOP_25_PERCENT:quantile(scores,.75)};
 const report=summarize(chunks,thresholds,hours);
 return {schemaVersion:1,method:"PAST_ONLY_SCORE_COHORT_STRICT_RESCUE_RETENTION",source:{symbol:artifact.symbol??"UNKNOWN",candles:rows.length,segments:chunks.length,observedHours:Number(hours.toFixed(2))},
  baseDetectorVersion:"gold-m1-movement-events-v2",addonDetectorVersion:"gold-countertrend-transition-v1",rankerVersion:"gold-countertrend-ranker-v1",
  thresholdBps:THRESHOLD,horizonMinutes:H,mergeMinutes:MERGE,scoreThresholds:thresholds,rawRankedCandidates:candidates.length,...report,
  notes:["Strict rescue means no v2 candidate anywhere in the episode window and a selected add-on candidate strictly before the first +10bps crossing close.",
   "Score cohorts use global score quantiles from this same retrospective development archive; ties can make cohort sizes exceed nominal percentages.",
   "Metrics are split LONG/SHORT and pooled. This measures episode recall retention and candidate burden, not trade-entry quality or executable PnL.",
   "Source is M1 LAST_PRICE OHLCV; same-minute order, Bid/Ask, spread, depth, fees, funding, slippage and fills are unavailable.",
   "This archive has already been inspected and is not an untouched holdout."]};
}
async function main(){const path=process.argv[2];if(!path)throw new Error("usage: node analyze-countertrend-ranker-recall.mjs history.json");
 const report=analyzeCountertrendRankerRecall(JSON.parse(fs.readFileSync(path,"utf8")));fs.mkdirSync("artifacts/gold-countertrend-ranker-recall",{recursive:true});
 fs.writeFileSync("artifacts/gold-countertrend-ranker-recall/summary.json",JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
