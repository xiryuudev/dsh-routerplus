import { createHash } from 'node:crypto';

import { APP_BASE } from './paths.mjs';
import { readError } from './routerplus-api.mjs';
import { attr, decodeEntities, integer, money, ms, percent, stripTags, textOf } from './html.mjs';

const CACHE_TTL_MS = 30 * 1000;
const LOG_PATH = /^\/console\/logs(?:\?.*)?$/;

export class SigninRequiredError extends Error {
  constructor() {
    super('Sign in to RouterPlus to view this page');
    this.name = 'SigninRequiredError';
    this.code = 'signin_required';
  }
}

function parseFigures(html) {
  const start = html.indexOf('class="figs"');
  if (start === -1) return [];
  const end = html.indexOf('class="ov-panels"', start);
  const section = html.slice(start, end === -1 ? start + 8000 : end);
  const figures = [];
  const parts = section.split('<div class="fig">').slice(1);
  for (const part of parts) {
    const key = stripTags(/<div class="k">([\s\S]*?)<\/div>/.exec(part)?.[1] || '');
    const valueRaw = /<div class="v">([\s\S]*?)<\/div>/.exec(part)?.[1] || '';
    const full = /data-full="([^"]*)"/.exec(valueRaw)?.[1];
    const value = full ? stripTags(full) : stripTags(valueRaw);
    const detail = stripTags(/<div class="s">([\s\S]*?)<\/div>/.exec(part)?.[1] || '');
    const kind = value.startsWith('$') ? 'usd' : /ms$/.test(value) ? 'ms' : 'text';
    if (key) figures.push({ key, value, detail, kind, number: kind === 'usd' ? money(value) : kind === 'ms' ? ms(value) : null });
  }
  return figures;
}

function parseRows(html, containerClass) {
  const marker = `<div class="rq ${containerClass}`;
  const start = html.indexOf(marker);
  if (start === -1) return [];
  let end = html.length;
  for (const stop of ['<div id="logFoot"', '<div data-replay="block">', '</main>', '<aside class="drawer"']) {
    const index = html.indexOf(stop, start);
    if (index !== -1 && index < end) end = index;
  }
  const section = html.slice(start, end);
  const rows = [];
  for (const part of section.split('<div class="tr row"').slice(1)) {
    const id = /id="r-([0-9a-f-]{36})"/.exec(part)?.[1] || /req=([0-9a-f-]{36})/.exec(part)?.[1];
    const time = stripTags(/<span class="t"[^>]*>([\s\S]*?)<\/a>/.exec(part)?.[1] || /<span class="t"[^>]*>([\s\S]*?)<\/span>/.exec(part)?.[1] || '');
    const model = stripTags(/<span class="m"[^>]*>([\s\S]*?)<\/span>/.exec(part)?.[1] || '');
    const provider = stripTags(/<span class="pn">([\s\S]*?)<\/span>/.exec(part)?.[1] || '');
    const outcomeRaw = /<span class="pill[^"]*">([\s\S]*?)<\/span>\s*<\/span>/.exec(part)?.[1] || /<span class="pill[^"]*">([\s\S]*?)<\/span>/.exec(part)?.[1] || '';
    const outcome = stripTags(outcomeRaw.replace(/<span class="d"><\/span>/, ''));
    const numeric = [...part.matchAll(/<span class="n"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => stripTags(match[1]));
    const tokenText = numeric[0] || '';
    const tokenMatch = /([\d.,]+[KMB]?)\s*\/\s*([\d.,]+[KMB]?)/i.exec(tokenText);
    const fullCost = /data-full="\$([\d.]+)"/.exec(part)?.[1];
    const costText = numeric[2] || '';
    const cost = fullCost !== undefined ? money(fullCost) : (/pending|–/i.test(costText) ? null : money(costText));
    if (!id && !model) continue;
    rows.push({
      id: id || null,
      time,
      model,
      provider,
      outcome: outcome || (numeric[2] ? 'completed' : 'in flight'),
      inputTokens: tokenMatch ? integer(tokenMatch[1]) : null,
      outputTokens: tokenMatch ? integer(tokenMatch[2]) : null,
      ttfbMs: ms(numeric[1] || ''),
      cost,
      paidByPass: /PASS|Paid by your RouterPlus Pass/i.test(part),
    });
  }
  return rows;
}

export function parseLogDetail(html) {
  const start = html.indexOf('id="reqDrawer"');
  if (start === -1) return null;
  const section = html.slice(start);
  const id = stripTags(/<span class="dr-id"[^>]*>([\s\S]*?)<\/span>/.exec(section)?.[1] || '');
  const fields = {};
  for (const match of section.matchAll(/<dt>([\s\S]*?)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g)) {
    fields[stripTags(match[1])] = stripTags(match[2]);
  }
  const attempts = [...section.matchAll(/<li class="att">([\s\S]*?)<\/li>/g)].map((match) => {
    const title = stripTags(/<div class="at">([\s\S]*?)<\/div>/.exec(match[1])?.[1] || '');
    const detail = stripTags(/<div class="ad">([\s\S]*?)<\/div>/.exec(match[1])?.[1] || '');
    return { title, detail };
  });
  const costLines = [...section.matchAll(/<div class="cl[^"]*">([\s\S]*?)<\/div>/g)].map((match) => {
    const spans = [...match[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((span) => stripTags(span[1]));
    return { label: spans[0] || '', value: spans[1] || '' };
  });
  return {
    id,
    model: fields.Model || null,
    surface: fields.Surface || null,
    key: fields.Key || null,
    provider: fields.Provider || null,
    tokens: fields.Tokens || null,
    ttfbMs: ms(fields.TTFB || ''),
    attempts,
    costLines,
    note: stripTags(/<p class="dr-note">([\s\S]*?)<\/p>/.exec(section)?.[1] || ''),
  };
}

export function parseLogsPage(html) {
  const counts = {};
  for (const match of html.matchAll(/<a class="lpill[^"]*"[^>]*>([\s\S]*?)<span class="ct">([\s\S]*?)<\/span><\/a>/g)) {
    counts[stripTags(match[1]).toLowerCase()] = integer(match[2]);
  }
  const footer = stripTags(/<div class="lfoot">([\s\S]*?)<\/div>/.exec(html)?.[1] || '');
  const rangeMatch = /([\d,]+)\s*[–-]\s*([\d,]+)\s+of\s+([\d,]+)\s+requests/i.exec(footer);
  const nextPage = /href="\/console\/logs\?page=(\d+)"/.exec(html)?.[1];
  return {
    counts,
    total: rangeMatch ? integer(rangeMatch[3]) : null,
    from: rangeMatch ? integer(rangeMatch[1]) : null,
    to: rangeMatch ? integer(rangeMatch[2]) : null,
    hasNext: Boolean(nextPage),
    nextPage: nextPage ? Number(nextPage) : null,
    rows: parseRows(html, 'logs'),
    detail: parseLogDetail(html),
  };
}

export function parseUsagePage(html) {
  const figures = parseFigures(html);
  const group = /aria-label="Usage by ([^"]+)"/.exec(html)?.[1] || null;
  const rows = [];
  const tableStart = html.indexOf('class="tbox ug-box"');
  if (tableStart !== -1) {
    const section = html.slice(tableStart, html.indexOf('</main>', tableStart) === -1 ? undefined : html.indexOf('</main>', tableStart));
    for (const part of section.split('<div class="tr"').slice(1)) {
      const name = stripTags(/<span class="t2">([\s\S]*?)<\/span>/.exec(part)?.[1] || /<span class="nm"[^>]*>([\s\S]*?)<\/span>/.exec(part)?.[1] || '');
      if (!name) continue;
      const numeric = [...part.matchAll(/<span class="n(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => stripTags(match[1]));
      const full = /data-full="\$([\d.]+)"/.exec(part)?.[1];
      const pc = stripTags(/<span class="pc">([\s\S]*?)<\/span>/.exec(part)?.[1] || '');
      rows.push({
        name,
        requests: integer(numeric[0] || ''),
        inputTokens: integer(numeric[1] || ''),
        outputTokens: integer(numeric[2] || ''),
        ttfbMs: ms(numeric[3] || ''),
        success: percent(numeric[4] || ''),
        spend: full !== undefined ? money(full) : money(numeric[5] || ''),
        share: pc === '—' ? null : percent(pc),
      });
    }
  }
  const active = [...html.matchAll(/<a class="[^"]*\bon\b[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => ({ href: decodeEntities(match[1]), label: stripTags(match[2]) }));
  return {
    figures,
    group,
    rows,
    controls: active,
    notes: [...html.matchAll(/<p class="ug-note">([\s\S]*?)<\/p>/g)].map((match) => stripTags(match[1])),
  };
}

export function parseOverviewPage(html) {
  const figures = parseFigures(html);
  const bars = [...html.matchAll(/<div class="bar" data-t="([^"]*)"/g)].map((match) => {
    const text = decodeEntities(match[1]);
    const [label, value] = text.split('·').map((part) => part.trim());
    return { label, value: money(value) };
  });
  const where = [];
  const whereStart = html.indexOf('class="wlist"');
  if (whereStart !== -1) {
    const section = html.slice(whereStart, html.indexOf('</ul>', whereStart));
    for (const match of section.matchAll(/<li class="wrow">([\s\S]*?)<\/li>/g)) {
      const name = stripTags(/<span class="nm"[^>]*>([\s\S]*?)<\/span>/.exec(match[1])?.[1] || '');
      const full = /data-full="\$([\d.]+)"/.exec(match[1])?.[1];
      const share = stripTags(/<span class="sh">([\s\S]*?)<\/span>/.exec(match[1])?.[1] || '');
      if (name) where.push({ name, spend: full !== undefined ? money(full) : null, share: share === '—' ? null : percent(share) });
    }
  }
  return {
    eyebrow: stripTags(/<div class="eyebrow">([\s\S]*?)<\/div>/.exec(html)?.[1] || ''),
    figures,
    spendBars: bars,
    where,
    whereFoot: stripTags(/<div class="wfoot">([\s\S]*?)<\/div>/.exec(html)?.[1] || ''),
    recent: parseRows(html, 'recent'),
  };
}

export function parsePassPage(html) {
  const usedMatch = /<div class="ps-used">\$([\d.]+)\s*<small>of \$([\d.]+) used<\/small><\/div>/.exec(html);
  const bar = /<div class="ps-bar"[^>]*aria-label="(\d+)% used"/.exec(html);
  const renews = stripTags(/<div class="ps-facts">([\s\S]*?)<\/div>/.exec(html)?.[1] || '');
  const payment = stripTags(/<div class="ps-card ps-row ps-payment">[\s\S]*?<p>([\s\S]*?)<\/p>/.exec(html)?.[1] || '');
  const payg = stripTags(/<div class="ps-row ps-credit">([\s\S]*?)<\/div>/.exec(html)?.[1] || '');
  const tiers = [...html.matchAll(/<div class="ps-tier( on)?">([\s\S]*?)<\/div><\/div>/g)].map((match) => ({
    active: Boolean(match[1]),
    name: stripTags(/<b>([\s\S]*?)<\/b>/.exec(match[2])?.[1] || ''),
    usage: stripTags(/<b>[\s\S]*?<\/b><span>([\s\S]*?)<\/span>/.exec(match[2])?.[1] || ''),
    price: stripTags(/<span class="ps-tier-price">([\s\S]*?)<\/span>/.exec(match[2])?.[1] || ''),
    status: stripTags(/<span class="ps-tier-end">([\s\S]*?)<\/span>/.exec(match[2])?.[1] || ''),
  }));
  const balanceBlock = /<a class="cx-bal"[^>]*>([\s\S]*?)<\/a>/.exec(html)?.[1] || '';
  const balanceValue = /data-full="\$([\d.]+)"/.exec(balanceBlock)?.[1];
  const balanceDetail = /<div class="s">([\s\S]*?)<\/div>/.exec(balanceBlock)?.[1];
  return {
    hasPass: Boolean(usedMatch),
    planName: textOf(html, /<h2>([\s\S]*?)<\/h2>\s*<div class="ps-used">/) || (usedMatch ? 'RouterPlus Pass' : null),
    usedUsd: usedMatch ? money(usedMatch[1]) : null,
    allowanceUsd: usedMatch ? money(usedMatch[2]) : null,
    usedPercent: bar ? Number(bar[1]) : null,
    renews: renews || null,
    paymentMethod: payment || null,
    payAsYouGo: payg || null,
    tiers,
    balanceUsd: balanceValue !== undefined ? money(balanceValue) : null,
    balanceDetail: balanceDetail ? stripTags(balanceDetail) : null,
  };
}

export function createConsoleClient({ fetchImpl = fetch, appBase = APP_BASE, now = () => Date.now() } = {}) {
  const cache = new Map();

  function keyFor(cookie, path) {
    return `${createHash('sha256').update(cookie).digest('hex').slice(0, 16)}:${path}`;
  }

  async function rawFetch(cookie, path, accept) {
    if (!cookie) throw new SigninRequiredError();
    const response = await fetchImpl(`${appBase}${path}`, {
      headers: {
        cookie,
        accept,
        'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location') || '';
      if (/login|signin|sign-in/i.test(location)) throw new SigninRequiredError();
    }
    if (response.status === 401 || response.status === 403) throw new SigninRequiredError();
    if (!response.ok) throw await readError(response);
    return response;
  }

  async function me(cookie) {
    if (!cookie) return null;
    const response = await rawFetch(cookie, '/api/me', 'application/json');
    let data = {};
    try { data = await response.json(); } catch { data = {}; }
    if (!data || typeof data.email !== 'string' || !data.email) return null;
    return { email: data.email, balanceUsd: money(data.balance_usd), passOffer: data.pass_offer === true };
  }

  async function page(cookie, path, { force = false } = {}) {
    const key = keyFor(cookie, path);
    const hit = cache.get(key);
    if (!force && hit && now() - hit.at < CACHE_TTL_MS) return hit.html;
    const response = await rawFetch(cookie, path, 'text/html');
    const html = await response.text();
    if (!/data-auth="in"/.test(html) && /data-auth="out"/.test(html)) throw new SigninRequiredError();
    cache.set(key, { at: now(), html });
    return html;
  }

  async function overview(cookie, options) {
    return parseOverviewPage(await page(cookie, '/console', options));
  }

  async function usage(cookie, { group = 'model', range = 'mtd', force = false } = {}) {
    const allowedGroup = ['model', 'provider', 'key'].includes(group) ? group : 'model';
    const allowedRange = ['24h', '7d', 'mtd'].includes(range) ? range : 'mtd';
    return parseUsagePage(await page(cookie, `/console/usage?group=${allowedGroup}&range=${allowedRange}`, { force }));
  }

  async function logs(cookie, { outcome, page: pageNumber, q, req, force = false } = {}) {
    const params = new URLSearchParams();
    if (['completed', 'failed-over', 'errors'].includes(outcome)) params.set('outcome', outcome);
    if (Number.isInteger(pageNumber) && pageNumber > 1) params.set('page', String(pageNumber));
    if (typeof q === 'string' && q.trim()) params.set('q', q.trim().slice(0, 80));
    if (typeof req === 'string' && /^[0-9a-f-]{36}$/i.test(req.trim())) params.set('req', req.trim());
    const query = params.toString();
    return parseLogsPage(await page(cookie, `/console/logs${query ? `?${query}` : ''}`, { force }));
  }

  async function pass(cookie, options) {
    return parsePassPage(await page(cookie, '/console/pass', options));
  }

  function clearCache() {
    cache.clear();
  }

  return { me, overview, usage, logs, pass, page, clearCache };
}
