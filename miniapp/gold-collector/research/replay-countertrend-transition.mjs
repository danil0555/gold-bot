#!/usr/bin/env node
// Full-year retrospective incremental-recall audit. LAST_PRICE OHLC only; not executable PnL.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { detectMovementCandidates } from "./movement-event-detector.mjs";
import { detectCountertrendTransitions } from "./countertrend-transition-detector.mjs";

const MINUTE = 60_000, HORIZON = 5, MERGE = 5, THRESHOLD_BPS = 10;
function normalize(artifact) {
  const source = Array.isArray(artifact?.candles) ? artifact.candles : artifact?.intervals?.["1m"]?.candles;
  if (!Array.isArray(source) || source.length < 30) throw new TypeError("countertrend_replay_missing_history");
  return source.map((r, i) => {
    const c = { open_time:Number(r.openTime ?? r.open_time), open:Number(r.open), high:Number(r.high), low:Number(r.low), close:Number(r.close), volume:Number(r.volume) };
    if (!Object.values(c).every(Number.isFinite) || !Number.isSafeInteger(c.open_time) || c.open_time % MINUTE ||
      [c.open,c.high,c.low,c.close].some(x => x <= 0) || c.volume < 0 ||
      c.high < Math.max(c.open,c.close,c.low) || c.low > Math.min(c.open,c.close,c.high) ||
      (i && c.open_time <= Number(source[i-1].openTime ?? source[i-1].open_time))) throw new TypeError("countertrend_replay_invalid_row_"+i);
    return c;
  });
}
function segments(rows) {
  const out=[]; let start=0;
  for(let i=1;i<=rows.length;i++) if(i===rows.length || rows[i].open_time-rows[i-1].open_time!==MINUTE) { out.push(rows.slice(start,i)); start=i; }
  return out.filter(x=>x.length>=30);
}
function audit(candles) {
  const baseEvents=detectMovementCandidates(candles);
  const addon=detectCountertrendTransitions(candles);
  const results={};
  for(const side of ["LONG","SHORT"]) {
    const base=baseEvents.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
    const extra=addon.filter(e=>e.side===side).sort((a,b)=>a.detectedAt-b.detectedAt);
    const stats={episodes:0,baseEarly:0,baseAmbiguous:0,baseLate:0,baseMissed:0,addonEarly:0,addonOnlyRescues:0,combinedEarly:0,combinedMissed:0};
    let nextAllowed=0;
    for(let i=0;i<=candles.length-HORIZON-1;i++) {
      if(i<nextAllowed) continue;
      const anchor=candles[i].close; let extreme=anchor,cross=-1;
      for(let j=i+1;j<=i+HORIZON;j++) {
        extreme=side==="LONG"?Math.max(extreme,candles[j].high):Math.min(extreme,candles[j].low);
        if((extreme/anchor-1)*10_000*(side==="LONG"?1:-1)>=THRESHOLD_BPS){cross=j;break;}
      }
      if(cross<0)continue;
      const from=candles[i].open_time+MINUTE, crossingAt=candles[cross].open_time+MINUTE, through=candles[i+HORIZON].open_time+MINUTE;
      const inWindow=arr=>arr.filter(e=>e.detectedAt>=from&&e.detectedAt<=through);
      const b=inWindow(base), a=inWindow(extra);
      const be=b.some(e=>e.detectedAt<crossingAt), ba=b.some(e=>e.detectedAt===crossingAt), bl=b.some(e=>e.detectedAt>crossingAt);
      const ae=a.some(e=>e.detectedAt<crossingAt), aa=a.some(e=>e.detectedAt===crossingAt), al=a.some(e=>e.detectedAt>crossingAt);
      const ce=be||ae, ca=!ce&&(ba||aa), cl=!ce&&!ca&&(bl||al);
      stats.episodes++;
      if(be)stats.baseEarly++; else if(ba)stats.baseAmbiguous++; else if(bl)stats.baseLate++; else stats.baseMissed++;
      if(ae)stats.addonEarly++;
      if(!be&&ae)stats.addonOnlyRescues++;
      if(ce)stats.combinedEarly++; else stats.combinedMissed++;
      nextAllowed=cross+MERGE;
    }
    const pct=x=>stats.episodes?Number((100*x/stats.episodes).toFixed(2)):null;
    results[side]={...stats,baseEarlyPct:pct(stats.baseEarly),addonEarlyPct:pct(stats.addonEarly),combinedEarlyPct:pct(stats.combinedEarly),incrementalRescuePct:pct(stats.addonOnlyRescues),combinedMissedPct:pct(stats.combinedMissed)};
  }
  return {baseEvents:baseEvents.length,addonEvents:addon.length,episodes:results.LONG.episodes+results.SHORT.episodes,bySide:results};
}
export function replayCountertrend(artifact) {
  const rows=normalize(artifact), usable=segments(rows), results=usable.map(audit);
  const totals={};
  for(const side of ["LONG","SHORT"]) {
    const keys=Object.keys(results[0]?.bySide?.[side]??{}).filter(k=>typeof results[0].bySide[side][k]==="number" && !k.endsWith("Pct"));
    const sum={}; for(const key of keys)sum[key]=results.reduce((n,x)=>n+(x.bySide[side][key]??0),0);
    const pct=x=>sum.episodes?Number((100*x/sum.episodes).toFixed(2)):null;
    totals[side]={...sum,baseEarlyPct:pct(sum.baseEarly),addonEarlyPct:pct(sum.addonEarly),combinedEarlyPct:pct(sum.combinedEarly),incrementalRescuePct:pct(sum.addonOnlyRescues),combinedMissedPct:pct(sum.combinedMissed)};
  }
  const observedBars=usable.reduce((n,x)=>n+x.length,0);
  const addonEvents=results.reduce((n,x)=>n+x.addonEvents,0);
  return {schemaVersion:1,method:"FROZEN_V2_PLUS_EXPERIMENTAL_COUNTERTREND_INCREMENTAL_RECALL_NOT_PNL",source:{symbol:artifact.symbol??"UNKNOWN",priceType:artifact.candlePriceType??"UNKNOWN",candles:rows.length,segments:usable.length,observedBars,observedHours:observedBars/60,gaps:rows.length?rows.length-usable.reduce((n,x)=>n+x.length,0):0},baseDetectorVersion:"gold-m1-movement-events-v2",addonDetectorVersion:"gold-countertrend-transition-v1",thresholdBps:THRESHOLD_BPS,horizonMinutes:HORIZON,mergeMinutes:MERGE,addonEvents,addonEventsPerObservedHour:observedBars?Number((addonEvents/(observedBars/60)).toFixed(2)):null,bySide:totals,notes:["A rescue is an episode missed by frozen v2 but flagged by the experimental family before the crossing close.","Episodes are non-overlapping per side using the fixed five-minute cooldown.","Same-minute OHLC ordering is unresolved; this incremental comparison counts only strict pre-crossing addon events.","Historical LAST_PRICE OHLC is not Ask/Bid, spread, depth, fills, fees, funding or executable PnL.","This is a retrospective development-set experiment; no threshold tuning or production activation."]};
}
async function main(){
 const input=process.argv[2];if(!input)throw new Error("usage: node replay-countertrend-transition.mjs history.json");
 const report=replayCountertrend(JSON.parse(fs.readFileSync(input,"utf8")));
 fs.mkdirSync("artifacts/gold-countertrend-transition",{recursive:true});
 fs.writeFileSync("artifacts/gold-countertrend-transition/summary.json",JSON.stringify(report,null,2)+"\n");
 process.stdout.write(JSON.stringify(report,null,2)+"\n");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
