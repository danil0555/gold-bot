// Offline, event-driven comparison of strategy candidates against the frozen incumbent.
// Inputs must carry the output of gold-net-labels.mjs; incomplete cost/provenance
// labels remain unresolved. This reports overlapping fixed-horizon markouts, not PnL.
import { evaluateGoldStrategyCandidates } from "./strategy-candidates.mjs";

const FIVE_MINUTES=300_000;
const INCUMBENT_VERSION="gold-shadow-ema-atr-v1";

function median(values){
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}
function summarize(rows){
  const values=rows.map(x=>x.netMarkoutBps),positive=values.filter(x=>x>0).length;
  return {
    candidateCount:rows.length,
    meanNetMarkoutBps:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,
    medianNetMarkoutBps:median(values),
    positiveMarkoutPct:values.length?positive/values.length*100:null,
    matchedIncumbentCount:rows.filter(x=>Number.isFinite(x.incumbentNetMarkoutBps)).length,
    meanIncumbentMarkoutBps:rows.some(x=>Number.isFinite(x.incumbentNetMarkoutBps))
      ?rows.filter(x=>Number.isFinite(x.incumbentNetMarkoutBps)).reduce((a,x)=>a+x.incumbentNetMarkoutBps,0)/
        rows.filter(x=>Number.isFinite(x.incumbentNetMarkoutBps)).length:null,
    meanDifferenceVsIncumbentBps:rows.some(x=>Number.isFinite(x.differenceVsIncumbentBps))
      ?rows.filter(x=>Number.isFinite(x.differenceVsIncumbentBps)).reduce((a,x)=>a+x.differenceVsIncumbentBps,0)/
        rows.filter(x=>Number.isFinite(x.differenceVsIncumbentBps)).length:null
  };
}

function validNetOutcome(label,decisionAt,horizonMs){
  const outcome=label?.outcome;
  if(label?.eligibleForTraining!==true||label.executionModel!=="TOP_OF_BOOK_MARKOUT_PROXY"||
     outcome?.status!=="RESOLVED"||outcome.costsComplete!==true||outcome.horizonMs!==horizonMs||
     outcome.decisionAt!==decisionAt||!Number.isFinite(outcome.evaluatedAt)||
     outcome.evaluatedAt<decisionAt||outcome.windowStartAt!==outcome.evaluatedAt||
     !Number.isFinite(outcome.windowStartAt)||outcome.windowStartAt<decisionAt||
     !Number.isFinite(outcome.windowEndAt)||outcome.windowEndAt<=outcome.windowStartAt||
     outcome.outcomeSchemaVersion!=="gold-net-outcome-v1"||
     !Number.isFinite(outcome.entryCapturedAt)||outcome.entryCapturedAt<=decisionAt||
     !Number.isFinite(outcome.targetExitAt)||outcome.targetExitAt!==outcome.entryCapturedAt+horizonMs||
     !Number.isFinite(outcome.exitCapturedAt)||outcome.exitCapturedAt<outcome.targetExitAt||
     outcome.windowEndAt!==outcome.exitCapturedAt||
     !Number.isFinite(outcome.netLongBps)||!Number.isFinite(outcome.netShortBps)||
     !Array.isArray(outcome.sourceRefs)||outcome.sourceRefs.length<5){
    return {ok:false,reason:Array.isArray(label?.errors)&&label.errors.length?label.errors.join("|"):"NET_LABEL_INELIGIBLE_OR_INCOMPLETE"};
  }
  return {ok:true,outcome};
}

/**
 * Each decision is evaluated once with the same closed candles and point-in-time
 * regime. netOutcome must be a complete output from buildGoldNetReturnLabel().
 * The incumbent side must be produced by the frozen gold-shadow-ema-atr-v1 model
 * on the same decisionAt. No positions are opened or simulated.
 */
export function replayGoldStrategyCandidates(decisions,options={}){
  if(!Array.isArray(decisions))throw new TypeError("DECISIONS_MUST_BE_AN_ARRAY");
  const horizonMs=Number(options.horizonMs??15*60_000);
  if(!Number.isSafeInteger(horizonMs)||horizonMs<=0)throw new TypeError("INVALID_FIXED_HORIZON");
  const candidateRules=options.candidateRules??{};
  const rows=[],unresolved=[],decisionDiagnostics=[];
  let previous=-Infinity;
  for(const decision of decisions){
    const decisionAt=Number(decision?.decisionAt);
    if(!Number.isSafeInteger(decisionAt)||decisionAt<=previous||decisionAt%FIVE_MINUTES!==0)
      throw new TypeError("DECISION_TIMES_MUST_BE_UNIQUE_CHRONOLOGICAL_5M_BOUNDARIES");
    previous=decisionAt;
    const evaluated=evaluateGoldStrategyCandidates(decision,candidateRules);
    decisionDiagnostics.push({decisionAt,ok:evaluated.ok,reason:evaluated.reason??null,
      regime:evaluated.regime??null,candidateCount:evaluated.candidates?.length??0});
    if(!evaluated.ok)continue;
    const label=validNetOutcome(decision.netOutcome,decisionAt,horizonMs);
    for(const candidate of evaluated.candidates){
      if(!label.ok){
        unresolved.push({decisionAt,candidateId:candidate.id,family:candidate.family,
          side:candidate.side,reason:label.reason});
        continue;
      }
      const netMarkoutBps=candidate.side==="LONG"?label.outcome.netLongBps:label.outcome.netShortBps;
      const incumbent=decision.incumbent;
      const incumbentValid=incumbent?.modelVersion===INCUMBENT_VERSION&&
        incumbent.decisionAt===decisionAt&&["LONG","SHORT"].includes(incumbent.side);
      const incumbentNetMarkoutBps=incumbentValid
        ?(incumbent.side==="LONG"?label.outcome.netLongBps:label.outcome.netShortBps):null;
      rows.push({
        decisionAt,candidateId:candidate.id,family:candidate.family,side:candidate.side,
        netMarkoutBps,
        incumbentSide:incumbentValid?incumbent.side:null,
        incumbentNetMarkoutBps,
        differenceVsIncumbentBps:Number.isFinite(incumbentNetMarkoutBps)
          ?netMarkoutBps-incumbentNetMarkoutBps:null,
        outcomeSchemaVersion:label.outcome.outcomeSchemaVersion??null,
        executionModel:"TOP_OF_BOOK_MARKOUT_PROXY"
      });
    }
  }
  const groups=new Map();
  for(const row of rows){
    const key=row.family+"|"+row.side;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  return {
    modelVersion:"gold-strategy-candidate-replay-v1",
    horizonMs,
    metricType:"OVERLAPPING_FIXED_HORIZON_NET_MARKOUTS_NOT_TRADE_PNL",
    executionEvidence:"TOP_OF_BOOK_MARKOUT_PROXY_NOT_CONFIRMED_FILLS",
    decisions:decisionDiagnostics,
    candidateRows:rows,
    unresolved,
    summary:[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,items])=>{
      const [family,side]=key.split("|");
      return {family,side,...summarize(items)};
    }),
    portfolioPnl:null,
    drawdown:null,
    profitFactor:null
  };
}
