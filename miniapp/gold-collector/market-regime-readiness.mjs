// Offline-only readiness audit for H1/M15 regime research.
// Reads an immutable D1 export; never connects to D1, BingX, Worker or order APIs.
import { readFile } from "node:fs/promises";
import { resampleClosedM1 } from "./resample-m1.mjs";
import { classifyGoldMarketRegime } from "./market-regime.mjs";

const SYMBOL = "NCCOGOLD2USD-USDT";
const H1 = 60;
const M15 = 15;

function contiguousTailCount(rows, intervalMinutes) {
  const step = intervalMinutes * 60_000;
  let count = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (i < rows.length - 1 && rows[i + 1].open_time - rows[i].open_time !== step) break;
    count++;
  }
  return count;
}

export function assessGoldRegimeReadiness(bundle) {
  if (!bundle || bundle.format !== "gold-d1-readonly-export-v1" ||
      !bundle.datasets || !Array.isArray(bundle.datasets.candles_m1?.rows) ||
      !bundle.datasets.candles_m1.available) {
    throw new TypeError("A valid GOLD read-only D1 export with M1 candles is required");
  }
  const snapshotAt = Date.parse(bundle.exportedAt);
  if (!Number.isFinite(snapshotAt)) throw new TypeError("Export timestamp is invalid");
  const sourceRows = bundle.datasets.candles_m1.rows.filter(row => row.symbol === SYMBOL);
  const h1 = resampleClosedM1(sourceRows, H1, snapshotAt);
  const m15 = resampleClosedM1(sourceRows, M15, snapshotAt);
  const h1Tail = contiguousTailCount(h1.candles, H1);
  const m15Tail = contiguousTailCount(m15.candles, M15);
  const regime = classifyGoldMarketRegime({
    decisionAt: snapshotAt,
    candlesH1: h1.candles,
    candlesM15: m15.candles
  });
  const requiredM1ForH1 = 220 * H1;
  const requiredM1ForM15 = 120 * M15;
  return {
    schemaVersion: 1,
    symbol: SYMBOL,
    exportedAt: bundle.exportedAt,
    mode: "HISTORICAL_SNAPSHOT_READINESS_ONLY",
    tradingEligible: false,
    sourceM1Rows: sourceRows.length,
    resampled: {
      h1: {
        rows: h1.candles.length,
        contiguousTail: h1Tail,
        requiredContiguousTail: 220,
        minimumM1RowsForTail: requiredM1ForH1,
        quality: h1.quality
      },
      m15: {
        rows: m15.candles.length,
        contiguousTail: m15Tail,
        requiredContiguousTail: 120,
        minimumM1RowsForTail: requiredM1ForM15,
        quality: m15.quality
      }
    },
    regime: {
      label: regime.regime,
      eligibleForResearch: regime.eligible,
      reason: regime.reason,
      modelVersion: regime.modelVersion
    },
    warnings: [
      "Snapshot-time classification is not a historical backtest or a live signal.",
      "M1 receipt timestamps are used as point-in-time availability guards.",
      "Resampling omits incomplete buckets and never interpolates missing candles.",
      "A research-eligible regime label does not establish predictive power or profitability."
    ]
  };
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const bundle = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  process.stdout.write(JSON.stringify(assessGoldRegimeReadiness(bundle), null, 2) + "\\n");
}
