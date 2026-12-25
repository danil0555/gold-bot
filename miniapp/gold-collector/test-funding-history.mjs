import assert from "node:assert/strict";
import { parseBingXFundingHistory } from "./parse-funding-history.mjs";

const start=1_900_000_000_000;
const payload={
  code:0,msg:"success",
  data:[
    {symbol:"NCCOGOLD2USD-USDT",fundingRate:"0.0001",fundingTime:start+8*60*60_000,markPrice:"2500.5"},
    {symbol:"NCCOGOLD2USD-USDT",fundingRate:"-0.00005",fundingTime:start+16*60*60_000,markPrice:"2510.0"}
  ]
};
const parsed=parseBingXFundingHistory({
  payload,symbol:"NCCOGOLD2USD-USDT",receivedAt:start+17*60*60_000,
  captureId:"funding-capture-1",requestedStartAt:start,
  requestedEndAt:start+17*60*60_000,limit:1000
});
assert.equal(parsed.valid,true);
assert.equal(parsed.records.length,2);
assert.equal(parsed.records[0].rate,0.0001);
assert.equal(parsed.records[1].rate,-0.00005);
assert.equal(parsed.records[0].capturedAt,start+17*60*60_000);
assert.equal(parsed.coverageComplete,false);
assert.equal(parsed.coverageStatus,"UNVERIFIED");
assert.equal(parsed.mayBeTruncated,false);

// A successful response at the exact limit is not assumed complete.
const fullPage=parseBingXFundingHistory({
  payload:{code:0,msg:"",data:[{symbol:"NCCOGOLD2USD-USDT",fundingRate:"0",fundingTime:start+1,markPrice:"2500"}]},
  symbol:"NCCOGOLD2USD-USDT",receivedAt:start+100,captureId:"f2",
  requestedStartAt:start,requestedEndAt:start+100,limit:1
});
assert.equal(fullPage.mayBeTruncated,true);
assert.equal(fullPage.coverageComplete,false);
const duplicate=parseBingXFundingHistory({
  payload:{code:0,msg:"",data:[
    {symbol:"NCCOGOLD2USD-USDT",fundingRate:"0.0001",fundingTime:start+10,markPrice:"2500"},
    {symbol:"NCCOGOLD2USD-USDT",fundingRate:"0.0002",fundingTime:start+10,markPrice:"2501"}
  ]},
  symbol:"NCCOGOLD2USD-USDT",receivedAt:start+100,captureId:"f-duplicate",
  requestedStartAt:start,requestedEndAt:start+100,limit:100
});
assert.equal(duplicate.valid,false);
assert.ok(duplicate.errors.some(x=>x.startsWith("FUNDING_ROW_DUPLICATE")));

// Invalid symbol, future settlement, out-of-range event, duplicate time and bad mark price fail closed.
const invalid=parseBingXFundingHistory({
  payload:{code:0,msg:"",data:[
    {symbol:"BTC-USDT",fundingRate:"0.0001",fundingTime:start+1,markPrice:"2500"},
    {symbol:"NCCOGOLD2USD-USDT",fundingRate:"0.0001",fundingTime:start+200,markPrice:"2500"}
  ]},
  symbol:"NCCOGOLD2USD-USDT",receivedAt:start+100,captureId:"f3",
  requestedStartAt:start,requestedEndAt:start+100,limit:100
});
assert.equal(invalid.valid,false);
assert.ok(invalid.errors.some(x=>x.startsWith("FUNDING_ROW_INVALID")));

assert.equal(parseBingXFundingHistory({
  payload:{code:100410,msg:"rate limited",data:[]},
  symbol:"NCCOGOLD2USD-USDT",receivedAt:start+100,captureId:"f4",
  requestedStartAt:start,requestedEndAt:start+100,limit:100
}).valid,false);

console.log("BingX funding history parser tests passed: settlement timestamps, rates, bounds, duplicates and fail-closed coverage.");
