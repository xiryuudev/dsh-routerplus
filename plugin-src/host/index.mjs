import { readFileSync } from 'node:fs';

import { createAdapter, RouterPlusAdapter } from './adapter.mjs';
import { createCatalog } from './catalog.mjs';
import { createConsoleClient } from './console.mjs';
import { createCredentialAccess } from './credentials.mjs';
import { installHttpRoutes } from './http.mjs';
import { DISPLAY_NAME, PROVIDER_ID, resolveDataDir } from './paths.mjs';
import { createStateStore } from './state.mjs';

export const name = 'llm-routerplus';
export const inject = ['llm'];

export { RouterPlusAdapter, createAdapter };

export function apply(ctx, _config = {}) {
  const dataDir = resolveDataDir();
  const state = createStateStore(dataDir);
  const credentials = createCredentialAccess(ctx);
  const catalog = createCatalog({ dataDir, getApiKey: () => credentials.apiKey() });
  const consoleClient = createConsoleClient();

  const readImage = (ref) => {
    const attachments = ctx.get('attachments');
    const hostPath = attachments?.imageHostPath?.(ref);
    if (!hostPath) return undefined;
    return { data: readFileSync(hostPath), mediaType: ref.mediaType };
  };

  const adapter = new RouterPlusAdapter({ state, credentials, catalog, readImage, logger: ctx.logger });

  let registration;
  ctx.effect(() => {
    registration = ctx.llm.registerAdapter([PROVIDER_ID], adapter);
    return () => {
      try { registration?.(); } catch { /* already disposed */ }
      registration = undefined;
    };
  }, 'dsh-routerplus: llm adapter');

  ctx.effect(() => state.subscribe(() => {
    try {
      registration?.replace([PROVIDER_ID]);
      ctx.emit?.('llm/models-updated', PROVIDER_ID);
    } catch (error) {
      ctx.logger?.warn?.(`dsh-routerplus: could not refresh model list: ${error.message}`);
    }
  }), 'dsh-routerplus: model list refresh');

  catalog.load().catch((error) => {
    ctx.logger?.warn?.(`dsh-routerplus: catalog preload failed: ${error.message}`);
  });

  ctx.inject(['webServer'], (httpCtx) => {
    httpCtx.effect(() => installHttpRoutes(httpCtx, {
      state,
      catalog,
      credentials,
      consoleClient,
      logger: ctx.logger,
    }), 'dsh-routerplus: http routes');
  });
}

export { DISPLAY_NAME, PROVIDER_ID };
