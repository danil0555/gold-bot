#!/usr/bin/env node
// Research-only past-only precursor cohort audit for missed GOLD moves.
// Future candles are used only to label episode outcomes, never to compute anchor features.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates } from "./movement-event-detector.mjs";
import { detectCountertrendTransitions } from "./countertrend-transition-detector.mjs";

const MINUTE=60_000, BPS=10_000, HORIZON=5, THRESHOLD=10, MERGE=5;
const median=values=>{const a=[...values].sort((x,y)=>x-y);if(!a.length)return null;const m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function normalize(artifact){
 const src=Array.isArray(artifact?.candles)?artifact.candles:artifact?.intervals?.["1m"]?.candles;
 if(!Array.isArray(src)||src.length<40)throw new TypeError("precursor_requires_40_m1_candles");
 return src.map((r,i)=>{const c={open_time:Number(r.openTime??r.open_time),open:Number(r.open),high:Number(r.high),low:Number(r.low),close:Number(r.close),volume:Number(r.volume)};
  if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||c.open_time<=0||c.open_time%MINUTE||[c.open,c.high,c.low,c.close].some(x=>x<=0)||c.volume<0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high))throw new TypeError("precursor_invalid_candle_"+i);
  if(i&&c.open_time<=Number(src[i-1].openTime??src[i-1].open_time))throw new TypeError("precursor_unsorted_or_duplicate_"+i);
  return c;
 });
}
function trueRange(c,p){return Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close));}
export function computeAnchorFeatures(rows,i,side){
 if(!Array.isArray(rows)||!Number.isInteger(i)||i<25||i>=rows.length||!["LONG","SHORT"].includes(side))throw new TypeError("precursor_invalid_anchor");
 const c=rows[i], sign=side==="LONG"?1:-1, tr=(a,b)=>trueRange(a,b);
 const aligned=n=>(c.close/rows[i-n].close-1)*BPS*sign;
 const prior20=rows.slice(i-20,i), priorTr=prior20.slice(1).map((x,j)=>tr(x,prior20[j]));
 const baseline=median(priorTr.filter(x=>x>0));
 const recent=rows.slice(i-4,i+1), recentTr=recent.slice(1).map((x,j)=>tr(x,recent[j]));
 const recentMedian=median(recentTr.filter(x=>x>0));
 const priorChannel=rows.slice(i-15,i), hi=Math.max(...priorChannel.map(x=>x.high)),lo=Math.min(...priorChannel.map(x=>x.low));
 const range=c.high-c.low, body=Math.abs(c.close-c.open);
 const upperWick=c.high-Math.max(c.open,c.close),lowerWick=Math.min(c.open,c.close)-c.low;
 const volumeBase=median(prior20.map(x=>x.volume).filter(x=>x>0));
 const channelPos=hi>lo?(c.close-lo)/(hi-lo):null;
 return {
  alignedReturn3Bps:aligned(3),alignedReturn5Bps:aligned(5),alignedReturn15Bps:aligned(15),
  bodyFraction:range>0?body/range:null,
  directionalCloseLocation:range>0?(side==="LONG"?(c.close-c.low)/range:(c.high-c.close)/range):null,
  directionalWickFraction:range>0?(side==="LONG"?lowerWick:upperWick)/range:null,
  currentRangeRatio:baseline>0?tr(c,rows[i-1])/baseline:null,
  recentVsPriorRangeRatio:baseline>0&&recentMedian>0?recentMedian/baseline:null,
  directionalChannelPosition:channelPos==null?null:(side==="LONG"?channelPos:1-channelPos),
  volumeRatio:volumeBase>0?c.volume/volumeBase:null
 };
}
function bucket(name,v){
 if(!Number.isFinite(v))return "UNAVAILABLE";
 if(name==="alignedReturn5Bps"||name==="alignedReturn15Bps")return v<=-6?"COUNTERTREND_LE_6":v<=-3?"COUNTERTREND_3_TO_6":v<3?"NEUTRAL":v<6?"ALIGNED_3_TO_6":"ALIGNED_GE_6";
 if(name==="bodyFraction")return v<.25?"LT_025":v<.5?"025_TO_05":v<.75?"05_TO_075":"GE_075";
 if(name==="directionalCloseLocation"||name==="directionalWickFraction")return v<.15?"LT_015":v<.35?"015_TO_035":v<.55?"035_TO_055":"GE_055";
 if(name==="currentRangeRatio"||name==="recentVsPriorRangeRatio")return v<.5?"LT_05":v<.8?"05_TO_08":v<1.2?"08_TO_12":v<1.8?"12_TO_18":"GE_18";
 if(name==="directionalChannelPosition")return v<.25?"LOWER_QUARTER":v<.5?"LOWER_MIDDLE":v<.75?"UPPER_MIDDLE":"UPPER_QUARTER";
 if(name==="volumeRatio")return v<.5?"LT_05":v<1?"05_TO_1":v<2?"1_TO_2":"GE_2";
 return "UNCLASSIFIED";
}
function segments(rows){const out=[];let s=0;for(let i=1;i<=rows.length;i++)if(i===rows.length||rows[i].open_time-rows[i-1].open_time!==MINUTE){if(i-s>=40)out.push(rows.slice(s,i));s=i;}return out;}
const FEATURE_NAMES=["alignedReturn5Bps","alignedReturn15Bps","bodyFraction","directionalCloseLocation","directionalWickFraction","currentRangeRatio","recentVsPriorRangeRatio","directionalChannelPosition","volumeRatio"];
function newStat(){return {episodes:0,baseEarly:0,baseAmbiguous:0,baseLate:0,baseMissed:0,addonStrictRescues:0,combinedEarly:0};}
export function analyzeGoldEarlyPrecursors(artifact){
 const rows=normalize(artifact),parts=segments(rows),featureTables={LONG:{},SHORT:{}};
 let episodes=0,baseEvents=0,addonEvents=0,observedBars=0;
 const interactionTables={LONG:{},SHORT:{}};
 for(const candles of parts){
  observedBars+=candles.length;
  const base=detectMovementCandidates(candles),addon=detectCountertrendTransitions(candles);
  baseEvents+=base.length;addonEvents+=addon.length;
  for(const side of ["LONG","SHORT"]){
   const b=base.filter(e=>e.side===side).sort((x,y)=>x.detectedAt-y.detectedAt);
   const a=addon.filter(e=>e.side===side).sort((x,y)=>x.detectedAt-y.detectedAt);
   let nextAllowed=0,bi=0,ai=0;
   for(let i=0;i<=candles.length-HORIZON-1;i++){
    if(i<nextAllowed)continue;
    const anchor=candles[i].close;let extreme=anchor,cross=-1;
    for(let j=i+1;j<=i+HORIZON;j++){extreme=side==="LONG"?Math.max(extreme,candles[j].high):Math.min(extreme,candles[j].low);if((extreme/anchor-1)*BPS*(side==="LONG"?1:-1)>=THRESHOLD){cross=j;break;}}
    if(cross<0)continue;
    const from=candles[i].open_time+MINUTE, crossingAt=candles[cross].open_time+MINUTE, through=candles[i+HORIZON].open_time+MINUTE;
    while(bi<b.length&&b[bi].detectedAt<from)bi++;while(ai<a.length&&a[ai].detectedAt<from)ai++;
    let be=false,ba=false,bl=false,ae=false;
    for(let k=bi;k<b.length&&b[k].detectedAt<=through;k++){if(b[k].detectedAt<crossingAt)be=true;else if(b[k].detectedAt===crossingAt)ba=true;else bl=true;}
    for(let k=ai;k<a.length&&a[k].detectedAt<=through;k++)if(a[k].detectedAt<crossingAt)ae=true;
    const status=be?"EARLY":ba?"AMBIGUOUS":bl?"LATE":"MISSED";
    const f=i>=25?computeAnchorFeatures(candles,i,side):Object.fromEntries(FEATURE_NAMES.map(name=>[name,null]));episodes++;
    const updateStat=s=>{s.episodes++;if(status==="EARLY")s.baseEarly++;if(status==="AMBIGUOUS")s.baseAmbiguous++;if(status==="LATE")s.baseLate++;if(status==="MISSED")s.baseMissed++;if(status==="MISSED"&&ae)s.addonStrictRescues++;if(be||ae)s.combinedEarly++;};
    for(const name of FEATURE_NAMES){const key=bucket(name,f[name]);const table=featureTables[side];if(!table[name])table[name]={};if(!table[name][key])table[name][key]=newStat();updateStat(table[name][key]);}
    const interactionKey=bucket("alignedReturn5Bps",f.alignedReturn5Bps)+"__"+bucket("directionalChannelPosition",f.directionalChannelPosition);
    if(!interactionTables[side][interactionKey])interactionTables[side][interactionKey]=newStat();
    updateStat(interactionTables[side][interactionKey]);
    nextAllowed=cross+MERGE;
   }
  }
 }
 for(const side of ["LONG","SHORT"])for(const name of FEATURE_NAMES)for(const s of Object.values(featureTables[side][name]??{})){
  const pct=n=>s.episodes?Number((100*n/s.episodes).toFixed(2)):null;
  Object.assign(s,{baseEarlyPct:pct(s.baseEarly),baseMissedPct:pct(s.baseMissed),strictRescuePct:pct(s.addonStrictRescues),combinedEarlyPct:pct(s.combinedEarly)});
 }
 const jointFeatures={};
 for(const side of ["LONG","SHORT"]){jointFeatures[side]={};for(const [key,s] of Object.entries(interactionTables[side])){const pct=n=>s.episodes?Number((100*n/s.episodes).toFixed(2)):null;jointFeatures[side][key]={...s,baseEarlyPct:pct(s.baseEarly),baseMissedPct:pct(s.baseMissed),strictRescuePct:pct(s.addonStrictRescues),combinedEarlyPct:pct(s.combinedEarly)};}}
 return {schemaVersion:1,method:"PAST_ONLY_ANCHOR_FEATURE_COHORTS_FUTURE_ONLY_OUTCOME_LABELS",source:{symbol:artifact.symbol??"UNKNOWN",priceType:artifact.candlePriceType??"UNKNOWN",candles:rows.length,segments:parts.length,observedBars,observedHours:observedBars/60,missingIntervals:Math.floor((rows.at(-1).open_time-rows[0].open_time)/MINUTE)+1-rows.length},episodeDefinition:{directionalExcursionBps:THRESHOLD,horizonMinutes:HORIZON,nonOverlappingCooldownMinutes:MERGE,episodes},detectors:{baseVersion:"gold-m1-movement-events-v2",addonVersion:"gold-countertrend-transition-v1",baseEvents,addonEvents},features:featureTables,jointFeatures,limitations:["Cohorts are descriptive associations, not causal or predictive evidence.","The archive was previously inspected; no blind holdout is created by this report.","Future OHLC is used only to label the later episode and classify detector timing.","M1 LAST_PRICE OHLCV cannot establish executable Ask/Bid, spread, depth, fills, fees or PnL.","Intrabar order is unknown; same-close events are AMBIGUOUS. Gaps are never bridged."]};
}
async function main(){const input=process.argv[2];if(!input)throw new Error("usage: node analyze-gold-early-precursors.mjs history.json");const report=analyzeGoldEarlyPrecursors(JSON.parse(fs.readFileSync(input,"utf8")));fs.mkdirSync("artifacts/gold-early-precursors",{recursive:true});fs.writeFileSync("artifacts/gold-early-precursors/summary.json",JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
