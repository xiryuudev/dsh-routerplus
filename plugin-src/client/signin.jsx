import { createElement as h, useState } from 'react';

import { api } from './api.js';
import { Btn, Card, ErrorBanner, Icon } from './ui.jsx';

export function SignInCard({ state, onChanged, compact = false }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [cookie, setCookie] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const signedIn = state?.session?.signedIn;

  const run = async (kind, fn) => {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      const result = await fn();
      await onChanged?.();
      return result;
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };

  const openSignin = () => run('open', async () => {
    await api.openSignin();
    setMessage('Sign in at app.routerplus.com in your browser, then click “Use browser session”.');
  });

  const importBrowser = () => run('import', async () => {
    const result = await api.importBrowserSession();
    setMessage(`Signed in as ${result.email || 'your RouterPlus account'}.`);
    return result;
  });

  const paste = () => run('paste', async () => {
    if (!cookie.trim()) throw new Error('Paste the tm_s cookie first');
    const result = await api.pasteSession(cookie.trim());
    setCookie('');
    setShowPaste(false);
    setMessage(`Signed in as ${result.email || 'your RouterPlus account'}.`);
    return result;
  });

  const signOut = () => run('out', async () => {
    await api.signOut();
    setMessage('Signed out.');
  });

  if (signedIn) {
    return h(Card, {
      title: 'RouterPlus Pass',
      subtitle: 'Signed-in console access',
      actions: h(Btn, { size: 'sm', variant: 'ghost', onClick: signOut, disabled: busy !== null }, busy === 'out' ? 'Signing out…' : 'Sign out'),
    },
    h('div', { className: 'rp-row is-between' },
      h('div', { className: 'rp-row' },
        h('span', { className: 'rp-badge is-ok' }, h('span', { className: 'rp-dot' }), 'Signed in'),
        h('span', { className: 'rp-truncate', style: { fontWeight: 600 } }, state.session.email || 'RouterPlus account')),
      state.session.importedAt ? h('span', { className: 'rp-small rp-muted' }, `Imported ${new Date(state.session.importedAt).toLocaleString()}`) : null),
    message ? h('div', { className: 'rp-small rp-muted' }, message) : null,
    error ? h(ErrorBanner, { error }) : null);
  }

  return h(Card, {
    title: 'RouterPlus Pass sign-in',
    subtitle: 'Billing, Pass allowance, logs, TTFB and usage need a signed-in console session',
  },
  compact ? null : h('ol', { className: 'rp-steps' },
    h('li', null, 'Click “Open RouterPlus sign-in” and sign in at app.routerplus.com in your browser.'),
    h('li', null, 'Return here and click “Use browser session” — the plugin imports the session cookie from Zen/Firefox/Chrome.'),
    h('li', null, 'Or paste the tm_s cookie from browser devtools if automatic import is not available.')),
  h('div', { className: 'rp-row' },
    h(Btn, { variant: 'primary', icon: 'external', onClick: openSignin, disabled: busy !== null }, busy === 'open' ? 'Opening…' : 'Open RouterPlus sign-in'),
    h(Btn, { icon: 'user', onClick: importBrowser, disabled: busy !== null }, busy === 'import' ? 'Importing…' : 'Use browser session'),
    h(Btn, { variant: 'ghost', onClick: () => setShowPaste((value) => !value) }, showPaste ? 'Hide cookie paste' : 'Paste cookie')),
  showPaste ? h('div', { className: 'rp-field' },
    h('label', { className: 'rp-field-label', htmlFor: 'rp-cookie-paste' }, 'Cookie (tm_s=...)'),
    h('textarea', {
      id: 'rp-cookie-paste',
      className: 'rp-textarea',
      value: cookie,
      onChange: (event) => setCookie(event.target.value),
      placeholder: 'tm_s=...; __session=...',
      spellCheck: false,
    }),
    h('div', { className: 'rp-row' },
      h(Btn, { variant: 'primary', onClick: paste, disabled: busy !== null || !cookie.trim() }, busy === 'paste' ? 'Checking…' : 'Use cookie'))) : null,
  message ? h('div', { className: 'rp-notice' }, h('span', null, message)) : null,
  error ? h(ErrorBanner, { error }) : null);
}

