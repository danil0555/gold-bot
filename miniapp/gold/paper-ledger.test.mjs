import assert from "node:assert/strict";
import {createPaperLedger,recordForecast,markNotFilled,markPaperTradeFilled,closePaperTrade,getPaperLedgerStats} from "./paper-ledger.js";
const ledger=createPaperLedger(1000,10);
assert.equal(ledger.positionNotionalUsdt,10);
assert.throws(()=>createPaperLedger(100,101),/no greater than the deposit/);
const defaults=createPaperLedger();
assert.equal(defaults.initialDepositUsdt,100);
assert.equal(defaults.positionNotionalUsdt,10);
const forecast=(id,side,extra={})=>({
  id,side,createdAt:1000,expiresAt:1600,entryMin:side==="LONG"?2000:1990,
  entryMax:side==="LONG"?2010:2000,takeProfit:side==="LONG"?2030:1970,
  stopLoss:side==="LONG"?1980:2020,tradeAllowed:true,modelVersion:"test-v1",...extra
});
const long=recordForecast(ledger,forecast("f1","LONG"));
assert.equal(long.status,"PENDING_ENTRY");
assert.equal(ledger.activeTradeId,"f1");
assert.equal(ledger.trades[0].positionNotionalUsdt,10);
const short=recordForecast(ledger,forecast("f2","SHORT"));
assert.equal(short.status,"OBSERVATION_ONLY");
assert.equal(short.statusReason,"OPPOSITE_FORECAST_WHILE_ACTIVE");
assert.equal(ledger.trades.length,1,"opposite forecast must not open a second virtual trade");
assert.equal(ledger.activeTradeId,"f1");
const blocked=recordForecast(ledger,forecast("f3","SHORT",{tradeAllowed:false,noTradeReason:"STALE_DATA"}));
assert.equal(blocked.status,"NO_TRADE");
assert.equal(ledger.trades.length,1);
markNotFilled(ledger,"f1","PRICE_MOVED_OUTSIDE_ENTRY_ZONE");
assert.equal(ledger.activeTradeId,null);
const next=recordForecast(ledger,forecast("f4","SHORT"));
assert.equal(next.status,"PENDING_ENTRY");
assert.equal(ledger.trades.length,2);
assert.equal(getPaperLedgerStats(ledger).executedTradeCount,0);
assert.equal(getPaperLedgerStats(ledger).balanceUsdt,1000);
markPaperTradeFilled(ledger,"f4",{entryPrice:1995,filledAt:1200});
closePaperTrade(ledger,"f4",{exitPrice:1980,grossPnlUsdt:5,costsUsdt:1,closedAt:1500,reason:"TP"});
assert.equal(ledger.balanceUsdt,1004);
assert.equal(ledger.activeTradeId,null);
assert.equal(getPaperLedgerStats(ledger).executedTradeCount,1);
assert.equal(getPaperLedgerStats(ledger).netPnlUsdt,4);
assert.throws(()=>closePaperTrade(ledger,"f4",{exitPrice:1980,grossPnlUsdt:5,costsUsdt:1,closedAt:1500}),/trade_not_open/);
assert.throws(()=>recordForecast(ledger,forecast("f4","LONG")),/duplicate_forecast_id/);
assert.throws(()=>createPaperLedger(0),/positive finite/);
console.log("GOLD paper-ledger tests passed: single active trade, opposite forecast queue, NO_TRADE, NOT_FILLED and balance isolation.");
