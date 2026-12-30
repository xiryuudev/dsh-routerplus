import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { API_BASE, APP_BASE } from './paths.mjs';
import { fetchPublicCatalog } from './routerplus-api.mjs';
import { decodeEntities, money, ms, percent, stripTags } from './html.mjs';
import { reasoningInfo } from './reasoning.mjs';

const CATALOG_TTL_MS = 6 * 60 * 60 * 1000;
const STATS_TTL_MS = 24 * 60 * 60 * 1000;

function normName(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function num(value) {
  return value === null || value === undefined ? null : money(value);
}

export function normalizeModel(raw) {
  const pricing = raw.pricing_usd_per_million || {};
  const providers = Array.isArray(raw.providers) ? raw.providers.map((provider) => {
    const price = provider.pricing_usd_per_million || {};
    return {
      id: provider.id,
      name: provider.name || provider.id,
      dialect: provider.dialect || 'openai',
      retention: provider.prompt_logging === 'retained' ? 'retained' : 'none',
      prompt: num(price.prompt),
      cached: num(price.cached_prompt),
      cacheWrite: num(price.cache_write),
      completion: num(price.completion),
    };
  }) : [];
  return {
    id: raw.id,
    name: raw.display_name || raw.id,
    lab: typeof raw.lab === 'string' ? raw.lab : raw.lab?.name || '',
    released: raw.released || null,
    weights: raw.weights || null,
    inputModalities: raw.input_modalities || ['text'],
    reasoning: reasoningInfo(raw.id) || null,
    outputModalities: raw.output_modalities || ['text'],
    contextLength: raw.context_length || null,
    maxOutputTokens: raw.max_output_tokens || null,
    prompt: num(pricing.prompt),
    cached: num(pricing.cached_prompt),
    completion: num(pricing.completion),
    providers,
    zdr: Array.isArray(raw.served_by) ? raw.served_by.filter((item) => item.zdr).map((item) => item.id) : [],
    freeUntil: raw.free_until || null,
    discountPercent: raw.discount_percent ?? null,
  };
}

export function isChatModel(model) {
  return model.outputModalities.includes('text');
}

/** Parse the server-rendered per-model page: provider TTFB p50, uptime and limits. */
export function parseModelPage(html) {
  const stats = [];
  const blocks = String(html).split('<details class="pr"').slice(1);
  for (const rawBlock of blocks) {
    const block = rawBlock.split('</details>')[0];
    const name = stripTags(/<span class="nm">([\s\S]*?)<\/span>/.exec(block)?.[1] || '');
    if (!name) continue;
    const summary = /<summary>([\s\S]*?)<\/summary>/.exec(block)?.[1] || block;
    const values = [...summary.matchAll(/<span class="nv[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => stripTags(match[1]));
    const titles = [...summary.matchAll(/<span class="nv[^"]*"[^>]*title="([^"]*)"/g)].map((match) => decodeEntities(match[1]));
    const detail = {};
    for (const match of block.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) {
      detail[stripTags(match[1])] = stripTags(match[2]);
    }
    stats.push({
      name,
      prompt: num(titles[0] ?? values[0]),
      cached: num(titles[1] ?? values[1]),
      completion: num(titles[2] ?? values[2]),
      ttfbMs: ms(values[3]),
      uptime: percent(values[4]),
      context: detail.Context || null,
      maxOutput: detail['Max output'] || null,
      retention: /zero|none/i.test(detail['Data retention'] || '') ? 'none' : (detail['Data retention'] ? 'retained' : null),
      zdr: /zero/i.test(detail['Data retention'] || ''),
    });
  }
  return stats;
}

function readJsonCache(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

function writeJsonCache(file, value) {
  try {
    mkdirSync(join(file, '..'), { recursive: true, mode: 0o700 });
    writeFileSync(file, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 });
  } catch { /* cache is best-effort */ }
}

export function createCatalog({ dataDir, fetchImpl = fetch, appBase = APP_BASE, apiBase = API_BASE, now = () => Date.now(), getApiKey }) {
  const cacheDir = join(dataDir, 'cache');
  const catalogFile = join(cacheDir, 'catalog.json');
  const authFile = join(cacheDir, 'auth-models.json');
  let catalog;
  let authCache;
  let loading;
  let forceNext = false;
  const detailCache = new Map();

  async function loadAuthModels({ force = false } = {}) {
    if (!force) {
      if (authCache) return authCache;
      const cached = readJsonCache(authFile);
      if (cached && now() - cached.fetchedAt < CATALOG_TTL_MS && cached.models) {
        authCache = cached;
        return authCache;
      }
    }
    const key = await getApiKey?.().catch(() => undefined);
    if (!key) return authCache || readJsonCache(authFile);
    try {
      const response = await fetchImpl(`${apiBase}/v1/models`, {
        headers: { authorization: `Bearer ${key}`, accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const models = {};
      for (const row of payload.data || []) {
        models[row.id] = {
          inputModalities: row.architecture?.input_modalities || null,
          outputModalities: row.architecture?.output_modalities || null,
          ownedBy: row.owned_by || null,
        };
      }
      authCache = { fetchedAt: now(), models };
      writeJsonCache(authFile, authCache);
      return authCache;
    } catch {
      return authCache || readJsonCache(authFile);
    }
  }

  function merged(loaded, auth) {
    return loaded.models.map((model) => {
      const base = { ...model, reasoning: reasoningInfo(model.id) || null };
      if (!auth?.models) return base;
      const info = auth.models[model.id];
      if (!info) return { ...base, available: false };
      return {
        ...base,
        inputModalities: info.inputModalities?.length ? info.inputModalities : model.inputModalities,
        outputModalities: info.outputModalities?.length ? info.outputModalities : model.outputModalities,
        available: true,
      };
    });
  }

  async function load({ force = false } = {}) {
    if (forceNext) { force = true; forceNext = false; }
    if (!force) {
      if (catalog) {
        const auth = await loadAuthModels();
        return { ...catalog, models: merged(catalog, auth) };
      }
      const cached = readJsonCache(catalogFile);
      if (cached && now() - cached.fetchedAt < CATALOG_TTL_MS && Array.isArray(cached.models)) {
        catalog = { fetchedAt: cached.fetchedAt, gateway: cached.gateway, models: cached.models };
        const auth = await loadAuthModels();
        return { ...catalog, models: merged(catalog, auth) };
      }
    }
    if (loading && !force) return loading;
    loading = (async () => {
      const [raw, auth] = await Promise.all([fetchPublicCatalog(fetchImpl), loadAuthModels({ force })]);
      const models = (raw.models || []).map(normalizeModel);
      catalog = { fetchedAt: now(), gateway: raw.gateway || null, models };
      writeJsonCache(catalogFile, catalog);
      return { ...catalog, models: merged(catalog, auth) };
    })();
    try {
      return await loading;
    } finally {
      loading = undefined;
    }
  }

  async function list() {
    const loaded = await load();
    return loaded.models.filter(isChatModel);
  }

  async function get(modelId) {
    const loaded = await load();
    return loaded.models.find((model) => model.id === modelId);
  }

  async function stats(modelId, { force = false } = {}) {
    const file = join(cacheDir, `stats-${modelId.replace(/[^a-zA-Z0-9._-]/g, '_')}.json`);
    if (!force) {
      const memory = detailCache.get(modelId);
      if (memory && now() - memory.fetchedAt < STATS_TTL_MS) return memory.stats;
      const cached = readJsonCache(file);
      if (cached && now() - cached.fetchedAt < STATS_TTL_MS && Array.isArray(cached.stats)) {
        detailCache.set(modelId, cached);
        return cached.stats;
      }
    }
    const response = await fetchImpl(`${appBase}/models/${encodeURIComponent(modelId)}`, {
      headers: { accept: 'text/html' },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`Model page returned HTTP ${response.status}`);
    const parsed = parseModelPage(await response.text());
    const entry = { fetchedAt: now(), stats: parsed };
    detailCache.set(modelId, entry);
    writeJsonCache(file, entry);
    return parsed;
  }

  async function detail(modelId, { force = false } = {}) {
    const model = await get(modelId);
    if (!model) return undefined;
    let pageStats = [];
    let statsError = null;
    try {
      pageStats = await stats(modelId, { force });
    } catch (error) {
      statsError = error.message;
    }
    const byName = new Map(pageStats.map((stat) => [normName(stat.name), stat]));
    const providers = model.providers.map((provider) => {
      const stat = byName.get(normName(provider.name));
      return {
        ...provider,
        ttfbMs: stat?.ttfbMs ?? null,
        uptime: stat?.uptime ?? null,
        pageContext: stat?.context ?? null,
        pageMaxOutput: stat?.maxOutput ?? null,
        zdr: stat ? stat.zdr : null,
      };
    });
    return { ...model, providers, statsFetchedAt: statsError ? null : now(), statsError };
  }

  function clear() {
    catalog = undefined;
    authCache = undefined;
    detailCache.clear();
    forceNext = true;
  }

  return { load, list, get, detail, stats, clear, parseModelPage };
}
