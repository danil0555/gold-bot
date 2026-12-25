import assert from "node:assert/strict";
import { resampleClosedM1 } from "./resample-m1.mjs";

const minute=60_000;
const start=1_900_000_800_000;
function rows(count, first=start) {
  return Array.from({length:count},(_,i)=>{
    const close=2500+i*0.1;
    return {
      open_time:first+i*minute,
      open:close-0.05,
      high:close+0.2,
      low:close-0.2,
      close,
      volume:10+i,
      collected_at:first+(i+1)*minute
    };
  });
}

// Four complete M15 buckets from one hour of M1 data.
const source=rows(60);
const result=resampleClosedM1(source,15,start+60*minute);
assert.equal(result.candles.length,4);
assert.equal(result.quality.complete,true);
assert.equal(result.candles[0].open,source[0].open);
assert.equal(result.candles[0].close,source[14].close);
assert.equal(result.candles[0].high,Math.max(...source.slice(0,15).map(x=>x.high)));
assert.equal(result.candles[0].low,Math.min(...source.slice(0,15).map(x=>x.low)));
assert.equal(result.candles[0].volume,source.slice(0,15).reduce((s,x)=>s+x.volume,0));
assert.equal(result.candles[0].source_rows,15);

// An open M1 candle and all future rows are excluded.
const withFuture=[...source,{...source[59],open_time:start+60*minute,close:999999,high:999999}];
const beforeClose=resampleClosedM1(withFuture,15,start+60*minute-1);
assert.equal(beforeClose.candles.length,3);
assert.equal(beforeClose.quality.futureRowsExcluded,2);
assert.deepEqual(beforeClose.candles,source.length?resampleClosedM1(source,15,start+60*minute-1).candles:[]);

// A candle received after the decision time is excluded even if its interval has closed.
const lateReceipt=source.map((x,i)=>i===14?{...x,collected_at:start+60*minute+1}:x);
const late=resampleClosedM1(lateReceipt,15,start+60*minute);
assert.equal(late.candles.length,3);
assert.equal(late.quality.incompleteBuckets.length,1);
assert.equal(late.quality.futureRowsExcluded,1);

// A candle with a pre-close receipt timestamp is not trusted as a final candle.
const earlyReceipt=source.map((x,i)=>i===14?{...x,collected_at:x.open_time+minute-1}:x);
const early=resampleClosedM1(earlyReceipt,15,start+60*minute);
assert.equal(early.candles.length,3);
assert.deepEqual(early.quality.invalidRows,[source[14].open_time]);
assert.equal(early.quality.complete,false);

// A missing minute invalidates the entire containing aggregate candle.
const missing=source.filter((_,i)=>i!==7);
const gap=resampleClosedM1(missing,15,start+60*minute);
assert.equal(gap.candles.length,3);
assert.equal(gap.quality.incompleteBuckets.length,1);
assert.deepEqual(gap.quality.incompleteBuckets[0].missingOpenTimes,[start+7*minute]);
assert.equal(gap.quality.complete,false);

// Duplicate timestamps and invalid OHLC are explicit quality failures.
const duplicate=resampleClosedM1([...source,source[4]],15,start+60*minute);
assert.deepEqual(duplicate.quality.duplicateOpenTimes,[source[4].open_time]);
assert.equal(duplicate.quality.complete,false);
const malformed=source.map((x,i)=>i===20?{...x,high:x.low-1}:x);
const bad=resampleClosedM1(malformed,15,start+60*minute);
assert.deepEqual(bad.quality.invalidRows,[source[20].open_time]);
assert.equal(bad.quality.complete,false);

// 220 H1 candles require 13,200 continuous M1 rows; no partial hour is accepted.
const long=rows(220*60,start);
const h1=resampleClosedM1(long,60,start+220*60*minute);
assert.equal(h1.candles.length,220);
assert.equal(h1.quality.complete,true);
assert.equal(h1.candles.at(-1).open_time,start+219*60*minute);

// Invalid target intervals fail rather than silently rounding.
assert.throws(()=>resampleClosedM1(source,7,start+60*minute),/divisor of 60/);
assert.throws(()=>resampleClosedM1(source,15,NaN),/decisionAt/);

console.log("GOLD M1 resampling tests passed: OHLCV aggregation, closed boundary, future exclusion, gaps, duplicates, invalid rows and H1 history.");
