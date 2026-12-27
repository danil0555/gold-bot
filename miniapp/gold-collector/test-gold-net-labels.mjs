import assert from "node:assert/strict";
import { GOLD_ML_DATASET_SCHEMA } from "./ml-dataset-contract.mjs";
import { buildGoldNetReturnLabel } from "./gold-net-labels.mjs";
import { validateGoldOutcomeLabel } from "./ml-dataset-contract.mjs";

const evaluatedAt=1_900_000_000_000;
const horizonMs=15*60_000;
const entryAt=evaluatedAt+10_000;
const exitAt=entryAt+horizonMs+5_000;
const snapshot={
  schemaVersion:GOLD_ML_DATASET_SCHEMA,
  symbol:"NCCOGOLD2USD-USDT",
  decisionAt:evaluatedAt-evaluatedAt%300_000,
  evaluatedAt,
  featureSchemaVersion:"gold-ml-features-v1",
  featureValues:{m1_momentum:0.2},
  featureAvailableAt:{m1_momentum:evaluatedAt-1_000},
  sourceRefs:[{sourceId:"feature-capture",sourceType:"BINGX_M1_CAPTURE",receivedAt:evaluatedAt-1_000}],
  dataQuality:"COMPLETE",
  costModelVersion:"cost-v1"
};
const entry={
  captureId:"entry-q",capturedAt:entryAt,observedAt:entryAt-1_000,
  bid:100,ask:100.1,bidQty:2000,askQty:2000,availableNotionalUsd:200_000
};
const exit={
  captureId:"exit-q",capturedAt:exitAt,observedAt:exitAt-1_000,
  bid:101,ask:101.1,bidQty:2000,askQty:2000,availableNotionalUsd:202_000
};
const base={
  snapshot,horizonMs,targetNotionalUsd:1_000,
  quotes:[entry,exit],
  contractSpecs:{captureId:"contract-capture",capturedAt:evaluatedAt-60_000,contractSize:1,takerFeeRate:0.0005},
  slippageScenario:{id:"stress-1bps-per-side",slippageBpsPerSide:1,takerFeeRate:0.0005,feeSourceId:"contract-capture",feeSourceType:"PUBLIC_CONTRACT_DEFAULT",feeCapturedAt:evaluatedAt-60_000},
  fundingCoverage:{
    complete:true,coverageStatus:"VERIFIED_COMPLETE",symbol:snapshot.symbol,
    sourceId:"funding-coverage-1",verificationId:"funding-coverage-verification-1",
    requestedStartAt:entryAt-60_000,requestedEndAt:exitAt+60_000,
    startAt:entryAt-1_000,endAt:exitAt+1_000,capturedAt:exitAt+2_000,
    pageCount:1,paginationComplete:true,truncated:false
  },
  fundingEvents:[]
};

const label=buildGoldNetReturnLabel(base);
assert.equal(label.eligibleForTraining,true);
assert.equal(label.executionModel,"TOP_OF_BOOK_MARKOUT_PROXY");
assert.equal(label.target.preferredSide,"LONG");
assert.ok(label.outcome.netLongBps>0);
assert.ok(label.outcome.netShortBps<0);
assert.equal(label.outcome.costsComplete,true);
assert.equal(label.outcome.horizonMs,horizonMs);
assert.equal(label.outcome.decisionAt,snapshot.decisionAt);
assert.equal(label.outcome.evaluatedAt,snapshot.evaluatedAt);

assert.equal(label.outcome.targetExitAt,label.outcome.entryCapturedAt+horizonMs);
assert.equal(label.outcome.exitCapturedAt,label.outcome.windowEndAt);

assert.equal(validateGoldOutcomeLabel(snapshot,label.outcome).eligibleForTraining,true);
assert.ok(label.outcome.sourceRefs.some(x=>x.sourceType==="FUNDING_COVERAGE"));

// Positive funding means longs pay and shorts receive.
const withFunding=buildGoldNetReturnLabel({
  ...base,
  fundingEvents:[{captureId:"funding-1",eventAt:entryAt+5*60_000,rateModel:"TRADFI_SIDE_SPECIFIC",longCostRate:0.0001,shortCostRate:-0.00005,capturedAt:exitAt+1_000}]
});
assert.equal(withFunding.eligibleForTraining,true);
assert.equal(withFunding.outcome.fundingLongBps,1);
assert.equal(withFunding.outcome.fundingShortBps,-0.5);
assert.ok(withFunding.outcome.netLongBps<label.outcome.netLongBps);
assert.ok(withFunding.outcome.netShortBps>label.outcome.netShortBps);

const genericFunding=buildGoldNetReturnLabel({
  ...base,fundingEvents:[{captureId:"generic-funding",eventAt:entryAt+5*60_000,rate:0.0001,capturedAt:exitAt+1_000}]
});
assert.equal(genericFunding.eligibleForTraining,false);
assert.ok(genericFunding.errors.includes("TRADFI_SIDE_SPECIFIC_FUNDING_EVENT_REQUIRED"));

// Missing funding coverage is not silently treated as zero funding.
const noFunding=buildGoldNetReturnLabel({...base,fundingCoverage:{...base.fundingCoverage,complete:false}});
assert.equal(noFunding.eligibleForTraining,false);
assert.ok(noFunding.errors.includes("FUNDING_COVERAGE_UNVERIFIED_OR_INCOMPLETE"));
const unverifiedFunding=buildGoldNetReturnLabel({...base,fundingCoverage:{...base.fundingCoverage,coverageStatus:"UNVERIFIED"}});
assert.equal(unverifiedFunding.eligibleForTraining,false);
assert.ok(unverifiedFunding.errors.includes("FUNDING_COVERAGE_UNVERIFIED_OR_INCOMPLETE"));
const truncatedFunding=buildGoldNetReturnLabel({...base,fundingCoverage:{...base.fundingCoverage,truncated:true}});
assert.equal(truncatedFunding.eligibleForTraining,false);
assert.ok(truncatedFunding.errors.includes("FUNDING_COVERAGE_UNVERIFIED_OR_INCOMPLETE"));
const wrongSymbolFunding=buildGoldNetReturnLabel({...base,fundingCoverage:{...base.fundingCoverage,symbol:"BTC-USDT"}});
assert.equal(wrongSymbolFunding.eligibleForTraining,false);
assert.ok(wrongSymbolFunding.errors.includes("FUNDING_COVERAGE_UNVERIFIED_OR_INCOMPLETE"));

// Missing exit quote, late entry, stale quote and inadequate top-book size all fail closed.
assert.equal(buildGoldNetReturnLabel({...base,quotes:[entry]}).errors[0],"EXIT_QUOTE_MISSING");
assert.equal(buildGoldNetReturnLabel({...base,quotes:[{...entry,capturedAt:evaluatedAt+100_000,observedAt:evaluatedAt+99_000},exit]}).errors[0],"ENTRY_QUOTE_TOO_LATE");
assert.equal(buildGoldNetReturnLabel({...base,quotes:[{...entry,observedAt:entryAt-20_000}]}).errors[0],"ENTRY_QUOTE_MISSING");
assert.equal(buildGoldNetReturnLabel({...base,targetNotionalUsd:1_000_000}).errors[0],"TOP_OF_BOOK_SIZE_BELOW_TARGET_NOTIONAL");

// Historical contract specs must be available as-of the feature evaluation.
assert.equal(buildGoldNetReturnLabel({...base,contractSpecs:{...base.contractSpecs,capturedAt:evaluatedAt-25*60*60_000}}).errors[0],"CONTRACT_SPECS_MISSING_STALE_OR_INVALID");
assert.equal(buildGoldNetReturnLabel({...base,slippageScenario:null}).errors[0],"FEE_OR_SLIPPAGE_SCENARIO_MISSING_OR_INVALID");
assert.equal(buildGoldNetReturnLabel({...base,fundingEvents:[{eventAt:entryAt+1,rate:0.0001,capturedAt:exitAt}]}).errors[0],"FUNDING_EVENT_PROVENANCE_INVALID");

console.log("GOLD net-return label tests passed: executable-side quotes, fees, slippage, funding coverage and provenance.");
