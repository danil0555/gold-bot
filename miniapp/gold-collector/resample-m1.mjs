// Offline-only strict OHLCV resampling from closed M1 candles.
// Incomplete buckets are omitted and reported; no interpolation or look-ahead.
const MINUTE = 60_000;
const finite = value => typeof value === "number" && Number.isFinite(value);

function validM1(row) {
  return row && finite(row.open_time) && row.open_time % MINUTE === 0 &&
    finite(row.open) && finite(row.high) && finite(row.low) &&
    finite(row.close) && finite(row.volume) && finite(row.collected_at) && row.collected_at >= row.open_time + MINUTE &&
    row.open > 0 && row.close > 0 &&
    row.high >= Math.max(row.open, row.close, row.low) &&
    row.low <= Math.min(row.open, row.close, row.high) &&
    row.volume >= 0;
}

/**
 * Resample M1 OHLCV into a larger interval.
 * decisionAt is the actual evaluation boundary in epoch milliseconds.
 * Only source candles whose full minute has closed by decisionAt are eligible.
 */
export function resampleClosedM1(input, intervalMinutes, decisionAt) {
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 ||
      intervalMinutes > 1440 || 60 % intervalMinutes !== 0 && intervalMinutes !== 1) {
    throw new RangeError("intervalMinutes must be a positive divisor of 60 (or 1)");
  }
  if (!finite(decisionAt) || decisionAt <= 0) {
    throw new TypeError("decisionAt must be a positive finite timestamp");
  }
  if (!Array.isArray(input)) throw new TypeError("M1 rows must be an array");

  const sorted = [...input].filter(row => finite(row?.open_time) &&
    Number(row.open_time) + MINUTE <= decisionAt && finite(row.collected_at) && Number(row.collected_at) <= decisionAt)
    .sort((a,b) => a.open_time - b.open_time);
  const seen = new Set();
  const invalidRows = [];
  const duplicates = [];
  const valid = [];
  for (const row of sorted) {
    if (seen.has(row.open_time)) {
      duplicates.push(row.open_time);
      continue;
    }
    seen.add(row.open_time);
    if (!validM1(row)) {
      invalidRows.push(row.open_time);
      continue;
    }
    valid.push(row);
  }

  const intervalMs = intervalMinutes * MINUTE;
  const buckets = new Map();
  for (const row of valid) {
    const bucketOpen = Math.floor(row.open_time / intervalMs) * intervalMs;
    const list = buckets.get(bucketOpen) ?? [];
    list.push(row);
    buckets.set(bucketOpen, list);
  }

  const candles = [];
  const incompleteBuckets = [];
  for (const [openTime, rows] of [...buckets.entries()].sort((a,b)=>a[0]-b[0])) {
    rows.sort((a,b)=>a.open_time-b.open_time);
    const expected = intervalMinutes;
    const expectedStart = Array.from({length:expected},(_,i)=>openTime+i*MINUTE);
    const actual = rows.map(x=>x.open_time);
    const complete = rows.length === expected &&
      actual.every((time,i)=>time===expectedStart[i]);
    if (!complete) {
      incompleteBuckets.push({
        open_time:openTime,
        expectedRows:expected,
        actualRows:rows.length,
        missingOpenTimes:expectedStart.filter(time=>!actual.includes(time))
      });
      continue;
    }
    candles.push({
      open_time:openTime,
      open:rows[0].open,
      high:Math.max(...rows.map(x=>x.high)),
      low:Math.min(...rows.map(x=>x.low)),
      close:rows.at(-1).close,
      volume:rows.reduce((sum,x)=>sum+x.volume,0),
      collected_at:rows.reduce((max,x)=>finite(x.collected_at)?Math.max(max,x.collected_at):max,0) || null,
      source_interval:"1m",
      source_rows:rows.length,
      source_first_open_time:rows[0].open_time,
      source_last_open_time:rows.at(-1).open_time,
      source_available_at:rows.reduce((max,x)=>Math.max(max,x.collected_at),0),
      source_capture_ids:rows.map(x=>x.capture_id).filter(Boolean),
      source_capture_times:rows.filter(x=>x.capture_id).map(x=>({captureId:x.capture_id,sourceOpenTime:x.open_time,capturedAt:x.collected_at}))
    });
  }

  const gaps=[];
  for(let i=1;i<candles.length;i++){
    const delta=candles[i].open_time-candles[i-1].open_time;
    if(delta>intervalMs) gaps.push({
      from:candles[i-1].open_time,
      to:candles[i].open_time,
      missingIntervals:delta/intervalMs-1
    });
  }
  return {
    intervalMinutes,
    decisionAt,
    candles,
    quality:{
      eligibleBuckets:candles.length,
      incompleteBuckets,
      invalidRows,
      duplicateOpenTimes:duplicates,
      gaps,
      futureRowsExcluded:input.filter(row=>finite(row?.open_time)&&(row.open_time+MINUTE>decisionAt||!finite(row.collected_at)||row.collected_at>decisionAt)).length,
      complete:incompleteBuckets.length===0&&invalidRows.length===0&&duplicates.length===0&&gaps.length===0
    }
  };
}
