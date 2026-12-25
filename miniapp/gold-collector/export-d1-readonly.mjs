// Read-only export of public GOLD research data from Cloudflare D1.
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
  if (!/^SELECT\\b/i.test(sql.trim())) {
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
  return { name, rowCount: rows.length, rows };
}

const datasets = [
  ["candles_m1", "SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE interval = '1m'", "symbol ASC, open_time ASC"],
  ["candles_m5", "SELECT symbol, interval, open_time, open, high, low, close, volume, collected_at FROM gold_candles WHERE interval = '5m'", "symbol ASC, open_time ASC"],
  ["quotes", "SELECT symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at FROM gold_quotes", "symbol ASC, observed_at ASC"],
  ["forecasts", "SELECT forecast_id, created_at, expires_at, side, status, status_reason, score, model_version, source_m1_open_time, source_m5_open_time, source_quote_observed_at, payload_json FROM gold_forecasts", "created_at ASC, forecast_id ASC"],
  ["collection_runs", "SELECT run_id, started_at, completed_at, status, candles_seen, quotes_seen, error FROM collection_runs", "started_at ASC, run_id ASC"],
  ["contract_specs_latest", "SELECT symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at FROM contract_specs", "symbol ASC"]
];

await mkdir(outputDir, { recursive: true });
const exported = [];
for (const [name, select, orderBy] of datasets) {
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
  provenance: "Historical row-level capture provenance is absent in this schema; do not infer it.",
  contractSpecs: "Only the latest-value contract_specs table is exported; it is not historical metadata.",
  exclusions: ["gold_telegram_subscriptions", "gold_telegram_outbox"],
  datasets: Object.fromEntries(exported.map(x => [x.name, { rowCount: x.rowCount, rows: x.rows }]))
};
const destination = join(outputDir, "gold-d1-readonly-export.json");
await writeFile(destination, JSON.stringify(bundle, null, 2) + "\\n", { flag: "wx" });
process.stdout.write(`Read-only export complete: ${destination}\\n`);
