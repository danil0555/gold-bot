// Offline-only readiness audit for H1/M15 regime research.
// Uses only candle rows with an explicit capture-to-row provenance mapping.
// Never connects to D1, BingX, Worker or order APIs.
import { resampleClosedM1 } from "./resample-m1.mjs";
import { classifyGoldMarketRegime } from "./market-regime.mjs";

const SYMBOL = "NCCOGOLD2USD-USDT";
const H1 = 60;
const M15 = 15;
const finite = value => typeof value === "number" && Number.isFinite(value);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;

function contiguousTailCount(rows, intervalMinutes) {
  const step = intervalMinutes * 60_000;
  let count = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (i < rows.length - 1 && rows[i + 1].open_time - rows[i].open_time !== step) break;
    count++;
  }
  return count;
}

function verifiedM1Rows(bundle, snapshotAt) {
  const baseRows = bundle.datasets.candles_m1.rows.filter(row => row.symbol === SYMBOL && row.interval === "1m");
  const baseByOpenTime = new Map(baseRows.map(row => [Number(row.open_time), row]));
  const captures = new Map((bundle.datasets.capture_provenance?.rows ?? [])
    .filter(row => row.dataset === "candlesM1" && row.symbol === SYMBOL)
    .map(row => [row.capture_id, row]));
  const mappings = bundle.datasets.candle_capture_rows?.rows ?? [];
  const firstVerifiedByTime = new Map();
  let invalidMappings = 0;
  for (const mapping of mappings) {
    if (mapping.symbol !== SYMBOL || mapping.interval !== "1m") continue;
    const capture = captures.get(mapping.capture_id);
    const candle = baseByOpenTime.get(Number(mapping.open_time));
    const capturedAt = Number(capture?.captured_at);
    const validCapture = capture && nonBlank(capture.source) && nonBlank(capture.endpoint) &&
      nonBlank(capture.collector_version) && capture.price_basis === "LAST_PRICE" &&
      finite(capturedAt) && capturedAt >= Number(mapping.open_time) + 60_000 &&
      capturedAt <= snapshotAt;
    if (!candle || !validCapture) {
      invalidMappings++;
      continue;
    }
    const openTime = Number(mapping.open_time);
    const existing = firstVerifiedByTime.get(openTime);
    if (!existing || capturedAt < existing.collected_at) {
      firstVerifiedByTime.set(openTime, {
        ...candle,
        open_time: openTime,
        collected_at: capturedAt,
        capture_id: mapping.capture_id
      });
    }
  }
  const rows = [...firstVerifiedByTime.values()].sort((a,b)=>a.open_time-b.open_time);
  return {
    rows,
    baseRows: baseRows.length,
    unmappedRowsExcluded: Math.max(0, baseRows.length - rows.length),
    invalidMappings,
    uniqueVerifiedRows: rows.length
  };
}

export function assessGoldRegimeReadiness(bundle) {
  if (!bundle || bundle.format !== "gold-d1-readonly-export-v1" ||
      !bundle.datasets || !Array.isArray(bundle.datasets.candles_m1?.rows) ||
      bundle.datasets.candles_m1.available !== true) {
    throw new TypeError("A valid GOLD read-only D1 export with M1 candles is required");
  }
  const snapshotAt = Date.parse(bundle.exportedAt);
  if (!Number.isFinite(snapshotAt)) throw new TypeError("Export timestamp is invalid");
  const verified = verifiedM1Rows(bundle, snapshotAt);
  const h1 = resampleClosedM1(verified.rows, H1, snapshotAt);
  const m15 = resampleClosedM1(verified.rows, M15, snapshotAt);
  const h1Tail = contiguousTailCount(h1.candles, H1);
  const m15Tail = contiguousTailCount(m15.candles, M15);
  const regime = classifyGoldMarketRegime({
    decisionAt: snapshotAt,
    candlesH1: h1.candles,
    candlesM15: m15.candles
  });
  return {
    schemaVersion: 1,
    symbol: SYMBOL,
    exportedAt: bundle.exportedAt,
    mode: "HISTORICAL_SNAPSHOT_READINESS_ONLY",
    tradingEligible: false,
    sourceM1Rows: verified.baseRows,
    provenanceVerifiedM1Rows: verified.uniqueVerifiedRows,
    unmappedM1RowsExcluded: verified.unmappedRowsExcluded,
    invalidCaptureMappings: verified.invalidMappings,
    resampled: {
      h1: {
        rows: h1.candles.length,
        contiguousTail: h1Tail,
        requiredContiguousTail: 220,
        minimumContinuousM1Rows: 13_200,
        quality: h1.quality
      },
      m15: {
        rows: m15.candles.length,
        contiguousTail: m15Tail,
        requiredContiguousTail: 120,
        minimumContinuousM1Rows: 1_800,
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
      "Only rows mapped to a capture with a post-close receipt timestamp are eligible.",
      "Unmapped candle rows are excluded even when their collected_at field exists.",
      "Aggregated candles preserve the source capture IDs and latest source availability time.",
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
