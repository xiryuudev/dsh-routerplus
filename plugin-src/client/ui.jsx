import { createElement as h } from 'react';

export function formatUsd(value, { precise = true } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const number = Number(value);
  if (number === 0) return '$0.00';
  if (Math.abs(number) < 0.01 && precise) {
    return `$${number.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`;
  }
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(number);
}

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Number(value));
}

export function formatCompact(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value));
}

export function formatMs(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const number = Number(value);
  if (number >= 10000) return `${(number / 1000).toFixed(1)} s`;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(number)} ms`;
}

export function formatPercent(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return `${Number(value).toFixed(digits)}%`;
}

export function formatPrice(value) {
  if (value === null || value === undefined) return '—';
  const number = Number(value);
  if (number === 0) return '$0';
  if (number < 0.01) return `$${number.toFixed(4).replace(/0+$/, '')}`;
  return `$${number.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`;
}

export function formatDate(value, opts = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, opts).format(date);
}

export function formatContext(value) {
  if (!value) return '—';
  if (value >= 1e6) return `${(value / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
  return String(value);
}

const PATHS = {
  refresh: ['M13.5 2.5a6 6 0 1 1-5.6 3.8', 'M13.5 2.5v3.2h-3.2'],
  search: ['M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z', 'm11 11 3 3'],
  lock: ['M4.5 7.5h7v5.5h-7z', 'M6 7.5V5.8a2 2 0 1 1 4 0v1.7'],
  user: ['M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M2.5 14c.5-2.6 2.7-4 5.5-4s5 1.4 5.5 4'],
  key: ['M10 6a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', 'M8.2 7.8 2 14v.5h2v-2h2v-2h1.5'],
  check: ['m2.5 8.5 3.5 3.5 7-7.5'],
  chevron: ['m4 6 4 4 4-4'],
  up: ['m4 10 4-4 4 4'],
  down: ['m4 6 4 4 4-4'],
  external: ['M6 3h7v7', 'M13 3 5 11'],
  trash: ['M3 4.5h10', 'M6 4.5V3h4v1.5', 'M4.5 4.5 5 13h6l.5-8.5'],
  spark: ['M8 1.5 9.6 6l4.4 1.6L9.6 9.2 8 13.7 6.4 9.2 2 7.6 6.4 6 8 1.5Z'],
  info: ['M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Z', 'M8 7v4', 'M8 5v.5'],
  arrowLeft: ['M10 3 5 8l5 5'],
  copy: ['M5.5 5.5h7v7h-7z', 'M3.5 10.5v-7h7'],
  plus: ['M8 3v10', 'M3 8h10'],
  route: ['M2 4h4l2 8h6', 'M10 4h4', 'm12 2 2 2-2 2'],
};

export function Icon({ name, size = 14, strokeWidth = 1.5 }) {
  const paths = PATHS[name] || [];
  return h('svg', {
    'aria-hidden': true,
    focusable: false,
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  }, paths.map((d, index) => h('path', { key: index, d })));
}

export function Btn({ variant, size, icon, children, ...rest }) {
  const className = ['rp-btn', variant ? `is-${variant}` : '', size ? `is-${size}` : '', !children ? 'is-icon' : ''].filter(Boolean).join(' ');
  return h('button', { type: 'button', className, ...rest },
    icon ? h(Icon, { name: icon, size: size === 'sm' ? 12 : 14 }) : null,
    children || null);
}

export function Badge({ tone, dot = true, children }) {
  return h('span', { className: `rp-badge${tone ? ` is-${tone}` : ''}` },
    dot ? h('span', { className: 'rp-dot' }) : null,
    children);
}

export function Switch({ checked, onChange, label, disabled }) {
  return h('button', {
    type: 'button',
    role: 'switch',
    'aria-checked': checked ? 'true' : 'false',
    'aria-label': label,
    className: 'rp-switch',
    disabled,
    onClick: (event) => { event.stopPropagation(); onChange?.(!checked); },
  });
}

export function Card({ title, subtitle, actions, children, className = '', flat = false }) {
  return h('section', { className: `rp-card${flat ? ' is-flat' : ''}${className ? ` ${className}` : ''}` },
    (title || actions) ? h('div', { className: 'rp-card-head' },
      h('div', { style: { minWidth: 0 } },
        title ? h('div', { className: 'rp-card-title' }, title) : null,
        subtitle ? h('div', { className: 'rp-card-sub' }, subtitle) : null),
      actions ? h('div', { className: 'rp-row' }, actions) : null) : null,
    children);
}

export function Stat({ label, value, sub, tone }) {
  return h('div', { className: 'rp-stat' },
    h('div', { className: 'rp-stat-k' }, label),
    h('div', { className: 'rp-stat-v', style: tone ? { color: `var(--rp-${tone})` } : undefined }, value),
    sub ? h('div', { className: 'rp-stat-s', title: typeof sub === 'string' ? sub : undefined }, sub) : null);
}

export function Seg({ options, value, onChange, label }) {
  return h('div', { className: 'rp-seg', role: 'group', 'aria-label': label },
    options.map((option) => h('button', {
      key: option.value,
      type: 'button',
      'aria-pressed': value === option.value ? 'true' : 'false',
      onClick: () => onChange?.(option.value),
    }, option.label)));
}

export function Spinner() {
  return h('span', { className: 'rp-spinner', role: 'status', 'aria-label': 'Loading' });
}

export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  const message = typeof error === 'string' ? error : error.message || 'Something went wrong';
  return h('div', { className: 'rp-error', role: 'alert' },
    h('span', null, message),
    onRetry ? h(Btn, { size: 'sm', variant: 'ghost', onClick: onRetry }, 'Retry') : null);
}

export function Empty({ children }) {
  return h('div', { className: 'rp-empty' }, children);
}

export function Progress({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return h('div', { className: 'rp-progress', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
    h('i', { style: { width: `${pct}%` } }));
}

export function Share({ value }) {
  if (value === null || value === undefined) return h('span', { className: 'rp-muted' }, '—');
  const pct = Math.max(0, Math.min(100, Number(value)));
  return h('span', { className: 'rp-share' },
    h('span', { className: 'rp-share-track' }, h('i', { style: { width: `${pct}%` } })),
    h('span', { className: 'rp-share-pc' }, `${pct.toFixed(pct < 10 ? 1 : 0)}%`));
}

export function Locked({ title, description, onSignIn, children }) {
  return h('div', { className: 'rp-card' },
    h('div', { className: 'rp-locked' },
      h('div', { className: 'rp-locked-icon' }, h(Icon, { name: 'lock', size: 20 })),
      h('h3', null, title),
      h('p', null, description),
      h('div', { className: 'rp-row', style: { justifyContent: 'center' } },
        h(Btn, { variant: 'primary', icon: 'user', onClick: onSignIn }, 'Sign in to RouterPlus'),
        children)));
}

export function HeroPass({ pass, compact = false }) {
  const used = pass.usedUsd ?? 0;
  const allowance = pass.allowanceUsd ?? 0;
  const pct = pass.usedPercent ?? (allowance ? (used / allowance) * 100 : 0);
  return h('div', { className: 'rp-hero' },
    h('div', { className: 'rp-hero-top' },
      h('span', { className: 'rp-hero-name' }, pass.planName || 'RouterPlus Pass'),
      h('span', { className: 'rp-hero-pill' }, `${Math.round(pct)}% used`)),
    h('div', { className: 'rp-hero-used' }, formatUsd(used, { precise: false }), h('small', null, `of ${formatUsd(allowance, { precise: false })} used`)),
    h('div', { className: 'rp-hero-bar' }, h('i', { style: { width: `${Math.min(100, Math.max(0, pct))}%` } })),
    h('div', { className: 'rp-hero-facts' },
      pass.renews ? h('span', null, pass.renews) : null,
      allowance ? h('span', null, `${formatUsd(Math.max(0, allowance - used), { precise: false })} remaining`) : null,
      pass.balanceUsd !== null && pass.balanceUsd !== undefined ? h('span', null, `Credit balance ${formatUsd(pass.balanceUsd)}`) : null));
}
