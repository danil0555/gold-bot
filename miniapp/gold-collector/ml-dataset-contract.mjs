// Offline-only point-in-time dataset contract for GOLD ML research.
// This module validates immutable feature snapshots and post-decision labels.
// It has no Worker, D1, network, exchange, order, or production dependencies.

export const GOLD_ML_DATASET_SCHEMA = "gold-ml-dataset-v1";

const finite = value => typeof value === "number" && Number.isFinite(value);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;

export function validateGoldFeatureSnapshot(snapshot) {
  const errors = [];
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return { eligible: false, errors: ["SNAPSHOT_NOT_OBJECT"] };
  }
  if (snapshot.schemaVersion !== GOLD_ML_DATASET_SCHEMA) errors.push("SCHEMA_VERSION_MISMATCH");
  if (!nonBlank(snapshot.symbol)) errors.push("SYMBOL_MISSING");
  if (!finite(snapshot.decisionAt) || !finite(snapshot.evaluatedAt) ||
      snapshot.decisionAt <= 0 || snapshot.evaluatedAt < snapshot.decisionAt) {
    errors.push("INVALID_DECISION_OR_EVALUATION_TIME");
  }
  if (!nonBlank(snapshot.featureSchemaVersion)) errors.push("FEATURE_SCHEMA_VERSION_MISSING");
  if (!snapshot.featureValues || typeof snapshot.featureValues !== "object" ||
      Array.isArray(snapshot.featureValues) || Object.keys(snapshot.featureValues).length === 0) {
    errors.push("FEATURE_VALUES_MISSING");
  } else {
    for (const [name, value] of Object.entries(snapshot.featureValues)) {
      if (!nonBlank(name) || !finite(value)) errors.push(`FEATURE_NOT_FINITE:${name}`);
    }
  }
  if (!snapshot.featureAvailableAt || typeof snapshot.featureAvailableAt !== "object" ||
      Array.isArray(snapshot.featureAvailableAt)) {
    errors.push("FEATURE_AVAILABILITY_MISSING");
  } else {
    for (const name of Object.keys(snapshot.featureValues ?? {})) {
      const availableAt = snapshot.featureAvailableAt[name];
      if (!finite(availableAt) || !finite(snapshot.evaluatedAt) || availableAt > snapshot.evaluatedAt) {
        errors.push(`FEATURE_LOOKAHEAD_OR_TIMESTAMP_MISSING:${name}`);
      }
    }
  }
  if (!Array.isArray(snapshot.sourceRefs) || snapshot.sourceRefs.length === 0) {
    errors.push("SOURCE_PROVENANCE_MISSING");
  } else {
    for (const [index, source] of snapshot.sourceRefs.entries()) {
      if (!nonBlank(source?.sourceId) || !nonBlank(source?.sourceType) ||
          !finite(source?.receivedAt) || !finite(snapshot.evaluatedAt) ||
          source.receivedAt > snapshot.evaluatedAt) {
        errors.push(`SOURCE_PROVENANCE_INVALID:${index}`);
      }
    }
  }
  if (snapshot.dataQuality !== "COMPLETE") errors.push("DATA_QUALITY_NOT_COMPLETE");
  if (!nonBlank(snapshot.costModelVersion)) errors.push("COST_MODEL_VERSION_MISSING");
  return { eligible: errors.length === 0, errors };
}

export function validateGoldOutcomeLabel(snapshot, outcome) {
  const featureCheck = validateGoldFeatureSnapshot(snapshot);
  const errors = [...featureCheck.errors];
  if (!outcome || typeof outcome !== "object" || Array.isArray(outcome)) {
    return { eligibleForTraining: false, errors: [...errors, "OUTCOME_NOT_OBJECT"] };
  }
  if (outcome.status !== "RESOLVED") errors.push("OUTCOME_NOT_RESOLVED");
  if (!finite(outcome.windowStartAt) || !finite(outcome.windowEndAt) ||
      !finite(snapshot?.evaluatedAt) || outcome.windowStartAt < snapshot.evaluatedAt ||
      outcome.windowEndAt <= outcome.windowStartAt) {
    errors.push("INVALID_OR_PREDECISION_LABEL_WINDOW");
  }
  if (!finite(outcome.netLongBps) || !finite(outcome.netShortBps)) {
    errors.push("NET_RETURN_LABELS_MISSING");
  }
  if (outcome.costsComplete !== true) errors.push("COSTS_INCOMPLETE");
  if (!Array.isArray(outcome.sourceRefs) || outcome.sourceRefs.length < 4) {
    errors.push("OUTCOME_SOURCE_PROVENANCE_MISSING");
  } else {
    const sourceTypes = new Set();
    for (const [index, source] of outcome.sourceRefs.entries()) {
      if (!nonBlank(source?.sourceId) || !nonBlank(source?.sourceType) || !finite(source?.receivedAt)) {
        errors.push(`OUTCOME_SOURCE_PROVENANCE_INVALID:${index}`);
      } else {
        sourceTypes.add(source.sourceType);
      }
    }
    for (const requiredType of ["QUOTE_ENTRY","QUOTE_EXIT","CONTRACT_SPECS","FEE_SCHEDULE","FUNDING_COVERAGE"]) {
      if (!sourceTypes.has(requiredType)) errors.push(`OUTCOME_SOURCE_TYPE_MISSING:${requiredType}`);
    }
  }
  if (!nonBlank(outcome.executionScenarioId)) errors.push("EXECUTION_SCENARIO_MISSING");
  if (!nonBlank(outcome.outcomeSchemaVersion)) errors.push("OUTCOME_SCHEMA_VERSION_MISSING");
  return {
    eligibleForTraining: errors.length === 0,
    errors,
    target: errors.length === 0 ? {
      netLongBps: outcome.netLongBps,
      netShortBps: outcome.netShortBps,
      preferredSide: outcome.netLongBps > 0 && outcome.netLongBps > outcome.netShortBps
        ? "LONG"
        : outcome.netShortBps > 0 && outcome.netShortBps > outcome.netLongBps
          ? "SHORT"
          : "NO_TRADE"
    } : null
  };
}
