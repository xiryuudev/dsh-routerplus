import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { api } from './api.js';
import {
  Badge, Btn, Card, Empty, ErrorBanner, Icon, Spinner, Switch,
  formatContext, formatMs, formatNumber, formatPercent, formatPrice, formatUsd,
} from './ui.jsx';

function draftFromDetail(detail) {
  const ids = detail.model.providers.map((provider) => provider.id);
  if (detail.override) {
    const order = [...detail.override.order.filter((id) => ids.includes(id))];
    for (const id of ids) if (!order.includes(id)) order.push(id);
    return {
      order,
      enabled: detail.override.enabled.filter((id) => ids.includes(id)),
      failover: detail.override.failover !== false,
      auto: false,
    };
  }
  return { order: ids, enabled: ids, failover: true, auto: true };
}

function ProviderRow({ provider, index, total, enabled, onToggle, onMove, onDragStart, onDragOver, onDrop, onDragEnd, dragging, dragOver, busy, readOnly = false }) {
  return (
    <div
      className={`rp-provider${enabled ? '' : ' is-off'}${dragging ? ' is-dragging' : ''}${dragOver ? ' is-over' : ''}`}
      draggable={!readOnly}
      onDragStart={(event) => !readOnly && onDragStart(event, provider.id)}
      onDragOver={(event) => !readOnly && onDragOver(event, provider.id)}
      onDrop={(event) => !readOnly && onDrop(event, provider.id)}
      onDragEnd={onDragEnd}
      data-provider={provider.id}
    >
      {readOnly ? <span /> : (
        <button type="button" className="rp-drag-handle" aria-label={`Drag ${provider.name}`} title="Drag to reorder">
          <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden="true" fill="currentColor">
            <circle cx="3" cy="3" r="1.3" /><circle cx="9" cy="3" r="1.3" />
            <circle cx="3" cy="8" r="1.3" /><circle cx="9" cy="8" r="1.3" />
            <circle cx="3" cy="13" r="1.3" /><circle cx="9" cy="13" r="1.3" />
          </svg>
        </button>
      )}
      {readOnly ? <span /> : <Switch checked={enabled} onChange={(value) => onToggle(provider.id, value)} label={`Use ${provider.name}`} disabled={busy} />}
      <div className="rp-provider-name" title={`${provider.name} (${provider.id})`}>
        <span className="rp-truncate">{provider.name}</span>
        {provider.retention === 'retained' ? <span className="rp-badge is-warn" title="Provider retains prompts">retained</span> : null}
        {provider.retention === 'none' ? <span className="rp-badge is-ok" title="Zero data retention">ZDR</span> : null}
      </div>
      <div className="rp-provider-metric">
        <b>{formatPrice(provider.prompt)}</b>
        <span>in /1M</span>
      </div>
      <div className="rp-provider-metric">
        <b>{formatPrice(provider.completion)}</b>
        <span>out /1M</span>
      </div>
      <div className="rp-provider-metric">
        <b>{formatMs(provider.ttfbMs)}</b>
        <span>TTFB p50</span>
      </div>
      <div className="rp-provider-metric">
        <b>{provider.uptime === null || provider.uptime === undefined ? '—' : formatPercent(provider.uptime, 2)}</b>
        <span>uptime 24h</span>
      </div>
      <div className="rp-provider-actions">
        {readOnly ? null : (
          <>
            <Btn size="sm" variant="ghost" icon="up" aria-label={`Move ${provider.name} up`} disabled={busy || index === 0} onClick={() => onMove(provider.id, -1)} />
            <Btn size="sm" variant="ghost" icon="down" aria-label={`Move ${provider.name} down`} disabled={busy || index === total - 1} onClick={() => onMove(provider.id, 1)} />
          </>
        )}
      </div>
    </div>
  );
}

export function ModelsTab({ state, onState, refreshTick }) {
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [onlyEnabled, setOnlyEnabled] = useState(false);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const [route, setRoute] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const detailRef = useRef(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await api.catalog();
      setCatalog(data.models);
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadCatalog(); }, [loadCatalog, refreshTick]);

  const loadDetail = useCallback(async (modelId) => {
    setDetailLoading(true); setDetailError(null); setRoute(null);
    try {
      const data = await api.model(modelId);
      setDetail(data);
      setDraft(draftFromDetail(data));
      setRoute(data.route || null);
      if (state.apiKey.configured && !data.passOnly) {
        api.route(modelId).then((value) => setRoute(value)).catch(() => setRoute(null));
      }
    } catch (err) { setDetailError(err); setDetail(null); setDraft(null); }
    finally { setDetailLoading(false); }
  }, [state.apiKey.configured]);

  const selectModel = (modelId) => {
    setSelected(modelId);
    loadDetail(modelId);
    if (typeof window !== 'undefined' && window.innerWidth < 920) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const patchModel = (modelId, patch) => {
    setCatalog((models) => models ? models.map((model) => model.id === modelId ? { ...model, ...patch } : model) : models);
  };

  const toggleModel = async (modelId, enabled) => {
    const current = state.enabledModels;
    const next = enabled ? [...new Set([...current, modelId])] : current.filter((id) => id !== modelId);
    patchModel(modelId, { enabled });
    setDetail((value) => value ? { ...value, enabled } : value);
    try {
      const nextState = await api.saveSettings({ enabledModels: next });
      await onState(nextState);
    } catch (err) {
      patchModel(modelId, { enabled: !enabled });
      setError(err);
    }
  };

  const bulk = async (enable) => {
    if (!catalog) return;
    setBulkBusy(true); setError(null);
    const ids = enable ? catalog.map((model) => model.id) : [];
    try {
      const nextState = await api.saveSettings({ enabledModels: ids });
      await onState(nextState);
      setCatalog((models) => models.map((model) => ({ ...model, enabled: enable })));
      setDetail((value) => value ? { ...value, enabled: enable } : value);
    } catch (err) { setError(err); } finally { setBulkBusy(false); }
  };

  const persistDraft = async (next) => {
    if (!detail || detail.passOnly) return;
    const modelId = detail.model.id;
    setDraft(next); setSaving(true); setError(null);
    try {
      const result = await api.saveProviders(modelId, { enabled: next.enabled, order: next.order, failover: next.failover });
      setDetail((value) => value ? { ...value, override: result.override } : value);
      patchModel(modelId, { hasOverride: Boolean(result.override), override: result.override });
      setDraft({ ...next, auto: !result.override });
      setSavedAt(Date.now());
      if (state.apiKey.configured && !detail.passOnly) {
        api.route(modelId).then((value) => setRoute(value)).catch(() => setRoute(null));
      }
    } catch (err) {
      setError(err);
      setDraft(draftFromDetail(detail));
    } finally { setSaving(false); }
  };

  const toggleProvider = (providerId, value) => {
    if (!draft) return;
    let enabled;
    let order;
    if (value) {
      enabled = [...new Set([...draft.enabled, providerId])];
      order = draft.order.includes(providerId) ? draft.order : [...draft.order, providerId];
    } else {
      if (draft.enabled.length <= 1) {
        setError(new Error('Keep at least one provider enabled, or reset to automatic routing.'));
        return;
      }
      enabled = draft.enabled.filter((id) => id !== providerId);
      order = draft.order;
    }
    persistDraft({ ...draft, enabled, order, auto: false });
  };

  const moveProvider = (providerId, delta) => {
    if (!draft) return;
    const order = [...draft.order];
    const index = order.indexOf(providerId);
    const target = index + delta;
    if (index === -1 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    persistDraft({ ...draft, order, auto: false });
  };

  const reorder = (sourceId, targetId) => {
    if (!draft || sourceId === targetId) return;
    const order = draft.order.filter((id) => id !== sourceId);
    const targetIndex = order.indexOf(targetId);
    if (targetIndex === -1) return;
    order.splice(targetIndex, 0, sourceId);
    persistDraft({ ...draft, order, auto: false });
  };

  const resetProviders = () => {
    if (!detail || detail.passOnly) return;
    const modelId = detail.model.id;
    setSaving(true); setError(null);
    api.saveProviders(modelId, { reset: true }).then((result) => {
      setDetail((value) => value ? { ...value, override: null } : value);
      patchModel(modelId, { hasOverride: false, override: null });
      setDraft(draftFromDetail({ ...detail, override: null }));
      setSavedAt(Date.now());
      if (state.apiKey.configured) api.route(modelId).then(setRoute).catch(() => setRoute(null));
    }).catch(setError).finally(() => setSaving(false));
  };

  const filtered = useMemo(() => {
    const list = catalog || [];
    const needle = query.trim().toLowerCase();
    return list.filter((model) => {
      if (onlyEnabled && !state.enabledModels.includes(model.id)) return false;
      if (!needle) return true;
      return `${model.name} ${model.id} ${model.lab}`.toLowerCase().includes(needle);
    });
  }, [catalog, query, onlyEnabled, state.enabledModels]);

  const providerById = useMemo(() => {
    const map = new Map();
    for (const provider of detail?.model?.providers || []) map.set(provider.id, provider);
    return map;
  }, [detail]);

  const orderedProviders = draft ? draft.order.map((id) => providerById.get(id)).filter(Boolean) : [];

  return (
    <div className="rp-inner">
      {error ? <ErrorBanner error={error} /> : null}
      <div className="rp-models">
        <div className={`rp-model-list${selected ? ' has-selection' : ''}`}>
          <Card
            title="Models"
            subtitle={catalog ? `${state.enabledModels.length} of ${catalog.length} chat models enabled` : 'Loading catalog…'}
            actions={(
              <div className="rp-row">
                <Btn size="sm" variant="ghost" disabled={bulkBusy || !catalog} onClick={() => bulk(true)}>Enable all</Btn>
                <Btn size="sm" variant="ghost" disabled={bulkBusy || !state.enabledModels.length} onClick={() => bulk(false)}>Disable all</Btn>
              </div>
            )}
            flat
          >
            <div className="rp-toolbar" style={{ marginBottom: 8 }}>
              <div className="rp-search">
                <span className="rp-search-icon"><Icon name="search" size={13} /></span>
                <input
                  className="rp-input"
                  type="search"
                  placeholder="Search model, id or lab"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Search models"
                />
              </div>
              <label className="rp-row rp-small rp-muted" style={{ gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={onlyEnabled} onChange={(event) => setOnlyEnabled(event.target.checked)} />
                Enabled only
              </label>
            </div>
            <div className="rp-model-list-box">
              {loading && !catalog ? <div className="rp-empty"><Spinner /> Loading models…</div> : null}
              {!loading && filtered.length === 0 ? <Empty>No models match.</Empty> : null}
              {filtered.map((model) => {
                const enabled = state.enabledModels.includes(model.id);
                return (
                  <div key={model.id} className="rp-model-row" aria-current={selected === model.id ? 'true' : 'false'}>
                    <Switch checked={enabled} onChange={(value) => toggleModel(model.id, value)} label={`Enable ${model.name}`} />
                    <button type="button" className="rp-model-row-main" onClick={() => selectModel(model.id)}>
                      <span className="rp-model-row-name">{model.name}</span>
                      <span className="rp-model-row-sub">{model.lab || model.id} · {formatContext(model.contextLength)} · {formatPrice(model.prompt)} in / {formatPrice(model.completion)} out</span>
                    </button>
                    {model.hasOverride ? <span className="rp-badge is-accent" title="Custom provider routing saved for this model">custom</span> : null}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className={`rp-model-detail${!selected ? ' is-hidden' : ''}`} ref={detailRef}>
          {!selected ? (
            <Card flat>
              <div className="rp-empty">
                <div style={{ marginBottom: 6, fontWeight: 600, color: 'var(--rp-text)' }}>Select a model</div>
                Enable models for the DSH picker and choose which providers serve each model, in order.
              </div>
            </Card>
          ) : null}
          {selected && detailLoading ? <Card><Spinner /> Loading model…</Card> : null}
          {selected && detailError ? <ErrorBanner error={detailError} onRetry={() => loadDetail(selected)} /> : null}
          {selected && detail && draft ? (
            <>
              <Card>
                <div className="rp-model-head">
                  <div style={{ minWidth: 0 }}>
                    <div className="rp-model-title">{detail.model.name}</div>
                    <div className="rp-model-id">{detail.model.id}</div>
                    <div className="rp-chips" style={{ marginTop: 8 }}>
                      {detail.model.lab ? <span className="rp-chip"><strong>Lab</strong> {detail.model.lab}</span> : null}
                      <span className="rp-chip"><strong>Context</strong> {formatContext(detail.model.contextLength)}</span>
                      <span className="rp-chip"><strong>Max out</strong> {formatContext(detail.model.maxOutputTokens)}</span>
                      <span className="rp-chip"><strong>Input</strong> {(detail.model.inputModalities || []).join(', ')}</span>
                      <span className="rp-chip"><strong>Reasoning</strong> {detail.model.reasoning ? detail.model.reasoning.efforts.map((effort) => effort.name).join(' · ') : 'none'}</span>
                      {detail.model.released ? <span className="rp-chip"><strong>Released</strong> {detail.model.released}</span> : null}
                      {detail.model.weights ? <span className="rp-chip"><strong>Weights</strong> {detail.model.weights}</span> : null}
                    </div>
                  </div>
                  <div className="rp-row">
                    <Btn size="sm" variant="ghost" icon="arrowLeft" onClick={() => setSelected(null)}>Back</Btn>
                    <span className="rp-small rp-muted">DSH picker</span>
                    <Switch checked={state.enabledModels.includes(detail.model.id)} onChange={(value) => toggleModel(detail.model.id, value)} label={`Enable ${detail.model.name}`} />
                  </div>
                </div>
                <div className="rp-stats" style={{ marginTop: 12 }}>
                  <div className="rp-stat">
                    <div className="rp-stat-k">Input / 1M</div>
                    <div className="rp-stat-v">{formatPrice(detail.model.prompt)}</div>
                    <div className="rp-stat-s">cached {formatPrice(detail.model.cached)}</div>
                  </div>
                  <div className="rp-stat">
                    <div className="rp-stat-k">Output / 1M</div>
                    <div className="rp-stat-v">{formatPrice(detail.model.completion)}</div>
                    <div className="rp-stat-s">{detail.model.providers.length} provider{detail.model.providers.length === 1 ? '' : 's'}</div>
                  </div>
                  <div className="rp-stat">
                    <div className="rp-stat-k">Cheapest</div>
                    <div className="rp-stat-v">{formatPrice(Math.min(...detail.model.providers.map((provider) => provider.prompt ?? Infinity), Infinity) === Infinity ? null : Math.min(...detail.model.providers.map((provider) => provider.prompt ?? Infinity)))}</div>
                    <div className="rp-stat-s">input / 1M across providers</div>
                  </div>
                  <div className="rp-stat">
                    <div className="rp-stat-k">Fastest TTFB</div>
                    <div className="rp-stat-v">{formatMs(Math.min(...detail.model.providers.map((provider) => provider.ttfbMs ?? Infinity), Infinity) === Infinity ? null : Math.min(...detail.model.providers.map((provider) => provider.ttfbMs ?? Infinity)))}</div>
                    <div className="rp-stat-s">24h p50 from RouterPlus</div>
                  </div>
                </div>
              </Card>

              <Card
                title="Providers"
                subtitle={detail.passOnly ? 'Served by RouterPlus Pass — provider order does not apply on your account' : draft.auto ? 'Automatic routing — RouterPlus picks the cheapest healthy route' : `${draft.enabled.length} enabled · custom order saved`}
                actions={detail.passOnly ? <Badge tone="accent">RouterPlus Pass</Badge> : (
                  <div className="rp-row">
                    {savedAt && Date.now() - savedAt < 4000 ? <Badge tone="ok">Saved</Badge> : null}
                    {saving ? <Spinner /> : null}
                    {!draft.auto ? <Btn size="sm" variant="ghost" onClick={resetProviders} disabled={saving}>Reset to auto</Btn> : null}
                  </div>
                )}
              >
                {detail.passOnly ? (
                  <div className="rp-notice" style={{ marginBottom: 8 }}>
                    <span>This model is served by RouterPlus Pass through the <span className="rp-mono">routerplus</span> deployment on your account. Provider pricing below is catalog information; per-model ordering is disabled for this model.</span>
                  </div>
                ) : (
                  <div className="rp-row is-between" style={{ marginBottom: 8 }}>
                    <span className="rp-small rp-muted">
                      Drag the handle or use the arrows to order providers. Disabled providers are excluded with <span className="rp-mono">provider.only</span>; order is sent as <span className="rp-mono">provider.order</span>.
                    </span>
                  </div>
                )}
                {detail.model.providers.length === 0 ? <Empty>No provider information for this model.</Empty> : (
                  <>
                    <div className="rp-provider-head" aria-hidden="true">
                      <span /><span /><span>Provider</span><span>In /1M</span><span>Out /1M</span><span>TTFB p50</span><span>Uptime</span><span />
                    </div>
                    <div className="rp-providers" role="list" aria-label="Providers in routing order">
                      {orderedProviders.map((provider, index) => (
                        <ProviderRow
                          key={provider.id}
                          provider={provider}
                          index={index}
                          total={orderedProviders.length}
                          enabled={detail.passOnly ? true : draft.enabled.includes(provider.id)}
                          busy={saving}
                          readOnly={detail.passOnly}
                          dragging={dragId === provider.id}
                          dragOver={dragOverId === provider.id && dragId !== provider.id}
                          onToggle={toggleProvider}
                          onMove={moveProvider}
                          onDragStart={(event, id) => { setDragId(id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); }}
                          onDragOver={(event, id) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDragOverId(id); }}
                          onDrop={(event, id) => { event.preventDefault(); reorder(dragId || event.dataTransfer.getData('text/plain'), id); setDragId(null); setDragOverId(null); }}
                          onDragEnd={() => { setDragId(null); setDragOverId(null); }}
                        />
                      ))}
                    </div>
                  </>
                )}
                {detail.passOnly ? null : (
                <div className="rp-row is-between" style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--rp-border-2)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Fail over to the next provider</div>
                    <div className="rp-small rp-muted">Sends <span className="rp-mono">allow_fallbacks: {draft.failover ? 'true' : 'false'}</span>. When off, only the first enabled provider is tried.</div>
                  </div>
                  <Switch
                    checked={draft.failover}
                    disabled={saving}
                    label="Allow fallbacks"
                    onChange={(value) => persistDraft({ ...draft, failover: value, auto: false })}
                  />
                </div>
                )}
                {detail.model.statsError ? <div className="rp-small rp-muted" style={{ marginTop: 8 }}>Latency and uptime are unavailable right now ({detail.model.statsError}).</div> : null}
              </Card>

              {route ? (
                <Card title="Route preview" subtitle={`Advisory · ${route.candidates?.length || 0} candidate${(route.candidates?.length || 0) === 1 ? '' : 's'} · ${route.signal_source || 'local health'}`}>
                  {route.candidates?.length ? (
                    <div className="rp-list">
                      {route.candidates.slice(0, 6).map((candidate, index) => (
                        <div key={candidate.deployment_id + index} className="rp-row is-between">
                          <span className="rp-row" style={{ gap: 8 }}>
                            <span className="rp-badge is-accent" dot={false}>{index + 1}</span>
                            <span style={{ fontWeight: 550 }}>{candidate.deployment_id}</span>
                            <span className="rp-muted rp-small">{candidate.provider}</span>
                          </span>
                          <span className="rp-row" style={{ gap: 6 }}>
                            <Badge tone={candidate.funding === 'house' ? '' : 'ok'} dot={false}>{candidate.funding}</Badge>
                          </span>
                        </div>
                      ))}
                      {(route.candidates?.length || 0) > 6 ? <div className="rp-small rp-muted">+{route.candidates.length - 6} more candidates</div> : null}
                    </div>
                  ) : <Empty>No route is available for the current selection.</Empty>}
                  {route.excluded?.length ? (
                    <div className="rp-small rp-muted" style={{ marginTop: 8 }}>
                      Excluded: {route.excluded.slice(0, 6).map((item) => `${item.deployment_id || item.provider} (${item.reason})`).join(', ')}
                      {route.excluded.length > 6 ? ` +${route.excluded.length - 6} more` : ''}
                    </div>
                  ) : null}
                </Card>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
