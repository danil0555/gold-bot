import assert from "node:assert/strict";
import { analyzeReplayDataQuality } from "./replay-data-quality.mjs";
const base=1_800_000_000_000;
const candlesM1=Array.from({length:4},(_,i)=>({open_time:base+i*60_000}));
const candlesM5=Array.from({length:3},(_,i)=>({open_time:base+i*300_000}));
const quotes=[
 {bid:2000,ask:2000.2,observed_at:base+1000,collected_at:base+1200},
 {bid:2000.1,ask:2000.3,observed_at:base+61_000,collected_at:base+61_500},
 {bid:2000.2,ask:2000.5,observed_at:base+121_000,collected_at:base+122_000}
];
const complete={
 symbol:"NCCOGOLD2USD-USDT",replayEnd:base+600_000, candlesM1,candlesM5,quotes,
 contractSpecs:{price_precision:2},
 provenance:Object.fromEntries(["candlesM1","candlesM5","quotes","contractSpecs"].map(dataset=>[dataset,{
 source:"BINGX_PUBLIC",endpoint:"/public/example",symbol:"NCCOGOLD2USD-USDT",captured_at:base,
 collector_version:"test-1",capture_id:"capture-001",price_basis:dataset.startsWith("candles")?"LAST_PRICE":undefined
 }]))
};
let report=analyzeReplayDataQuality(complete);
assert.equal(report.provenance.status,"COMPLETE");
assert.equal(report.candles.m1.missingIntervals,0);
assert.equal(report.candles.m5.missingIntervals,0);
assert.equal(report.quotes.exchangeToReceiptLagMs.max,1000);
assert.equal(report.quotes.spread.count,3);
assert.ok(report.warnings.includes("LAST_PRICE_CANDLES_ARE_NOT_MARK_PRICE_LIQUIDATION_EVIDENCE"));
const gap={...complete,candlesM1:[candlesM1[0],candlesM1[1],candlesM1[3]]};
report=analyzeReplayDataQuality(gap);
assert.equal(report.candles.m1.missingIntervals,1);
assert.ok(report.warnings.includes("M1_HAS_MISSING_INTERVALS"));
const partial={...complete}; delete partial.provenance.quotes;
report=analyzeReplayDataQuality(partial);
assert.equal(report.provenance.status,"PARTIAL");
assert.ok(report.warnings.includes("PROVENANCE_PARTIAL"));
const mixed={...complete,provenance:{...complete.provenance,candlesM5:{...complete.provenance.candlesM5,source:"OTHER"}}};
report=analyzeReplayDataQuality(mixed);
assert.equal(report.provenance.status,"CONFLICT");
assert.ok(report.provenance.conflicts.includes("MIXED_SOURCES"));
const skew={...complete,quotes:[{...quotes[0],collected_at:base}]};
report=analyzeReplayDataQuality(skew);
assert.equal(report.quotes.exchangeToReceiptLagMs.negativeCount,1);
assert.ok(report.warnings.includes("QUOTE_CLOCK_SKEW_OR_TIMESTAMP_ORDERING"));
assert.throws(()=>analyzeReplayDataQuality(null),/fixture object is required/);
console.log("GOLD replay data quality tests passed.");
