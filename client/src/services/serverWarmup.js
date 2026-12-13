const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const READY_CACHE_MS = 4 * 60 * 1000;
const HEALTH_TIMEOUT_MS = 50000;

let lastReadyAt = 0;
let inFlightPromise = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function probeHealthOnce(signal) {
  const response = await fetch(`${API_BASE}/health`, {
    method: 'GET',
    cache: 'no-store',
    signal,
  });
  return response.ok;
}

export async function wakeServer({ force = false } = {}) {
  if (import.meta.env.MODE === 'test' || typeof fetch !== 'function') {
    return { ok: true, skipped: true };
  }

  if (!force && lastReadyAt && Date.now() - lastReadyAt < READY_CACHE_MS) {
    return { ok: true, cached: true };
  }

  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS)
      : null;

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const ok = await probeHealthOnce(controller?.signal);
          if (ok) {
            lastReadyAt = Date.now();
            return { ok: true };
          }
        } catch {
          if (controller?.signal?.aborted) break;
        }
        if (attempt === 0 && !controller?.signal?.aborted) {
          await sleep(3000);
        }
      }
      return { ok: false };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}
