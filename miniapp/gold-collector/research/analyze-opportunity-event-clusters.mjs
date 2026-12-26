#!/usr/bin/env node
// Non-suppressing aggregation of research discovery events into same-side event clusters.
// Every raw event remains a member; baseline/add-on episode recall is evaluated separately.
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {detectMovementCandidates} from "./movement-event-detector.mjs";
import {detectCountertrendTransitions} from "./countertrend-transition-detector.mjs";
const MIN=60_000,H=5,MERGE=5,BPS=10_000,THRESHOLD=10,ADDON="COUNTERTREND_TRANSITION";
function normalize(a){
 const src=a.candles??a.intervals?.["1m"]?.candles;
 if(!Array.isArray(src)||src.length<30)throw new TypeError("event_clusters_missing_history");
 return src.map((r,i)=>{const c={open_time:Number(r.openTime??r.open_time),open:Number(r.open),high:Number(r.high),low:Number(r.low),close:Number(r.close),volume:Number(r.volume)};
  if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||c.open_time<=0||c.open_time%MIN||
   [c.open,c.high,c.low,c.close].some(x=>x<=0)||c.volume<0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||
   (i&&c.open_time-Number(src[i-1].openTime??src[i-1].open_time)<=0))throw new TypeError("event_clusters_invalid_row_"+i);
  return c;});
}
function split(rows){const out=[];let s=0;for(let i=1;i<=rows.length;i++)if(i===rows.length||rows[i].open_time-rows[i-1].open_time!==MIN){if(i-s>=30)out.push(rows.slice(s,i));s=i;}return out;}
function percentile(a,p){if(!a.length)return null;const x=[...a].sort((u,v)=>u-v);return x[Math.floor((x.length-1)*p)];}
function lowerBound(events,t){let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m].detectedAt<t)lo=m+1;else hi=m;}return lo;}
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
function makeEpisodes(candles,side){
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
function windowEvents(events,episode){
 const out=[];for(let k=lowerBound(events,episode.from);k<events.length&&events[k].detectedAt<=episode.through;k++)out.push(events[k]);return out;
}
function auditSide(candles,baseEvents,addonEvents,side){
 const base=baseEvents.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
 const addon=addonEvents.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
 const union=[...base,...addon].sort((a,b)=>a.detectedAt-b.detectedAt);
 const clusters=clusterOpportunityEvents(union),es=makeEpisodes(candles,side);
 const s={episodes:es.length,baseEarly:0,baseAmbiguous:0,baseLate:0,baseMissed:0,addonEarly:0,strictRescues:0,
  combinedEarly:0,combinedAmbiguous:0,combinedLate:0,combinedNoDetection:0,clusterCovered:0};
 const firstFamilyCounts={},lead=[];let coFirstTies=0;
 for(const ep of es){
  const b=windowEvents(base,ep),a=windowEvents(addon,ep),all=b.length+a.length;
  const be=b.some(e=>e.detectedAt<ep.crossingAt),ba=b.some(e=>e.detectedAt===ep.crossingAt),bl=b.some(e=>e.detectedAt>ep.crossingAt);
  const ae=a.some(e=>e.detectedAt<ep.crossingAt),aa=a.some(e=>e.detectedAt===ep.crossingAt),al=a.some(e=>e.detectedAt>ep.crossingAt);
  const baseMissed=!be&&!ba&&!bl,combinedEarly=be||ae,combinedAt=!combinedEarly&&(ba||aa),combinedLate=!combinedEarly&&!combinedAt&&(bl||al);
  if(be)s.baseEarly++;else if(ba)s.baseAmbiguous++;else if(bl)s.baseLate++;else s.baseMissed++;
  if(ae)s.addonEarly++;if(baseMissed&&ae)s.strictRescues++;
  if(combinedEarly)s.combinedEarly++;else if(combinedAt)s.combinedAmbiguous++;else if(combinedLate)s.combinedLate++;else s.combinedNoDetection++;
  if(all)s.clusterCovered++;
  if(combinedEarly){
   const earlyTimes=[...b,...a].filter(e=>e.detectedAt<ep.crossingAt).map(e=>e.detectedAt);
   const firstAt=Math.min(...earlyTimes),families=[...new Set([...b,...a].filter(e=>e.detectedAt===firstAt).map(e=>e.family))];
   for(const f of families)firstFamilyCounts[f]=(firstFamilyCounts[f]??0)+1;
   if(families.length>1)coFirstTies++;
   lead.push((ep.crossingAt-firstAt)/MIN);
  }
 }
 const total=Object.values(s).filter(Number.isFinite).reduce((a,b)=>a+b,0);
 s.remainingTrueMisses=s.baseMissed-s.strictRescues;
 s.combinedEarlyPct=s.episodes?Number((100*s.combinedEarly/s.episodes).toFixed(2)):null;
 s.strictRescuePct=s.episodes?Number((100*s.strictRescues/s.episodes).toFixed(2)):null;
 s.remainingTrueMissesPct=s.episodes?Number((100*s.remainingTrueMisses/s.episodes).toFixed(2)):null;
 s.clusterCoverageMatchesRaw=s.clusterCovered===s.combinedEarly+s.combinedAmbiguous+s.combinedLate;
 s.firstFamilyCounts=firstFamilyCounts;s.coFirstTies=coFirstTies;s.medianLeadMinutes=percentile(lead,.5);
 s.baseEvents=base.length;s.addonEvents=addon.length;s.rawEvents=union.length;s.clusters=clusters.length;
 s.candidatesPerObservedHour=null;s.clustersPerObservedHour=null;
 s.medianMembersPerCluster=percentile(clusters.map(c=>c.members.length),.5);
 s.p90MembersPerCluster=percentile(clusters.map(c=>c.members.length),.9);
 s.medianClusterDurationMinutes=percentile(clusters.map(c=>(c.lastDetectedAt-c.firstDetectedAt)/MIN),.5);
 s.multiFamilyClusters=clusters.filter(c=>Object.keys(c.families).length>1).length;
 return s;
}
export function analyzeOpportunityEventClusters(artifact){
 const rows=normalize(artifact),chunks=split(rows),observedBars=chunks.reduce((n,x)=>n+x.length,0);
 const pooled={LONG:{episodes:0,baseEarly:0,baseAmbiguous:0,baseLate:0,baseMissed:0,addonEarly:0,strictRescues:0,
  combinedEarly:0,combinedAmbiguous:0,combinedLate:0,combinedNoDetection:0,clusterCovered:0,baseEvents:0,addonEvents:0,rawEvents:0,clusters:0,multiFamilyClusters:0},
  SHORT:{episodes:0,baseEarly:0,baseAmbiguous:0,baseLate:0,baseMissed:0,addonEarly:0,strictRescues:0,
  combinedEarly:0,combinedAmbiguous:0,combinedLate:0,combinedNoDetection:0,clusterCovered:0,baseEvents:0,addonEvents:0,rawEvents:0,clusters:0,multiFamilyClusters:0}};
 let rawTotal=0,clusterTotal=0;const familyCounts={};
 for(const candles of chunks){
  const base=detectMovementCandidates(candles),addon=detectCountertrendTransitions(candles);
  const events=[...base,...addon],clusters=clusterOpportunityEvents(events);
  rawTotal+=events.length;clusterTotal+=clusters.length;
  for(const e of events)familyCounts[e.family]=(familyCounts[e.family]??0)+1;
  for(const side of ["LONG","SHORT"]){
   const x=auditSide(candles,base,addon,side),p=pooled[side];
   for(const k of Object.keys(p))p[k]+=x[k]??0;
  }
 }
 for(const side of ["LONG","SHORT"]){
  const x=pooled[side];x.candidatesPerObservedHour=observedBars?Number((x.rawEvents/(observedBars/60)).toFixed(2)):null;
  x.clustersPerObservedHour=observedBars?Number((x.clusters/(observedBars/60)).toFixed(2)):null;
  x.clusterReductionPct=x.rawEvents?Number((100*(1-x.clusters/x.rawEvents)).toFixed(2)):null;
  x.combinedEarlyPct=x.episodes?Number((100*x.combinedEarly/x.episodes).toFixed(2)):null;
  x.strictRescuePct=x.episodes?Number((100*x.strictRescues/x.episodes).toFixed(2)):null;
  x.remainingTrueMisses=x.baseMissed-x.strictRescues;
  x.remainingTrueMissesPct=x.episodes?Number((100*x.remainingTrueMisses/x.episodes).toFixed(2)):null;
  x.clusterCoverageMatchesRaw=x.clusterCovered===x.combinedEarly+x.combinedAmbiguous+x.combinedLate;
 }
 return {schemaVersion:1,method:"NON_SUPPRESSING_SAME_SIDE_EVENT_AGGREGATION",
  source:{symbol:artifact.symbol??"UNKNOWN",candlePriceType:artifact.candlePriceType??"UNKNOWN",candles:rows.length,
   continuousSegments:chunks.length,observedHours:Number((observedBars/60).toFixed(2)),oldestOpenTime:rows[0].open_time,newestOpenTime:rows.at(-1).open_time},
  thresholds:{maximumClusterSpanMinutes:H,episodeThresholdBps:THRESHOLD,episodeHorizonMinutes:H,episodeMergeMinutes:MERGE},
  rawEvents:rawTotal,clusters:clusterTotal,rawEventsPerObservedHour:Number((rawTotal/(observedBars/60)).toFixed(2)),
  clustersPerObservedHour:Number((clusterTotal/(observedBars/60)).toFixed(2)),
  reductionPct:rawTotal?Number((100*(1-clusterTotal/rawTotal)).toFixed(2)):null,
  eventsByFamily:familyCounts,bySide:pooled,
  limitations:["Clusters retain every raw member and do not suppress event families; the first timestamp is the earliest member only.",
   "Cluster aggregation is a display/burden diagnostic, not a trade signal, entry gate, or proof of precision.",
   "Episode recall is measured from raw member events and must exactly match unclustered coverage.",
   "LAST_PRICE M1 OHLC only; no historical Bid/Ask, depth, costs, fills, or executable PnL.",
   "Detector warm-up and episode windows are not reset at month boundaries; only true source gaps split replay segments.",
   "Historical source already inspected; no blind OOS claim."]};
}
async function main(){const path=process.argv[2];if(!path)throw new Error("usage: node analyze-opportunity-event-clusters.mjs history.json");
 const report=analyzeOpportunityEventClusters(JSON.parse(fs.readFileSync(path,"utf8")));fs.mkdirSync("artifacts/gold-opportunity-event-clusters",{recursive:true});
 fs.writeFileSync("artifacts/gold-opportunity-event-clusters/summary.json",JSON.stringify(report,null,2)+"\n");
 process.stdout.write(JSON.stringify(report,null,2)+"\n");}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
