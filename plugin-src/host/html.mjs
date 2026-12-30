/** Small HTML text helpers for RouterPlus server-rendered pages. */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(value) {
  return String(value).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, name) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED[name] ?? match;
  });
}

export function stripTags(value) {
  return decodeEntities(String(value).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function textOf(html, pattern) {
  const match = pattern.exec(html);
  return match ? stripTags(match[1]) : undefined;
}

export function attr(tag, name) {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return match ? decodeEntities(match[1]) : undefined;
}

export function matchAll(html, pattern) {
  return [...String(html).matchAll(pattern)];
}

export function money(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(String(value).replace(/[$,\s]/g, ''));
  return Number.isFinite(number) ? number : null;
}

export function integer(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).replace(/,/g, '').trim();
  const match = /^(-?\d+(?:\.\d+)?)\s*([KMB])?$/i.exec(text);
  if (!match) return null;
  const base = Number(match[1]);
  const suffix = match[2]?.toUpperCase();
  const scale = suffix === 'K' ? 1e3 : suffix === 'M' ? 1e6 : suffix === 'B' ? 1e9 : 1;
  return Number.isFinite(base) ? Math.round(base * scale) : null;
}

export function percent(value) {
  if (value === null || value === undefined) return null;
  const match = /(-?\d+(?:\.\d+)?)\s*%/.exec(String(value));
  return match ? Number(match[1]) : null;
}

export function ms(value) {
  if (value === null || value === undefined) return null;
  const match = /(-?[\d,]+(?:\.\d+)?)\s*ms\b/i.exec(String(value));
  if (match) return Number(match[1].replace(/,/g, ''));
  const sec = /(-?[\d,]+(?:\.\d+)?)\s*s\b/i.exec(String(value));
  return sec ? Math.round(Number(sec[1].replace(/,/g, '')) * 1000) : null;
}
