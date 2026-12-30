import { useCallback, useEffect, useRef, useState } from 'react';

import { api } from './api.js';
import { ModelsTab } from './models.jsx';
import { LogsTab, UsageTab } from './usage.jsx';
import { SignInCard } from './signin.jsx';
import {
  Badge, Btn, Card, Empty, ErrorBanner, HeroPass, Icon, Locked, Progress, Share, Spinner, Stat,
  formatCompact, formatDate, formatMs, formatNumber, formatPercent, formatUsd,
} from './ui.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'models', label: 'Models' },
  { id: 'usage', label: 'Usage' },
  { id: 'logs', label: 'Logs' },
  { id: 'pass', label: 'Pass' },
  { id: 'settings', label: 'Settings' },
];

function figureValue(figure) {
  if (!figure) return '—';
  if (figure.kind === 'usd') return formatUsd(figure.number, { precise: false });
  if (figure.kind === 'ms') return formatMs(figure.number);
  return figure.value || '—';
}

function RequestsTable({ rows, onOpen }) {
  if (!rows?.length) return <Empty>No requests yet.</Empty>;
  return (
    <div className="rp-table-wrap">
      <table className="rp-table">
        <thead>
          <tr>
            <th>Time (UTC)</th><th>Model</th><th>Provider</th><th>Outcome</th>
            <th className="is-right">In / out</th><th className="is-right">TTFB</th><th className="is-right">Cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || index} className={onOpen && row.id ? 'is-clickable' : ''} onClick={() => row.id && onOpen?.(row.id)}>
              <td className="rp-num rp-muted">{row.time}</td>
              <td className="rp-truncate" style={{ maxWidth: 260 }} title={row.model}>{row.model}</td>
              <td>{row.provider || '—'}</td>
              <td>
                <Badge tone={row.outcome === 'completed' ? 'ok' : /in flight|pending/i.test(row.outcome) ? '' : row.outcome === 'failed over' ? 'warn' : 'err'}>
                  {row.outcome}
                </Badge>
              </td>
              <td className="is-right rp-num">{row.inputTokens === null ? '—' : `${formatCompact(row.inputTokens)} / ${formatCompact(row.outputTokens)}`}</td>
              <td className="is-right rp-num">{formatMs(row.ttfbMs)}</td>
              <td className="is-right rp-num">
                {row.paidByPass ? <span className="rp-pass-tag">PASS</span> : null}
                {row.cost === null ? '—' : formatUsd(row.cost)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SpendBars({ bars }) {
  if (!bars?.length) return <Empty>No spend data for this month yet.</Empty>;
  const max = Math.max(...bars.map((bar) => bar.value || 0), 0);
  if (max === 0) return <Empty>No credit spend this month — RouterPlus Pass requests are tracked on the Pass page.</Empty>;
  return (
    <div className="rp-bars" role="img" aria-label="Spend per day this month">
      {bars.map((bar, index) => (
        <div key={bar.label || index} className="rp-bar-col" title={`${bar.label}: ${formatUsd(bar.value)}`}>
          <div className="rp-bar" style={{ height: `${Math.max(2, ((bar.value || 0) / max) * 100)}%` }} />
          <div className="rp-bar-label">{index === 0 || index === bars.length - 1 || (index + 1) % 7 === 0 ? (bar.label || '').split(' ')[1] || bar.label : ''}</div>
        </div>
      ))}
    </div>
  );
}

function ApiKeyForm({ state, onState }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const configured = state?.apiKey?.configured;

  const save = async (event) => {
    event.preventDefault();
    if (!value.trim()) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      const next = await api.saveApiKey(value.trim());
      setValue('');
      setMessage('API key saved to credentials (ROUTERPLUS_API_KEY).');
      await onState(next);
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true); setError(null); setMessage(null);
    try {
      const next = await api.removeApiKey();
      setMessage('API key removed.');
      await onState(next);
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  return (
    <Card
      title="API key"
      subtitle={configured ? 'Used for model requests, model catalog and API-key usage' : 'Enter your RouterPlus API key (tm_vk_…)'}
      actions={configured ? <Badge tone="ok">Configured</Badge> : <Badge tone="warn">Missing</Badge>}
    >
      <form className="rp-row" onSubmit={save}>
        <input
          className="rp-input rp-grow"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={configured ? `Replace key${state.apiKey.masked ? ` (${state.apiKey.masked})` : ''}` : 'tm_vk_...'}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label="RouterPlus API key"
        />
        <Btn variant="primary" type="submit" disabled={busy || !value.trim()}>{busy ? 'Saving…' : configured ? 'Replace' : 'Save key'}</Btn>
        {configured ? <Btn variant="ghost" onClick={remove} disabled={busy}>Remove</Btn> : null}
      </form>
      <div className="rp-small rp-muted">
        Stored in DSH credentials as <span className="rp-mono">ROUTERPLUS_API_KEY</span>. It is never written to plugin state, logs or the UI.
      </div>
      {message ? <div className="rp-notice"><span>{message}</span></div> : null}
      {error ? <ErrorBanner error={error} /> : null}
    </Card>
  );
}

function OverviewTab({ state, refreshTick, onGoTo, onOpenLog, onState }) {
  const [usage, setUsage] = useState(null);
  const [overview, setOverview] = useState(null);
  const [pass, setPass] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const signedIn = state.session.signedIn;
  const hasKey = state.apiKey.configured;

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null);
    const tasks = [];
    if (hasKey) tasks.push(api.usage().then((data) => { if (!cancelled) setUsage(data); }));
    if (signedIn) {
      tasks.push(api.consoleOverview().then((data) => { if (!cancelled) setOverview(data); }));
      tasks.push(api.consolePass().then((data) => { if (!cancelled) setPass(data); }));
    }
    Promise.allSettled(tasks).then((results) => {
      if (cancelled) return;
      const failed = results.find((result) => result.status === 'rejected');
      if (failed) setError(failed.reason);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [hasKey, signedIn, refreshTick]);

  if (!hasKey && !signedIn) {
    return (
      <div className="rp-inner">
        <Card title="Welcome to RouterPlus" subtitle="One API key for many model providers">
          <p className="rp-muted" style={{ margin: '0 0 6px' }}>
            Add your RouterPlus API key to enable models in the DSH model picker. Optionally sign in to RouterPlus Pass to see
            billing, logs, TTFB and usage in this dashboard.
          </p>
          <ApiKeyForm state={state} onState={async (next) => { await onState(next); onGoTo('settings'); }} />
        </Card>
        <Card title="Get started">
          <ol className="rp-steps">
            <li>Paste your <span className="rp-mono">ROUTERPLUS_API_KEY</span> in Settings (or keep the one already in DSH credentials).</li>
            <li>Open Models and enable the models you want to appear in the DSH model picker.</li>
            <li>Per model, toggle providers and drag them into the order you prefer.</li>
            <li>Sign in with RouterPlus Pass to unlock Usage, Logs, TTFB and billing.</li>
          </ol>
          <div className="rp-row" style={{ marginTop: 10 }}>
            <Btn variant="primary" onClick={() => onGoTo('settings')}>Open settings</Btn>
            <Btn onClick={() => onGoTo('models')}>Choose models</Btn>
          </div>
        </Card>
      </div>
    );
  }

  const figures = overview?.figures || [];

  return (
    <div className="rp-inner">
      {error ? <ErrorBanner error={error} /> : null}
      {signedIn && pass?.hasPass ? <HeroPass pass={pass} /> : null}

      {signedIn ? (
        <>
          {loading && !overview ? <div className="rp-card"><Spinner /> Loading overview…</div> : null}
          {overview ? (
            <>
              <div className="rp-stats">
                {figures.map((figure) => (
                  <Stat key={figure.key} label={figure.key} value={figureValue(figure)} sub={figure.detail} />
                ))}
              </div>
              <div className="rp-overview-panels">
                <Card title="Spend per day" subtitle={overview.eyebrow ? `${overview.eyebrow.replace('Console · ', '')} · USD` : 'This month · USD'}>
                  <SpendBars bars={overview.spendBars} />
                </Card>
                <Card title="Where it went" subtitle={overview.whereFoot || null} actions={<Btn size="sm" variant="ghost" onClick={() => onGoTo('usage')}>Usage →</Btn>}>
                  {overview.where?.length ? (
                    <div className="rp-list">
                      {overview.where.map((row) => (
                        <div key={row.name} className="rp-row is-between">
                          <span className="rp-truncate" style={{ fontWeight: 550 }} title={row.name}>{row.name}</span>
                          <span className="rp-row" style={{ gap: 10 }}>
                            <Share value={row.share} />
                            <span className="rp-num" style={{ width: 64, textAlign: 'right' }}>{formatUsd(row.spend, { precise: false })}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : <Empty>No model spend yet.</Empty>}
                </Card>
              </div>
              <Card
                title="Recent requests"
                subtitle="Metadata only · click a row for details"
                actions={<Btn size="sm" variant="ghost" onClick={() => onGoTo('logs')}>All logs →</Btn>}
                className="rp-overview-recent"
              >
                <RequestsTable rows={overview.recent} onOpen={onOpenLog} />
              </Card>
            </>
          ) : null}
        </>
      ) : (
        <>
          <Card
            title="Pass console"
            subtitle="Sign in to see Pass allowance, TTFB, logs and usage"
            actions={<Btn variant="primary" icon="user" onClick={() => onGoTo('settings')}>Sign in</Btn>}
          >
            <p className="rp-muted" style={{ margin: 0 }}>
              Without a Pass session this dashboard still shows API-key usage from <span className="rp-mono">GET /v1/usage</span> below.
            </p>
          </Card>
          {hasKey ? (
            <>
              {loading && !usage ? <div className="rp-card"><Spinner /> Loading API usage…</div> : null}
              {usage ? (
                <>
                  <div className="rp-stats">
                    <Stat label="Balance" value={formatUsd(usage.balanceUsd, { precise: false })} sub={`${formatUsd(usage.creditedUsd, { precise: false })} credited · ${formatUsd(usage.spentUsd, { precise: false })} spent`} />
                    <Stat label="Recent attempts" value={formatNumber(usage.recentAttempts?.length || 0)} sub="Latest 20 from the API key" />
                    <Stat label="Key" value={usage.key?.label || 'API key'} sub={usage.key?.limit ? `${formatUsd(usage.key.usage, { precise: false })} of ${formatUsd(usage.key.limit, { precise: false })}` : usage.key?.rateLimit ? `${usage.key.rateLimit.requests} req / ${usage.key.rateLimit.interval}` : 'No spend cap'} />
                    <Stat label="Pass" value="Signed out" sub="Pass usage needs sign-in" tone="muted" />
                  </div>
                  <Card title="Recent API attempts" subtitle="From GET /v1/usage · newest first">
                    {usage.recentAttempts?.length ? (
                      <div className="rp-table-wrap">
                        <table className="rp-table">
                          <thead>
                            <tr><th>Time</th><th>Model</th><th>Deployment</th><th>Outcome</th><th className="is-right">In / out</th><th className="is-right">Cost</th></tr>
                          </thead>
                          <tbody>
                            {usage.recentAttempts.map((attempt) => (
                              <tr key={attempt.requestId + (attempt.at || '')}>
                                <td className="rp-muted rp-num">{formatDate(attempt.at)}</td>
                                <td className="rp-truncate" style={{ maxWidth: 260 }} title={attempt.model}>{attempt.model}</td>
                                <td>{attempt.deployment || '—'}</td>
                                <td><Badge tone={attempt.outcome === 'completed' ? 'ok' : attempt.outcome === 'failed' ? 'err' : ''}>{attempt.outcome || 'pending'}</Badge></td>
                                <td className="is-right rp-num">{formatCompact(attempt.inputTokens)} / {formatCompact(attempt.outputTokens)}</td>
                                <td className="is-right rp-num">
                                  {attempt.billingSource === 'house' && attempt.costUsd === 0 && attempt.inferenceCostUsd ? (
                                    <span title="Paid by RouterPlus Pass at list price"><span className="rp-pass-tag">PASS</span>{formatUsd(attempt.inferenceCostUsd)}</span>
                                  ) : attempt.costUsd === null ? '—' : formatUsd(attempt.costUsd)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : <Empty>No recent attempts.</Empty>}
                  </Card>
                </>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

function PassTab({ state, refreshTick, onGoTo }) {
  const [pass, setPass] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!state.session.signedIn) return undefined;
    let cancelled = false;
    setLoading(true); setError(null);
    api.consolePass().then((data) => { if (!cancelled) setPass(data); })
      .catch((err) => { if (!cancelled) setError(err); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [state.session.signedIn, refreshTick]);

  if (!state.session.signedIn) {
    return <div className="rp-inner"><Locked title="RouterPlus Pass is signed out" description="Sign in to see your Pass allowance, renewal date, payment method and credit balance." onSignIn={() => onGoTo('settings')} /></div>;
  }

  return (
    <div className="rp-inner">
      {error ? <ErrorBanner error={error} /> : null}
      {loading && !pass ? <div className="rp-card"><Spinner /> Loading Pass details…</div> : null}
      {pass ? (
        <>
          {pass.hasPass ? <HeroPass pass={pass} /> : (
            <Card title="RouterPlus Pass" subtitle="No active Pass on this account">
              <p className="rp-muted" style={{ margin: 0 }}>This account does not have an active RouterPlus Pass. Requests are billed to credit instead.</p>
            </Card>
          )}
          <div className="rp-stats">
            <Stat label="Credit balance" value={formatUsd(pass.balanceUsd, { precise: false })} sub={pass.balanceDetail} />
            <Stat label="Used" value={pass.hasPass ? formatUsd(pass.usedUsd, { precise: false }) : '—'} sub={pass.hasPass ? `of ${formatUsd(pass.allowanceUsd, { precise: false })} allowance` : null} />
            <Stat label="Remaining" value={pass.hasPass ? formatUsd(Math.max(0, (pass.allowanceUsd || 0) - (pass.usedUsd || 0)), { precise: false }) : '—'} sub={pass.renews} />
            <Stat label="Plan" value={pass.planName || 'Pass'} sub={pass.tiers?.find((tier) => tier.active)?.price || null} />
          </div>
          {pass.hasPass ? (
            <Card title="Allowance" subtitle={pass.renews}>
              <Progress value={pass.usedPercent} />
              <div className="rp-row is-between rp-small rp-muted" style={{ marginTop: 6 }}>
                <span>{formatUsd(pass.usedUsd, { precise: false })} used</span>
                <span>{pass.usedPercent}% of {formatUsd(pass.allowanceUsd, { precise: false })}</span>
              </div>
            </Card>
          ) : null}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            <Card title="Pay as you go" subtitle="After the Pass allowance is used">
              <p className="rp-muted" style={{ margin: 0 }}>{pass.payAsYouGo || 'No pay-as-you-go information.'}</p>
            </Card>
            <Card title="Payment method">
              <p className="rp-muted" style={{ margin: 0 }}>{pass.paymentMethod || 'No payment method on file.'}</p>
            </Card>
          </div>
          {pass.tiers?.length ? (
            <Card title="Plans">
              <div className="rp-tiers">
                {pass.tiers.map((tier) => (
                  <div key={tier.name} className={`rp-tier${tier.active ? ' is-active' : ''}`}>
                    <span className="rp-tier-name">{tier.name} {tier.active ? <Badge tone="accent" dot={false}>Current</Badge> : null}</span>
                    <span className="rp-tier-meta">{tier.usage} · {tier.price}</span>
                    <span className="rp-tier-meta">{tier.status}</span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
          <div className="rp-row">
            <Btn icon="external" onClick={() => window.open('https://app.routerplus.com/console/pass', '_blank', 'noopener,noreferrer')}>Open Pass in RouterPlus console</Btn>
          </div>
        </>
      ) : null}
    </div>
  );
}

function SettingsTab({ state, onState, refreshTick }) {
  const [protocol, setProtocol] = useState(state.protocol || 'chat');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { setProtocol(state.protocol || 'chat'); }, [state.protocol]);

  const changeProtocol = async (value) => {
    setProtocol(value); setBusy(true); setError(null); setMessage(null);
    try {
      const next = await api.saveSettings({ protocol: value });
      await onState(next);
      setMessage('Protocol saved.');
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  const refresh = async () => {
    setBusy(true); setError(null); setMessage(null);
    try {
      await api.refresh();
      await onState(await api.state());
      setMessage('Caches cleared.');
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  return (
    <div className="rp-inner">
      <div className="rp-settings-grid">
        <ApiKeyForm state={state} onState={onState} />
        <SignInCard state={state} onChanged={async () => { await onState(await api.state()); }} />
        <Card title="API protocol" subtitle="Wire format for DSH model requests (global)">
          <div className="rp-field">
            <label className="rp-field-label" htmlFor="rp-protocol">Protocol</label>
            <select id="rp-protocol" className="rp-select" value={protocol} disabled={busy} onChange={(event) => changeProtocol(event.target.value)}>
              <option value="chat">Chat Completions (default)</option>
              <option value="responses">Responses</option>
              <option value="messages">Anthropic Messages</option>
            </select>
          </div>
          <div className="rp-small rp-muted">
            Chat Completions works for every catalog chat model; RouterPlus translates Claude and other dialects. Responses and Messages use the native-compatible endpoints.
          </div>
          {message ? <div className="rp-notice"><span>{message}</span></div> : null}
          {error ? <ErrorBanner error={error} /> : null}
        </Card>
        <Card title="About" subtitle={`RouterPlus plugin ${state.version || ''}`}>
          <div className="rp-kv">
            <dt>Provider route</dt><dd>{state.providerId || 'routerplus'}</dd>
            <dt>Credential</dt><dd>ROUTERPLUS_API_KEY</dd>
            <dt>Session</dt><dd>ROUTERPLUS_SESSION</dd>
          </div>
          <div className="rp-row">
            <Btn icon="refresh" onClick={refresh} disabled={busy}>Clear caches</Btn>
            <Btn icon="external" onClick={() => window.open('https://github.com/xiryuudev/dsh-routerplus', '_blank', 'noopener,noreferrer')}>GitHub</Btn>
          </div>
          <div className="rp-small rp-muted">
            Provider ordering is sent per request as <span className="rp-mono">provider.only</span>, <span className="rp-mono">provider.order</span> and <span className="rp-mono">allow_fallbacks</span>. Models without an override use RouterPlus automatic routing.
          </div>
        </Card>
      </div>
    </div>
  );
}

export function Dashboard({ embedded = false }) {
  const [state, setState] = useState(null);
  const [stateError, setStateError] = useState(null);
  const [tab, setTab] = useState('overview');
  const [refreshTick, setRefreshTick] = useState(0);
  const [focusReq, setFocusReq] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const tabRefs = useRef({});

  const loadState = useCallback(async () => {
    try {
      const next = await api.state();
      setState(next);
      setStateError(null);
      return next;
    } catch (error) {
      setStateError(error);
      return null;
    }
  }, []);

  useEffect(() => { loadState(); }, [loadState]);

  useEffect(() => {
    const onFocus = () => { loadState(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadState]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await api.refresh();
      await loadState();
      setRefreshTick((value) => value + 1);
    } catch (error) {
      setStateError(error);
    } finally { setRefreshing(false); }
  };

  const onKeyDown = (event) => {
    const index = TABS.findIndex((item) => item.id === tab);
    let next = null;
    if (event.key === 'ArrowRight') next = TABS[(index + 1) % TABS.length];
    else if (event.key === 'ArrowLeft') next = TABS[(index - 1 + TABS.length) % TABS.length];
    else if (event.key === 'Home') next = TABS[0];
    else if (event.key === 'End') next = TABS[TABS.length - 1];
    if (next) {
      event.preventDefault();
      setTab(next.id);
      tabRefs.current[next.id]?.focus();
    }
  };

  const openLog = (id) => {
    setFocusReq(id);
    setTab('logs');
  };

  if (!state) {
    return (
      <div className={`rp-page${embedded ? ' rp-embedded' : ''}`}>
        <div className="rp-topbar">
          <div className="rp-brand">
            <div className="rp-brand-mark"><Icon name="route" size={18} /></div>
            <div className="rp-brand-text">
              <div className="rp-brand-title">RouterPlus</div>
              <div className="rp-brand-sub">One API key for many model providers</div>
            </div>
          </div>
        </div>
        <div className="rp-content">
          <div className="rp-inner">
            {stateError ? <ErrorBanner error={stateError} onRetry={loadState} /> : <div className="rp-card"><Spinner /> Loading RouterPlus…</div>}
          </div>
        </div>
      </div>
    );
  }

  const onState = async (next) => {
    setState(next);
    setRefreshTick((value) => value + 1);
  };

  const renderTab = () => {
    if (tab === 'models') return <ModelsTab state={state} onState={onState} refreshTick={refreshTick} />;
    if (tab === 'usage') return <UsageTab state={state} refreshTick={refreshTick} onGoTo={setTab} />;
    if (tab === 'logs') return <LogsTab state={state} refreshTick={refreshTick} onGoTo={setTab} focusReq={focusReq} onFocusHandled={() => setFocusReq(null)} />;
    if (tab === 'pass') return <PassTab state={state} refreshTick={refreshTick} onGoTo={setTab} />;
    if (tab === 'settings') return <SettingsTab state={state} onState={onState} refreshTick={refreshTick} />;
    return <OverviewTab state={state} refreshTick={refreshTick} onGoTo={setTab} onOpenLog={openLog} onState={onState} />;
  };

  return (
    <div className={`rp-page${embedded ? ' rp-embedded' : ''}`}>
      <div className="rp-topbar">
        <div className="rp-brand">
          <div className="rp-brand-mark"><Icon name="route" size={18} /></div>
          <div className="rp-brand-text">
            <div className="rp-brand-title">
              RouterPlus
              {state.apiKey.configured ? <Badge tone="ok">API key</Badge> : <Badge tone="warn">No API key</Badge>}
              {state.session.signedIn ? <Badge tone="accent" dot={false}><Icon name="user" size={11} /> {state.session.email || 'Pass signed in'}</Badge> : <Badge>Pass signed out</Badge>}
            </div>
            <div className="rp-brand-sub">One API key for many model providers</div>
          </div>
        </div>
        <div className="rp-topbar-right">
          <Btn icon="refresh" size="sm" onClick={refresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</Btn>
        </div>
      </div>
      <div className="rp-tabs" role="tablist" aria-label="RouterPlus sections" onKeyDown={onKeyDown}>
        {TABS.map((item) => (
          <button
            key={item.id}
            ref={(node) => { tabRefs.current[item.id] = node; }}
            type="button"
            role="tab"
            id={`rp-tab-${item.id}`}
            aria-selected={tab === item.id ? 'true' : 'false'}
            aria-controls="rp-tabpanel"
            tabIndex={tab === item.id ? 0 : -1}
            className="rp-tab"
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === 'models' ? <span className="rp-tab-count">{state.enabledModels.length}</span> : null}
          </button>
        ))}
      </div>
      <div className="rp-content" id="rp-tabpanel" role="tabpanel" aria-labelledby={`rp-tab-${tab}`}>
        {stateError ? <div className="rp-inner"><ErrorBanner error={stateError} onRetry={loadState} /></div> : null}
        {renderTab()}
      </div>
    </div>
  );
}
