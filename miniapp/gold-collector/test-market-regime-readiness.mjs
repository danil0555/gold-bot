import assert from "node:assert/strict";
import { assessGoldRegimeReadiness } from "./market-regime-readiness.mjs";

const minute=60_000;
const start=1_900_000_800_000; // aligned to H1/M15/M1
function bundleWithMinutes(count) {
  const rows=[];
  const mappings=[];
  const provenance=[];
  for(let i=0;i<count;i++){
    const close=2500+i*0.01;
    const open_time=start+i*minute;
    const capture_id="m1-capture-"+i;
    rows.push({
      symbol:"NCCOGOLD2USD-USDT",interval:"1m",open_time,
      open:close-0.005,high:close+0.2,low:close-0.2,close,
      volume:100+i%7,collected_at:open_time+1000
    });
    mappings.push({capture_id,symbol:"NCCOGOLD2USD-USDT",interval:"1m",open_time});
    provenance.push({
      capture_id,dataset:"candlesM1",source:"bingx_public_rest",
      endpoint:"/openApi/swap/v3/quote/klines",symbol:"NCCOGOLD2USD-USDT",
      price_basis:"LAST_PRICE",captured_at:open_time+minute+500,
      collector_version:"test-1"
    });
  }
  return {
    format:"gold-d1-readonly-export-v1",
    exportedAt:new Date(start+count*minute+60_000).toISOString(),
    datasets:{
      candles_m1:{available:true,rowCount:rows.length,rows},
      candle_capture_rows:{available:true,rowCount:mappings.length,rows:mappings},
      capture_provenance:{available:true,rowCount:provenance.length,rows:provenance}
    }
  };
}

// A fully mapped 220-hour window can produce 220 H1 and 880 M15 bars.
const sufficient=assessGoldRegimeReadiness(bundleWithMinutes(220*60));
assert.equal(sufficient.tradingEligible,false);
assert.equal(sufficient.provenanceVerifiedM1Rows,220*60);
assert.equal(sufficient.unmappedM1RowsExcluded,0);
assert.equal(sufficient.resampled.h1.contiguousTail,220);
assert.equal(sufficient.resampled.m15.contiguousTail,880);
assert.equal(sufficient.regime.eligibleForResearch,true);
assert.equal(sufficient.regime.label,"TREND_UP");

// 30 hours can produce enough M15 bars but not the 220 H1 warm-up.
const insufficient=assessGoldRegimeReadiness(bundleWithMinutes(30*60));
assert.equal(insufficient.resampled.m15.contiguousTail,120);
assert.equal(insufficient.resampled.h1.contiguousTail,30);
assert.equal(insufficient.regime.eligibleForResearch,false);
assert.equal(insufficient.regime.reason,"H1_HISTORY_INCOMPLETE_OR_GAPPED");

// Incomplete M1 buckets are not interpolated into H1 candles.
const broken=bundleWithMinutes(220*60);
broken.datasets.candles_m1.rows=broken.datasets.candles_m1.rows.filter((_,i)=>i!==600);
const gap=assessGoldRegimeReadiness(broken);
assert.equal(gap.resampled.h1.quality.incompleteBuckets.length,1);
assert.equal(gap.invalidCaptureMappings,1);
assert.equal(gap.tradingEligible,false);

// Unmapped candles are excluded even when their collected_at looks plausible.
const unverified=bundleWithMinutes(220*60);
unverified.datasets.candle_capture_rows.rows=[];
unverified.datasets.capture_provenance.rows=[];
const noLineage=assessGoldRegimeReadiness(unverified);
assert.equal(noLineage.provenanceVerifiedM1Rows,0);
assert.equal(noLineage.unmappedM1RowsExcluded,220*60);
assert.equal(noLineage.regime.eligibleForResearch,false);

// Another symbol cannot be mixed into the GOLD instrument history.
const other=bundleWithMinutes(220*60);
other.datasets.candles_m1.rows.push({...other.datasets.candles_m1.rows[0],symbol:"BTC-USDT"});
assert.equal(assessGoldRegimeReadiness(other).sourceM1Rows,220*60);

assert.throws(()=>assessGoldRegimeReadiness({format:"wrong"}),/valid GOLD read-only D1 export/);
console.log("GOLD market regime readiness tests passed: verified capture lineage, H1/M15 warm-up, gaps, unverified-row exclusion and symbol isolation.");
