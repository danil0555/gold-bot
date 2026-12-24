#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { buildChronologicalHoldoutReport } from "./src/holdout-report.js";

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}
const inputPath = arg("--input");
const holdoutStart = arg("--holdout-start");
const outputPath = arg("--output");
if (!inputPath || !holdoutStart || !outputPath) {
  process.stderr.write("Usage: node run-historical-holdout.mjs --input dataset.json --holdout-start 2026-12-01T00:00:00Z --output report.json\n");
  process.exitCode = 2;
} else {
  try {
    const inputBytes = await readFile(inputPath);
    const dataset = JSON.parse(inputBytes.toString("utf8"));
    const report = buildChronologicalHoldoutReport(dataset, holdoutStart);
    const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
    const [runnerBytes, reportBuilderBytes, replayBytes] = await Promise.all([
      readFile(new URL("./run-historical-holdout.mjs", import.meta.url)),
      readFile(new URL("./src/holdout-report.js", import.meta.url)),
      readFile(new URL("./src/historical-replay.js", import.meta.url))
    ]);
    report.provenance = {
      inputSha256: sha256(inputBytes),
      inputBytes: inputBytes.length,
      implementationSha256: {
        runner: sha256(runnerBytes),
        holdoutReport: sha256(reportBuilderBytes),
        historicalReplay: sha256(replayBytes)
      }
    };
    await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
    process.stdout.write(JSON.stringify({
      output: outputPath,
      split: report.split,
      development: report.development.performance,
      holdout: report.holdout.performance
    }, null, 2) + "\n");
  } catch (error) {
    process.stderr.write("Historical holdout failed closed: " + (error?.message || String(error)) + "\n");
    process.exitCode = 1;
  }
}
