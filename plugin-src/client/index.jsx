import { createElement as h } from 'react';

import { Dashboard } from './page.jsx';
import { NS, PANEL_ID, SETTINGS_SECTION_ID, SIDEBAR_ORDER, en } from './locale.js';
import { installStyles } from './styles.js';

export const name = 'routerplus-client';
export const inject = ['slots', 'locale'];

function RouterPlusIcon({ size = 16 }) {
  return h('svg', {
    'aria-hidden': true,
    focusable: false,
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  h('path', { d: 'M2 5.5h3.2l2.2 5h6.4' }),
  h('path', { d: 'M10.4 5.5h3.4' }),
  h('path', { d: 'm12 3.5 2 2-2 2' }),
  h('circle', { cx: 2.4, cy: 5.5, r: 0.9, fill: 'currentColor', stroke: 'none' }));
}

function RouterPlusPage() {
  return h(Dashboard, { embedded: false });
}

function RouterPlusSettings() {
  return h(Dashboard, { embedded: true });
}

export function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh: en, en }), 'dsh-routerplus: locale');
  ctx.effect(() => installStyles(), 'dsh-routerplus: styles');

  const mount = (pageCtx) => {
    const t = pageCtx.locale.bind(NS);
    pageCtx.slots.inject('main', () => pageCtx.slots.register({
      name: 'main',
      key: PANEL_ID,
      locale: NS,
    }, RouterPlusPage));
    pageCtx.slots.inject('sidebar.panellist', () => pageCtx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: SIDEBAR_ORDER,
      label: () => t('navLabel'),
      locale: NS,
    }, RouterPlusIcon));
    pageCtx.slots.inject('settings.section', () => pageCtx.slots.register({
      name: 'settings.section',
      id: SETTINGS_SECTION_ID,
      order: 22,
      label: () => t('nav'),
      locale: NS,
    }, RouterPlusSettings));
  };
  if (typeof ctx.inject === 'function') ctx.inject(['layout'], mount);
  else mount(ctx);
}
