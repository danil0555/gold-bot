import assert from "node:assert/strict";
import {buildMultiHorizonContext} from "./multi-horizon-context.mjs";
const M=60_000,base=Date.UTC(2026,0,1,0,0,0);
function series(count,start=base){
 return Array.from({length:count},(_,i)=>{
  const p=100+i*.001;
  return {open_time:start+i*M,open:p,high:p+.002,low:p-.001,close:p+.0005,volume:10+i%7};
 });
}
const candles=series(13*60);
const decisionAt=base+candles.length*M;
const context=buildMultiHorizonContext({candles,decisionAt});
for(const key of ["M1","M5","M15","H1"])assert.equal(context.horizons[key].status,"AVAILABLE");
assert.equal(context.horizons.M1.availableBars,780);
assert.equal(context.horizons.M5.availableBars,156);
assert.equal(context.horizons.M15.availableBars,52);
assert.equal(context.horizons.H1.availableBars,13);
assert.equal(context.horizons.M1.lookbackBars,60);
assert.equal(context.horizons.M5.lookbackBars,24);
assert.equal(context.horizons.M15.lookbackBars,16);
assert.equal(context.horizons.H1.lookbackBars,12);
assert.equal(context.horizons.M1.lastClosedAt,decisionAt);
assert.equal(context.horizons.M5.lastClosedAt,decisionAt);
assert.equal(context.horizons.M15.lastClosedAt,decisionAt);
assert.equal(context.horizons.H1.lastClosedAt,decisionAt);
assert.equal(context.horizons.H1.netDirection,"UP");
assert.ok(context.horizons.H1.pathEfficiency>0&&context.horizons.H1.pathEfficiency<=1);
assert.equal(context.mode,"OBSERVATION_ONLY");
assert.equal("tradeAllowed" in context,false);
assert.equal("probability" in context,false);
assert.throws(()=>buildMultiHorizonContext({candles,decisionAt:decisionAt+M}),/latest_m1_close/);
assert.throws(()=>buildMultiHorizonContext({candles:candles.filter((_,i)=>i!==200),decisionAt}),/gapped/);
const offset=series(12*60,base+M);
const partial=buildMultiHorizonContext({candles:offset,decisionAt:base+M+12*60*M});
assert.equal(partial.horizons.H1.status,"INSUFFICIENT_HISTORY");
console.log("Multi-horizon context tests passed: UTC-aligned closed M5/M15/H1 aggregation, path descriptors, timestamp guard and incomplete/gap rejection.");
