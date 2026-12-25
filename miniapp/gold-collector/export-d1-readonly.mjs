// Read-only export of public GOLD research data from Cloudflare D1.
// This snapshot is intended for offline H1/M15 regime-readiness and ML provenance audits.
// This script issues SELECT statements only. It deliberately excludes Telegram
// subscription and outbox tables, which contain user identifiers.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_D1_API_TOKEN;
const databaseId = "8f2c116c-6342-4e90-b34f-70d162207d00";
const pageSize = 500;
const outputDir = process.env.GOLD_EXPORT_DIR || "artifacts/gold-d1-readonly-export";

if (!accountId || !apiToken) {
  throw new Error("Missing required Cloudflare D1 export credentials.");
}

const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;

async function query(sql) {
  if (!/^SELECT\b/i.test(sql.trim())) {
    throw new Error("Read-only export rejected a non-SELECT statement.");
  }
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({ sql })
  });
  if (!response.ok) {
    throw new Error(`Cloudflare D1 query failed with HTTP ${response.status}.`);
  }
  const payload = await response.json();
  if (payload.success !== true || !Array.isArray(payload.result) ||
      payload.result[0]?.success !== true || !Array.isArray(payload.result[0]?.results)) {
    throw new Error("Cloudflare D1 returned an unsuccessful or unexpected query response.");
  }
  return payload.result[0].results;
}

async function exportPaged(name, select, orderBy) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await query(`${select} ORDER BY ${orderBy} LIMIT ${pageSize} OFFSET ${offset}`);
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return { name, available: true, rowCount: rows.length, rows };
}

const datasets = [
  ["candles_m1", "SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE interval = '1m'", "symbol ASC, open_time ASC"],
  ["candles_m5", "SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE interval = '5m'", "symbol ASC, open_time ASC"],
  ["quotes", "SELECT symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at FROM gold_quotes", "symbol ASC, observed_at ASC"],
  ["forecasts", "SELECT forecast_id, created_at, expires_at, side, status, status_reason, score, model_version, source_m1_open_time, source_m5_open_time, source_quote_observed_at, payload_json FROM gold_forecasts", "created_at ASC, forecast_id ASC"],
  ["collection_runs", "SELECT run_id, started_at, completed_at, status, candles_seen, quotes_seen, error FROM collection_runs", "started_at ASC, run_id ASC"],
  ["contract_specs_latest", "SELECT symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at FROM contract_specs", "symbol ASC"]
];

const optionalDatasets = [
  // Read row-to-capture mappings before capture headers. Concurrent new captures
  // can then only produce an unmapped candle (excluded), never an orphan mapping.
  ["candle_capture_rows", "gold_candle_capture_rows", "SELECT capture_id, symbol, interval, open_time FROM gold_candle_capture_rows", "symbol ASC, interval ASC, open_time ASC, capture_id ASC"],
  ["quote_capture_rows", "gold_quote_capture_rows", "SELECT capture_id, symbol, observed_at FROM gold_quote_capture_rows", "symbol ASC, observed_at ASC, capture_id ASC"],
  ["capture_provenance", "gold_capture_provenance", "SELECT capture_id, run_id, dataset, source, endpoint, symbol, price_basis, captured_at, collector_version, row_count, first_event_at, last_event_at FROM gold_capture_provenance", "captured_at ASC, capture_id ASC"],
  ["contract_specs_history", "gold_contract_specs_history", "SELECT capture_id, symbol, collected_at, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt FROM gold_contract_specs_history", "symbol ASC, collected_at ASC, capture_id ASC"],
  ["depth_snapshots", "gold_depth_snapshots", "SELECT snapshot_id, run_id, symbol, endpoint, exchange_time, captured_at, request_started_at, response_received_at, level_count, bids_json, asks_json, payload_sha256, collector_version FROM gold_depth_snapshots", "captured_at ASC, snapshot_id ASC"]
];

async function tableExists(name) {
  const rows = await query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = '" + name.replace(/'/g, "''") + "'");
  return rows.length === 1;
}

await mkdir(outputDir, { recursive: true });
const exported = [];
// Keep the exporter compatible with additive schemas: optional datasets are detected before querying.
// New lineage columns are selected only after the additive 0006 migration exists.
const forecastLineageColumn = await query(
  "SELECT name FROM pragma_table_info('gold_forecasts') WHERE name = 'evaluated_at'"
);
if (forecastLineageColumn.length === 1) {
  const forecastDataset = datasets.find(item => item[0] === "forecasts");
  forecastDataset[1] = `SELECT forecast_id, created_at, evaluated_at, evaluation_run_id, expires_at,
    side, status, status_reason, score, model_version,
    source_m1_open_time, source_m1_capture_id, source_m5_open_time, source_m5_capture_id,
    source_quote_observed_at, source_quote_capture_id, source_contract_capture_id, outcome_status, outcome_at, outcome_price, outcome_candle_open_time, outcome_reason, outcome_capture_id, payload_json
    FROM gold_forecasts`;
}
// Export lineage mappings before capture metadata, then market rows last.
// D1 SELECT calls are not one transaction: this ordering prevents a newly committed
// mapping from appearing without its base candle in the same export. A row inserted
// after its mapping query is simply excluded from the verified point-in-time set.
const marketDatasetNames = new Set(["candles_m1", "candles_m5", "quotes"]);
for (const [name, select, orderBy] of datasets.filter(item => !marketDatasetNames.has(item[0]))) {
  const result = await exportPaged(name, select, orderBy);
  exported.push(result);
  process.stdout.write(`Exported ${name}: ${result.rowCount} rows\\n`);
}
for (const [name, table, select, orderBy] of optionalDatasets) {
  if (!await tableExists(table)) {
    exported.push({ name, available: false, rowCount: 0, rows: [] });
    process.stdout.write(`Skipped ${name}: schema migration not applied\\n`);
    continue;
  }
  const result = await exportPaged(name, select, orderBy);
  exported.push(result);
  process.stdout.write(`Exported ${name}: ${result.rowCount} rows\\n`);
}
for (const [name, select, orderBy] of datasets.filter(item => marketDatasetNames.has(item[0]))) {
  const result = await exportPaged(name, select, orderBy);
  exported.push(result);
  process.stdout.write(`Exported ${name}: ${result.rowCount} rows\\n`);
}

const bundle = {
  format: "gold-d1-readonly-export-v1",
  exportedAt: new Date().toISOString(),
  database: "gold-scalper-research",
  databaseId,
  symbolScope: "NCCOGOLD2USD-USDT",
  priceBasis: "gold_candles are LAST_PRICE K-lines; no mark-price candles are included",
  provenance: "Capture-lineage datasets are included when their additive schema exists; forecast evaluation/source lineage and outcome columns are exported only when migration 0006 is present; order-book depth snapshots are exported only when migration 0007 is present. Unavailable datasets are explicitly marked unavailable and never inferred.",
  contractSpecs: "contract_specs_latest is the compatibility snapshot; contract_specs_history is the historical source when the additive schema exists. Never treat latest metadata as historical.",
  exclusions: ["gold_telegram_subscriptions", "gold_telegram_outbox"],
  datasets: Object.fromEntries(exported.map(x => [x.name, { available: x.available, rowCount: x.rowCount, rows: x.rows }]))
};
const destination = join(outputDir, "gold-d1-readonly-export.json");
await writeFile(destination, JSON.stringify(bundle, null, 2) + "\n", { flag: "wx" });
process.stdout.write(`Read-only export complete: ${destination}\\n`);
