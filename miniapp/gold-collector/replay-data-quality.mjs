// Offline diagnostics for replay fixture completeness and evidence provenance.
// This module never fetches market data and never upgrades unknown provenance to verified.
import { readFile } from "node:fs/promises";

const MINUTE = 60_000;
const FIVE_MINUTES = 300_000;
const finite = value => Number.isFinite(Number(value));
const percentile = (values, p) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted[Math.ceil(p * sorted.length) - 1];
};

function candleCoverage(rows, step) {
  if (!Array.isArray(rows) || rows.length < 2) return { rows: Array.isArray(rows) ? rows.length : 0, expectedIntervals: 0, missingIntervals: 0, gaps: [] };
  const gaps=[];
  for (let i=1;i<rows.length;i++) {
    const delta=Number(rows[i].open_time)-Number(rows[i-1].open_time);
    if (delta>step) gaps.push({ from: Number(rows[i-1].open_time), to: Number(rows[i].open_time), missingIntervals: Math.floor(delta/step)-1 });
    else if (delta<step) gaps.push({ from: Number(rows[i-1].open_time), to: Number(rows[i].open_time), missingIntervals: 0, anomaly: "NON_MONOTONIC_OR_DUPLICATE" });
  }
  return { rows: rows.length, expectedIntervals: Math.max(0, Math.floor((Number(rows.at(-1).open_time)-Number(rows[0].open_time))/step)), missingIntervals: gaps.reduce((s,g)=>s+g.missingIntervals,0), gapCount: gaps.length, gaps };
}

function provenanceStatus(provenance) {
  const datasets=["candlesM1","candlesM5","quotes","contractSpecs"];
  const required=["source","endpoint","symbol","captured_at","collector_version","capture_id"];
  const missing=[];
  const entries=[];
  for (const dataset of datasets) {
    const item=provenance?.[dataset];
    const absent=!item || required.some(k=>item[k] == null || item[k] === "") || (dataset.startsWith("candles") && !["LAST_PRICE","MARK_PRICE"].includes(item.price_basis));
    if (absent) missing.push(dataset);
    if (item && typeof item === "object") entries.push({dataset,...item});
  }
  const symbols=[...new Set(entries.map(x=>x.symbol).filter(Boolean))];
  const sources=[...new Set(entries.map(x=>x.source).filter(Boolean))];
  const endpoints=[...new Set(entries.map(x=>x.endpoint).filter(Boolean))];
  const bases=[...new Set(entries.map(x=>x.price_basis).filter(Boolean))];
  const conflicts=[];
  if (symbols.length>1) conflicts.push("MIXED_SYMBOLS");
  if (sources.length>1) conflicts.push("MIXED_SOURCES");
  if (endpoints.length>1) conflicts.push("MIXED_ENDPOINTS");
  if (bases.length>1) conflicts.push("MIXED_PRICE_BASES");
  return {
    status: conflicts.length ? "CONFLICT" : missing.length ? (entries.length ? "PARTIAL" : "UNVERIFIED") : "COMPLETE",
    missingDatasets: missing, conflicts, symbols, sources, endpoints, priceBases: bases,
    markPriceEvidencePresent: entries.some(x=>x.dataset.startsWith("candles") && x.price_basis === "MARK_PRICE"),
    lastPriceEvidencePresent: entries.some(x=>x.dataset.startsWith("candles") && x.price_basis === "LAST_PRICE")
  };
}

export function analyzeReplayDataQuality(input) {
  if (!input || typeof input !== "object") throw new TypeError("replay fixture object is required");
  const m1=candleCoverage(input.candlesM1,MINUTE);
  const m5=candleCoverage(input.candlesM5,FIVE_MINUTES);
  const quotes=Array.isArray(input.quotes)?input.quotes:[];
  const lags=quotes.map(q=>Number(q.collected_at)-Number(q.observed_at)).filter(Number.isFinite);
  const negativeLagCount=lags.filter(x=>x<0).length;
  const validLags=lags.filter(x=>x>=0);
  const spreads=quotes.map(q=>{
    const bid=Number(q.bid), ask=Number(q.ask);
    if (!Number.isFinite(bid)||!Number.isFinite(ask)||bid<=0||ask<bid) return null;
    const mid=(bid+ask)/2;
    return { absolute:ask-bid, bps:mid>0?(ask-bid)/mid*10_000:null };
  }).filter(Boolean);
  const precision=Number(input.contractSpecs?.price_precision);
  const tick=Number.isInteger(precision)&&precision>=0&&precision<=12?10**-precision:null;
  const spreadTicks=tick==null?[]:spreads.map(x=>x.absolute/tick);
  const receiptGaps=[];
  for(let i=1;i<quotes.length;i++) receiptGaps.push(Number(quotes[i].collected_at)-Number(quotes[i-1].collected_at));
  const provenance=provenanceStatus(input.provenance);
  const warnings=[];
  if(m1.missingIntervals) warnings.push("M1_HAS_MISSING_INTERVALS");
  if(m5.missingIntervals) warnings.push("M5_HAS_MISSING_INTERVALS");
  if(negativeLagCount) warnings.push("QUOTE_CLOCK_SKEW_OR_TIMESTAMP_ORDERING");
  if(provenance.status!=="COMPLETE") warnings.push("PROVENANCE_"+provenance.status);
  if(provenance.conflicts.length) warnings.push("PROVENANCE_CONFLICTS");
  if(provenance.lastPriceEvidencePresent && !provenance.markPriceEvidencePresent) warnings.push("LAST_PRICE_CANDLES_ARE_NOT_MARK_PRICE_LIQUIDATION_EVIDENCE");
  return {
    schemaVersion:1, symbol:input.symbol??null, replayEnd:input.replayEnd??null,
    assessment: warnings.length?"REVIEW_REQUIRED":"NO_DIAGNOSTIC_WARNING",
    provenance,
    candles:{m1,m5},
    quotes:{
      count:quotes.length,
      exchangeToReceiptLagMs:{count:validLags.length,negativeCount:negativeLagCount,min:validLags.length?Math.min(...validLags):null,median:percentile(validLags,.5),p95:percentile(validLags,.95),max:validLags.length?Math.max(...validLags):null},
      receiptIntervalMs:{count:receiptGaps.length,median:percentile(receiptGaps,.5),p95:percentile(receiptGaps,.95),max:receiptGaps.length?Math.max(...receiptGaps):null},
      spread:{count:spreads.length,medianBps:percentile(spreads.map(x=>x.bps),.5),p95Bps:percentile(spreads.map(x=>x.bps),.95),maxBps:spreads.length?Math.max(...spreads.map(x=>x.bps)):null,tickSize:tick,medianTicks:percentile(spreadTicks,.5),p95Ticks:percentile(spreadTicks,.95),maxTicks:spreadTicks.length?Math.max(...spreadTicks):null}
    }, warnings
  };
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const chunks=[]; for await (const chunk of process.stdin) chunks.push(chunk);
  const input=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  process.stdout.write(JSON.stringify(analyzeReplayDataQuality(input),null,2)+"\\n");
}
