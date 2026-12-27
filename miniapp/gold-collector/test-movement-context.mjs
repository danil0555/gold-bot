import assert from "node:assert/strict";
import {interpretM1PriceAction,MOVEMENT_CONTEXT_VERSION} from "./movement-context.mjs";
const M=60_000,base=1_800_000_000_000;
function candles(direction="up",volume=100){
 return Array.from({length:40},(_,i)=>{
  const p=100+(direction==="up"?i*.02:direction==="down"?-i*.02:Math.sin(i)*.08);
  return {open_time:base+i*M,open:p-.005,high:p+.02,low:p-.02,close:p,volume};
 });
}
const up=candles("up");up[39]={...up[39],open:100.75,high:100.90,low:100.74,close:100.88};
const ctx=interpretM1PriceAction({asset:"SOL-USDT",candles:up,decisionAt:base+40*M});
assert.equal(ctx.modelVersion,MOVEMENT_CONTEXT_VERSION);
assert.equal(ctx.mode,"OBSERVATION_ONLY");
assert.equal(ctx.asset,"SOL-USDT");
assert.equal(ctx.pressure.momentum3Bps>0,true);
assert.ok(ctx.evidence.includes("CURRENT_RANGE_EXPANSION"));
assert.equal(ctx.interpretationStatus,"DESCRIPTIVE_NOT_CAUSAL_NOT_PREDICTIVE");
const noVolume=up.map(c=>({...c,volume:0}));
const missing=interpretM1PriceAction({asset:"SUI-USDT",candles:noVolume,decisionAt:base+40*M});
assert.equal(missing.participation.availability,"UNAVAILABLE");
assert.ok(missing.evidence.includes("VOLUME_UNAVAILABLE"));
const future=[...up,{...up.at(-1),open_time:base+40*M,close:up.at(-1).close+10,high:up.at(-1).high+10}];
assert.deepEqual(interpretM1PriceAction({asset:"SOL-USDT",candles:future.slice(0,40),decisionAt:base+40*M}),ctx);
assert.throws(()=>interpretM1PriceAction({asset:"SOL",candles:up.filter((_,i)=>i!==20),decisionAt:base+40*M}),/gapped/);
assert.throws(()=>interpretM1PriceAction({asset:"SOL",candles:up,decisionAt:base+39*M}),/must_equal/);
assert.throws(()=>interpretM1PriceAction({asset:"SOL",candles:up,decisionAt:base+41*M}),/must_equal/);
assert.equal("tradeAllowed" in ctx,false);
assert.equal("takeProfit" in ctx,false);
console.log("Cross-asset M1 movement context tests passed: structure, pressure, volatility, missing volume, no look-ahead and gap rejection.");
