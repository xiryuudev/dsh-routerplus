import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { normalizeOverride, providerControls } from '../plugin-src/host/providers.mjs';
import { createStateStore, normalizeState } from '../plugin-src/host/state.mjs';
import { cookieHeaderFromRows, normalizePastedCookie } from '../plugin-src/host/browser-session.mjs';
import { parseModelPage } from '../plugin-src/host/catalog.mjs';

test('normalizeOverride keeps enabled providers in order and deduplicates', () => {
  assert.equal(normalizeOverride({ enabled: [], order: [] }), undefined);
  assert.deepEqual(
    normalizeOverride({ enabled: ['b', 'a', 'b'], order: ['a', 'x', 'b'], failover: false }),
    { enabled: ['b', 'a'], order: ['a', 'x', 'b'], failover: false },
  );
});

test('providerControls returns request-level provider object only for configured models', () => {
  const state = {
    providers: {
      m1: { enabled: ['p2', 'p1'], order: ['p2', 'p1'], failover: false },
      m2: { enabled: [], order: [] },
      m3: { enabled: ['p2'], order: ['p1', 'p2'], failover: true },
    },
  };
  assert.deepEqual(providerControls(state, 'm1'), { only: ['p2', 'p1'], order: ['p2', 'p1'], allow_fallbacks: false });
  assert.equal(providerControls(state, 'm2'), undefined);
  assert.deepEqual(providerControls(state, 'm3'), { only: ['p2'], order: ['p2'], allow_fallbacks: true });
  assert.equal(providerControls(state, 'unknown'), undefined);
});

test('state store persists settings atomically and normalizes invalid values', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rp-state-'));
  try {
    const store = createStateStore(dir);
    assert.equal(store.read().protocol, 'chat');
    await store.update((state) => ({ ...state, protocol: 'messages', enabledModels: ['m1', 'm1', 3], providers: { m1: { enabled: ['p1'], order: ['p1'] } } }));
    const reloaded = createStateStore(dir).read();
    assert.equal(reloaded.protocol, 'messages');
    assert.deepEqual(reloaded.enabledModels, ['m1']);
    assert.deepEqual(reloaded.providers.m1, { enabled: ['p1'], order: ['p1'], failover: true });
    assert.equal(normalizeState({ protocol: 'bogus' }).protocol, 'chat');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cookie helpers pick the newest RouterPlus session rows and accept pasted cookies', () => {
  const rows = [
    { name: 'tm_s', value: 'old', lastAccessed: 1 },
    { name: 'tm_s', value: 'new', lastAccessed: 5 },
    { name: '__session', value: 'sess', lastAccessed: 2 },
    { name: 'ph_tracking', value: 'x', lastAccessed: 9 },
    { name: '__client_uat', value: '123', lastAccessed: 1 },
  ];
  assert.equal(cookieHeaderFromRows(rows), 'tm_s=new; __session=sess; __client_uat=123');
  assert.equal(cookieHeaderFromRows([{ name: '__session', value: 'sess' }]), null);
  assert.equal(normalizePastedCookie('Cookie: tm_s=abc; __session=def'), 'tm_s=abc; __session=def');
  assert.equal(normalizePastedCookie('abc.def.ghi'), 'tm_s=abc.def.ghi');
  assert.equal(normalizePastedCookie(''), null);
});

test('parseModelPage extracts TTFB, uptime, price and retention per provider', () => {
  const html = `
  <div class="ptab">
    <details class="pr" data-route="0" data-price="0.36" data-ttfb="1903.6">
      <summary>
        <span class="nm">Inference.net</span>
        <span class="nv" title="$0.140000">$0.14</span><span class="nv" title="$0.006000">$0.006</span>
        <span class="nv b" title="$0.220000">$0.22</span><span class="nv">1,904 ms</span>
        <span class="nv">99.94%</span>
      </summary>
      <div class="pdx"><dl>
        <div><dt>Context</dt><dd>1.04M</dd></div>
        <div><dt>Max output</dt><dd>944K</dd></div>
        <div><dt>Data retention</dt><dd>Zero retention</dd></div>
      </dl></div>
    </details>
    <details class="pr" data-route="1" data-price="0.4" data-ttfb="700">
      <summary>
        <span class="nm">Bitdeer AI</span>
        <span class="nv" title="$0.100000">$0.10</span><span class="nv" title="$0.002000">$0.002</span>
        <span class="nv b" title="$0.400000">$0.40</span><span class="nv">700 ms</span>
        <span class="nv">–</span>
      </summary>
      <div class="pdx"><dl><div><dt>Data retention</dt><dd>Retained</dd></div></dl></div>
    </details>
  </div>`;
  const parsed = parseModelPage(html);
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], {
    name: 'Inference.net', prompt: 0.14, cached: 0.006, completion: 0.22,
    ttfbMs: 1904, uptime: 99.94, context: '1.04M', maxOutput: '944K', retention: 'none', zdr: true,
  });
  assert.equal(parsed[1].ttfbMs, 700);
  assert.equal(parsed[1].uptime, null);
  assert.equal(parsed[1].retention, 'retained');
});
