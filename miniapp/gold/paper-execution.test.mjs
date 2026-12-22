import assert from "node:assert/strict";
import {resolvePaperEntryQuote,calculatePaperClose,evaluatePaperExitQuote} from "./paper-execution.js";

const fresh={bid:1999,ask:2001,observedAt:1000,maxAgeMs:2000,maxSpread:5,now:1500};
assert.deepEqual(resolvePaperEntryQuote("LONG",fresh),{
  ready:true,price:2001,executionSide:"ASK",spread:2
});
assert.equal(resolvePaperEntryQuote("SHORT",fresh).price,1999);
assert.equal(resolvePaperEntryQuote("LONG",{...fresh,now:4000}).ready,false);
assert.equal(resolvePaperEntryQuote("LONG",{...fresh,maxSpread:1}).reason,"SPREAD_TOO_WIDE");

const long=calculatePaperClose("LONG",2001,{...fresh,bid:2010,ask:2012},{
  quantity:0.1,feeRate:0.0005,slippagePerUnit:0.2
});
assert.equal(long.exitExecutionSide,"BID");
assert.ok(Math.abs(long.grossPnlUsdt-0.9)<1e-10);
assert.ok(Math.abs(long.feesUsdt-0.20055)<1e-10);
assert.ok(Math.abs(long.slippageUsdt-0.04)<1e-10);
assert.ok(Math.abs(long.netPnlUsdt-0.65945)<1e-10);

const short=calculatePaperClose("SHORT",1999,{...fresh,bid:1988,ask:1990},{
  quantity:0.2,feeRate:0.001,slippagePerUnit:0.1
});
assert.equal(short.exitExecutionSide,"ASK");
assert.ok(Math.abs(short.grossPnlUsdt-1.8)<1e-10);
assert.ok(short.netPnlUsdt<short.grossPnlUsdt);
assert.equal(calculatePaperClose("LONG",2000,fresh,{quantity:0,feeRate:0,slippagePerUnit:0}).ready,false);
console.log("GOLD paper-execution tests passed.");

const active={side:"LONG",filledAt:1200,expiresAt:2000,takeProfit:2020,stopLoss:1980};
assert.equal(evaluatePaperExitQuote(active,{...fresh,bid:1979,ask:1981}).reason,"SL");
assert.equal(evaluatePaperExitQuote(active,{...fresh,bid:2021,ask:2023}).reason,"TP");
assert.equal(evaluatePaperExitQuote(active,{...fresh,bid:2000,ask:2002,now:2000}).reason,"TIME_EXIT");
assert.equal(evaluatePaperExitQuote(active,{...fresh,bid:2000,ask:2002,maxSpread:1}).reason,"SPREAD_TOO_WIDE");
assert.equal(evaluatePaperExitQuote(active,{...fresh,bid:2000,ask:2002,now:1100}).reason,"QUOTE_BEFORE_ENTRY");
