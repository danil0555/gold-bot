#!/usr/bin/env node
// Non-suppressing aggregation of research discovery events into same-side event clusters.
// Every raw event remains a member; episode recall is evaluated against raw events.
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {detectMovementCandidates} from "./movement-event-detector.mjs";
import {detectCountertrendTransitions} from "./countertrend-transition-detector.mjs";
const MIN=60_000,H=5,MERGE=5,BPS=10_000,THRESHOLD=10;
function normalize(a){
 const src=a.candles??a.intervals?.["1m"]?.candles;
 if(!Array.isArray(src)||src.length<30)throw new TypeError("event_clusters_missing_history");
 return src.map((r,i)=>{const c={open_time:Number(r.openTime??r.open_time),open:Number(r.open),high:Number(r.high),low:Number(r.low),close:Number(r.close),volume:Number(r.volume)};
  if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||c.open_time<=0||c.open_time%MIN||
   [c.open,c.high,c.low,c.close].some(x=>x<=0)||c.volume<0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||
   (i&&c.open_time-Number(src[i-1].openTime??src[i-1].open_time)<=0))throw new TypeError("event_clusters_invalid_row_"+i);
  return c;});
}
function split(rows){const out=[];let s=0;for(let i=1;i<=rows.length;i++)if(i===rows.length||rows[i].open_time-rows[i-1].open_time!==MIN||new Date(rows[i].open_time).toISOString().slice(0,7)!==new Date(rows[i-1].open_time).toISOString().slice(0,7)){if(i-s>=30)out.push(rows.slice(s,i));s=i;}return out;}
function percentile(a,p){if(!a.length)return null;const x=[...a].sort((u,v)=>u-v);return x[Math.floor((x.length-1)*p)];}
export function clusterOpportunityEvents(events){
 const sorted=[...events].sort((a,b)=>a.detectedAt-b.detectedAt||a.side.localeCompare(b.side)||a.family.localeCompare(b.family));
 const clusters=[];
 for(const side of ["LONG","SHORT"]){
  const stream=sorted.filter(e=>e.side===side);let current=null;
  for(const event of stream){
   if(!current||event.detectedAt-current.firstDetectedAt>H*MIN){
    if(current)clusters.push(current);
    current={side,firstDetectedAt:event.detectedAt,lastDetectedAt:event.detectedAt,firstPrice:event.priceClose,
     members:[],families:{},reasons:{},firstFamilies:[]};
   }
   current.members.push(event);current.lastDetectedAt=event.detectedAt;
   current.families[event.family]=(current.families[event.family]??0)+1;
   current.reasons[event.reason]=(current.reasons[event.reason]??0)+1;
   if(event.detectedAt===current.firstDetectedAt&&!current.firstFamilies.includes(event.family))current.firstFamilies.push(event.family);
  }
  if(current)clusters.push(current);
 }
 return clusters.sort((a,b)=>a.firstDetectedAt-b.firstDetectedAt||a.side.localeCompare(b.side));
}
function episodes(candles,side){
 const out=[];let next=0;
 for(let i=0;i<=candles.length-H-1;i++){
  if(i<next)continue;const base=candles[i].close;let extreme=base,cross=-1;
  for(let j=i+1;j<=i+H;j++){extreme=side==="LONG"?Math.max(extreme,candles[j].high):Math.min(extreme,candles[j].low);
   if((extreme/base-1)*BPS*(side==="LONG"?1:-1)>=THRESHOLD){cross=j;break;}}
  if(cross<0)continue;
  out.push({from:candles[i].open_time+MIN,crossingAt:candles[cross].open_time+MIN,through:candles[i+H].open_time+MIN});
  next=cross+MERGE;
 }
 return out;
}
function lowerBound(events,t){let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m].detectedAt<t)lo=m+1;else hi=m;}return lo;}\nfunction auditSide(candles,events,side){
 const sideEvents=events.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
 const clusters=clusterOpportunityEvents(sideEvents);
 const es=episodes(candles,side);let early=0,ambiguous=0,late=0,missed=0,clusterCovered=0;
 let firstFamilyCounts={},coFirstTies=0,lead=[];
 for(const ep of es){
  const inWindow=[];for(let k=lowerBound(sideEvents,ep.from);k<sideEvents.length&&sideEvents[k].detectedAt<=ep.through;k++)inWindow.push(sideEvents[k]);
  const pre=inWindow.filter(e=>e.detectedAt<ep.crossingAt);
  const at=inWindow.some(e=>e.detectedAt===ep.crossingAt);
  const post=inWindow.some(e=>e.detectedAt>ep.crossingAt);
  if(pre.length){
   early++;const firstAt=Math.min(...pre.map(e=>e.detectedAt));
   const families=[...new Set(pre.filter(e=>e.detectedAt===firstAt).map(e=>e.family))];
   for(const f of families)firstFamilyCounts[f]=(firstFamilyCounts[f]??0)+1;
   if(families.length>1)coFirstTies++;
   lead.push((ep.crossingAt-firstAt)/MIN);
  }else if(at)ambiguous++;else if(post)late++;else missed++;
  // Cluster aggregation is explicitly non-suppressing: any member preserves detection.
  if(clusters.some(c=>c.firstDetectedAt<=ep.through&&c.lastDetectedAt>=ep.from&&
   c.members.some(e=>e.detectedAt>=ep.from&&e.detectedAt<=ep.through)))clusterCovered++;
 }
 return {episodes:es.length,rawEvents:sideEvents.length,clusters:clusters.length,clusterReductionPct:sideEvents.length?Number((100*(1-clusters.length/sideEvents.length)).toFixed(2)):null,
  early,ambiguous,late,missed,earlyRecallPct:es.length?Number((100*early/es.length).toFixed(2)):null,
  clusterCovered,clusterCoverageMatchesRaw:clusterCovered===early+ambiguous+late,
  medianLeadMinutes:percentile(lead,.5),firstFamilyCounts,coFirstTies,
  medianMembersPerCluster:percentile(clusters.map(c=>c.members.length),.5),
  p90MembersPerCluster:percentile(clusters.map(c=>c.members.length),.9),
  medianClusterDurationMinutes:percentile(clusters.map(c=>(c.lastDetectedAt-c.firstDetectedAt)/MIN),.5),
  familyMixClusters:clusters.filter(c=>Object.keys(c.families).length>1).length,
  clustersByFamilyMix:Object.fromEntries(["SINGLE_FAMILY","MULTI_FAMILY"].map(k=>[k,clusters.filter(c=>(Object.keys(c.families).length>1)===(k==="MULTI_FAMILY")).length]))};
}
export function analyzeOpportunityEventClusters(artifact){
 const rows=normalize(artifact),chunks=split(rows),observedBars=chunks.reduce((n,x)=>n+x.length,0);
 const pooled={LONG:{episodes:0,rawEvents:0,clusters:0,early:0,ambiguous:0,late:0,missed:0,clusterCovered:0},SHORT:{episodes:0,rawEvents:0,clusters:0,early:0,ambiguous:0,late:0,missed:0,clusterCovered:0}};
 const monthly={};let rawTotal=0,clusterTotal=0;const familyCounts={};
 for(const candles of chunks){
  const events=[...detectMovementCandidates(candles),...detectCountertrendTransitions(candles)];
  const clusters=clusterOpportunityEvents(events);rawTotal+=events.length;clusterTotal+=clusters.length;
  for(const e of events)familyCounts[e.family]=(familyCounts[e.family]??0)+1;
  const month=new Date(candles[0].open_time).toISOString().slice(0,7);
  monthly[month]??={observedBars:0,rawEvents:0,clusters:0,bySide:{LONG:{episodes:0,early:0,ambiguous:0,late:0,missed:0},SHORT:{episodes:0,early:0,ambiguous:0,late:0,missed:0}}};
  monthly[month].observedBars+=candles.length;monthly[month].rawEvents+=events.length;monthly[month].clusters+=clusters.length;
  for(const side of ["LONG","SHORT"]){
   const x=auditSide(candles,events,side),p=pooled[side],m=monthly[month].bySide[side];
   for(const k of ["episodes","rawEvents","clusters","early","ambiguous","late","missed","clusterCovered"])p[k]+=x[k];
   for(const k of ["episodes","early","ambiguous","late","missed"])m[k]+=x[k];
  }
 }
 for(const side of ["LONG","SHORT"]){
  const x=pooled[side];x.candidatesPerObservedHour=observedBars?Number((x.rawEvents/(observedBars/60)).toFixed(2)):null;
  x.clustersPerObservedHour=observedBars?Number((x.clusters/(observedBars/60)).toFixed(2)):null;
  x.earlyRecallPct=x.episodes?Number((100*x.early/x.episodes).toFixed(2)):null;
  x.clusterCoverageMatchesRaw=x.clusterCovered===x.early+x.ambiguous+x.late;
 }
 return {schemaVersion:1,method:"NON_SUPPRESSING_SAME_SIDE_EVENT_AGGREGATION",source:{symbol:artifact.symbol??"UNKNOWN",candlePriceType:artifact.candlePriceType??"UNKNOWN",candles:rows.length,segments:chunks.length,observedHours:Number((observedBars/60).toFixed(2)),oldestOpenTime:rows[0].open_time,newestOpenTime:rows.at(-1).open_time},
  thresholds:{clusterGapMinutes:H,episodeThresholdBps:THRESHOLD,episodeHorizonMinutes:H,episodeMergeMinutes:MERGE},
  rawEvents:rawTotal,clusters:clusterTotal,rawEventsPerObservedHour:Number((rawTotal/(observedBars/60)).toFixed(2)),clustersPerObservedHour:Number((clusterTotal/(observedBars/60)).toFixed(2)),
  reductionPct:rawTotal?Number((100*(1-clusterTotal/rawTotal)).toFixed(2)):null,eventsByFamily:familyCounts,bySide:pooled,monthlyBreakdown:Object.entries(monthly).sort(([a],[b])=>a.localeCompare(b)).map(([month,v])=>({month,...v,observedHours:Number((v.observedBars/60).toFixed(2)),rawEventsPerHour:Number((v.rawEvents/(v.observedBars/60)).toFixed(2)),clustersPerHour:Number((v.clusters/(v.observedBars/60)).toFixed(2))})),
  limitations:["Clusters retain every raw member and do not suppress event families; the first timestamp is the earliest member only.","Cluster aggregation is a display/burden diagnostic, not a trade signal, entry gate, or proof of precision.","Episode recall is measured from raw member events and must exactly match unclustered coverage.","LAST_PRICE M1 OHLC only; no historical Bid/Ask, depth, costs, fills, or executable PnL.","Historical source already inspected; no blind OOS claim."]};
}
async function main(){const path=process.argv[2];if(!path)throw new Error("usage: node analyze-opportunity-event-clusters.mjs history.json");
 const report=analyzeOpportunityEventClusters(JSON.parse(fs.readFileSync(path,"utf8")));fs.mkdirSync("artifacts/gold-opportunity-event-clusters",{recursive:true});
 fs.writeFileSync("artifacts/gold-opportunity-event-clusters/summary.json",JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
