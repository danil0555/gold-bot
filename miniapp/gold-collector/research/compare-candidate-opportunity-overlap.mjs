// Descriptive overlap audit: strategy candidates vs existing high-recall M1 events.
// This is co-occurrence only, not signal precision, predictive accuracy or PnL.
import { readFile, writeFile } from "node:fs/promises";
const [candidatePath,eventPath,outputPath]=process.argv.slice(2);
if(!candidatePath||!eventPath)throw new Error("USAGE: node compare-candidate-opportunity-overlap.mjs candidate-replay.json GOLD.json [output.json]");
const candidate=JSON.parse(await readFile(candidatePath,"utf8"));
const gold=JSON.parse(await readFile(eventPath,"utf8"));
if(candidate.schemaVersion!=="gold-strategy-candidate-archive-replay-v1"||
   !Array.isArray(candidate.candidateEvents)||gold?.summary?.asset!=="GOLD"||
   !Array.isArray(gold.events))throw new TypeError("UNEXPECTED_OVERLAP_AUDIT_INPUT");
const bySide={LONG:[],SHORT:[]};
for(const event of gold.events){
  if((event.side!=="LONG"&&event.side!=="SHORT")||!Number.isSafeInteger(Number(event.detectedAt)))
    throw new TypeError("INVALID_HIGH_RECALL_EVENT");
  bySide[event.side].push(Number(event.detectedAt));
}
for(const side of ["LONG","SHORT"])bySide[side].sort((a,b)=>a-b);
function countBetween(values,start,end){
  let lo=0,hi=values.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(values[mid]<start)lo=mid+1;else hi=mid;}
  const first=lo;lo=0;hi=values.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(values[mid]<end)lo=mid+1;else hi=mid;}
  return lo-first;
}
const totals={candidateRows:0,exactSameSide:0,nextFiveMinutesSameSide:0,
  nextFiveMinutesOppositeSide:0,previousFiveMinutesSameSide:0,
  bothSidesNextFiveMinutes:0,sameSideOnlyNextFiveMinutes:0,
  oppositeSideOnlyNextFiveMinutes:0,noEventsNextFiveMinutes:0};
const families={};
for(const item of candidate.candidateEvents){
  if(!Number.isSafeInteger(item.decisionAt)||!["LONG","SHORT"].includes(item.side))
    throw new TypeError("INVALID_CANDIDATE_EVENT");
  const other=item.side==="LONG"?"SHORT":"LONG";
  const exact=countBetween(bySide[item.side],item.decisionAt,item.decisionAt+1);
  const same=countBetween(bySide[item.side],item.decisionAt,item.decisionAt+300_000);
  const opposite=countBetween(bySide[other],item.decisionAt,item.decisionAt+300_000);
  const previous=countBetween(bySide[item.side],item.decisionAt-300_000,item.decisionAt);
  totals.candidateRows++;totals.exactSameSide+=exact>0;
  totals.nextFiveMinutesSameSide+=same>0;totals.nextFiveMinutesOppositeSide+=opposite>0;
  totals.previousFiveMinutesSameSide+=previous>0;
  if(same&&opposite)totals.bothSidesNextFiveMinutes++;
  else if(same)totals.sameSideOnlyNextFiveMinutes++;
  else if(opposite)totals.oppositeSideOnlyNextFiveMinutes++;
  else totals.noEventsNextFiveMinutes++;
  const group=families[item.family]??(families[item.family]={n:0,exactSameSide:0,
    nextFiveMinutesSameSide:0,nextFiveMinutesOppositeSide:0,bothSides:0,
    sameSideOnly:0,oppositeSideOnly:0,neither:0});
  group.n++;group.exactSameSide+=exact>0;group.nextFiveMinutesSameSide+=same>0;
  group.nextFiveMinutesOppositeSide+=opposite>0;
  if(same&&opposite)group.bothSides++;
  else if(same)group.sameSideOnly++;
  else if(opposite)group.oppositeSideOnly++;
  else group.neither++;
}
const pct=(n,d)=>d?n/d*100:null;
const output={
  schemaVersion:"gold-candidate-opportunity-overlap-v1",
  source:{candidateReplaySchema:candidate.schemaVersion,candidateModel:candidate.modelVersion,
    highRecallAsset:gold.summary.asset,highRecallEventRows:gold.events.length,
    detectorEventCount:gold.summary.detectorEventCount,contextMissing:gold.summary.contextMissing,
    outcomeMissing:gold.summary.outcomeMissing,
    highRecallLabelType:gold.summary.labelType},
  totals:{...totals,
    exactSameSidePct:pct(totals.exactSameSide,totals.candidateRows),
    nextFiveMinutesSameSidePct:pct(totals.nextFiveMinutesSameSide,totals.candidateRows),
    nextFiveMinutesOppositeSidePct:pct(totals.nextFiveMinutesOppositeSide,totals.candidateRows),
    previousFiveMinutesSameSidePct:pct(totals.previousFiveMinutesSameSide,totals.candidateRows),
    anySideNextFiveMinutes:totals.candidateRows-totals.noEventsNextFiveMinutes,
    anySideNextFiveMinutesPct:pct(totals.candidateRows-totals.noEventsNextFiveMinutes,totals.candidateRows)},
  byFamily:families,
  limitations:[
    "This measures raw event co-occurrence around candidate timestamps; it is not precision, recall, hit rate or predictive accuracy.",
    "The high-recall event stream contains overlapping raw M1 observations, not independent episodes; several events may refer to the same underlying move.",
    "A candidate window may contain both same-side and opposite-side observations; this is not a directional outcome label.",
    "The five-minute windows overlap with the candidate replay's MFE/MAE windows and do not establish chronological first-touch, fills, net returns or profitability.",
    "The independent high-recall detector remains an observation layer and is not gated by strategy candidates."
  ]
};
const json=JSON.stringify(output,null,2)+"\n";
if(outputPath)await writeFile(outputPath,json);
process.stdout.write(json);
