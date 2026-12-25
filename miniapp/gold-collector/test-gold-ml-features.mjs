import assert from "node:assert/strict";
import { resampleClosedM1 } from "./resample-m1.mjs";
import { buildGoldMlFeatureSnapshot, GOLD_ML_FEATURE_VERSION } from "./gold-ml-features.mjs";
import { validateGoldFeatureSnapshot } from "./ml-dataset-contract.mjs";

const minute=60_000;
const start=1_900_000_800_000;
const decisionAt=start+60*60*minute;
const evaluatedAt=decisionAt+10_000;

function sourceRows(count, first=start) {
  return Array.from({length:count},(_,i)=>{
    const close=2500+i*0.012+Math.sin(i/9)*0.25;
    const open=close-0.01+Math.sin(i/3)*0.015;
    const open_time=first+i*minute;
    return {
      open_time,open,high:Math.max(open,close)+0.18,
      low:Math.min(open,close)-0.18,close,
      volume:100+(i%13)*3,
      collected_at:open_time+minute+500,
      capture_id:"m1-capture-"+i
    };
  });
}
function makeInput(rows) {
  const m1=resampleClosedM1(rows,1,evaluatedAt).candles;
  const m5=resampleClosedM1(rows,5,evaluatedAt).candles;
  const m15=resampleClosedM1(rows,15,evaluatedAt).candles;
  const h1=resampleClosedM1(rows,60,evaluatedAt).candles;
  const quoteCapturedAt=evaluatedAt-2_000;
  return {
    symbol:"NCCOGOLD2USD-USDT",decisionAt,evaluatedAt,costModelVersion:"cost-v1",
    candles:{m1,m5,m15,h1},
    quote:{
      captureId:"quote-capture-1",
      bid:2543.10,ask:2543.30,bidQty:12.5,askQty:9.5,
      observedAt:quoteCapturedAt-500,capturedAt:quoteCapturedAt
    }
  };
}

const input=makeInput(sourceRows(60*60));
const built=buildGoldMlFeatureSnapshot(input);
assert.equal(built.eligible,true);
assert.equal(built.modelVersion,GOLD_ML_FEATURE_VERSION);
assert.equal(built.featureCount,74);
assert.equal(validateGoldFeatureSnapshot(built.snapshot).eligible,true);
assert.ok(built.snapshot.featureValues.m1_rsi14>=0&&built.snapshot.featureValues.m1_rsi14<=100);
assert.ok(built.snapshot.featureValues.quote_spread_bps>0);
assert.ok(built.snapshot.sourceRefs.length>=60*60);
assert.ok(Object.values(built.snapshot.featureAvailableAt).every(x=>x<=evaluatedAt));

// The GOLD model cannot accidentally train on another instrument or an unaligned slot.
const wrongSymbol=makeInput(sourceRows(60*60));
wrongSymbol.symbol="BTC-USDT";
assert.equal(buildGoldMlFeatureSnapshot(wrongSymbol).reason,"SYMBOL_MISMATCH");
const unaligned=makeInput(sourceRows(60*60));
unaligned.decisionAt+=1;
assert.equal(buildGoldMlFeatureSnapshot(unaligned).reason,"DECISION_BOUNDARY_NOT_5M_ALIGNED");

// A forming/future candle cannot change the earlier feature vector.
const withFuture=makeInput([...sourceRows(60*60),{
  ...sourceRows(1,start+60*60*minute)[0],
  open_time:decisionAt,source_available_at:evaluatedAt+1,
  source_capture_ids:["future-capture"],
  source_capture_times:[{captureId:"future-capture",capturedAt:evaluatedAt+1}]
}]);
const futureBuilt=buildGoldMlFeatureSnapshot(withFuture);
assert.equal(futureBuilt.eligible,true);
assert.deepEqual(futureBuilt.snapshot.featureValues,built.snapshot.featureValues);

// A gap in the required recent M1 tail fails closed.
const gappedRows=sourceRows(60*60).filter((_,i)=>i!==60*60-5);
assert.equal(buildGoldMlFeatureSnapshot(makeInput(gappedRows)).eligible,false);

// Stale quote snapshots are not accepted as current execution-cost features.
const stale=makeInput(sourceRows(60*60));
stale.quote.capturedAt=evaluatedAt-16_000;
stale.quote.observedAt=stale.quote.capturedAt-500;
assert.equal(buildGoldMlFeatureSnapshot(stale).reason,"QUOTE_MISSING_STALE_OR_INVALID");

// A capture receipt after evaluation is excluded from resampling and invalidates the H1/M15 tail.
const lateRows=sourceRows(60*60);
lateRows[60*60-1].collected_at=evaluatedAt+1;
assert.equal(buildGoldMlFeatureSnapshot(makeInput(lateRows)).eligible,false);

// A candle cannot claim source availability before its own interval has closed.
const preCloseCapture=makeInput(sourceRows(60*60));
const preCloseRow=preCloseCapture.candles.m1.at(-1);
preCloseRow.source_capture_times[0].capturedAt=preCloseRow.open_time+minute-1;
preCloseRow.source_available_at=preCloseRow.source_capture_times[0].capturedAt;
assert.equal(buildGoldMlFeatureSnapshot(preCloseCapture).eligible,false);

// Resampled M5/M15/H1 candles retain each original M1 source open time.
assert.ok(input.candles.m5.at(-1).source_capture_times.every(x=>Number.isFinite(x.sourceOpenTime)));
const wrongSourceClose=makeInput(sourceRows(60*60));
const wrongSourceRow=wrongSourceClose.candles.m1.at(-1);
wrongSourceRow.source_capture_times[0].sourceOpenTime=wrongSourceRow.open_time+minute;
assert.equal(buildGoldMlFeatureSnapshot(wrongSourceClose).eligible,false);

// Capture IDs and their receipt-time records must describe the same source set.
const mismatchedCapture=makeInput(sourceRows(60*60));
mismatchedCapture.candles.m1.at(-1).source_capture_ids[0]="different-capture";
assert.equal(buildGoldMlFeatureSnapshot(mismatchedCapture).eligible,false);

// A source capture timestamp that conflicts across derived timeframes is rejected.
const conflict=makeInput(sourceRows(60*60));
const last=conflict.candles.m1.at(-1);
last.source_capture_times[0].capturedAt-=1;
last.source_available_at=last.source_capture_times[0].capturedAt;
assert.equal(buildGoldMlFeatureSnapshot(conflict).reason,"CONFLICTING_CAPTURE_RECEIPT_TIMES");

console.log("GOLD ML feature tests passed: point-in-time multi-timeframe features, quote freshness, provenance and look-ahead rejection.");
