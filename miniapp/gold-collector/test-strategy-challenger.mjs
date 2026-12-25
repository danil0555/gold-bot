import assert from "node:assert/strict";
import { evaluateM5VolumeChallenger } from "./strategy-challenger.mjs";

const slot = 1_800_000_000_000;
const m1 = Array.from({length:180},(_,i)=>{
  const open_time=slot-(180-i)*60_000;
  const close=4000+i*0.25;
  return {open_time,open:close-0.05,high:close+0.15,low:close-0.15,close,volume:i===179?20:10};
});
const m5 = Array.from({length:60},(_,i)=>{
  const open_time=slot-(60-i)*300_000;
  const close=3990+i*0.8;
  return {open_time,open:close-0.1,high:close+0.2,low:close-0.2,close,volume:50};
});
const contractSpecs={contract_size:0.01,quantity_precision:3,price_precision:2,min_quantity:0.001,min_notional_usdt:1,taker_fee_rate:0.0005,collected_at:slot-1000};
const quote={bid:4044.7,ask:4044.72,observed_at:slot+1000,collected_at:slot+1200};
const input={slot,candlesM1:m1,candlesM5:m5,contractSpecs,quote};
const result=evaluateM5VolumeChallenger(input);
assert.equal(result.eligible,true);
assert.equal(result.side,"LONG");
assert.equal(result.modelVersion,"gold-m5-volume-challenger-v1");

// The challenger must never bypass the incumbent quote/spread execution gate.
const wideSpread={...input,quote:{...quote,ask:4044.9}};
assert.equal(evaluateM5VolumeChallenger(wideSpread).eligible,false);
assert.equal(evaluateM5VolumeChallenger(wideSpread).reason,"SPREAD_TOO_WIDE");
assert.equal(evaluateM5VolumeChallenger({...input,quote:{...quote,collected_at:slot+120_000}}).eligible,false,
  "stale quote must not become a challenger signal");

// Future rows must not change a decision at the earlier slot.
const futureM1=[...m1,{open_time:slot,open:9000,high:9999,low:8000,close:9500,volume:1e9}];
const futureM5=[...m5,{open_time:slot,open:9000,high:9999,low:8000,close:9500,volume:1e9}];
const future=evaluateM5VolumeChallenger({...input,candlesM1:futureM1,candlesM5:futureM5});
assert.deepEqual(future,result,"future candles must not leak into earlier decision");

// A missing M5 interval must fail closed rather than interpolate.
const gappedM5=m5.filter((_,i)=>i!==40);
assert.equal(evaluateM5VolumeChallenger({...input,candlesM5:gappedM5}).reason,"M5_INCOMPLETE_OR_GAPPED");

// The current M1 volume is measured against prior completed bars.
const quietM1=m1.map((x,i)=>i===179?{...x,volume:1}:{...x,volume:10});
assert.equal(evaluateM5VolumeChallenger({...input,candlesM1:quietM1}).reason,"LOW_RELATIVE_VOLUME");

// A boundary cannot consume the still-forming M5 candle.
assert.equal(evaluateM5VolumeChallenger({...input,slot:slot+60_000}).reason,"INVALID_FORECAST_BOUNDARY");
console.log("GOLD M5/volume challenger tests passed: closed-candle alignment, no look-ahead, gap rejection, relative-volume filter.");
