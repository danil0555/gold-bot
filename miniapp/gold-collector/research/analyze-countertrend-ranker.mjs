#!/usr/bin/env node
// Retrospective ranking diagnostic. Scores use candidate-close information only.
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {detectCountertrendTransitions} from "./countertrend-transition-detector.mjs";
import {rankCountertrendCandidate,deduplicateRankedCandidates} from "./countertrend-candidate-ranker.mjs";
const MIN=60_000,H=5;
function segments(rows){const out=[];let s=0;for(let i=1;i<=rows.length;i++)if(i===rows.length||rows[i].open_time-rows[i-1].open_time!==MIN){if(i-s>=30)out.push(rows.slice(s,i));s=i;}return out;}
function quantile(a,p){return a.length?a[Math.floor((a.length-1)*p)]:null;}
function run(artifact){
 const raw=artifact.candles??artifact.intervals?.["1m"]?.candles;
 if(!Array.isArray(raw))throw new TypeError("ranker_audit_missing_history");
 const rows=raw.map(x=>({open_time:Number(x.openTime??x.open_time),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)}));
 const chunks=segments(rows),hours=chunks.reduce((n,x)=>n+x.length,0)/60;
 const indexByTime=new Map();
 for(const c of chunks)for(let i=0;i<c.length;i++)indexByTime.set(c[i].open_time,{candles:c,index:i});
 const candidates=chunks.flatMap(c=>detectCountertrendTransitions(c).map(rankCountertrendCandidate));
 const dedup=deduplicateRankedCandidates(candidates);
 const scores=dedup.map(x=>x.discoveryScore).sort((a,b)=>a-b);
 if(!dedup.length)throw new Error("ranker_audit_no_candidates_after_dedup");
 const policies=[{name:"ALL_DEDUPED",keep:1},{name:"TOP_75_PERCENT",keep:.75},{name:"TOP_50_PERCENT",keep:.5},{name:"TOP_25_PERCENT",keep:.25}];
 const byPolicy=policies.map(policy=>{
  const threshold=policy.keep===1?-Infinity:quantile(scores,1-policy.keep);
  const selected=dedup.filter(e=>e.discoveryScore>=threshold);
  const paths=[];
  for(const e of selected){
   const location=indexByTime.get(e.barOpenTime);
   if(!location)continue;
   const {candles,index:i}=location;
   if(i+H>=candles.length)continue;
   const future=candles.slice(i+1,i+H+1),entry=e.priceClose;
   const mfe=e.side==="LONG"?(Math.max(...future.map(c=>c.high))/entry-1)*10_000:(1-Math.min(...future.map(c=>c.low))/entry)*10_000;
   const mae=e.side==="LONG"?(1-Math.min(...future.map(c=>c.low))/entry)*10_000:(Math.max(...future.map(c=>c.high))/entry-1)*10_000;
   if(!Number.isFinite(mfe)||!Number.isFinite(mae))throw new Error("ranker_audit_non_finite_excursion");
   paths.push({mfe:Math.max(0,mfe),mae:Math.max(0,mae),side:e.side,score:e.discoveryScore});
  }
  if(selected.length>0&&paths.length===0)throw new Error("ranker_audit_no_complete_forward_paths");
  const m=paths.map(x=>x.mfe).sort((a,b)=>a-b),a=paths.map(x=>x.mae).sort((x,y)=>x-y);
  const mfe10=paths.filter(x=>x.mfe>=10).length,mae5=paths.filter(x=>x.mae>=5).length;
  return {name:policy.name,scoreThreshold:threshold===-Infinity?null:Number(Number(threshold).toFixed(2)),candidates:paths.length,
   candidatesPerObservedHour:Number((paths.length/hours).toFixed(2)),mfeAtLeast5Bps:paths.filter(x=>x.mfe>=5).length,
   mfeAtLeast10Bps:mfe10,maeAtLeast5Bps:mae5,
   mfe10RatePct:Number((100*mfe10/Math.max(1,paths.length)).toFixed(2)),
   mae5RatePct:Number((100*mae5/Math.max(1,paths.length)).toFixed(2)),
   medianMfeBps:quantile(m,.5),medianMaeBps:quantile(a,.5),
   longCount:paths.filter(x=>x.side==="LONG").length,shortCount:paths.filter(x=>x.side==="SHORT").length};
 });
 return {schemaVersion:1,method:"PAST_ONLY_SCORE_THEN_SAME_SIDE_FIVE_MINUTE_DEDUP_FORWARD_EXCURSION_DIAGNOSTIC",
  source:{symbol:artifact.symbol??"UNKNOWN",candles:rows.length,segments:chunks.length,observedHours:Number(hours.toFixed(2))},
  rankerVersion:"gold-countertrend-ranker-v1",rawCandidates:candidates.length,dedupedCandidates:dedup.length,
  rawCandidatesPerHour:Number((candidates.length/hours).toFixed(2)),dedupedCandidatesPerHour:Number((dedup.length/hours).toFixed(2)),
  scoreDistribution:{p25:quantile(scores,.25),median:quantile(scores,.5),p75:quantile(scores,.75),p90:quantile(scores,.9)},
  policies:byPolicy,notes:["Ranking features are derived from event-close data only; no future candles enter the score.",
   "Same-side events are deduplicated to the highest score per fixed five-minute UTC bucket.",
   "MFE/MAE use the following five LAST_PRICE M1 candles, not executable fills, and are not win rates.",
   "This is a retrospective ranking diagnostic, not independent out-of-sample validation."]};
}
async function main(){const path=process.argv[2];if(!path)throw new Error("usage: node analyze-countertrend-ranker.mjs history.json");
 const result=run(JSON.parse(fs.readFileSync(path,"utf8")));fs.mkdirSync("artifacts/gold-countertrend-ranker",{recursive:true});
 fs.writeFileSync("artifacts/gold-countertrend-ranker/summary.json",JSON.stringify(result,null,2)+"\n");process.stdout.write(JSON.stringify(result,null,2)+"\n");}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
export {run as analyzeCountertrendRanker};
