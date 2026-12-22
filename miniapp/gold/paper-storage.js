// Device-local persistence adapter for the research paper ledger.
// No network, exchange, account credentials or server-side storage.
export const PAPER_STORAGE_KEY = "gold-scalper.paper-ledger.v1";
export const PAPER_STORAGE_VERSION = 1;

function validateLedger(ledger) {
  if (!ledger || typeof ledger !== "object" ||
      !Number.isFinite(ledger.initialDepositUsdt) || ledger.initialDepositUsdt <= 0 ||
      !Number.isFinite(ledger.balanceUsdt) ||
      !Number.isFinite(ledger.positionNotionalUsdt) || ledger.positionNotionalUsdt <= 0 ||
      ledger.positionNotionalUsdt > ledger.initialDepositUsdt ||
      !Array.isArray(ledger.forecasts) || !Array.isArray(ledger.trades) ||
      !(ledger.activeTradeId === null || typeof ledger.activeTradeId === "string")) {
    return false;
  }
  const active = ledger.trades.filter(item =>
    item && ["PENDING_ENTRY", "OPEN"].includes(item.status));
  if (active.length > 1) return false;
  if (active.length === 0 && ledger.activeTradeId !== null) return false;
  if (active.length === 1 && active[0].id !== ledger.activeTradeId) return false;
  const tradeIds = new Set();
  for (const trade of ledger.trades) {
    if (!trade || typeof trade.id !== "string" || tradeIds.has(trade.id)) return false;
    tradeIds.add(trade.id);
    if (!["PENDING_ENTRY", "OPEN", "NOT_FILLED", "CLOSED", "CANCELLED"].includes(trade.status)) return false;
    if (trade.status === "OPEN" &&
        (!Number.isFinite(trade.entryPrice) || !Number.isFinite(trade.filledAt))) return false;
  }
  const forecastIds = new Set();
  for (const forecast of ledger.forecasts) {
    if (!forecast || typeof forecast.id !== "string" || forecastIds.has(forecast.id)) return false;
    forecastIds.add(forecast.id);
  }
  return true;
}

export function savePaperLedger(storage, ledger, now = Date.now()) {
  if (!storage || typeof storage.setItem !== "function" ||
      !Number.isFinite(now) || !validateLedger(ledger)) {
    return { ok: false, reason: "INVALID_STORAGE_OR_LEDGER" };
  }
  try {
    storage.setItem(PAPER_STORAGE_KEY, JSON.stringify({
      version: PAPER_STORAGE_VERSION,
      savedAt: now,
      ledger,
    }));
    return { ok: true, savedAt: now, scope: "THIS_BROWSER_DEVICE_ONLY" };
  } catch {
    return { ok: false, reason: "LOCAL_STORAGE_UNAVAILABLE" };
  }
}

export function loadPaperLedger(storage) {
  if (!storage || typeof storage.getItem !== "function") {
    return { ok: false, reason: "LOCAL_STORAGE_UNAVAILABLE", ledger: null };
  }
  try {
    const raw = storage.getItem(PAPER_STORAGE_KEY);
    if (raw === null) return { ok: true, found: false, ledger: null };
    const envelope = JSON.parse(raw);
    if (!envelope || envelope.version !== PAPER_STORAGE_VERSION ||
        !Number.isFinite(envelope.savedAt) || !validateLedger(envelope.ledger)) {
      return { ok: false, reason: "INVALID_OR_UNSUPPORTED_SAVED_LEDGER", ledger: null };
    }
    return {
      ok: true,
      found: true,
      savedAt: envelope.savedAt,
      scope: "THIS_BROWSER_DEVICE_ONLY",
      ledger: envelope.ledger,
    };
  } catch {
    return { ok: false, reason: "LOCAL_STORAGE_READ_FAILED", ledger: null };
  }
}

export function clearPaperLedger(storage) {
  if (!storage || typeof storage.removeItem !== "function") {
    return { ok: false, reason: "LOCAL_STORAGE_UNAVAILABLE" };
  }
  try {
    storage.removeItem(PAPER_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: "LOCAL_STORAGE_UNAVAILABLE" };
  }
}
