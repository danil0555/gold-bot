import assert from "node:assert/strict";
import {analyzeOpportunityEventClusters,clusterOpportunityEvents} from "./research/analyze-opportunity-event-clusters.mjs";
const base=1_800_000_000_000;
const ev=(minute,side,family)=>({detectedAt:base+minute*60_000,side,family,reason:family+"_REASON",priceClose:100});
const raw=[
 ev(0,"LONG","IMPULSE_EXPANSION"),
 ev(2,"LONG","RANGE_BREAKOUT"),
 ev(7,"LONG","FAILED_BREAKOUT_REVERSAL"),
 ev(3,"SHORT","COUNTERTREND_TRANSITION"),
 ev(20,"LONG","PRE_BREAKOUT_COMPRESSION")
];
const clusters=clusterOpportunityEvents(raw);
assert.equal(raw.length,5);
assert.equal(clusters.length,4);
assert.equal(clusters.reduce((n,c)=>n+c.members.length,0),raw.length);
const multi=clusters.find(c=>c.side==="LONG"&&c.firstDetectedAt===base);
assert.equal(multi.members.length,2);
assert.deepEqual(multi.firstFamilies,["IMPULSE_EXPANSION"]);
assert.equal(multi.families.IMPULSE_EXPANSION,1);
assert.equal(multi.families.RANGE_BREAKOUT,1);
assert.ok(clusters.every(c=>c.members.every(e=>e.side===c.side)));
assert.ok(clusters.some(c=>c.side==="LONG"&&c.members.some(e=>e.family==="FAILED_BREAKOUT_REVERSAL")));
const candles=Array.from({length:80},(_,i)=>({openTime:base+i*60_000,open:100,high:100.02,low:99.98,close:100,volume:100}));
const report=analyzeOpportunityEventClusters({symbol:"GOLD",candlePriceType:"LAST_PRICE",candles});
assert.equal(report.rawEvents,0);
assert.equal(report.clusters,0);
for(const side of ["LONG","SHORT"]){
 assert.equal(report.bySide[side].clusterCoverageMatchesRaw,true);
 assert.equal(report.bySide[side].episodes,0);
}
const rescueRows=Array.from({length:50},(_,i)=>({openTime:base+i*60_000,open:100,high:100.02,low:99.98,close:100,volume:100}));
for(let i=20;i<25;i++){const close=100-(i-19)*0.012;rescueRows[i]={...rescueRows[i],open:close+0.004,high:close+0.008,low:close-0.008,close};}
rescueRows[25]={...rescueRows[25],open:99.946,high:99.968,low:99.944,close:99.967};
rescueRows[26]={...rescueRows[26],open:99.980,high:100.13,low:99.975,close:100.12};
const rescueReport=analyzeOpportunityEventClusters({symbol:"GOLD",candlePriceType:"LAST_PRICE",candles:rescueRows});
assert.equal(rescueReport.bySide.LONG.episodes,1);
assert.ok(rescueReport.bySide.LONG.addonEarly>=1);
assert.ok(rescueReport.bySide.LONG.combinedEarly>=1);
assert.ok(rescueReport.bySide.LONG.clusterCoverageMatchesRaw);
assert.equal(rescueReport.bySide.LONG.remainingTrueMisses,rescueReport.bySide.LONG.baseMissed-rescueReport.bySide.LONG.strictRescues);\nassert.equal(rescueReport.bySide.LONG.baseEarly+rescueReport.bySide.LONG.baseAmbiguous+rescueReport.bySide.LONG.baseLate+rescueReport.bySide.LONG.baseMissed,rescueReport.bySide.LONG.episodes);\nassert.equal(rescueReport.bySide.LONG.combinedEarly+rescueReport.bySide.LONG.combinedAmbiguous+rescueReport.bySide.LONG.combinedLate+rescueReport.bySide.LONG.combinedNoDetection,rescueReport.bySide.LONG.episodes);
console.log("analyze-opportunity-event-clusters: all tests passed");
