import { credentialRef } from '@deepseek-ai/dsh-credentials';
import { launchEnvironmentOf } from '@deepseek-ai/dsh-launch-environment';

import { API_KEY_REF, SESSION_REF } from './paths.mjs';

/** Read and write plugin credentials through the host credential service. */
export function createCredentialAccess(ctx) {
  const service = () => ctx.get?.('credentials');

  async function resolveRef(name) {
    const credentials = service();
    if (credentials) return (await credentials.resolve(credentialRef(name)))?.value;
    return launchEnvironmentOf(ctx).get(name)?.value;
  }

  async function setRef(name, value) {
    const credentials = service();
    if (!credentials) throw new Error('Credential service is not available');
    await credentials.set(credentialRef(name), value);
  }

  async function unsetRef(name) {
    const credentials = service();
    if (credentials) await credentials.unset(credentialRef(name));
  }

  async function describeRef(name) {
    const credentials = service();
    if (credentials) return credentials.describe(credentialRef(name));
    return { configured: Boolean(launchEnvironmentOf(ctx).get(name)?.value), writable: false };
  }

  return {
    async apiKey() {
      const value = await resolveRef(API_KEY_REF);
      return typeof value === 'string' && value.trim() ? value.trim() : undefined;
    },
    async setApiKey(value) {
      await setRef(API_KEY_REF, value);
    },
    async unsetApiKey() {
      await unsetRef(API_KEY_REF);
    },
    describeApiKey() {
      return describeRef(API_KEY_REF);
    },
    async session() {
      const raw = await resolveRef(SESSION_REF);
      if (typeof raw !== 'string' || !raw) return undefined;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.cookie === 'string' && parsed.cookie) return parsed;
      } catch { /* plain cookie string fallback */ }
      return { cookie: raw, email: null, importedAt: null };
    },
    async setSession(session) {
      await setRef(SESSION_REF, JSON.stringify(session));
    },
    async unsetSession() {
      await unsetRef(SESSION_REF);
    },
    describeSession() {
      return describeRef(SESSION_REF);
    },
  };
}
