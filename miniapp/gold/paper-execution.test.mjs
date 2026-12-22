import assert from "node:assert/strict";
import {resolvePaperEntryQuote,calculatePaperClose} from "./paper-execution.js";

const fresh={bid:1999,ask:2001,observedAt:1000,maxAgeMs:2000,now:1500};
assert.deepEqual(resolvePaperEntryQuote("LONG",fresh),{
  ready:true,price:2001,executionSide:"ASK",spread:2
});
assert.equal(resolvePaperEntryQuote("SHORT",fresh).price,1999);
assert.equal(resolvePaperEntryQuote("LONG",{...fresh,now:4000}).ready,false);

const long=calculatePaperClose("LONG",2001,{...fresh,bid:2010,ask:2012},{
  quantity:0.1,feeRate:0.0005,slippagePerUnit:0.2
});
assert.equal(long.exitExecutionSide,"BID");
assert.equal(long.grossPnlUsdt,0.9);
assert.equal(long.feesUsdt,0.020055);
assert.equal(long.slippageUsdt,0.04);
assert.ok(Math.abs(long.netPnlUsdt-0.839945)<1e-10);

const short=calculatePaperClose("SHORT",1999,{...fresh,bid:1988,ask:1990},{
  quantity:0.2,feeRate:0.001,slippagePerUnit:0.1
});
assert.equal(short.exitExecutionSide,"ASK");
assert.equal(short.grossPnlUsdt,1.8);
assert.ok(short.netPnlUsdt<short.grossPnlUsdt);
assert.equal(calculatePaperClose("LONG",2000,fresh,{quantity:0,feeRate:0,slippagePerUnit:0}).ready,false);
console.log("GOLD paper-execution tests passed.");
