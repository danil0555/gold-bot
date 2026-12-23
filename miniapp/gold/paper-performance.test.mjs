import assert from "node:assert/strict";
import {calculateShadowPerformance,buildSinglePositionLedger,DEFAULT_PERFORMANCE_CONFIG} from "./paper-performance.js";
const rows=[
{id:"a",side:"LONG",status:"RESOLVED",referencePrice:100,outcomePrice:101,outcomeReason:"TP",createdAt:1,resolvedAt:2,expiresAt:2},
{id:"b",side:"SHORT",status:"RESOLVED",referencePrice:100,outcomePrice:102,outcomeReason:"SL",createdAt:3,resolvedAt:4,expiresAt:4},
{id:"c",side:"NEUTRAL",status:"RESOLVED",referencePrice:100,outcomePrice:101,createdAt:5,resolvedAt:6,expiresAt:6},
{id:"d",side:"LONG",status:"PENDING",referencePrice:100,createdAt:7,expiresAt:8},
{id:"e",side:"SHORT",status:"UNRESOLVED",outcomeReason:"DATA_GAP",referencePrice:100,createdAt:8,expiresAt:9}];
const x=calculateShadowPerformance(rows);
assert.equal(x.ready,true); assert.equal(x.marginPerTradeUsdt,10); assert.equal(x.notionalPerTradeUsdt,50);
assert.equal(x.tradeCount,2); assert.equal(x.wins,1); assert.equal(x.losses,1); assert.equal(x.neutralForecasts,1);
assert.equal(x.pendingDirectional,1); assert.equal(x.dataGaps,1); assert.equal(x.grossPnlUsdt,-0.5);
assert.ok(Math.abs(x.feesUsdt-0.10075)<1e-12); assert.ok(Math.abs(x.netPnlUsdt-(-0.60075))<1e-12);
assert.ok(Math.abs(x.returnPct-(-0.60075))<1e-10); assert.equal(x.trades[0].reason,"TP");
assert.equal(x.assumptions.fundingIncluded,false); assert.equal(x.assumptions.singleActivePosition,true);

// A 10-minute active LONG suppresses an overlapping opposite 1-minute forecast.
// The next forecast may open exactly when the first horizon ends.
const overlapping=[
{id:"long-10m",side:"LONG",status:"RESOLVED",referencePrice:100,outcomePrice:101,outcomeReason:"TP",createdAt:1000,expiresAt:601000,resolvedAt:601000},
{id:"short-1m",side:"SHORT",status:"RESOLVED",referencePrice:100,outcomePrice:99,outcomeReason:"TP",createdAt:61000,expiresAt:121000,resolvedAt:121000},
{id:"short-after",side:"SHORT",status:"RESOLVED",referencePrice:100,outcomePrice:99,outcomeReason:"TP",createdAt:601000,expiresAt:661000,resolvedAt:661000}
];
const ledger=buildSinglePositionLedger(overlapping);
assert.deepEqual(ledger.selected.map(r=>r.id),["long-10m","short-after"]);
assert.deepEqual(ledger.suppressed,[{id:"short-1m",reason:"ACTIVE_POSITION"}]);
const sequential=calculateShadowPerformance(overlapping);
assert.equal(sequential.tradeCount,2);
assert.equal(sequential.suppressedByActive,1);

// A verified early TP/SL releases the slot at resolvedAt, not at the maximum horizon.
const earlyClose=buildSinglePositionLedger([
{id:"early-tp",side:"LONG",status:"RESOLVED",createdAt:1000,expiresAt:601000,resolvedAt:121000},
{id:"next-at-close",side:"SHORT",status:"RESOLVED",createdAt:121000,expiresAt:181000,resolvedAt:181000,referencePrice:100,outcomePrice:99}
]);
assert.deepEqual(earlyClose.selected.map(r=>r.id),["early-tp","next-at-close"]);

// A pending position reserves the slot; opposite forecasts stay forecasts only.
const pending=buildSinglePositionLedger([
{id:"active",side:"LONG",status:"PENDING",createdAt:10,expiresAt:310},
{id:"opposite",side:"SHORT",status:"RESOLVED",createdAt:20,expiresAt:80,resolvedAt:80,referencePrice:100,outcomePrice:90}
]);
assert.deepEqual(pending.selected.map(r=>r.id),["active"]);
assert.equal(pending.suppressed[0].reason,"ACTIVE_POSITION");

// Data-gap lifecycle releases the slot at its expiry but never scores a trade.
const gap=buildSinglePositionLedger([
{id:"gap",side:"LONG",status:"UNRESOLVED",outcomeReason:"DATA_GAP",createdAt:10,expiresAt:70},
{id:"after-gap",side:"SHORT",status:"RESOLVED",createdAt:70,expiresAt:130,resolvedAt:130,referencePrice:100,outcomePrice:99}
]);
assert.deepEqual(gap.selected.map(r=>r.id),["gap","after-gap"]);
assert.equal(calculateShadowPerformance([
{id:"gap",side:"LONG",status:"UNRESOLVED",outcomeReason:"DATA_GAP",createdAt:10,expiresAt:70},
{id:"after-gap",side:"SHORT",status:"RESOLVED",createdAt:70,expiresAt:130,resolvedAt:130,referencePrice:100,outcomePrice:99}
]).tradeCount,1);

assert.equal(calculateShadowPerformance(rows,{...DEFAULT_PERFORMANCE_CONFIG,depositUsdt:0}).reason,"INVALID_PERFORMANCE_CONFIG");
assert.equal(calculateShadowPerformance(null).ready,false);
console.log("GOLD paper-performance tests passed: single active position, overlapping forecast suppression, sequential reopening, fees and data-gap lifecycle.");
