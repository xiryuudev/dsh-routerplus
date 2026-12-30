const BASE = '/api/routerplus/v1';

async function request(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      accept: 'application/json',
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...(signal ? { signal } : {}),
  });
  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok) {
    const error = new Error(payload?.error?.message || `HTTP ${response.status}`);
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return payload;
}

export const api = {
  state: () => request('/state'),
  saveApiKey: (key) => request('/apikey', { method: 'PUT', body: { key } }),
  removeApiKey: () => request('/apikey', { method: 'DELETE' }),
  catalog: () => request('/catalog'),
  model: (model, force = false) => request(`/model?model=${encodeURIComponent(model)}${force ? '&force=1' : ''}`),
  saveProviders: (model, payload) => request('/model/providers', { method: 'PUT', body: { model, ...payload } }),
  saveSettings: (payload) => request('/settings', { method: 'PUT', body: payload }),
  usage: () => request('/usage'),
  route: (model) => request(`/route?model=${encodeURIComponent(model)}`),
  consoleOverview: () => request('/console/overview'),
  consoleUsage: (group, range) => request(`/console/usage?group=${encodeURIComponent(group)}&range=${encodeURIComponent(range)}`),
  consoleLogs: ({ outcome, page, q, req } = {}) => {
    const params = new URLSearchParams();
    if (outcome) params.set('outcome', outcome);
    if (page) params.set('page', String(page));
    if (q) params.set('q', q);
    if (req) params.set('req', req);
    const query = params.toString();
    return request(`/console/logs${query ? `?${query}` : ''}`);
  },
  consolePass: () => request('/console/pass'),
  importBrowserSession: () => request('/session/import', { method: 'POST' }),
  pasteSession: (cookie) => request('/session/paste', { method: 'POST', body: { cookie } }),
  openSignin: () => request('/session/open', { method: 'POST' }),
  signOut: () => request('/session', { method: 'DELETE' }),
  refresh: () => request('/refresh', { method: 'POST' }),
};
