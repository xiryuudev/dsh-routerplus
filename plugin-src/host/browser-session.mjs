import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { DatabaseSync } from 'node:sqlite';

const WANTED = [
  'tm_s',
  '__session',
  '__session__x4jk044',
  '__Host-rp_clerk_client',
  '__Host-rp_login_browser',
  '__client_uat',
  '__client_uat__x4jk044',
  'tm_in',
];

function listDirs(base) {
  try {
    return readdirSync(base, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => join(base, entry.name));
  } catch {
    return [];
  }
}

function existing(path) {
  try { return existsSync(path) && statSync(path).isFile(); } catch { return false; }
}

function copyDb(source) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-routerplus-cookies-'));
  const target = join(dir, 'cookies.sqlite');
  copyFileSync(source, target);
  for (const suffix of ['-wal', '-shm']) {
    if (existing(`${source}${suffix}`)) copyFileSync(`${source}${suffix}`, `${target}${suffix}`);
  }
  return { dir, target };
}

function firefoxProfiles(home) {
  const roots = [
    join(home, '.zen'),
    join(home, '.config', 'zen'),
    join(home, '.mozilla', 'firefox'),
    join(home, '.var', 'app', 'app.zen_browser.zen', '.zen'),
    join(home, 'snap', 'firefox', 'common', '.mozilla', 'firefox'),
  ];
  const out = [];
  for (const root of roots) {
    for (const dir of listDirs(root)) {
      const db = join(dir, 'cookies.sqlite');
      if (existing(db)) out.push(db);
    }
  }
  return out;
}

function chromiumProfiles(home) {
  const roots = [
    join(home, '.config', 'google-chrome'),
    join(home, '.config', 'chromium'),
    join(home, '.config', 'BraveSoftware', 'Brave-Browser'),
    join(home, '.var', 'app', 'com.google.Chrome', 'config', 'google-chrome'),
    join(home, '.var', 'app', 'org.chromium.Chromium', 'config', 'chromium'),
  ];
  const out = [];
  for (const root of roots) {
    for (const dir of listDirs(root)) {
      const db = join(dir, 'Cookies');
      if (existing(db)) out.push(db);
    }
  }
  return out;
}

function readFirefox(dbPath) {
  const { dir, target } = copyDb(dbPath);
  let db;
  try {
    db = new DatabaseSync(target, { readOnly: true });
    const rows = db.prepare('SELECT name, value, host, expiry, lastAccessed FROM moz_cookies WHERE host LIKE ? ORDER BY lastAccessed DESC').all('%routerplus.com');
    return rows;
  } catch {
    return [];
  } finally {
    try { db?.close(); } catch { /* ignore */ }
    rmSync(dir, { recursive: true, force: true });
  }
}

function readChromium(dbPath) {
  const { dir, target } = copyDb(dbPath);
  let db;
  try {
    db = new DatabaseSync(target, { readOnly: true });
    const rows = db.prepare('SELECT name, value, host_key AS host, expires_utc AS expiry, last_access_utc AS lastAccessed FROM cookies WHERE host_key LIKE ? ORDER BY last_access_utc DESC').all('%routerplus.com');
    return rows.filter((row) => typeof row.value === 'string' && !row.value.startsWith('v10') && !row.value.startsWith('v11'));
  } catch {
    return [];
  } finally {
    try { db?.close(); } catch { /* ignore */ }
    rmSync(dir, { recursive: true, force: true });
  }
}

export function cookieHeaderFromRows(rows) {
  const byName = new Map();
  for (const row of rows) {
    if (!WANTED.includes(row.name) || !row.value) continue;
    const current = byName.get(row.name);
    if (!current || (row.lastAccessed ?? 0) > (current.lastAccessed ?? 0)) byName.set(row.name, row);
  }
  if (!byName.has('tm_s')) return null;
  const order = ['tm_s', '__session', '__session__x4jk044', '__Host-rp_clerk_client', '__Host-rp_login_browser', '__client_uat', '__client_uat__x4jk044', 'tm_in'];
  const parts = [];
  for (const name of order) {
    const row = byName.get(name);
    if (row) parts.push(`${name}=${row.value}`);
  }
  return parts.join('; ');
}

export function normalizePastedCookie(raw) {
  let value = String(raw || '').trim();
  if (!value) return null;
  value = value.replace(/^cookie:\s*/i, '').replace(/[\r\n]+/g, '; ').trim();
  if (!value.includes('=')) {
    // A bare tm_s token is accepted for convenience.
    return `tm_s=${value}`;
  }
  const names = value.split(';').map((part) => part.trim().split('=')[0].trim()).filter(Boolean);
  if (!names.includes('tm_s') && names.length === 1) return `tm_s=${value.split('=').slice(1).join('=')}`;
  return value;
}

/**
 * Find the freshest RouterPlus browser session among local Firefox-family and
 * unencrypted Chromium cookie stores. Returns null when none is found.
 */
export function findBrowserSession({ home = homedir(), readFirefoxImpl = readFirefox, readChromiumImpl = readChromium } = {}) {
  const candidates = [];
  for (const dbPath of firefoxProfiles(home)) {
    const rows = readFirefoxImpl(dbPath);
    const cookie = cookieHeaderFromRows(rows);
    if (cookie) {
      const latest = Math.max(...rows.map((row) => row.lastAccessed ?? 0));
      candidates.push({ cookie, source: 'firefox', profile: dbPath, latest });
    }
  }
  for (const dbPath of chromiumProfiles(home)) {
    const rows = readChromiumImpl(dbPath);
    const cookie = cookieHeaderFromRows(rows);
    if (cookie) {
      const latest = Math.max(...rows.map((row) => row.lastAccessed ?? 0));
      candidates.push({ cookie, source: 'chromium', profile: dbPath, latest });
    }
  }
  candidates.sort((a, b) => b.latest - a.latest);
  if (candidates.length === 0) return null;
  const best = candidates[0];
  return { cookie: best.cookie, source: best.source, profile: best.profile };
}
