#!/usr/bin/env node
// Full-year retrospective incremental-recall audit. LAST_PRICE OHLC only; not executable PnL.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates } from "./movement-event-detector.mjs";
import { detectCountertrendTransitions } from "./countertrend-transition-detector.mjs";

const MINUTE=60_000,HORIZON=5,MERGE=5,THRESHOLD_BPS=10;
function normalize(artifact){
 const source=Array.isArray(artifact?.candles)?artifact.candles:artifact?.intervals?.["1m"]?.candles;
 if(!Array.isArray(source)||source.length<30)throw new TypeError("countertrend_replay_missing_history");
 return source.map((r,i)=>{
  const c={open_time:Number(r.openTime??r.open_time),open:Number(r.open),high:Number(r.high),low:Number(r.low),close:Number(r.close),volume:Number(r.volume)};
  if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||c.open_time%MINUTE||
   [c.open,c.high,c.low,c.close].some(x=>x<=0)||c.volume<0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||
   (i&&c.open_time<=Number(source[i-1].openTime??source[i-1].open_time)))throw new TypeError("countertrend_replay_invalid_row_"+i);
  return c;
 });
}
function segments(rows){
 const out=[];let start=0;
 for(let i=1;i<=rows.length;i++)if(i===rows.length||rows[i].open_time-rows[i-1].open_time!==MINUTE){out.push(rows.slice(start,i));start=i;}
 return out.filter(x=>x.length>=30);
}
function audit(candles){
 const baseEvents=detectMovementCandidates(candles),addon=detectCountertrendTransitions(candles),results={};
 for(const side of ["LONG","SHORT"]){
  const base=baseEvents.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
  const extra=addon.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
  const stats={episodes:0,baseEarly:0,baseAmbiguous:0,baseLate:0,baseMissed:0,addonEarly:0,addonOnlyRescues:0,addonEarlierWhenBaseNotEarly:0,combinedEarly:0,combinedNotEarly:0,combinedTrueMissed:0};
  let nextAllowed=0;
  for(let i=0;i<=candles.length-HORIZON-1;i++){
   if(i<nextAllowed)continue;
   const anchor=candles[i].close;let extreme=anchor,cross=-1;
   for(let j=i+1;j<=i+HORIZON;j++){
    extreme=side==="LONG"?Math.max(extreme,candles[j].high):Math.min(extreme,candles[j].low);
    if((extreme/anchor-1)*10_000*(side==="LONG"?1:-1)>=THRESHOLD_BPS){cross=j;break;}
   }
   if(cross<0)continue;
   const from=candles[i].open_time+MINUTE,crossingAt=candles[cross].open_time+MINUTE,through=candles[i+HORIZON].open_time+MINUTE;
   const inWindow=arr=>arr.filter(e=>e.detectedAt>=from&&e.detectedAt<=through);
   const b=inWindow(base),a=inWindow(extra);
   const be=b.some(e=>e.detectedAt<crossingAt),ba=b.some(e=>e.detectedAt===crossingAt),bl=b.some(e=>e.detectedAt>crossingAt);
   const ae=a.some(e=>e.detectedAt<crossingAt),aa=a.some(e=>e.detectedAt===crossingAt),al=a.some(e=>e.detectedAt>crossingAt);
   const ce=be||ae;
   stats.episodes++;
   if(be)stats.baseEarly++;else if(ba)stats.baseAmbiguous++;else if(bl)stats.baseLate++;else stats.baseMissed++;
   if(ae)stats.addonEarly++;
   if(!be&&ae)stats.addonEarlierWhenBaseNotEarly++;
   if(!be&&!ba&&!bl&&ae)stats.addonOnlyRescues++;
   if(ce)stats.combinedEarly++;else stats.combinedNotEarly++;
   nextAllowed=cross+MERGE;
  }
  stats.combinedTrueMissed=stats.baseMissed-stats.addonOnlyRescues;
  const pct=x=>stats.episodes?Number((100*x/stats.episodes).toFixed(2)):null;
  results[side]={...stats,baseEarlyPct:pct(stats.baseEarly),addonEarlyPct:pct(stats.addonEarly),combinedEarlyPct:pct(stats.combinedEarly),incrementalRescuePct:pct(stats.addonOnlyRescues),addonEarlierWhenBaseNotEarlyPct:pct(stats.addonEarlierWhenBaseNotEarly),combinedNotEarlyPct:pct(stats.combinedNotEarly),combinedTrueMissedPct:pct(stats.combinedTrueMissed)};
 }
 return {baseEvents:baseEvents.length,addonEvents:addon.length,episodes:results.LONG.episodes+results.SHORT.episodes,bySide:results};
}
function aggregate(usable){
 const results=usable.map(audit),observedBars=usable.reduce((n,x)=>n+x.length,0),totals={};
 for(const side of ["LONG","SHORT"]){
  const first=results[0]?.bySide?.[side]??{};
  const keys=Object.keys(first).filter(k=>typeof first[k]==="number"&&!k.endsWith("Pct"));
  const sum={};for(const key of keys)sum[key]=results.reduce((n,x)=>n+(x.bySide[side][key]??0),0);
  sum.combinedTrueMissed=sum.baseMissed-sum.addonOnlyRescues;
  const pct=x=>sum.episodes?Number((100*x/sum.episodes).toFixed(2)):null;
  totals[side]={...sum,baseEarlyPct:pct(sum.baseEarly),addonEarlyPct:pct(sum.addonEarly),combinedEarlyPct:pct(sum.combinedEarly),incrementalRescuePct:pct(sum.addonOnlyRescues),addonEarlierWhenBaseNotEarlyPct:pct(sum.addonEarlierWhenBaseNotEarly),combinedNotEarlyPct:pct(sum.combinedNotEarly),combinedTrueMissedPct:pct(sum.combinedTrueMissed)};
 }
 return {observedBars,observedHours:observedBars/60,segments:usable.length,baseEvents:results.reduce((n,x)=>n+x.baseEvents,0),
  addonEvents:results.reduce((n,x)=>n+x.addonEvents,0),episodes:totals.LONG.episodes+totals.SHORT.episodes,bySide:totals};
}
function excursionAudit(usable){
 const out={};
 for(const side of ["LONG","SHORT"]){
  const firstClusters=[];
  for(const candles of usable){
   const events=detectCountertrendTransitions(candles).filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
   let cluster=[],last=null;
   const flush=()=>{
    if(!cluster.length)return;
    const e=cluster[0],index=Math.round((e.barOpenTime-candles[0].open_time)/MINUTE);
    if(index+HORIZON<candles.length){
     const future=candles.slice(index+1,index+HORIZON+1),entry=e.priceClose;
     const mfe=side==="LONG"?(Math.max(...future.map(c=>c.high))/entry-1)*10_000:(1-Math.min(...future.map(c=>c.low))/entry)*10_000;
     const mae=side==="LONG"?(1-Math.min(...future.map(c=>c.low))/entry)*10_000:(Math.max(...future.map(c=>c.high))/entry-1)*10_000;
     firstClusters.push({mfe,mae});
    }
    cluster=[];
   };
   for(const e of events){if(last===null||e.detectedAt-last>HORIZON*MINUTE)flush();cluster.push(e);last=e.detectedAt;}
   flush();
  }
  const values=firstClusters.map(x=>x.mfe).sort((a,b)=>a-b),maes=firstClusters.map(x=>x.mae).sort((a,b)=>a-b);
  const q=(a,p)=>a.length?a[Math.floor((a.length-1)*p)]:null;
  out[side]={fiveMinuteClusters:firstClusters.length,mfeAtLeast5Bps:firstClusters.filter(x=>x.mfe>=5).length,
   mfeAtLeast10Bps:firstClusters.filter(x=>x.mfe>=10).length,maeAtLeast5Bps:firstClusters.filter(x=>x.mae>=5).length,
   medianMfeBps:q(values,.5),medianMaeBps:q(maes,.5)};
 }
 return out;
}
export function replayCountertrend(artifact){
 const rows=normalize(artifact),usable=segments(rows),full=aggregate(usable),observedBars=full.observedBars;
 const cut1=Math.floor(rows.length*.6),cut2=Math.floor(rows.length*.8);
 const blocks=[
  {name:"EARLY_60_DEVELOPMENT",rows:rows.slice(0,cut1)},
  {name:"MIDDLE_20_VALIDATION",rows:rows.slice(cut1,cut2)},
  {name:"FINAL_20_POST_FREEZE_CHECK",rows:rows.slice(cut2)}
 ].map(block=>({name:block.name,...aggregate(segments(block.rows))}));
 return {schemaVersion:1,method:"FROZEN_V2_PLUS_EXPERIMENTAL_COUNTERTREND_INCREMENTAL_RECALL_NOT_PNL",source:{
  symbol:artifact.symbol??"UNKNOWN",priceType:artifact.candlePriceType??"UNKNOWN",candles:rows.length,
  oldestOpenTime:rows[0].open_time,newestOpenTime:rows.at(-1).open_time,segments:usable.length,observedBars,
  observedHours:full.observedHours,missingIntervalsBetweenFirstAndLast:Math.floor((rows.at(-1).open_time-rows[0].open_time)/MINUTE)+1-rows.length
 },baseDetectorVersion:"gold-m1-movement-events-v2",addonDetectorVersion:"gold-countertrend-transition-v1",
 thresholdBps:THRESHOLD_BPS,horizonMinutes:HORIZON,mergeMinutes:MERGE,addonEvents:full.addonEvents,
 addonEventsPerObservedHour:full.observedHours?Number((full.addonEvents/full.observedHours).toFixed(2)):null,
 bySide:full.bySide,chronologicalBlocks:blocks,candidateExcursions:excursionAudit(usable),
 notes:["A strict rescue is an episode with no v2 candidate anywhere in the five-minute forward window (baseMissed) but a countertrend candidate strictly before the crossing close. addonEarlierWhenBaseNotEarlyPct additionally includes v2 ambiguous/late cases.",
  "Chronological blocks use first 60% for development, middle 20% for validation and final 20% as a post-freeze chronological check. It is NOT a blind holdout: the full year was previously inspected in descriptive precursor analysis before this prototype was specified.",
  "Episodes are non-overlapping per side using the fixed five-minute cooldown; block-boundary episodes are excluded.",
  "Candidate excursion diagnostics use first event per same-side five-minute cluster and are not trade win rates.",
  "Same-minute OHLC ordering is unresolved; incremental recall counts only strict pre-crossing addon events.",
  "Historical LAST_PRICE OHLC is not Ask/Bid, spread, depth, fills, fees, funding or executable PnL.",
  "This is retrospective analysis; the final chronological block is not blind because full-year descriptive analysis preceded prototype design. It is a stability check, not prospective validation."]};
}
async function main(){
 const input=process.argv[2];if(!input)throw new Error("usage: node replay-countertrend-transition.mjs history.json");
 const report=replayCountertrend(JSON.parse(fs.readFileSync(input,"utf8")));
 fs.mkdirSync("artifacts/gold-countertrend-transition",{recursive:true});
 fs.writeFileSync("artifacts/gold-countertrend-transition/summary.json",JSON.stringify(report,null,2)+"\n");
 process.stdout.write(JSON.stringify(report,null,2)+"\n");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
