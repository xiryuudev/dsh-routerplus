import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createHandler, V1_PREFIX } from '../plugin-src/host/http.mjs';
import { createStateStore } from '../plugin-src/host/state.mjs';
import { SigninRequiredError } from '../plugin-src/host/console.mjs';

const models = [
  { id: 'deepseek/v4', name: 'DeepSeek V4', lab: 'DeepSeek', inputModalities: ['text'], outputModalities: ['text'], contextLength: 1000000, maxOutputTokens: 8192, prompt: 0.14, cached: 0.006, completion: 0.22, providers: [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }] },
  { id: 'other/model', name: 'Other', lab: 'Other', inputModalities: ['text'], outputModalities: ['text'], contextLength: 128000, maxOutputTokens: 4096, prompt: 1, cached: 0.1, completion: 2, providers: [{ id: 'p1', name: 'P1' }] },
];

function makeServer({ key, session, fetchImpl, findSession, consoleClient } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'rp-http-'));
  const state = createStateStore(dir);
  const mem = { key, session };
  const credentials = {
    apiKey: async () => mem.key,
    setApiKey: async (value) => { mem.key = value; },
    unsetApiKey: async () => { mem.key = undefined; },
    describeApiKey: async () => ({ configured: Boolean(mem.key), writable: true, masked: mem.key ? 'tm_vk_***' : null }),
    session: async () => mem.session,
    setSession: async (value) => { mem.session = value; },
    unsetSession: async () => { mem.session = undefined; },
  };
  const catalog = {
    list: async () => models,
    get: async (id) => models.find((model) => model.id === id),
    detail: async (id) => {
      const model = models.find((item) => item.id === id);
      return model ? { ...model, providers: model.providers.map((provider) => ({ ...provider, ttfbMs: 900, uptime: 99.9, retention: 'none' })) } : undefined;
    },
    clear() {},
  };
  const fakeConsole = consoleClient || {
    me: async () => ({ email: 'user@example.com', balanceUsd: 0 }),
    overview: async () => ({ figures: [], spendBars: [], where: [], recent: [] }),
    usage: async () => ({ figures: [], rows: [] }),
    logs: async () => ({ rows: [], counts: {}, detail: null }),
    pass: async () => ({ hasPass: true, usedUsd: 1, allowanceUsd: 125 }),
    clearCache() {},
  };
  const defaultFetch = async (url, init = {}) => {
    if (url.endsWith('/v1/models')) {
      return init.headers?.authorization === 'Bearer bad'
        ? new Response(JSON.stringify({ error: { code: 'auth', message: 'invalid API key' } }), { status: 401, headers: { 'content-type': 'application/json' } })
        : new Response(JSON.stringify({ object: 'list', data: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.endsWith('/v1/usage')) {
      return new Response(JSON.stringify({ balance_usd: 1.5, credited_usd: 2, spent_usd: 0.5, recent_attempts: [{ request_id: 'r1', deployment: 'p1', model: 'deepseek/v4', outcome: 'completed', input_tokens: 10, output_tokens: 5, cost_usd: 0.01, billing_source: 'house', at: '2026-12-30T00:00:00Z' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.endsWith('/v1/key')) {
      return new Response(JSON.stringify({ data: { label: 'Test', usage: 0, limit: null, rate_limit: { requests: 300, interval: '1m' } } }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const handler = createHandler({
    state, catalog, credentials,
    consoleClient: fakeConsole,
    fetchImpl: fetchImpl || defaultFetch,
    logger: { warn() {} },
    findBrowserSession: findSession || (() => null),
  });
  const server = createServer((req, res) => handler(req, res));
  return { dir, state, mem, server };
}

async function start(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}${V1_PREFIX}`;
  return {
    base,
    async call(path, { method = 'GET', body } = {}) {
      const response = await fetch(`${base}${path}`, {
        method,
        headers: body !== undefined ? { 'content-type': 'application/json' } : {},
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const data = await response.json();
      return { status: response.status, data };
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('state, API key and settings routes', async () => {
  const { server, dir } = makeServer();
  const client = await start(server);
  try {
    let res = await client.call('/state');
    assert.equal(res.status, 200);
    assert.equal(res.data.apiKey.configured, false);
    assert.equal(res.data.protocol, 'chat');
    assert.deepEqual(res.data.enabledModels, []);

    res = await client.call('/apikey', { method: 'PUT', body: { key: 'bad' } });
    assert.equal(res.status, 400);
    assert.equal(res.data.error.code, 'invalid_key');

    res = await client.call('/apikey', { method: 'PUT', body: { key: 'tm_vk_good' } });
    assert.equal(res.status, 200);
    assert.equal(res.data.apiKey.configured, true);

    res = await client.call('/settings', { method: 'PUT', body: { protocol: 'messages', enabledModels: ['deepseek/v4', 'nope'] } });
    assert.equal(res.status, 200);
    assert.equal(res.data.protocol, 'messages');
    assert.deepEqual(res.data.enabledModels, ['deepseek/v4']);

    res = await client.call('/settings', { method: 'PUT', body: { protocol: 'bad' } });
    assert.equal(res.status, 400);
    assert.equal(res.data.error.code, 'invalid_protocol');
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('catalog, model detail and per-model provider overrides', async () => {
  const { server, dir } = makeServer();
  const client = await start(server);
  try {
    let res = await client.call('/catalog');
    assert.equal(res.status, 200);
    assert.equal(res.data.models.length, 2);

    res = await client.call('/model?model=deepseek/v4');
    assert.equal(res.status, 200);
    assert.equal(res.data.model.providers[0].ttfbMs, 900);
    assert.equal(res.data.override, null);

    res = await client.call('/model/providers', { method: 'PUT', body: { model: 'deepseek/v4', enabled: ['p2', 'p1'], order: ['p2', 'p1'], failover: false } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.override, { enabled: ['p2', 'p1'], order: ['p2', 'p1'], failover: false });
    assert.deepEqual(res.data.state.providers['deepseek/v4'], { enabled: ['p2', 'p1'], order: ['p2', 'p1'], failover: false });

    res = await client.call('/model?model=deepseek/v4');
    assert.deepEqual(res.data.controls, { only: ['p2', 'p1'], order: ['p2', 'p1'], allow_fallbacks: false });

    res = await client.call('/model/providers', { method: 'PUT', body: { model: 'deepseek/v4', enabled: ['nope'], order: ['nope'] } });
    assert.equal(res.status, 400);
    assert.equal(res.data.error.code, 'unknown_provider');

    res = await client.call('/model/providers', { method: 'PUT', body: { model: 'deepseek/v4', reset: true } });
    assert.equal(res.status, 200);
    assert.equal(res.data.override, null);
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('API usage route requires a key and maps /v1/usage', async () => {
  const { server, dir } = makeServer({ key: 'tm_vk_good' });
  const client = await start(server);
  try {
    const res = await client.call('/usage');
    assert.equal(res.status, 200);
    assert.equal(res.data.balanceUsd, 1.5);
    assert.equal(res.data.recentAttempts[0].requestId, 'r1');
    assert.equal(res.data.recentAttempts[0].costUsd, 0.01);
    assert.equal(res.data.key.label, 'Test');
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
  const empty = makeServer();
  const client2 = await start(empty.server);
  try {
    const res = await client2.call('/usage');
    assert.equal(res.status, 409);
    assert.equal(res.data.error.code, 'api_key_missing');
  } finally {
    await client2.close();
    rmSync(empty.dir, { recursive: true, force: true });
  }
});

test('console routes require a session; paste and import store a validated session', async () => {
  const { server, dir, mem } = makeServer({
    findSession: () => ({ cookie: 'tm_s=from-browser', source: 'firefox' }),
    consoleClient: {
      me: async (cookie) => (cookie.includes('tm_s=good') || cookie.includes('tm_s=from-browser') ? { email: 'user@example.com', balanceUsd: 0 } : null),
      overview: async () => ({ figures: [{ key: 'Balance', value: '$0.00', detail: '', kind: 'usd', number: 0 }], spendBars: [], where: [], recent: [] }),
      usage: async () => ({ figures: [], rows: [] }),
      logs: async () => ({ rows: [], counts: {}, detail: null }),
      pass: async () => ({ hasPass: true, usedUsd: 13.18, allowanceUsd: 125, usedPercent: 11, planName: 'RouterPlus Pass' }),
      clearCache() {},
    },
  });
  const client = await start(server);
  try {
    let res = await client.call('/console/overview');
    assert.equal(res.status, 401);
    assert.equal(res.data.error.code, 'signin_required');

    res = await client.call('/session/paste', { method: 'POST', body: { cookie: 'tm_s=bad' } });
    assert.equal(res.status, 401);
    assert.equal(res.data.error.code, 'session_invalid');

    res = await client.call('/session/paste', { method: 'POST', body: { cookie: 'tm_s=good' } });
    assert.equal(res.status, 200);
    assert.equal(res.data.email, 'user@example.com');
    assert.equal(res.data.state.session.signedIn, true);
    assert.equal(res.data.state.session.email, 'user@example.com');

    res = await client.call('/console/overview');
    assert.equal(res.status, 200);
    assert.equal(res.data.figures[0].key, 'Balance');

    res = await client.call('/console/pass');
    assert.equal(res.status, 200);
    assert.equal(res.data.usedUsd, 13.18);

    res = await client.call('/session/import', { method: 'POST' });
    assert.equal(res.status, 200);
    assert.equal(res.data.email, 'user@example.com');

    res = await client.call('/session', { method: 'DELETE' });
    assert.equal(res.status, 200);
    assert.equal(res.data.session.signedIn, false);
    assert.equal(mem.session, undefined);

    res = await client.call('/session/import', { method: 'POST' });
    assert.equal(res.status, 200);
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
