import assert from "node:assert/strict";
import { runScheduledCycle } from "./src/index.js";

const order = [];
const db = {
  prepare(sql) {
    order.push("prepare");
    assert.match(sql, /INSERT INTO collection_runs/);
    return {
      bind(...values) {
        order.push("bind");
        assert.equal(values[3], "error");
        return { async run() { order.push("error_logged"); } };
      }
    };
  }
};

await runScheduledCycle(
  { GOLD_RESEARCH_DB: db },
  1234,
  async () => { order.push("collect"); throw new Error("bingx_unavailable"); },
  async (database) => { assert.equal(database, db); order.push("paper_cycle"); }
);
assert.deepEqual(order, ["collect", "prepare", "bind", "error_logged", "paper_cycle"],
  "paper lifecycle must run after a failed collection attempt is recorded");

const noDatabase = [];
await runScheduledCycle(
  {},
  1234,
  async () => { noDatabase.push("collect"); throw new Error("d1_binding_missing"); },
  async () => { noDatabase.push("paper_cycle"); }
);
assert.deepEqual(noDatabase, ["collect"], "paper cycle must not run without the research D1 binding");

console.log("GOLD scheduled-cycle failure recovery tests passed.");
