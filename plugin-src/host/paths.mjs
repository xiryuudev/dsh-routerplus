import { homedir } from 'node:os';
import { join } from 'node:path';

export const PACKAGE_NAME = 'dsh-routerplus';
export const PLUGIN_ID = 'routerplus';
export const PROVIDER_ID = 'dsh-routerplus';
export const DISPLAY_NAME = 'RouterPlus';
export const API_BASE = 'https://api.routerplus.com';
export const APP_BASE = 'https://app.routerplus.com';
export const API_KEY_REF = 'ROUTERPLUS_API_KEY';
export const SESSION_REF = 'ROUTERPLUS_SESSION';

export function resolveDataDir(env = process.env) {
  return env.ROUTERPLUS_DATA_DIR || join(homedir(), '.dsh', 'integrations', PACKAGE_NAME);
}
