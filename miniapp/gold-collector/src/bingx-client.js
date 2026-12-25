const cooldowns = new Map();
const MAX_TRANSIENT_RETRIES = 2;
const REQUEST_TIMEOUT_MS = 8_000;
const RATE_LIMIT_COOLDOWN_MS = 300_000;
// Keep only a brief same-isolate guard after the bounded instant-throttle retries.
const INSTANT_RATE_LIMIT_COOLDOWN_MS = 1_000;

function endpointKey(url) {
  const parsed = new URL(url);
  return parsed.origin + parsed.pathname;
}

function parseRetryAt(message, now, retryAfterHeader) {
  const headerSeconds = Number(retryAfterHeader);
  const headerMs = Number.isFinite(headerSeconds) && headerSeconds > 0
    ? now + headerSeconds * 1000 : 0;
  const messageMatch = String(message || "").match(/retry after\s+(\d{10,13})/i);
  const messageValue = messageMatch ? Number(messageMatch[1]) : 0;
  const messageAt = messageValue > 0
    ? (messageValue < 100_000_000_000 ? messageValue * 1000 : messageValue) : 0;
  return Math.max(headerMs, messageAt);
}

function makeError(message, { code = null, status = null, retryAt = null } = {}) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  error.retryAt = retryAt;
  return error;
}

export async function fetchBingx(url, {
  fetchImpl = fetch,
  now = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  random = Math.random
} = {}) {
  const key = endpointKey(url);
  const blockedUntil = cooldowns.get(key) || 0;
  if (now() < blockedUntil) {
    throw makeError("bingx_endpoint_cooldown:" + key, {
      code: 100410, retryAt: blockedUntil
    });
  }
  if (blockedUntil) cooldowns.delete(key);

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetchImpl(url, {
        headers: { Accept: "application/json" }, signal: controller.signal
      });
      let body = null;
      try { body = await res.json(); } catch { /* malformed response is handled below */ }
      const code = body?.code == null ? null : Number(body.code);
      if (code === 100410) {
        const unblockAt = parseRetryAt(body?.msg, now(), res.headers?.get?.("Retry-After"));
        if (unblockAt > 0) {
          // A server-supplied unblock time / Retry-After identifies the fixed
          // endpoint block. Do not poll during it; persist the exact boundary.
          const retryAt = Math.max(now(), unblockAt);
          cooldowns.set(key, retryAt);
          throw makeError("bingx_code_100410:blocked:retry_at=" + retryAt + ":" + key + ":" + String(body?.msg || "rate_limited"), {
            code, status: res.status, retryAt
          });
        }
        // Instant endpoint throttling has no unblock timestamp. Follow the
        // documented bounded exponential backoff with jitter instead of
        // imposing an unconditional five-minute ban.
        if (attempt < MAX_TRANSIENT_RETRIES) {
          const delay = Math.min(1_000, 250 * (2 ** attempt));
          await sleep(Math.round(delay * (0.5 + random())));
          continue;
        }
        const retryAt = now() + INSTANT_RATE_LIMIT_COOLDOWN_MS;
        cooldowns.set(key, retryAt);
        throw makeError("bingx_code_100410:instant:" + key + ":" + String(body?.msg || "rate_limited"), {
          code, status: res.status, retryAt
        });
      }
      if (code !== null && code !== 0) {
        if (code === 100500 && attempt < MAX_TRANSIENT_RETRIES) {
          const delay = Math.min(1_000, 250 * (2 ** attempt));
          await sleep(Math.round(delay * (0.5 + random())));
          continue;
        }
        throw makeError("bingx_code_" + code, { code, status: res.status });
      }
      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt < MAX_TRANSIENT_RETRIES) {
          const retryAfter = Number(res.headers?.get?.("Retry-After"));
          const delay = retryAfter > 0
            ? Math.min(5_000, retryAfter * 1000)
            : Math.min(1_000, 250 * (2 ** attempt));
          await sleep(Math.round(delay * (0.5 + random())));
          continue;
        }
        throw makeError("bingx_http_" + res.status, { status: res.status });
      }
      if (!body || body.code == null) {
        throw makeError("bingx_invalid_json_or_envelope", { status: res.status });
      }
      return body.data;
    } catch (error) {
      if (error?.code === 100410 || error?.code === 100500 ||
          (error?.status !== null && error?.status !== undefined)) throw error;
      if (attempt >= MAX_TRANSIENT_RETRIES) {
        throw makeError("bingx_network_error:" + String(error?.name || "Error"), {
          status: null
        });
      }
      const delay = Math.min(1_000, 250 * (2 ** attempt));
      await sleep(Math.round(delay * (0.5 + random())));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw makeError("bingx_retries_exhausted");
}

export function resetBingxCooldownsForTests() {
  cooldowns.clear();
}
