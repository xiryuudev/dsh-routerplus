import { spawn } from 'node:child_process';

import { ApiError, createApiClient } from './routerplus-api.mjs';
import { SigninRequiredError } from './console.mjs';
import { findBrowserSession, normalizePastedCookie } from './browser-session.mjs';
import { normalizeOverride, providerControls, PROTOCOLS } from './providers.mjs';
import { APP_BASE, PLUGIN_ID, PROVIDER_ID } from './paths.mjs';

export const V1_PREFIX = '/api/routerplus/v1';
const VERSION = '0.1.0';
const MAX_BODY_BYTES = 256 * 1024;

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res, status, value) {
  if (res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(Buffer.byteLength(body)),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += buffer.length;
    if (length > MAX_BODY_BYTES) throw new HttpError(413, 'payload_too_large', 'Request body is too large');
    chunks.push(buffer);
  }
  if (length === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object');
    return value;
  } catch {
    throw new HttpError(400, 'invalid_json', 'Request body must be a JSON object');
  }
}

function openExternal(url) {
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  const child = spawn(command, args, { detached: true, stdio: 'ignore' });
  child.unref();
}

export function createHandler({ state, catalog, credentials, consoleClient, fetchImpl = fetch, logger = console, findBrowserSession: findSession = findBrowserSession }) {
  async function apiForCurrentKey() {
    const key = await credentials.apiKey();
    if (!key) throw new HttpError(409, 'api_key_missing', 'Add a RouterPlus API key first');
    return { key, client: createApiClient({ apiKey: key, fetchImpl }) };
  }

  async function sessionCookie() {
    const session = await credentials.session();
    if (!session?.cookie) throw new HttpError(401, 'signin_required', 'Sign in to RouterPlus to view this page');
    return session;
  }

  async function buildState() {
    const current = state.read();
    const [apiKeyInfo, session] = await Promise.all([
      credentials.describeApiKey().catch(() => ({ configured: false, writable: false })),
      credentials.session().catch(() => undefined),
    ]);
    return {
      version: VERSION,
      providerId: PROVIDER_ID,
      apiKey: {
        configured: Boolean(apiKeyInfo?.configured),
        writable: Boolean(apiKeyInfo?.writable),
        masked: apiKeyInfo?.masked || null,
        source: apiKeyInfo?.source || null,
      },
      session: {
        signedIn: Boolean(session?.cookie),
        email: session?.email || null,
        importedAt: session?.importedAt || null,
      },
      protocol: current.protocol,
      protocols: PROTOCOLS,
      enabledModels: current.enabledModels,
      providers: current.providers,
      updatedAt: current.updatedAt,
    };
  }

  async function saveSession(cookie) {
    const me = await consoleClient.me(cookie).catch((error) => {
      if (error instanceof SigninRequiredError) return null;
      throw error;
    });
    if (!me) throw new HttpError(401, 'session_invalid', 'That browser session is not signed in to RouterPlus');
    await credentials.setSession({ cookie, email: me.email, importedAt: new Date().toISOString() });
    consoleClient.clearCache();
    return me;
  }

  async function handle(req, res) {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const path = url.pathname.slice(V1_PREFIX.length) || '/';
    const method = req.method || 'GET';
    const q = url.searchParams;

    if (path === '/state' && method === 'GET') {
      sendJson(res, 200, await buildState());
      return;
    }

    if (path === '/apikey' && method === 'PUT') {
      const body = await readJson(req);
      const key = typeof body.key === 'string' ? body.key.trim() : '';
      if (!key || !/^[\x21-\x7e]+$/.test(key)) throw new HttpError(400, 'invalid_key', 'Enter a valid RouterPlus API key');
      try {
        await createApiClient({ apiKey: key, fetchImpl }).listModels();
      } catch (error) {
        throw new HttpError(400, 'invalid_key', `RouterPlus rejected the key: ${error.message}`);
      }
      await credentials.setApiKey(key);
      sendJson(res, 200, await buildState());
      return;
    }
    if (path === '/apikey' && method === 'DELETE') {
      await credentials.unsetApiKey();
      sendJson(res, 200, await buildState());
      return;
    }

    if (path === '/catalog' && method === 'GET') {
      let models;
      try {
        models = await catalog.list();
      } catch (error) {
        throw new HttpError(502, 'catalog_unavailable', `Could not load the RouterPlus model catalog: ${error.message}`);
      }
      const current = state.read();
      sendJson(res, 200, {
        fetchedAt: current.updatedAt,
        models: models.map((model) => ({
          ...model,
          enabled: current.enabledModels.includes(model.id),
          hasOverride: Boolean(current.providers[model.id]),
          override: current.providers[model.id] || null,
        })),
      });
      return;
    }

    if (path === '/model' && method === 'GET') {
      const modelId = q.get('model') || '';
      if (!modelId) throw new HttpError(400, 'missing_model', 'model is required');
      const detail = await catalog.detail(modelId, { force: q.get('force') === '1' }).catch((error) => {
        throw new HttpError(502, 'model_unavailable', error.message);
      });
      if (!detail) throw new HttpError(404, 'model_not_found', 'Unknown model');
      const current = state.read();
      const override = normalizeOverride(current.providers[modelId]) || null;
      const controls = providerControls(current, modelId) || null;
      let route = null;
      let passOnly = false;
      const key = await credentials.apiKey().catch(() => undefined);
      if (key) {
        try {
          route = await createApiClient({ apiKey: key, fetchImpl }).route(modelId);
          passOnly = Array.isArray(route.candidates) && route.candidates.length > 0
            && route.candidates.every((candidate) => candidate.provider === 'routerplus');
        } catch { /* route preview is optional */ }
      }
      sendJson(res, 200, { model: detail, override, controls, enabled: current.enabledModels.includes(modelId), passOnly, route });
      return;
    }

    if (path === '/model/providers' && method === 'PUT') {
      const body = await readJson(req);
      const modelId = typeof body.model === 'string' ? body.model : '';
      if (!modelId) throw new HttpError(400, 'missing_model', 'model is required');
      const model = await catalog.get(modelId).catch(() => undefined);
      const valid = new Set((model?.providers || []).map((provider) => provider.id));
      const override = body.reset === true ? undefined : normalizeOverride({
        enabled: body.enabled,
        order: body.order,
        failover: body.failover,
      });
      if (override && valid.size > 0) {
        const unknown = override.order.filter((id) => !valid.has(id));
        if (unknown.length > 0) throw new HttpError(400, 'unknown_provider', `Unknown provider for this model: ${unknown.join(', ')}`);
      }
      const next = await state.update((current) => {
        if (override) current.providers[modelId] = override;
        else delete current.providers[modelId];
        return current;
      });
      sendJson(res, 200, { state: await buildState(), override: normalizeOverride(next.providers[modelId]) || null });
      return;
    }

    if (path === '/settings' && method === 'PUT') {
      const body = await readJson(req);
      let validIds;
      if (Array.isArray(body.enabledModels)) {
        const models = await catalog.list().catch(() => []);
        validIds = new Set(models.map((model) => model.id));
      }
      if (body.protocol !== undefined && !PROTOCOLS.includes(body.protocol)) {
        throw new HttpError(400, 'invalid_protocol', `protocol must be one of: ${PROTOCOLS.join(', ')}`);
      }
      await state.update((current) => {
        if (body.protocol !== undefined) current.protocol = body.protocol;
        if (Array.isArray(body.enabledModels)) {
          const next = body.enabledModels.filter((id) => typeof id === 'string' && (validIds ? validIds.has(id) : true));
          current.enabledModels = [...new Set(next)];
        }
        return current;
      });
      sendJson(res, 200, await buildState());
      return;
    }

    if (path === '/usage' && method === 'GET') {
      const { client } = await apiForCurrentKey();
      const [usage, key] = await Promise.all([client.usage(), client.key().catch(() => null)]);
      sendJson(res, 200, {
        balanceUsd: usage.balance_usd,
        creditedUsd: usage.credited_usd,
        spentUsd: usage.spent_usd,
        recentAttempts: (usage.recent_attempts || []).map((attempt) => ({
          requestId: attempt.request_id,
          deployment: attempt.deployment,
          model: attempt.model,
          outcome: attempt.outcome,
          inputTokens: attempt.input_tokens,
          outputTokens: attempt.output_tokens,
          costUsd: attempt.cost_usd,
          inferenceCostUsd: attempt.inference_cost_usd,
          billingSource: attempt.billing_source,
          at: attempt.at,
        })),
        key: key?.data ? {
          label: key.data.label,
          usage: key.data.usage,
          limit: key.data.limit,
          limitRemaining: key.data.limit_remaining,
          expiresAt: key.data.expires_at,
          rateLimit: key.data.rate_limit,
        } : null,
      });
      return;
    }

    if (path === '/route' && method === 'GET') {
      const modelId = q.get('model') || '';
      if (!modelId) throw new HttpError(400, 'missing_model', 'model is required');
      const { client } = await apiForCurrentKey();
      const controls = providerControls(state.read(), modelId);
      let route;
      try {
        route = await client.route(modelId, controls);
      } catch (error) {
        if (controls && error instanceof ApiError && error.status === 400 && /provider filter|routerplus/i.test(error.message)) {
          route = await client.route(modelId);
        } else {
          throw error;
        }
      }
      sendJson(res, 200, route);
      return;
    }

    if (path.startsWith('/console/')) {
      if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Method not allowed');
      const session = await sessionCookie();
      try {
        if (path === '/console/overview') {
          sendJson(res, 200, { ...(await consoleClient.overview(session.cookie)), email: session.email });
          return;
        }
        if (path === '/console/usage') {
          sendJson(res, 200, { ...(await consoleClient.usage(session.cookie, { group: q.get('group') || 'model', range: q.get('range') || 'mtd', force: q.get('force') === '1' })), email: session.email });
          return;
        }
        if (path === '/console/logs') {
          sendJson(res, 200, {
            ...(await consoleClient.logs(session.cookie, {
              outcome: q.get('outcome') || undefined,
              page: q.get('page') ? Number(q.get('page')) : undefined,
              q: q.get('q') || undefined,
              req: q.get('req') || undefined,
              force: q.get('force') === '1',
            })),
            email: session.email,
          });
          return;
        }
        if (path === '/console/pass') {
          sendJson(res, 200, { ...(await consoleClient.pass(session.cookie, { force: q.get('force') === '1' })), email: session.email });
          return;
        }
      } catch (error) {
        if (error instanceof SigninRequiredError) throw new HttpError(401, 'signin_required', 'Your RouterPlus session expired; sign in again');
        throw error;
      }
      throw new HttpError(404, 'not_found', 'Unknown console page');
    }

    if (path === '/session/import' && method === 'POST') {
      const found = findSession();
      if (!found) throw new HttpError(404, 'session_not_found', 'No RouterPlus session found in Zen/Firefox/Chrome. Sign in at app.routerplus.com in your browser, then try again.');
      const me = await saveSession(found.cookie);
      sendJson(res, 200, { state: await buildState(), source: found.source, email: me.email });
      return;
    }

    if (path === '/session/paste' && method === 'POST') {
      const body = await readJson(req);
      const cookie = normalizePastedCookie(body.cookie);
      if (!cookie) throw new HttpError(400, 'invalid_cookie', 'Paste the RouterPlus cookie (tm_s=...) from your browser');
      const me = await saveSession(cookie);
      sendJson(res, 200, { state: await buildState(), email: me.email });
      return;
    }

    if (path === '/session/open' && method === 'POST') {
      openExternal(`${APP_BASE}/login`);
      sendJson(res, 200, { opened: true, url: `${APP_BASE}/login` });
      return;
    }

    if (path === '/session' && method === 'DELETE') {
      await credentials.unsetSession();
      consoleClient.clearCache();
      sendJson(res, 200, await buildState());
      return;
    }

    if (path === '/refresh' && method === 'POST') {
      consoleClient.clearCache();
      catalog.clear();
      sendJson(res, 200, { ok: true });
      return;
    }

    throw new HttpError(404, 'not_found', 'Unknown endpoint');
  }

  return async function handler(req, res) {
    try {
      await handle(req, res);
    } catch (error) {
      if (res.writableEnded || res.destroyed) return;
      const status = Number.isInteger(error?.status) ? error.status : 500;
      const code = error?.code || 'internal_error';
      const message = error?.message || 'Internal error';
      if (status >= 500) logger?.warn?.(`dsh-routerplus: ${code}: ${message}`);
      sendJson(res, status, { error: { code, message } });
    }
  };
}

export function installHttpRoutes(scope, deps) {
  const handler = createHandler(deps);
  return scope.webServer.register({
    kind: 'prefix',
    path: V1_PREFIX,
    auth: 'required',
    handler,
  });
}

export { PLUGIN_ID };
