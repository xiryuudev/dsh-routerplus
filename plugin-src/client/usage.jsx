import { useCallback, useEffect, useState } from 'react';

import { api } from './api.js';
import {
  Badge, Btn, Card, Empty, ErrorBanner, Icon, Locked, Seg, Share, Spinner, Stat,
  formatCompact, formatMs, formatNumber, formatPercent, formatUsd,
} from './ui.jsx';

function figureValue(figure) {
  if (!figure) return '—';
  if (figure.kind === 'usd') return formatUsd(figure.number, { precise: false });
  if (figure.kind === 'ms') return formatMs(figure.number);
  return figure.value || '—';
}

export function UsageTab({ state, refreshTick, onGoTo }) {
  const [group, setGroup] = useState('model');
  const [range, setRange] = useState('mtd');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!state.session.signedIn) return undefined;
    let cancelled = false;
    setLoading(true); setError(null);
    api.consoleUsage(group, range)
      .then((value) => { if (!cancelled) setData(value); })
      .catch((err) => { if (!cancelled) setError(err); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [state.session.signedIn, group, range, refreshTick, reloadTick]);

  if (!state.session.signedIn) {
    return (
      <div className="rp-inner">
        <Locked
          title="Usage needs a signed-in RouterPlus account"
          description="Usage grouped by model, provider or key — with TTFB p50, success rate and spend — comes from your RouterPlus Pass console session."
          onSignIn={() => onGoTo('settings')}
        />
      </div>
    );
  }

  const groupLabel = group === 'model' ? 'Model' : group === 'provider' ? 'Provider' : 'Key';

  return (
    <div className="rp-inner">
      {error ? <ErrorBanner error={error} onRetry={() => setReloadTick((value) => value + 1)} /> : null}
      <Card
        title="Usage"
        subtitle={data?.email ? `Signed in as ${data.email}` : 'Signed-in console usage'}
        actions={(
          <div className="rp-row">
            <Seg
              label="Group by"
              value={group}
              onChange={setGroup}
              options={[{ value: 'model', label: 'Model' }, { value: 'provider', label: 'Provider' }, { value: 'key', label: 'Key' }]}
            />
            <Seg
              label="Range"
              value={range}
              onChange={setRange}
              options={[{ value: '24h', label: '24h' }, { value: '7d', label: '7d' }, { value: 'mtd', label: 'MTD' }]}
            />
          </div>
        )}
      >
        {loading && !data ? <div className="rp-empty"><Spinner /> Loading usage…</div> : null}
        {data ? (
          <>
            <div className="rp-stats">
              {data.figures.map((figure) => (
                <Stat key={figure.key} label={figure.key} value={figureValue(figure)} sub={figure.detail} />
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              {data.rows.length === 0 ? <Empty>No usage for this range.</Empty> : (
                <div className="rp-table-wrap">
                  <table className="rp-table">
                    <thead>
                      <tr>
                        <th>{groupLabel}</th>
                        <th className="is-right">Requests</th>
                        <th className="is-right">Input tok</th>
                        <th className="is-right">Output tok</th>
                        <th className="is-right">TTFB p50</th>
                        <th className="is-right">Success</th>
                        <th className="is-right">Spend</th>
                        <th>Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((row) => (
                        <tr key={row.name}>
                          <td className="rp-truncate" style={{ maxWidth: 280, fontWeight: 550 }} title={row.name}>{row.name}</td>
                          <td className="is-right rp-num">{formatNumber(row.requests)}</td>
                          <td className="is-right rp-num">{formatCompact(row.inputTokens)}</td>
                          <td className="is-right rp-num">{formatCompact(row.outputTokens)}</td>
                          <td className="is-right rp-num">{formatMs(row.ttfbMs)}</td>
                          <td className="is-right rp-num">{row.success === null ? '—' : formatPercent(row.success)}</td>
                          <td className="is-right rp-num">{formatUsd(row.spend, { precise: false })}</td>
                          <td><Share value={row.share} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {data.notes?.length ? (
              <div className="rp-small rp-muted" style={{ marginTop: 8 }}>{data.notes.join(' ')}</div>
            ) : null}
          </>
        ) : null}
      </Card>
    </div>
  );
}

function LogDetail({ detail, onClose }) {
  if (!detail) return null;
  return (
    <aside className="rp-detail" aria-label="Request details">
      <Card
        title="Request details"
        subtitle={detail.id}
        actions={<Btn size="sm" variant="ghost" onClick={onClose}>Close</Btn>}
      >
        <dl className="rp-kv">
          {detail.model ? <><dt>Model</dt><dd>{detail.model}</dd></> : null}
          {detail.surface ? <><dt>Surface</dt><dd>{detail.surface}</dd></> : null}
          {detail.key ? <><dt>Key</dt><dd>{detail.key}</dd></> : null}
          {detail.provider ? <><dt>Provider</dt><dd>{detail.provider}</dd></> : null}
          {detail.tokens ? <><dt>Tokens</dt><dd>{detail.tokens}</dd></> : null}
          {detail.ttfbMs !== null ? <><dt>TTFB</dt><dd>{formatMs(detail.ttfbMs)}</dd></> : null}
        </dl>
        {detail.attempts?.length ? (
          <div>
            <div className="rp-field-label" style={{ marginBottom: 4 }}>Attempts</div>
            {detail.attempts.map((attempt, index) => (
              <div key={index} className="rp-attempt">
                <span className="rp-attempt-dot" />
                <div>
                  <div style={{ fontWeight: 600 }}>{attempt.title}</div>
                  <div className="rp-small rp-muted">{attempt.detail}</div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {detail.costLines?.length ? (
          <div>
            <div className="rp-field-label" style={{ marginBottom: 4 }}>Cost</div>
            {detail.costLines.map((line, index) => (
              <div key={index} className={`rp-cost-line${/total|charged/.test(line.label) ? ' is-total' : ''}`}>
                <span>{line.label}</span><span className="rp-num">{line.value}</span>
              </div>
            ))}
          </div>
        ) : null}
        {detail.note ? <div className="rp-small rp-muted">{detail.note}</div> : null}
      </Card>
    </aside>
  );
}

export function LogsTab({ state, refreshTick, onGoTo, focusReq, onFocusHandled }) {
  const [outcome, setOutcome] = useState('');
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [detailReq, setDetailReq] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (focusReq) {
      setDetailReq(focusReq);
      setOutcome('');
      setPage(1);
      setQuery('');
      setQueryInput('');
      onFocusHandled?.();
    }
  }, [focusReq, onFocusHandled]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const value = await api.consoleLogs({
        outcome: outcome || undefined,
        page: page > 1 ? page : undefined,
        q: query || undefined,
        req: detailReq || undefined,
      });
      setData(value);
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, [outcome, page, query, detailReq]);

  useEffect(() => {
    if (!state.session.signedIn) return;
    load();
  }, [state.session.signedIn, load, refreshTick]);

  if (!state.session.signedIn) {
    return (
      <div className="rp-inner">
        <Locked
          title="Logs need a signed-in RouterPlus account"
          description="Request logs for the last 30 days — with provider, outcome, tokens, TTFB and cost — come from your RouterPlus Pass console session."
          onSignIn={() => onGoTo('settings')}
        />
      </div>
    );
  }

  const counts = data?.counts || {};
  const pills = [
    { value: '', label: 'All', count: counts.all },
    { value: 'completed', label: 'Completed', count: counts.completed },
    { value: 'failed-over', label: 'Failed over', count: counts['failed over'] ?? counts['failed-over'] },
    { value: 'errors', label: 'Errors', count: counts.errors },
  ];

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery(queryInput.trim());
  };

  return (
    <div className="rp-inner">
      {error ? <ErrorBanner error={error} onRetry={load} /> : null}
      <Card
        title="Logs"
        subtitle={data?.email ? `Last 30 days · signed in as ${data.email}` : 'Last 30 days'}
        actions={(
          <form className="rp-search" onSubmit={submitSearch} style={{ flex: '0 1 260px' }}>
            <span className="rp-search-icon"><Icon name="search" size={13} /></span>
            <input
              className="rp-input"
              type="search"
              placeholder="Filter by model or request id"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              aria-label="Filter logs by model or request id"
              maxLength={80}
            />
          </form>
        )}
      >
        <div className="rp-row is-between" style={{ marginBottom: 10 }}>
          <div className="rp-seg" role="group" aria-label="Outcome filter">
            {pills.map((pill) => (
              <button
                key={pill.value || 'all'}
                type="button"
                aria-pressed={outcome === pill.value ? 'true' : 'false'}
                onClick={() => { setOutcome(pill.value); setPage(1); }}
              >
                {pill.label}{pill.count !== undefined ? ` · ${formatNumber(pill.count)}` : ''}
              </button>
            ))}
          </div>
          <div className="rp-row">
            {loading ? <Spinner /> : null}
            <Btn size="sm" variant="ghost" icon="refresh" onClick={load}>Reload</Btn>
          </div>
        </div>

        <div className={`rp-logs-layout${detailReq ? ' has-detail' : ''}`}>
          <div style={{ minWidth: 0 }}>
            {data?.rows?.length ? (
              <div className="rp-table-wrap">
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th>Time (UTC)</th><th>Model</th><th>Provider</th><th>Outcome</th>
                      <th className="is-right">In / out</th><th className="is-right">TTFB</th><th className="is-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr key={row.id} className="is-clickable" onClick={() => setDetailReq(row.id)}>
                        <td className="rp-num rp-muted">{row.time}</td>
                        <td className="rp-truncate" style={{ maxWidth: 250 }} title={row.model}>{row.model}</td>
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
            ) : (loading ? <div className="rp-empty"><Spinner /> Loading logs…</div> : <Empty>No requests match this filter.</Empty>)}
            <div className="rp-pagination" style={{ marginTop: 10 }}>
              <span>
                {data?.from && data?.to && data?.total
                  ? `${formatNumber(data.from)}–${formatNumber(data.to)} of ${formatNumber(data.total)} requests · last 30 days`
                  : ' '}
              </span>
              <span className="rp-row">
                <Btn size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>← Newer</Btn>
                <Btn size="sm" disabled={!data?.hasNext || loading} onClick={() => setPage((value) => (data?.nextPage || value + 1))}>Older →</Btn>
              </span>
            </div>
          </div>
          {detailReq ? <LogDetail detail={data?.detail} onClose={() => setDetailReq(null)} /> : null}
        </div>
      </Card>
    </div>
  );
}
