import assert from "node:assert/strict";
import {parseArgs,validateFundingRecord,reconcileFunding,validateScheduleData,validateContractMetadata,validatePremiumIndex,assessSourceTimestamp,fetchEvidence} from "./capture-funding-schedule.mjs";
const step=60000, now=Math.floor(Date.now()/step)*step-120000, from=now-24*step,to=now-step;
assert.deepEqual(parseArgs(["--from",String(from),"--to",String(to),"--output","evidence.json"]),{from,to,output:"evidence.json",fetch:false});
assert.equal(parseArgs(["--from",String(from),"--to",String(to),"--output","evidence.json","--fetch"]).fetch,true);
assert.throws(()=>parseArgs(["--from",String(from),"--to",String(to),"--output","x","--fetch","--fetch"]),/duplicate/);
assert.throws(()=>parseArgs(["--from",String(from),"--to",String(to),"--output","x","--oops"]),/unknown/);
assert.throws(()=>parseArgs(["--help","--fetch"]),/cannot be combined/);
assert.throws(()=>parseArgs(["--from","1","--to","2","--output","x"]),/minute boundaries/);
const row={symbol:"NCCOGOLD2USD-USDT",fundingTime:from+8*step,fundingRate:"0.0001",markPrice:"3600.5"};
assert.deepEqual(validateFundingRecord(row,from,to),{symbol:row.symbol,funding_time:from+8*step,funding_rate:0.0001,mark_price:3600.5});
assert.throws(()=>validateFundingRecord({...row,fundingRate:null},from,to),/fundingRate/);
assert.throws(()=>validateFundingRecord(({symbol:undefined,...row}),from,to),/symbol missing or unexpected/);
assert.throws(()=>validateFundingRecord({...row,symbol:"OTHER-USDT"},from,to),/symbol missing or unexpected/);
assert.throws(()=>validateFundingRecord({...row,fundingTime:to},from,to),/outside/);
assert.throws(()=>reconcileFunding([row,row],from,to),/duplicate/);
const schedule={symbol:"NCCOGOLD2USD-USDT",contractType:"nonCryptoCommodity",marketStatus:"open",timeZone:"UTC+08:00",updateTime:123,sessions:[
 {startTime:from,endTime:from+10*step,type:"REGULAR"},
 {startTime:from+10*step,endTime:to,type:"NO_TRADING"}
]};
assert.equal(validateScheduleData([schedule]).status,"CONTRACT_RETURNED");
assert.equal(validateScheduleData([]).status,"CONTRACT_NOT_RETURNED");
assert.throws(()=>validateScheduleData([{...schedule,sessions:[...schedule.sessions,{startTime:from+9*step,endTime:to,type:"REGULAR"}]}]),/overlapping/);
assert.throws(()=>validateScheduleData([{...schedule,marketStatus:"unknown"}]),/marketStatus/);
const contract={symbol:row.symbol,contractId:"gold-test",status:1,size:"1",makerFeeRate:0.0002,takerFeeRate:0.0005,tradeMinQuantity:0.001,tradeMinUSDT:2,currency:"USDT",asset:"GOLD",apiStateOpen:"true",apiStateClose:"true"};
const premium={symbol:row.symbol,markPrice:"3600.5",indexPrice:"3600.4",lastFundingRate:"0.0001",nextFundingTime:to+4*step,fundingIntervalHours:4,minFundingRate:"-0.001",maxFundingRate:"0.001",updateTime:now};
assert.equal(validateContractMetadata([contract]).status,1);
assert.equal(validatePremiumIndex(premium).funding_interval_hours,4);
assert.deepEqual(assessSourceTimestamp(now,now,60000),{status:"FRESH",age_ms:0,max_age_ms:60000});
assert.equal(assessSourceTimestamp(now-120001,now,60000).status,"STALE");
assert.equal(assessSourceTimestamp(null,now,60000).status,"UNKNOWN");
assert.equal(assessSourceTimestamp(now+60000,now,60000).status,"CLOCK_SKEW");
assert.throws(()=>validatePremiumIndex({...premium,fundingIntervalHours:3}),/invalid premiumIndex/);
let calls=0, slept=0;
const result=await fetchEvidence({from,to,now:()=>now,sleepImpl:async ms=>{slept+=ms;},fetchImpl:async url=>{
 calls++; const u=new URL(url);
 if(u.pathname.endsWith("/fundingRate")){
  assert.equal(u.searchParams.get("symbol"),row.symbol);
  assert.equal(u.searchParams.get("startTime"),String(from));
  assert.equal(u.searchParams.get("endTime"),String(to-1));
  return new Response(JSON.stringify({code:0,data:[row]}),{status:200});
 }
 if(u.pathname.endsWith("/tradingSchedule"))return new Response(JSON.stringify({code:0,data:[schedule]}),{status:200});
 if(u.pathname.endsWith("/quote/contracts"))return new Response(JSON.stringify({code:0,data:[contract]}),{status:200});
 assert.ok(u.pathname.endsWith("/premiumIndex"));
 return new Response(JSON.stringify({code:0,data:premium}),{status:200});
}});
assert.equal(calls,4); assert.equal(slept,3000);
assert.equal(result.funding.returned,1);
assert.equal(result.tradingSchedule.status,"CONTRACT_RETURNED");
assert.ok(result.limitations.some(x=>x.includes("rolling seven-calendar-day")));
assert.equal(result.schema,"gold-scalper-funding-schedule-evidence-v2");
assert.equal(result.contractMetadata.contract_id,"gold-test");
assert.equal(result.currentFundingMetadata.funding_interval_hours,4);
assert.equal(result.dataQuality.premiumIndex.status,"FRESH");
assert.equal(result.dataQuality.premiumIndex.age_ms,0);
assert.equal(result.dataQuality.tradingSchedule.session_at_capture,"UNKNOWN");
assert.equal(result.dataQuality.tradingSchedule.source_update_semantics,"schedule configuration update timestamp; not a query heartbeat");
assert.equal(result.dataQuality.contractMetadata.source_update_timestamp,"NOT_PROVIDED");
await assert.rejects(()=>fetchEvidence({from,to,now:()=>now,sleepImpl:async()=>{},fetchImpl:async()=>new Response(JSON.stringify({code:100410,msg:"cooldown"}),{status:200})}),/stopped without retry/);
process.stdout.write("Funding and trading-schedule evidence tests passed\\n");
