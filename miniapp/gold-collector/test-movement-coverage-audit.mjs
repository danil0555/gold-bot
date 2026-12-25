import assert from "node:assert/strict";
import { auditMovementCoverage } from "./research/movement-coverage-audit.mjs";

const rows=Array.from({length:60},(_,i)=>({open_time:1_800_000_000_000+i*60_000,open:100,high:100.08,low:99.92,close:100,volume:100}));
// Quiet lead-in followed by a clear upward range expansion.
rows[35]={...rows[35],open:100,high:101.4,low:99.98,close:101.3,volume:250};
const report=auditMovementCoverage(rows,{thresholdBps:10,horizonMinutes:5,mergeMinutes:5});
assert.equal(report.method,"M1_LAST_PRICE_OHLC_FORWARD_EPISODE_COVERAGE_NOT_EXECUTABLE_PNL");
assert.ok(report.long.episodes>0);
assert.ok(report.long.detectedEarly+report.long.detectedLate+report.long.missed===report.long.episodes);
assert.ok(report.episodes.every(e=>["DETECTED_BY_FIRST_CROSSING","DETECTED_AFTER_MOVE","MISSED"].includes(e.classification)));
assert.equal(report.short.episodes,0);
assert.throws(()=>auditMovementCoverage(rows.map((r,i)=>i===40?{...r,open_time:r.open_time+60_000}:r)),/gap_or_duplicate/);
assert.throws(()=>auditMovementCoverage(rows,{thresholdBps:0}),/invalid_threshold/);
console.log("movement-coverage-audit: all tests passed");
