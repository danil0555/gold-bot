import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { parseArgs, decodeFrame, summarize } from "./probe-trade-websocket.mjs";

assert.deepEqual(parseArgs([]), { durationMs: 15000, output: "gold-trade-websocket-probe.json" });
assert.deepEqual(parseArgs(["--duration-ms", "5000", "--output", "sample.json"]), {
  durationMs: 5000, output: "sample.json"
});
assert.throws(() => parseArgs(["--duration-ms", "4999"]), /5000 to 30000/);
assert.throws(() => parseArgs(["--duration-ms", "30001"]), /5000 to 30000/);
assert.throws(() => parseArgs(["--output", "../sample.json"]), /plain file/);
assert.throws(() => parseArgs(["--duration-ms", "5000", "--duration-ms", "6000"]), /duplicate/);

const text = JSON.stringify({ dataType: "NCCOGOLD2USD-USDT@trade", data: [] });
assert.equal(await decodeFrame(text), text);
assert.equal(await decodeFrame(new TextEncoder().encode(text)), text);
assert.equal(await decodeFrame(new Blob([text])), text);
assert.equal(await decodeFrame(gzipSync(Buffer.from(text))), text);

const summary = summarize([
  { id: "12", time: 2000 },
  { id: "11", time: 1000 }
]);
assert.equal(summary.count, 2);
assert.equal(summary.uniqueIds, 2);
assert.equal(summary.minId, "11");
assert.equal(summary.maxId, "12");
assert.equal(summary.idOrder, "nonincreasing");
assert.equal(summary.timeOrder, "nonincreasing");
assert.equal(summary.timeOrderAfterIdSort, "nondecreasing");
assert.equal(summarize([]).count, 0);

console.log("Public trade WebSocket probe tests passed");
