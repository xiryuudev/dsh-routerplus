const STYLE_ID = 'dsh-routerplus-styles';

const CSS = String.raw`
.rp-page {
  --rp-bg: var(--dsw-alias-bg-base, #ffffff);
  --rp-surface: var(--dsw-alias-bg-layer-1, #ffffff);
  --rp-surface-2: var(--dsw-alias-bg-layer-2, #f4f4f5);
  --rp-surface-3: var(--dsw-alias-bg-layer-3, #f9f9fb);
  --rp-border: var(--dsw-alias-border-l1, #e4e4e7);
  --rp-border-2: var(--dsw-alias-border-l2, #efeff1);
  --rp-text: var(--dsw-alias-label-primary, #111111);
  --rp-muted: var(--dsw-alias-label-secondary, #71717a);
  --rp-accent: #3b82f6;
  --rp-accent-2: #6366f1;
  --rp-accent-soft: color-mix(in srgb, var(--rp-accent) 12%, transparent);
  --rp-accent-line: color-mix(in srgb, var(--rp-accent) 32%, var(--rp-border));
  --rp-success: var(--dsw-alias-state-success-primary, #16a34a);
  --rp-warn: var(--dsw-alias-state-warn-primary, #b45309);
  --rp-danger: var(--dsw-alias-state-error-primary, #dc2626);
  --rp-hover: var(--dsw-alias-interactive-bg-hover, #f4f4f5);
  --rp-shadow: 0 1px 2px rgba(16, 24, 40, .04), 0 8px 24px rgba(16, 24, 40, .04);
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  color: var(--rp-text);
  background: var(--rp-bg);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.45;
}
.rp-page *, .rp-page *::before, .rp-page *::after { box-sizing: border-box; }
.rp-page button, .rp-page input, .rp-page select, .rp-page textarea { font-family: inherit; }
.rp-page button:focus-visible, .rp-page input:focus-visible, .rp-page select:focus-visible, .rp-page textarea:focus-visible, .rp-page a:focus-visible, .rp-page [tabindex]:focus-visible {
  outline: 2px solid var(--rp-accent);
  outline-offset: 2px;
}
.rp-page a { color: var(--rp-accent); }

.rp-topbar {
  display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 14px 20px 12px;
  border-bottom: 1px solid var(--rp-border-2);
  background: var(--rp-surface);
}
.rp-brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
.rp-brand-mark {
  width: 34px; height: 34px; border-radius: 10px; flex: none;
  display: grid; place-items: center; color: #fff;
  background: linear-gradient(135deg, var(--rp-accent), var(--rp-accent-2));
  box-shadow: 0 4px 14px color-mix(in srgb, var(--rp-accent) 28%, transparent);
}
.rp-brand-text { min-width: 0; }
.rp-brand-title { font-size: 15px; font-weight: 650; letter-spacing: -0.01em; display: flex; align-items: center; gap: 8px; }
.rp-brand-sub { font-size: 11.5px; color: var(--rp-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-topbar-right { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-wrap: wrap; }

.rp-tabs {
  display: flex; align-items: center; gap: 2px; padding: 8px 16px 0;
  border-bottom: 1px solid var(--rp-border-2);
  background: var(--rp-surface);
  overflow-x: auto; scrollbar-width: none;
}
.rp-tabs::-webkit-scrollbar { display: none; }
.rp-tab {
  appearance: none; border: 0; background: transparent; cursor: pointer;
  color: var(--rp-muted); font-size: 13px; font-weight: 550; white-space: nowrap;
  padding: 9px 13px 10px; border-bottom: 2px solid transparent; margin-bottom: -1px;
  display: inline-flex; align-items: center; gap: 6px; border-radius: 8px 8px 0 0;
}
.rp-tab:hover { color: var(--rp-text); background: var(--rp-hover); }
.rp-tab[aria-selected="true"] { color: var(--rp-text); border-bottom-color: var(--rp-accent); }
.rp-tab-count { font-size: 10.5px; font-weight: 600; padding: 1px 6px; border-radius: 999px; background: var(--rp-surface-2); color: var(--rp-muted); }
.rp-tab[aria-selected="true"] .rp-tab-count { background: var(--rp-accent-soft); color: var(--rp-accent); }

.rp-content { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 18px 20px 32px; }
.rp-inner { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
.rp-embedded .rp-topbar { padding-top: 8px; }
.rp-embedded .rp-content { padding: 14px 16px 24px; }

.rp-card {
  background: var(--rp-surface); border: 1px solid var(--rp-border);
  border-radius: 14px; padding: 16px; box-shadow: var(--rp-shadow);
}
.rp-card.is-flat { box-shadow: none; }
.rp-card-head { display: flex; align-items: center; gap: 10px; justify-content: space-between; margin-bottom: 10px; flex-wrap: wrap; }
.rp-card-title { font-size: 13px; font-weight: 650; letter-spacing: -0.005em; }
.rp-card-sub { font-size: 12px; color: var(--rp-muted); }

.rp-btn {
  appearance: none; cursor: pointer; font-size: 12.5px; font-weight: 550;
  color: var(--rp-text); background: var(--rp-surface); border: 1px solid var(--rp-border);
  border-radius: 9px; padding: 7px 12px; min-height: 34px;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;
  transition: background .12s ease, border-color .12s ease, transform .08s ease;
}
.rp-btn:hover:not(:disabled) { background: var(--rp-hover); }
.rp-btn:active:not(:disabled) { transform: translateY(1px); }
.rp-btn:disabled { opacity: .5; cursor: default; }
.rp-btn.is-primary { background: var(--rp-accent); border-color: var(--rp-accent); color: #fff; }
.rp-btn.is-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--rp-accent) 88%, #000); }
.rp-btn.is-ghost { border-color: transparent; background: transparent; color: var(--rp-muted); padding: 5px 8px; min-height: 28px; }
.rp-btn.is-ghost:hover:not(:disabled) { background: var(--rp-hover); color: var(--rp-text); }
.rp-btn.is-danger { color: var(--rp-danger); }
.rp-btn.is-sm { padding: 4px 9px; min-height: 28px; font-size: 12px; border-radius: 7px; }
.rp-btn.is-icon { padding: 5px; min-height: 28px; min-width: 28px; }

.rp-input, .rp-select, .rp-textarea {
  font-size: 13px; color: var(--rp-text); background: var(--rp-surface);
  border: 1px solid var(--rp-border); border-radius: 9px; padding: 7px 10px; min-height: 34px; max-width: 100%;
}
.rp-input::placeholder, .rp-textarea::placeholder { color: color-mix(in srgb, var(--rp-muted) 75%, transparent); }
.rp-textarea { width: 100%; min-height: 72px; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }
.rp-select { cursor: pointer; }
.rp-field { display: flex; flex-direction: column; gap: 5px; }
.rp-field-label { font-size: 11.5px; font-weight: 600; color: var(--rp-muted); }
.rp-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rp-row.is-between { justify-content: space-between; }
.rp-grow { flex: 1 1 auto; min-width: 0; }
.rp-muted { color: var(--rp-muted); }
.rp-small { font-size: 11.5px; }
.rp-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
.rp-num { font-variant-numeric: tabular-nums; }
.rp-truncate { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-width: 0; }

.rp-badge {
  display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
  font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px;
  background: var(--rp-surface-2); color: var(--rp-muted); border: 1px solid transparent;
}
.rp-badge.is-ok { background: color-mix(in srgb, var(--rp-success) 14%, transparent); color: var(--rp-success); }
.rp-badge.is-warn { background: color-mix(in srgb, var(--rp-warn) 14%, transparent); color: var(--rp-warn); }
.rp-badge.is-err { background: color-mix(in srgb, var(--rp-danger) 13%, transparent); color: var(--rp-danger); }
.rp-badge.is-accent { background: var(--rp-accent-soft); color: var(--rp-accent); }
.rp-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }

.rp-switch {
  appearance: none; border: 0; padding: 0; cursor: pointer; flex: none;
  width: 34px; height: 20px; border-radius: 999px; background: color-mix(in srgb, var(--rp-muted) 35%, transparent);
  position: relative; transition: background .15s ease;
}
.rp-switch::after {
  content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.22); transition: transform .15s ease;
}
.rp-switch[aria-checked="true"] { background: var(--rp-accent); }
.rp-switch[aria-checked="true"]::after { transform: translateX(14px); }
.rp-switch:disabled { opacity: .5; cursor: default; }

.rp-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.rp-stat { background: var(--rp-surface); border: 1px solid var(--rp-border); border-radius: 12px; padding: 12px 14px; min-width: 0; }
.rp-stat-k { font-size: 11px; font-weight: 600; color: var(--rp-muted); text-transform: uppercase; letter-spacing: .04em; }
.rp-stat-v { font-size: 22px; font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; margin-top: 2px; line-height: 1.25; }
.rp-stat-s { font-size: 11.5px; color: var(--rp-muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.rp-hero {
  position: relative; overflow: hidden; color: #fff; border-radius: 16px; padding: 18px 20px;
  background: linear-gradient(135deg, #4338ca 0%, #2563eb 55%, #0284c7 100%);
  box-shadow: 0 10px 30px color-mix(in srgb, #2563eb 26%, transparent);
}
.rp-hero::before {
  content: ""; position: absolute; inset: -40% -10% auto auto; width: 340px; height: 340px; border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.22), transparent 65%); pointer-events: none;
}
.rp-hero::after {
  content: ""; position: absolute; inset: auto auto -60% -10%; width: 300px; height: 300px; border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.12), transparent 65%); pointer-events: none;
}
.rp-hero > * { position: relative; z-index: 1; }
.rp-hero-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.rp-hero-name { font-size: 12px; font-weight: 650; letter-spacing: .08em; text-transform: uppercase; opacity: .88; }
.rp-hero-used { font-size: 32px; font-weight: 700; letter-spacing: -0.03em; margin-top: 6px; font-variant-numeric: tabular-nums; }
.rp-hero-used small { font-size: 13px; font-weight: 500; opacity: .82; margin-left: 4px; letter-spacing: 0; }
.rp-hero-bar { height: 10px; border-radius: 999px; background: rgba(255,255,255,.24); overflow: hidden; margin: 12px 0 10px; }
.rp-hero-bar > i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #fff, #c7d2fe); transition: width .4s ease; }
.rp-hero-facts { display: flex; gap: 6px 18px; flex-wrap: wrap; font-size: 12px; opacity: .92; }
.rp-hero-pill { background: rgba(255,255,255,.18); border: 1px solid rgba(255,255,255,.25); border-radius: 999px; padding: 3px 10px; font-size: 11.5px; font-weight: 600; }

.rp-progress { height: 8px; border-radius: 999px; background: var(--rp-surface-2); overflow: hidden; }
.rp-progress > i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--rp-accent), var(--rp-accent-2)); transition: width .3s ease; }

.rp-bars { display: flex; align-items: flex-end; gap: 3px; height: 120px; padding-top: 8px; }
.rp-bar-col { flex: 1 1 0; min-width: 3px; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
.rp-bar { width: 100%; border-radius: 3px 3px 1px 1px; background: color-mix(in srgb, var(--rp-accent) 72%, var(--rp-surface)); min-height: 2px; transition: background .12s ease; }
.rp-bar-col:hover .rp-bar { background: var(--rp-accent); }
.rp-bar-label { font-size: 9px; color: var(--rp-muted); white-space: nowrap; height: 12px; }

.rp-table-wrap { overflow-x: auto; border: 1px solid var(--rp-border); border-radius: 12px; background: var(--rp-surface); }
.rp-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.rp-table th {
  text-align: left; font-size: 10.5px; font-weight: 650; text-transform: uppercase; letter-spacing: .05em;
  color: var(--rp-muted); padding: 8px 12px; border-bottom: 1px solid var(--rp-border); background: var(--rp-surface-3);
  white-space: nowrap; position: sticky; top: 0; z-index: 1;
}
.rp-table td { padding: 8px 12px; border-bottom: 1px solid var(--rp-border-2); vertical-align: middle; white-space: nowrap; }
.rp-table tr:last-child td { border-bottom: 0; }
.rp-table tbody tr { transition: background .1s ease; }
.rp-table tbody tr:hover { background: var(--rp-hover); }
.rp-table tbody tr.is-clickable { cursor: pointer; }
.rp-table .is-right { text-align: right; }
.rp-table .rp-cell-wrap { white-space: normal; min-width: 180px; }
.rp-pass-tag { font-size: 9.5px; font-weight: 700; letter-spacing: .04em; padding: 1px 5px; border-radius: 4px; background: var(--rp-accent-soft); color: var(--rp-accent); margin-right: 4px; }

.rp-list { display: flex; flex-direction: column; gap: 6px; }
.rp-share { display: flex; align-items: center; gap: 8px; min-width: 110px; }
.rp-share-track { flex: 1 1 auto; height: 6px; border-radius: 999px; background: var(--rp-surface-2); overflow: hidden; }
.rp-share-track > i { display: block; height: 100%; border-radius: 999px; background: var(--rp-accent); }
.rp-share-pc { font-size: 11px; color: var(--rp-muted); width: 34px; text-align: right; font-variant-numeric: tabular-nums; }

.rp-overview-panels { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 12px; }
.rp-model-detail .rp-stats { grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
.rp-logs-layout.has-detail .rp-table th, .rp-logs-layout.has-detail .rp-table td { padding: 8px 7px; font-size: 12px; }
.rp-logs-layout.has-detail .rp-table td.rp-truncate { max-width: 170px !important; }
.rp-models { display: grid; grid-template-columns: minmax(300px, 370px) minmax(0, 1fr); gap: 14px; align-items: start; }
.rp-model-list { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.rp-model-list-box { max-height: calc(100vh - 290px); min-height: 280px; overflow: auto; display: flex; flex-direction: column; gap: 4px; padding: 4px; border: 1px solid var(--rp-border); border-radius: 12px; background: var(--rp-surface); }
.rp-model-row {
  display: flex; align-items: center; gap: 9px; padding: 8px 9px; border-radius: 9px; cursor: pointer;
  border: 1px solid transparent; background: transparent; text-align: left; width: 100%; color: inherit;
}
.rp-model-row:hover { background: var(--rp-hover); }
.rp-model-row[aria-current="true"] { background: var(--rp-accent-soft); border-color: var(--rp-accent-line); }
.rp-model-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 0; border: 0; background: transparent; color: inherit; padding: 0; cursor: pointer; text-align: left; }
.rp-model-row-name { font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.rp-model-row-sub { font-size: 11px; color: var(--rp-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.rp-model-detail { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.rp-model-head { display: flex; gap: 12px; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; }
.rp-model-title { font-size: 18px; font-weight: 650; letter-spacing: -0.02em; line-height: 1.25; }
.rp-model-id { font-size: 11.5px; color: var(--rp-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; }
.rp-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.rp-chip { font-size: 11px; padding: 3px 8px; border-radius: 7px; background: var(--rp-surface-2); color: var(--rp-muted); white-space: nowrap; }
.rp-chip strong { color: var(--rp-text); font-weight: 600; }

.rp-providers { display: flex; flex-direction: column; gap: 6px; }
.rp-provider {
  display: grid; grid-template-columns: 22px 22px minmax(120px, 1fr) repeat(3, minmax(56px, 72px)) minmax(66px, 86px) 58px; gap: 8px; align-items: center;
  padding: 8px 10px; border: 1px solid var(--rp-border); border-radius: 11px; background: var(--rp-surface);
  transition: border-color .12s ease, box-shadow .12s ease, opacity .12s ease;
}
.rp-provider:hover { border-color: var(--rp-accent-line); }
.rp-provider.is-off { opacity: .58; }
.rp-provider.is-dragging { opacity: .35; }
.rp-provider.is-over { border-color: var(--rp-accent); box-shadow: 0 0 0 2px var(--rp-accent-soft); }
.rp-drag-handle { cursor: grab; color: var(--rp-muted); display: grid; place-items: center; width: 22px; height: 28px; border-radius: 6px; background: transparent; border: 0; padding: 0; }
.rp-drag-handle:hover { background: var(--rp-hover); color: var(--rp-text); }
.rp-drag-handle:active { cursor: grabbing; }
.rp-provider-name { font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: flex; align-items: center; gap: 6px; }
.rp-provider-metric { display: flex; flex-direction: column; gap: 0; line-height: 1.2; }
.rp-provider-metric b { font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
.rp-provider-metric span { font-size: 9.5px; color: var(--rp-muted); text-transform: uppercase; letter-spacing: .03em; }
.rp-provider-actions { display: flex; align-items: center; justify-content: flex-end; gap: 2px; }
.rp-provider-head { display: grid; grid-template-columns: 22px 22px minmax(120px, 1fr) repeat(3, minmax(56px, 72px)) minmax(66px, 86px) 58px; gap: 8px; padding: 0 10px 2px; font-size: 10px; font-weight: 650; text-transform: uppercase; letter-spacing: .04em; color: var(--rp-muted); }
.rp-provider-head span:nth-child(n+4) { text-align: right; }
.rp-provider .rp-provider-metric { text-align: right; align-items: flex-end; }

.rp-seg { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 9px; background: var(--rp-surface-2); }
.rp-seg button {
  appearance: none; border: 0; background: transparent; color: var(--rp-muted); font-size: 12px; font-weight: 550;
  padding: 4px 10px; min-height: 28px; border-radius: 7px; cursor: pointer; white-space: nowrap;
}
.rp-seg button:hover { color: var(--rp-text); }
.rp-seg button[aria-pressed="true"] { background: var(--rp-surface); color: var(--rp-text); box-shadow: 0 1px 2px rgba(0,0,0,.08); }

.rp-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rp-search { position: relative; flex: 1 1 200px; min-width: 160px; }
.rp-search .rp-input { width: 100%; padding-left: 30px; }
.rp-search-icon { position: absolute; left: 9px; top: 50%; transform: translateY(-50%); color: var(--rp-muted); pointer-events: none; display: grid; place-items: center; }

.rp-locked { text-align: center; padding: 30px 20px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.rp-locked-icon { width: 44px; height: 44px; border-radius: 13px; display: grid; place-items: center; background: var(--rp-accent-soft); color: var(--rp-accent); }
.rp-locked h3 { margin: 0; font-size: 15px; font-weight: 650; }
.rp-locked p { margin: 0; color: var(--rp-muted); font-size: 12.5px; max-width: 440px; }

.rp-empty { padding: 22px 14px; text-align: center; color: var(--rp-muted); font-size: 12.5px; }
.rp-error { padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--rp-danger) 10%, transparent); color: var(--rp-danger); font-size: 12.5px; display: flex; align-items: center; gap: 8px; justify-content: space-between; flex-wrap: wrap; }
.rp-notice { padding: 10px 12px; border-radius: 10px; background: var(--rp-accent-soft); color: var(--rp-text); font-size: 12.5px; display: flex; align-items: center; gap: 8px; justify-content: space-between; flex-wrap: wrap; }
.rp-spinner { width: 15px; height: 15px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--rp-muted) 35%, transparent); border-top-color: var(--rp-accent); animation: rp-spin .7s linear infinite; display: inline-block; flex: none; }
@keyframes rp-spin { to { transform: rotate(360deg); } }
.rp-skeleton { border-radius: 8px; background: linear-gradient(90deg, var(--rp-surface-2) 25%, var(--rp-surface-3) 37%, var(--rp-surface-2) 63%); background-size: 400% 100%; animation: rp-shimmer 1.2s ease infinite; height: 14px; }
@keyframes rp-shimmer { 0% { background-position: 100% 0; } 100% { background-position: 0 0; } }

.rp-logs-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-items: start; }
.rp-logs-layout.has-detail { grid-template-columns: minmax(0, 1fr) 330px; }
.rp-detail { position: sticky; top: 0; display: flex; flex-direction: column; gap: 10px; }
.rp-kv { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 4px 10px; font-size: 12px; }
.rp-kv dt { color: var(--rp-muted); }
.rp-kv dd { margin: 0; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }
.rp-attempt { display: flex; gap: 8px; font-size: 12px; padding: 6px 0; border-top: 1px solid var(--rp-border-2); }
.rp-attempt-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--rp-success); margin-top: 5px; flex: none; }
.rp-cost-line { display: flex; justify-content: space-between; gap: 8px; font-size: 11.5px; padding: 2px 0; color: var(--rp-muted); }
.rp-cost-line.is-total { color: var(--rp-text); font-weight: 600; border-top: 1px solid var(--rp-border-2); margin-top: 4px; padding-top: 6px; }
.rp-pagination { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--rp-muted); }

.rp-tiers { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
.rp-tier { border: 1px solid var(--rp-border); border-radius: 11px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.rp-tier.is-active { border-color: var(--rp-accent-line); background: var(--rp-accent-soft); }
.rp-tier-name { font-weight: 650; font-size: 12.5px; }
.rp-tier-meta { font-size: 11.5px; color: var(--rp-muted); }

.rp-settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; align-items: start; }
.rp-settings-grid .rp-card { display: flex; flex-direction: column; gap: 10px; }
.rp-steps { margin: 0; padding-left: 18px; color: var(--rp-muted); font-size: 12px; display: flex; flex-direction: column; gap: 3px; }

@media (max-width: 920px) {
  .rp-models { grid-template-columns: minmax(0, 1fr); }
  .rp-model-list-box { max-height: 300px; min-height: 0; }
  .rp-model-list.has-selection { display: none; }
  .rp-model-detail.is-hidden { display: none; }
  .rp-logs-layout.has-detail { grid-template-columns: minmax(0, 1fr); }
  .rp-detail { position: static; }
}
@media (max-width: 760px) {
  .rp-overview-panels { grid-template-columns: minmax(0, 1fr); }
  .rp-provider, .rp-provider-head { grid-template-columns: 22px 22px minmax(100px, 1fr) repeat(2, 60px) 50px; }
  .rp-provider-head span:nth-child(5), .rp-provider-head span:nth-child(6), .rp-provider-head span:nth-child(7),
  .rp-provider > *:nth-child(5), .rp-provider > *:nth-child(6), .rp-provider > *:nth-child(7) { display: none; }
  .rp-content { padding: 14px 12px 26px; }
  .rp-topbar { padding: 12px 12px 10px; }
}
`;

export function installStyles() {
  if (typeof document === 'undefined') return () => {};
  const existing = document.getElementById(STYLE_ID);
  if (existing) return () => {};
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.dataset.plugin = 'dsh-routerplus';
  style.textContent = CSS;
  document.head.appendChild(style);
  return () => { style.remove(); };
}
