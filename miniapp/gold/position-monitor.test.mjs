import assert from "node:assert/strict";
import {calculatePositionRisk,evaluatePositionMonitor} from "./position-monitor.js";

const position={id:"p1",side:"LONG",entryPrice:2000,stopLoss:1990,takeProfit:2020,notionalUsdt:100};
const quote={bid:2005,ask:2005.2,observedAt:100_000};
const normal=evaluatePositionMonitor({position,quote,now:101_000,analysis:{atr:2,closedCandleTime:100_000}});
assert.equal(normal.ready,true);
assert.equal(normal.status,"POSITION_OK");
assert.equal(normal.executablePrice,2005);
assert.ok(normal.pnl.estimatedNetUsdt>0);

const short=evaluatePositionMonitor({position:{...position,side:"SHORT",stopLoss:2010,takeProfit:1980},quote,now:101_000});
assert.equal(short.executablePrice,2005.2,"short exits use ask");

const stale=evaluatePositionMonitor({position,quote:{...quote,observedAt:80_000},now:101_000});
assert.equal(stale.status,"DATA_STALE");
assert.equal(stale.executablePrice,null);
const staleCandles=evaluatePositionMonitor({position,quote,now:101_000,analysis:{dataStale:true}});
assert.equal(staleCandles.status,"DATA_STALE");
assert.equal(staleCandles.executablePrice,quote.bid);

const stop=evaluatePositionMonitor({position,quote:{bid:1989,ask:1989.2,observedAt:100_000},now:101_000});
assert.equal(stop.status,"STOP_LEVEL_TOUCHED");
assert.equal(stop.alert.advisoryOnly,true);

const target=evaluatePositionMonitor({position,quote:{bid:2021,ask:2021.2,observedAt:100_000},now:101_000});
assert.equal(target.status,"TARGET_LEVEL_TOUCHED");

const wide=evaluatePositionMonitor({position,quote:{bid:2000,ask:2003,observedAt:100_000},now:101_000});
assert.equal(wide.status,"EXECUTION_RISK");
assert.equal(wide.alert.code,"SPREAD_TOO_WIDE");

const near=evaluatePositionMonitor({position,quote:{bid:1990.2,ask:1990.4,observedAt:100_000},now:101_000,analysis:{atr:2}});
assert.equal(near.status,"NEAR_STOP");

const first=evaluatePositionMonitor({position,quote,now:101_000,analysis:{closedCandleTime:100_000,structureInvalidated:true}});
assert.equal(first.status,"CAUTION");
assert.equal(first.state.invalidationStreak,1);
const second=evaluatePositionMonitor({position,quote,now:102_000,previousState:first.state,analysis:{closedCandleTime:160_000,structureInvalidated:true}});
assert.equal(second.status,"EXIT_REVIEW");
assert.equal(second.alert.code,"EXIT_REVIEW");
const duplicate=evaluatePositionMonitor({position,quote,now:103_000,previousState:second.state,analysis:{closedCandleTime:160_000,structureInvalidated:true}});
assert.equal(duplicate.state.invalidationStreak,2,"same candle must not count twice");

const opposite=evaluatePositionMonitor({position,quote,now:101_000,analysis:{oppositeSetupQualified:true}});
assert.equal(opposite.status,"OPPOSITE_SETUP_WATCH");
assert.equal(opposite.alert.advisoryOnly,true);

const risk=calculatePositionRisk(position,100);
assert.equal(risk.ready,true);
assert.ok(risk.depositRiskPct>0);
assert.equal(risk.excludesFundingSlippageGapsAndLiquidation,true);
assert.equal(calculatePositionRisk({...position,stopLoss:2010},100).ready,false);

console.log("GOLD position monitor tests passed: executable bid/ask side, stale quote fail-safe, SL/TP touch, spread warning, near-stop, multi-candle invalidation, opposite setup watch and risk estimate.");
