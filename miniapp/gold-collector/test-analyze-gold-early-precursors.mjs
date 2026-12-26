import assert from "node:assert/strict";
import { computeAnchorFeatures, analyzeGoldEarlyPrecursors } from "./research/analyze-gold-early-precursors.mjs";

function history(n=90) {
  return Array.from({length:n},(_,i)=>{
    const close=100+Math.sin(i/5)*.03+i*.001+(i>=70?.25:0);
    const open=close-.002;
    return {open_time:1_780_000_020_000+i*60_000,open,high:close+.012,low:open-.009,close,volume:100+(i%7)*3};
  });
}
const rows=history();
const before=computeAnchorFeatures(rows,40,"LONG");
const changed=rows.map((c,i)=>i>40?{...c,open:c.open*1.1,high:c.high*1.2,low:c.low*.8,close:c.close*1.15,volume:c.volume*100}:c);
assert.deepEqual(computeAnchorFeatures(changed,40,"LONG"),before,"future bars must not alter anchor features");
const short=computeAnchorFeatures(rows,40,"SHORT");
assert.equal(short.alignedReturn5Bps,-before.alignedReturn5Bps);
assert.ok(Number.isFinite(before.currentRangeRatio));
assert.ok(Number.isFinite(before.directionalWickFraction));
assert.ok(before.directionalCloseLocation>=0&&before.directionalCloseLocation<=1);

const report=analyzeGoldEarlyPrecursors({symbol:"TEST-GOLD",candlePriceType:"LAST_PRICE",candles:rows});
assert.equal(report.method,"PAST_ONLY_ANCHOR_FEATURE_COHORTS_FUTURE_ONLY_OUTCOME_LABELS");
assert.equal(report.source.observedBars,rows.length);
assert.deepEqual(Object.keys(report.features),["LONG","SHORT"]);
assert.ok(report.features.LONG.alignedReturn5Bps);\nassert.ok(Object.keys(report.jointFeatures.LONG).length>0);\nassert.ok(Object.values(report.jointFeatures.LONG).reduce((n,x)=>n+x.episodes,0)>0);\nassert.ok(Object.values(report.jointFeatures.SHORT).reduce((n,x)=>n+x.episodes,0)>0);
assert.ok(!Object.hasOwn(report.features.LONG.alignedReturn15Bps,"UNCLASSIFIED"));
assert.ok(report.limitations.some(x=>x.includes("not causal")));

const gap=rows.map(x=>({...x}));
for(let i=50;i<gap.length;i++)gap[i].open_time+=60_000;
const gapReport=analyzeGoldEarlyPrecursors({candles:gap});
assert.equal(gapReport.source.segments,2,"gaps must split segments rather than be bridged");
assert.equal(gapReport.source.missingIntervals,1);
assert.throws(()=>computeAnchorFeatures(rows,24,"LONG"),/invalid_anchor/);
console.log("GOLD early precursor audit tests passed");
