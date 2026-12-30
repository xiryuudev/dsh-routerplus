import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PROTOCOLS, normalizeOverride } from './providers.mjs';

const EMPTY_STATE = {
  version: 1,
  protocol: 'chat',
  enabledModels: [],
  providers: {},
  updatedAt: null,
};

export function normalizeState(value) {
  const source = value && typeof value === 'object' ? value : {};
  const enabledModels = Array.isArray(source.enabledModels)
    ? [...new Set(source.enabledModels.filter((id) => typeof id === 'string' && id.length > 0))]
    : [];
  const providers = {};
  if (source.providers && typeof source.providers === 'object') {
    for (const [modelId, override] of Object.entries(source.providers)) {
      const normalized = normalizeOverride(override);
      if (normalized) providers[modelId] = normalized;
    }
  }
  return {
    version: 1,
    protocol: PROTOCOLS.includes(source.protocol) ? source.protocol : 'chat',
    enabledModels,
    providers,
    updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : null,
  };
}

/** Small JSON state store with serialized atomic writes. */
export function createStateStore(dataDir, { readFile = readFileSync, writeFile = writeFileSync, rename = renameSync } = {}) {
  const file = join(dataDir, 'state.json');
  let state = { ...EMPTY_STATE };
  let writing = Promise.resolve();
  const listeners = new Set();

  function load() {
    try {
      state = normalizeState(JSON.parse(readFile(file, 'utf8')));
    } catch (error) {
      if (error?.code !== 'ENOENT') state = { ...EMPTY_STATE };
    }
    return state;
  }

  function read() {
    return structuredClone(state);
  }

  function persist(next) {
    const task = writing.then(() => {
      mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      const temp = `${file}.${process.pid}.tmp`;
      writeFile(temp, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      rename(temp, file);
    });
    writing = task.catch(() => {});
    return task;
  }

  async function update(mutator) {
    const next = normalizeState(mutator(structuredClone(state)));
    next.updatedAt = new Date().toISOString();
    state = next;
    await persist(next);
    for (const listener of listeners) {
      try { listener(read()); } catch { /* listeners cannot fail the write */ }
    }
    return read();
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  load();
  return { file, load, read, update, subscribe };
}
