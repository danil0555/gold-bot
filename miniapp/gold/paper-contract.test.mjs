import assert from "node:assert/strict";
import {validatePaperContractMetadata,calculatePaperPositionSizing,calculatePaperFundingCost} from "./paper-contract.js";

const metadata={symbol:"NCCOGOLD2USD-USDT",status:1,contract_size:1,quantity_precision:3,price_precision:2,taker_fee_rate:0.0005,min_quantity:0.001,min_notional_usdt:5};
assert.equal(validatePaperContractMetadata(metadata).ready,true);
assert.equal(validatePaperContractMetadata({...metadata,symbol:"XAUT-USDT"}).reason,"CONTRACT_NOT_VERIFIED");
assert.deepEqual(validatePaperContractMetadata({...metadata,taker_fee_rate:null}),{ready:false,reason:"EXECUTION_METADATA_INCOMPLETE",missing:["taker_fee_rate"]});

const sized=calculatePaperPositionSizing({metadata,price:2000,notionalUsdt:100,leverage:10});
assert.equal(sized.ready,true);
assert.equal(sized.quantity,0.05);
assert.equal(sized.actualNotionalUsdt,100);
assert.equal(sized.estimatedInitialMarginUsdt,10);
assert.equal(sized.estimatedOneWayTakerFeeUsdt,0.05);
assert.equal(calculatePaperPositionSizing({metadata,price:2000,notionalUsdt:4,leverage:10}).reason,"BELOW_MINIMUM_QUANTITY");
assert.equal(calculatePaperPositionSizing({metadata:{...metadata,contract_size:null},price:2000,notionalUsdt:100,leverage:10}).reason,"EXECUTION_METADATA_INCOMPLETE");
assert.equal(calculatePaperPositionSizing({metadata,price:2000,notionalUsdt:100,leverage:0}).reason,"INVALID_SIZING_INPUT");

const long=calculatePaperFundingCost({side:"LONG",notionalUsdt:1000,entryAt:100,exitAt:300,events:[{timestamp:100,rate:0.001},{timestamp:200,rate:0.0005},{timestamp:300,rate:-0.0002},{timestamp:400,rate:0.01}]});
assert.deepEqual(long,{ready:true,costUsdt:0.3,settlements:2,source:"EXPLICIT_SETTLEMENT_EVENTS_ONLY"});
const short=calculatePaperFundingCost({side:"SHORT",notionalUsdt:1000,entryAt:100,exitAt:300,events:[{timestamp:200,rate:0.001}]});
assert.equal(short.costUsdt,-1);
assert.equal(calculatePaperFundingCost({side:"LONG",notionalUsdt:10,entryAt:100,exitAt:200,events:[{timestamp:150,rate:NaN}]}).reason,"INVALID_FUNDING_EVENT");
console.log("GOLD paper-contract tests passed: fail-closed metadata, contract sizing, margin estimate and explicit funding settlements.");
