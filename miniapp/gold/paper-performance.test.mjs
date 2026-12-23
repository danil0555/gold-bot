import assert from "node:assert/strict";
import {calculateShadowPerformance,DEFAULT_PERFORMANCE_CONFIG} from "./paper-performance.js";

const rows=[
 {id:"a",side:"LONG",status:"RESOLVED",referencePrice:100,outcomePrice:101,outcomeReason:"TP",createdAt:1,resolvedAt:2},
 {id:"b",side:"SHORT",status:"RESOLVED",referencePrice:100,outcomePrice:102,outcomeReason:"SL",createdAt:3,resolvedAt:4},
 {id:"c",side:"NEUTRAL",status:"RESOLVED",referencePrice:100,outcomePrice:101,createdAt:5,resolvedAt:6},
 {id:"d",side:"LONG",status:"PENDING",referencePrice:100,outcomePrice:null,createdAt:7},
 {id:"e",side:"SHORT",status:"UNRESOLVED",outcomeReason:"DATA_GAP",referencePrice:100,outcomePrice:null,createdAt:8},
];
const x=calculateShadowPerformance(rows);
assert.equal(x.ready,true);
assert.equal(x.marginPerTradeUsdt,10);
assert.equal(x.notionalPerTradeUsdt,50);
assert.equal(x.tradeCount,2);
assert.equal(x.wins,1);
assert.equal(x.losses,1);
assert.equal(x.neutralForecasts,1);
assert.equal(x.pendingDirectional,1);
assert.equal(x.dataGaps,1);
assert.equal(x.grossPnlUsdt,-0.5);
assert.ok(Math.abs(x.feesUsdt - 0.006045) < 1e-12);
assert.ok(Math.abs(x.netPnlUsdt - (-0.506045)) < 1e-12);
assert.ok(Math.abs(x.returnPct - (-0.506045)) < 1e-10);
assert.equal(x.trades[0].reason,"TP");
assert.equal(x.assumptions.fundingIncluded,false);
assert.equal(calculateShadowPerformance(rows,{...DEFAULT_PERFORMANCE_CONFIG,depositUsdt:0}).reason,"INVALID_PERFORMANCE_CONFIG");
assert.equal(calculateShadowPerformance(null).ready,false);
console.log("GOLD paper-performance tests passed: directional-only scoring, fees on entry/exit, deposit return, pending/gap exclusion and config validation.");
