import assert from "node:assert/strict";
import {
  GOLD_ML_DATASET_SCHEMA,
  validateGoldFeatureSnapshot,
  validateGoldOutcomeLabel
} from "./ml-dataset-contract.mjs";

const evaluatedAt = 1_900_000_000_000;
const snapshot = {
  schemaVersion: GOLD_ML_DATASET_SCHEMA,
  symbol: "BTC-USDT",
  decisionAt: evaluatedAt - 30_000,
  evaluatedAt,
  featureSchemaVersion: "gold-features-v1",
  featureValues: { m1MomentumAtr: 0.42, m5RelativeVolume: 1.18, h1TrendSlope: 0.13 },
  featureAvailableAt: {
    m1MomentumAtr: evaluatedAt - 1_000,
    m5RelativeVolume: evaluatedAt - 10_000,
    h1TrendSlope: evaluatedAt - 20_000
  },
  sourceRefs: [
    { sourceId: "capture-m1-001", sourceType: "M1_CANDLES", receivedAt: evaluatedAt - 1_000 },
    { sourceId: "capture-m5-001", sourceType: "M5_CANDLES", receivedAt: evaluatedAt - 10_000 }
  ],
  dataQuality: "COMPLETE",
  costModelVersion: "bingx-cost-scenario-v1"
};
const outcome = {
  status: "RESOLVED",
  windowStartAt: evaluatedAt,
  windowEndAt: evaluatedAt + 15 * 60_000,
  netLongBps: 18,
  netShortBps: -7,
  costsComplete: true,
  executionScenarioId: "conservative-1.5x-slippage",
  outcomeSchemaVersion: "gold-outcomes-v1",
  sourceRefs: [
    { sourceId: "entry-quote", sourceType: "QUOTE_ENTRY", receivedAt: evaluatedAt + 1_000 },
    { sourceId: "exit-quote", sourceType: "QUOTE_EXIT", receivedAt: evaluatedAt + 901_000 },
    { sourceId: "contract-snapshot", sourceType: "CONTRACT_SPECS", receivedAt: evaluatedAt - 60_000 },
    { sourceId: "fee-schedule", sourceType: "FEE_SCHEDULE", receivedAt: evaluatedAt - 60_000 },
    { sourceId: "funding-coverage", sourceType: "FUNDING_COVERAGE", receivedAt: evaluatedAt + 901_000 }
  ]
};

assert.equal(validateGoldFeatureSnapshot(snapshot).eligible, true);
const valid = validateGoldOutcomeLabel(snapshot, outcome);
assert.equal(valid.eligibleForTraining, true);
assert.equal(valid.target.preferredSide, "LONG");
assert.equal(valid.target.netLongBps, 18);

// A feature that became available after model evaluation is leakage.
const leaked = structuredClone(snapshot);
leaked.featureAvailableAt.m1MomentumAtr = evaluatedAt + 1;
assert.equal(validateGoldFeatureSnapshot(leaked).eligible, false);
assert.ok(validateGoldFeatureSnapshot(leaked).errors.includes(
  "FEATURE_LOOKAHEAD_OR_TIMESTAMP_MISSING:m1MomentumAtr"
));

// Future labels are allowed, but a label window may never start before evaluation.
const preDecisionLabel = { ...outcome, windowStartAt: evaluatedAt - 1 };
assert.equal(validateGoldOutcomeLabel(snapshot, preDecisionLabel).eligibleForTraining, false);

// Ambiguous outcomes remain in the research ledger but are not training labels.
const ambiguous = { ...outcome, status: "AMBIGUOUS" };
assert.equal(validateGoldOutcomeLabel(snapshot, ambiguous).eligibleForTraining, false);

// Missing costs/provenance fail closed; no assumed-zero fee or synthetic source.
const incompleteCosts = { ...outcome, costsComplete: false };
assert.ok(validateGoldOutcomeLabel(snapshot, incompleteCosts).errors.includes("COSTS_INCOMPLETE"));
const missingProvenance = { ...snapshot, sourceRefs: [] };
assert.equal(validateGoldOutcomeLabel(missingProvenance, outcome).eligibleForTraining, false);

// Non-finite features are rejected.
const invalidFeature = { ...snapshot, featureValues: { bad: Number.NaN }, featureAvailableAt: { bad: evaluatedAt } };
assert.equal(validateGoldFeatureSnapshot(invalidFeature).eligible, false);

console.log("GOLD ML dataset contract tests passed: point-in-time features, post-decision labels, ambiguity, costs and provenance fail-closed.");
