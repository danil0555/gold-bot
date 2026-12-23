import assert from "node:assert/strict";
import {createPaperLedger,recordForecast,markPaperTradeFilled} from "./paper-ledger.js";
import {PAPER_STORAGE_KEY,savePaperLedger,loadPaperLedger,clearPaperLedger} from "./paper-storage.js";
const values=new Map();
const storage={
 getItem(key){return values.has(key)?values.get(key):null;},
 setItem(key,value){values.set(key,value);},
 removeItem(key){values.delete(key);}
};
const ledger=createPaperLedger(250);
recordForecast(ledger,{id:"paper-1",side:"LONG",createdAt:1000,expiresAt:2000,entryMin:2000,entryMax:2010,takeProfit:2030,stopLoss:1980,tradeAllowed:true});
markPaperTradeFilled(ledger,"paper-1",{entryPrice:2005,filledAt:1200});
const saved=savePaperLedger(storage,ledger,1500);
assert.equal(saved.ok,true);
assert.equal(saved.scope,"THIS_BROWSER_DEVICE_ONLY");
const loaded=loadPaperLedger(storage);
assert.equal(loaded.ok,true);
assert.equal(loaded.found,true);
assert.equal(loaded.ledger.activeTradeId,"paper-1");
assert.equal(loaded.ledger.trades[0].status,"OPEN");
assert.equal(loaded.ledger.balanceUsdt,250,"saving an open trade must not change balance");
assert.equal(loadPaperLedger({getItem(){return "{";}}).reason,"LOCAL_STORAGE_READ_FAILED");
storage.setItem(PAPER_STORAGE_KEY,JSON.stringify({version:999,savedAt:1500,ledger}));
assert.equal(loadPaperLedger(storage).reason,"INVALID_OR_UNSUPPORTED_SAVED_LEDGER");
const invalid={...ledger,activeTradeId:null};
assert.equal(savePaperLedger(storage,invalid).reason,"INVALID_STORAGE_OR_LEDGER");
assert.equal(clearPaperLedger(storage).ok,true);
assert.equal(loadPaperLedger(storage).found,false);
const brokenStorage={setItem(){throw new Error("quota");},getItem(){throw new Error("denied");},removeItem(){throw new Error("denied");}};
assert.equal(savePaperLedger(brokenStorage,ledger).reason,"LOCAL_STORAGE_UNAVAILABLE");
assert.equal(loadPaperLedger(brokenStorage).reason,"LOCAL_STORAGE_READ_FAILED");
assert.equal(clearPaperLedger(brokenStorage).reason,"LOCAL_STORAGE_UNAVAILABLE");
console.log("GOLD paper-storage tests passed: round-trip, active-trade invariant, corruption, versioning and storage failures.");
