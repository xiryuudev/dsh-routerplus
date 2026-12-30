import { API_BASE, APP_BASE } from './paths.mjs';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'error', requestId, retryAfterMs, body } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfterMs = retryAfterMs;
    this.body = body;
  }
}

function retryAfterMs(headers) {
  const raw = headers?.get?.('retry-after');
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds * 1000));
  const date = Date.parse(raw);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

export async function readError(response) {
  let payload;
  const text = await response.text().catch(() => '');
  try { payload = JSON.parse(text); } catch { payload = undefined; }
  const error = payload?.error ?? {};
  const message = typeof error === 'string'
    ? error
    : error.message || payload?.message || text.slice(0, 200) || `HTTP ${response.status}`;
  const code = error.code || error.metadata?.error_type || `HTTP_${response.status}`;
  return new ApiError(message, {
    status: response.status,
    code,
    requestId: response.headers.get('x-request-id') || payload?.request_id,
    retryAfterMs: retryAfterMs(response.headers),
    body: payload,
  });
}

export function createApiClient({ apiKey, fetchImpl = fetch, baseUrl = API_BASE, timeoutMs = 30000, signal } = {}) {
  async function call(path, { method = 'GET', body, headers = {}, key = apiKey, timeout = timeoutMs, raw = false } = {}) {
    const signals = [AbortSignal.timeout(timeout)];
    if (signal) signals.push(signal);
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        accept: raw ? '*/*' : 'application/json',
        ...(key ? { authorization: `Bearer ${key}` } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: signals.length > 1 ? AbortSignal.any(signals) : signals[0],
    });
    if (!response.ok) throw await readError(response);
    if (raw) return response;
    return response.json();
  }

  return {
    listModels: () => call('/v1/models'),
    usage: () => call('/v1/usage'),
    key: () => call('/v1/key'),
    limits: () => call('/v1/limits'),
    generation: (id) => call(`/v1/generation?id=${encodeURIComponent(id)}`),
    route: (model, provider) => call('/v1/route', { method: 'POST', body: { model, ...(provider ? { provider } : {}) } }),
  };
}

export async function fetchPublicCatalog(fetchImpl = fetch, signal) {
  const response = await fetchImpl(`${APP_BASE}/api/models.json`, {
    headers: { accept: 'application/json' },
    signal: signal ?? AbortSignal.timeout(30000),
  });
  if (!response.ok) throw await readError(response);
  return response.json();
}
