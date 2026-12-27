// Offline-only quote-markout labels for GOLD ML research.
// Labels use captured Bid/Ask, explicit fee/slippage scenarios and complete funding coverage.
// They are execution proxies, not proof of fills. No live exchange or order APIs.
import { validateGoldOutcomeLabel } from "./ml-dataset-contract.mjs";

const finite = value => typeof value === "number" && Number.isFinite(value);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;
const BPS = 10_000;

function validQuote(q,maxQuoteAgeMs) {
  return q && nonBlank(q.captureId) &&
    [q.bid,q.ask,q.bidQty,q.askQty,q.availableNotionalUsd,q.observedAt,q.capturedAt].every(finite) &&
    q.bid>0 && q.ask>=q.bid && q.bidQty>0 && q.askQty>0 && q.availableNotionalUsd>0 &&
    q.capturedAt>=q.observedAt && q.capturedAt-q.observedAt<=maxQuoteAgeMs;
}
function reject(...errors) {
  return {eligibleForTraining:false,errors};
}

/**
 * Build a fixed-horizon net-return label using first captured quotes after evaluation.
 * Positive funding rate means LONG pays and SHORT receives at settlement.
 * availableNotionalUsd must be computed by a symbol-aware adapter from documented quantity units.
 */
export function buildGoldNetReturnLabel(input) {
  const snapshot=input?.snapshot;
  if(!snapshot||!finite(snapshot.evaluatedAt)||!finite(snapshot.decisionAt))
    return reject("FEATURE_SNAPSHOT_MISSING_OR_INVALID");
  const horizonMs=Number(input.horizonMs);
  if(!Number.isInteger(horizonMs)||horizonMs<=0)return reject("INVALID_HORIZON");
  const targetNotionalUsd=Number(input.targetNotionalUsd);
  if(!finite(targetNotionalUsd)||targetNotionalUsd<=0)return reject("INVALID_TARGET_NOTIONAL");

  const specs=input.contractSpecs;
  if(!specs||!nonBlank(specs.captureId)||!finite(specs.capturedAt)||
     specs.capturedAt>snapshot.evaluatedAt||snapshot.evaluatedAt-specs.capturedAt>24*60*60_000)
    return reject("CONTRACT_SPECS_MISSING_STALE_OR_INVALID");

  const scenario=input.slippageScenario;
  if(!scenario||!nonBlank(scenario.id)||!finite(scenario.slippageBpsPerSide)||scenario.slippageBpsPerSide<0||
     !finite(scenario.takerFeeRate)||scenario.takerFeeRate<0||!nonBlank(scenario.feeSourceId)||
     !nonBlank(scenario.feeSourceType)||!finite(scenario.feeCapturedAt)||scenario.feeCapturedAt>snapshot.evaluatedAt)
    return reject("FEE_OR_SLIPPAGE_SCENARIO_MISSING_OR_INVALID");

  const maxQuoteAgeMs=Number.isInteger(input.maxQuoteAgeMs)?input.maxQuoteAgeMs:15_000;
  const maxEntryDelayMs=Number.isInteger(input.maxEntryDelayMs)?input.maxEntryDelayMs:90_000;
  const maxExitDelayMs=Number.isInteger(input.maxExitDelayMs)?input.maxExitDelayMs:90_000;
  if(maxQuoteAgeMs<=0||maxEntryDelayMs<=0||maxExitDelayMs<=0)return reject("INVALID_QUOTE_TIMING_LIMITS");

  const quotes=(Array.isArray(input.quotes)?input.quotes:[])
    .filter(q=>validQuote(q,maxQuoteAgeMs))
    .sort((a,b)=>a.capturedAt-b.capturedAt);
  const entry=quotes.find(q=>q.capturedAt>snapshot.evaluatedAt);
  if(!entry)return reject("ENTRY_QUOTE_MISSING");
  if(entry.capturedAt-snapshot.evaluatedAt>maxEntryDelayMs)return reject("ENTRY_QUOTE_TOO_LATE");
  const targetExitAt=entry.capturedAt+horizonMs;
  const exit=quotes.find(q=>q.capturedAt>=targetExitAt);
  if(!exit)return reject("EXIT_QUOTE_MISSING");
  if(exit.capturedAt-targetExitAt>maxExitDelayMs)return reject("EXIT_QUOTE_TOO_LATE");

  if(entry.availableNotionalUsd<targetNotionalUsd||exit.availableNotionalUsd<targetNotionalUsd)
    return reject("TOP_OF_BOOK_SIZE_BELOW_TARGET_NOTIONAL");

  const funding=input.fundingCoverage;
  if(!funding||funding.complete!==true||funding.coverageStatus!=="VERIFIED_COMPLETE"||
     funding.symbol!==snapshot.symbol||!nonBlank(funding.sourceId)||
     !nonBlank(funding.verificationId)||!finite(funding.startAt)||!finite(funding.endAt)||
     !finite(funding.requestedStartAt)||!finite(funding.requestedEndAt)||
     !finite(funding.capturedAt)||!Number.isInteger(funding.pageCount)||funding.pageCount<1||
     funding.paginationComplete!==true||funding.truncated!==false||
     funding.startAt>entry.capturedAt||funding.endAt<exit.capturedAt||
     funding.requestedStartAt>entry.capturedAt||funding.requestedEndAt<exit.capturedAt||
     funding.capturedAt<exit.capturedAt||!Array.isArray(input.fundingEvents))
    return reject("FUNDING_COVERAGE_UNVERIFIED_OR_INCOMPLETE");

  const fundingEvents=input.fundingEvents.filter(event=>
    finite(event?.eventAt)&&event.eventAt>=entry.capturedAt&&event.eventAt<=exit.capturedAt);
  for(const event of fundingEvents){
    if(!nonBlank(event.captureId)||!finite(event.capturedAt)||event.capturedAt<event.eventAt)
      return reject("FUNDING_EVENT_PROVENANCE_INVALID");
    if(event.rateModel!=="TRADFI_SIDE_SPECIFIC"||
       !finite(event.longCostRate)||!finite(event.shortCostRate))
      return reject("TRADFI_SIDE_SPECIFIC_FUNDING_EVENT_REQUIRED");
  }

  const slip=scenario.slippageBpsPerSide/BPS;
  const entryLong=entry.ask*(1+slip);
  const exitLong=exit.bid*(1-slip);
  const entryShort=entry.bid*(1-slip);
  const exitShort=exit.ask*(1+slip);
  const grossLongBps=(exitLong/entryLong-1)*BPS;
  const grossShortBps=(1-exitShort/entryShort)*BPS;
  const feeLongBps=scenario.takerFeeRate*BPS*(1+exitLong/entryLong);
  const feeShortBps=scenario.takerFeeRate*BPS*(1+exitShort/entryShort);
  // TradFi funding can be asymmetric: positive signed cost rates are paid by that side,
  // negative rates are credits. Never infer SHORT as the inverse of LONG for GOLD.
  const fundingLongBps=fundingEvents.reduce((sum,event)=>sum+event.longCostRate*BPS,0);
  const fundingShortBps=fundingEvents.reduce((sum,event)=>sum+event.shortCostRate*BPS,0);
  const netLongBps=grossLongBps-feeLongBps-fundingLongBps;
  const netShortBps=grossShortBps-feeShortBps-fundingShortBps;

  const sourceRefs=[
    {sourceId:entry.captureId,sourceType:"QUOTE_ENTRY",receivedAt:entry.capturedAt},
    {sourceId:exit.captureId,sourceType:"QUOTE_EXIT",receivedAt:exit.capturedAt},
    {sourceId:specs.captureId,sourceType:"CONTRACT_SPECS",receivedAt:specs.capturedAt},
    {sourceId:scenario.feeSourceId,sourceType:"FEE_SCHEDULE",receivedAt:scenario.feeCapturedAt},
    {sourceId:funding.sourceId,sourceType:"FUNDING_COVERAGE",receivedAt:funding.capturedAt},
    ...fundingEvents.map(event=>({sourceId:event.captureId,sourceType:"FUNDING_EVENT",receivedAt:event.capturedAt}))
  ];
  const outcome={
    status:"RESOLVED",
    decisionAt:snapshot.decisionAt,
    evaluatedAt:snapshot.evaluatedAt,
    windowStartAt:snapshot.evaluatedAt,
    windowEndAt:exit.capturedAt,
    targetExitAt,
    horizonMs,
    netLongBps,netShortBps,
    grossLongBps,grossShortBps,
    feeLongBps,feeShortBps,
    fundingLongBps,fundingShortBps,
    slippageBpsPerSide:scenario.slippageBpsPerSide,
    takerFeeRate:scenario.takerFeeRate,
    feeSourceType:scenario.feeSourceType,
    entryCapturedAt:entry.capturedAt,
    exitCapturedAt:exit.capturedAt,
    entryQuoteCaptureId:entry.captureId,
    exitQuoteCaptureId:exit.captureId,
    costsComplete:true,
    executionScenarioId:scenario.id,
    outcomeSchemaVersion:"gold-net-outcome-v1",
    sourceRefs
  };
  const validation=validateGoldOutcomeLabel(snapshot,outcome);
  if(!validation.eligibleForTraining)return {eligibleForTraining:false,errors:validation.errors};
  return {
    eligibleForTraining:true,
    errors:[],
    target:validation.target,
    outcome,
    executionModel:"TOP_OF_BOOK_MARKOUT_PROXY",
    warnings:[
      "This is a captured-quote markout proxy, not a confirmed exchange fill.",
      "Top-of-book notional must be supplied by a symbol-aware adapter; raw bid/ask quantity is not blindly multiplied by contract size.",
      "Fee rate is an explicit as-of scenario input and may differ from a user's account-specific commission schedule.",
      "Queue position and market impact are not reconstructed."
    ]
  };
}
