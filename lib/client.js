window.__ModuleLoader__.load({
  id: "dsh-routerplus",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugin-src/client/index.jsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_react6 = require("react");

// plugin-src/client/page.jsx
var import_react5 = require("react");

// plugin-src/client/api.js
var BASE = "/api/routerplus/v1";
async function request(path, { method = "GET", body, signal } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      accept: "application/json",
      ...body !== void 0 ? { "content-type": "application/json" } : {}
    },
    ...body !== void 0 ? { body: JSON.stringify(body) } : {},
    ...signal ? { signal } : {}
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const error = new Error(payload?.error?.message || `HTTP ${response.status}`);
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return payload;
}
var api = {
  state: () => request("/state"),
  saveApiKey: (key) => request("/apikey", { method: "PUT", body: { key } }),
  removeApiKey: () => request("/apikey", { method: "DELETE" }),
  catalog: () => request("/catalog"),
  model: (model, force = false) => request(`/model?model=${encodeURIComponent(model)}${force ? "&force=1" : ""}`),
  saveProviders: (model, payload) => request("/model/providers", { method: "PUT", body: { model, ...payload } }),
  saveSettings: (payload) => request("/settings", { method: "PUT", body: payload }),
  usage: () => request("/usage"),
  route: (model) => request(`/route?model=${encodeURIComponent(model)}`),
  consoleOverview: () => request("/console/overview"),
  consoleUsage: (group, range) => request(`/console/usage?group=${encodeURIComponent(group)}&range=${encodeURIComponent(range)}`),
  consoleLogs: ({ outcome, page, q, req } = {}) => {
    const params = new URLSearchParams();
    if (outcome) params.set("outcome", outcome);
    if (page) params.set("page", String(page));
    if (q) params.set("q", q);
    if (req) params.set("req", req);
    const query = params.toString();
    return request(`/console/logs${query ? `?${query}` : ""}`);
  },
  consolePass: () => request("/console/pass"),
  importBrowserSession: () => request("/session/import", { method: "POST" }),
  pasteSession: (cookie) => request("/session/paste", { method: "POST", body: { cookie } }),
  openSignin: () => request("/session/open", { method: "POST" }),
  signOut: () => request("/session", { method: "DELETE" }),
  refresh: () => request("/refresh", { method: "POST" })
};

// plugin-src/client/models.jsx
var import_react2 = require("react");

// plugin-src/client/ui.jsx
var import_react = require("react");
function formatUsd(value, { precise = true } = {}) {
  if (value === null || value === void 0 || Number.isNaN(Number(value))) return "\u2014";
  const number = Number(value);
  if (number === 0) return "$0.00";
  if (Math.abs(number) < 0.01 && precise) {
    return `$${number.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}`;
  }
  return new Intl.NumberFormat(void 0, { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(number);
}
function formatNumber(value) {
  if (value === null || value === void 0 || Number.isNaN(Number(value))) return "\u2014";
  return new Intl.NumberFormat(void 0, { maximumFractionDigits: 0 }).format(Number(value));
}
function formatCompact(value) {
  if (value === null || value === void 0 || Number.isNaN(Number(value))) return "\u2014";
  return new Intl.NumberFormat(void 0, { notation: "compact", maximumFractionDigits: 1 }).format(Number(value));
}
function formatMs(value) {
  if (value === null || value === void 0 || Number.isNaN(Number(value))) return "\u2014";
  const number = Number(value);
  if (number >= 1e4) return `${(number / 1e3).toFixed(1)} s`;
  return `${new Intl.NumberFormat(void 0, { maximumFractionDigits: 0 }).format(number)} ms`;
}
function formatPercent(value, digits = 1) {
  if (value === null || value === void 0 || Number.isNaN(Number(value))) return "\u2014";
  return `${Number(value).toFixed(digits)}%`;
}
function formatPrice(value) {
  if (value === null || value === void 0) return "\u2014";
  const number = Number(value);
  if (number === 0) return "$0";
  if (number < 0.01) return `$${number.toFixed(4).replace(/0+$/, "")}`;
  return `$${number.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}`;
}
function formatDate(value, opts = { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(void 0, opts).format(date);
}
function formatContext(value) {
  if (!value) return "\u2014";
  if (value >= 1e6) return `${(value / 1e6).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
  return String(value);
}
var PATHS = {
  refresh: ["M13.5 2.5a6 6 0 1 1-5.6 3.8", "M13.5 2.5v3.2h-3.2"],
  search: ["M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z", "m11 11 3 3"],
  lock: ["M4.5 7.5h7v5.5h-7z", "M6 7.5V5.8a2 2 0 1 1 4 0v1.7"],
  user: ["M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M2.5 14c.5-2.6 2.7-4 5.5-4s5 1.4 5.5 4"],
  key: ["M10 6a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z", "M8.2 7.8 2 14v.5h2v-2h2v-2h1.5"],
  check: ["m2.5 8.5 3.5 3.5 7-7.5"],
  chevron: ["m4 6 4 4 4-4"],
  up: ["m4 10 4-4 4 4"],
  down: ["m4 6 4 4 4-4"],
  external: ["M6 3h7v7", "M13 3 5 11"],
  trash: ["M3 4.5h10", "M6 4.5V3h4v1.5", "M4.5 4.5 5 13h6l.5-8.5"],
  spark: ["M8 1.5 9.6 6l4.4 1.6L9.6 9.2 8 13.7 6.4 9.2 2 7.6 6.4 6 8 1.5Z"],
  info: ["M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Z", "M8 7v4", "M8 5v.5"],
  arrowLeft: ["M10 3 5 8l5 5"],
  copy: ["M5.5 5.5h7v7h-7z", "M3.5 10.5v-7h7"],
  plus: ["M8 3v10", "M3 8h10"],
  route: ["M2 4h4l2 8h6", "M10 4h4", "m12 2 2 2-2 2"]
};
function Icon({ name: name2, size = 14, strokeWidth = 1.5 }) {
  const paths = PATHS[name2] || [];
  return (0, import_react.createElement)("svg", {
    "aria-hidden": true,
    focusable: false,
    width: size,
    height: size,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, paths.map((d, index) => (0, import_react.createElement)("path", { key: index, d })));
}
function Btn({ variant, size, icon, children, ...rest }) {
  const className = ["rp-btn", variant ? `is-${variant}` : "", size ? `is-${size}` : "", !children ? "is-icon" : ""].filter(Boolean).join(" ");
  return (0, import_react.createElement)(
    "button",
    { type: "button", className, ...rest },
    icon ? (0, import_react.createElement)(Icon, { name: icon, size: size === "sm" ? 12 : 14 }) : null,
    children || null
  );
}
function Badge({ tone, dot = true, children }) {
  return (0, import_react.createElement)(
    "span",
    { className: `rp-badge${tone ? ` is-${tone}` : ""}` },
    dot ? (0, import_react.createElement)("span", { className: "rp-dot" }) : null,
    children
  );
}
function Switch({ checked, onChange, label, disabled }) {
  return (0, import_react.createElement)("button", {
    type: "button",
    role: "switch",
    "aria-checked": checked ? "true" : "false",
    "aria-label": label,
    className: "rp-switch",
    disabled,
    onClick: (event) => {
      event.stopPropagation();
      onChange?.(!checked);
    }
  });
}
function Card({ title, subtitle, actions, children, className = "", flat = false }) {
  return (0, import_react.createElement)(
    "section",
    { className: `rp-card${flat ? " is-flat" : ""}${className ? ` ${className}` : ""}` },
    title || actions ? (0, import_react.createElement)(
      "div",
      { className: "rp-card-head" },
      (0, import_react.createElement)(
        "div",
        { style: { minWidth: 0 } },
        title ? (0, import_react.createElement)("div", { className: "rp-card-title" }, title) : null,
        subtitle ? (0, import_react.createElement)("div", { className: "rp-card-sub" }, subtitle) : null
      ),
      actions ? (0, import_react.createElement)("div", { className: "rp-row" }, actions) : null
    ) : null,
    children
  );
}
function Stat({ label, value, sub, tone }) {
  return (0, import_react.createElement)(
    "div",
    { className: "rp-stat" },
    (0, import_react.createElement)("div", { className: "rp-stat-k" }, label),
    (0, import_react.createElement)("div", { className: "rp-stat-v", style: tone ? { color: `var(--rp-${tone})` } : void 0 }, value),
    sub ? (0, import_react.createElement)("div", { className: "rp-stat-s", title: typeof sub === "string" ? sub : void 0 }, sub) : null
  );
}
function Seg({ options, value, onChange, label }) {
  return (0, import_react.createElement)(
    "div",
    { className: "rp-seg", role: "group", "aria-label": label },
    options.map((option) => (0, import_react.createElement)("button", {
      key: option.value,
      type: "button",
      "aria-pressed": value === option.value ? "true" : "false",
      onClick: () => onChange?.(option.value)
    }, option.label))
  );
}
function Spinner() {
  return (0, import_react.createElement)("span", { className: "rp-spinner", role: "status", "aria-label": "Loading" });
}
function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  const message = typeof error === "string" ? error : error.message || "Something went wrong";
  return (0, import_react.createElement)(
    "div",
    { className: "rp-error", role: "alert" },
    (0, import_react.createElement)("span", null, message),
    onRetry ? (0, import_react.createElement)(Btn, { size: "sm", variant: "ghost", onClick: onRetry }, "Retry") : null
  );
}
function Empty({ children }) {
  return (0, import_react.createElement)("div", { className: "rp-empty" }, children);
}
function Progress({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (0, import_react.createElement)(
    "div",
    { className: "rp-progress", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 },
    (0, import_react.createElement)("i", { style: { width: `${pct}%` } })
  );
}
function Share({ value }) {
  if (value === null || value === void 0) return (0, import_react.createElement)("span", { className: "rp-muted" }, "\u2014");
  const pct = Math.max(0, Math.min(100, Number(value)));
  return (0, import_react.createElement)(
    "span",
    { className: "rp-share" },
    (0, import_react.createElement)("span", { className: "rp-share-track" }, (0, import_react.createElement)("i", { style: { width: `${pct}%` } })),
    (0, import_react.createElement)("span", { className: "rp-share-pc" }, `${pct.toFixed(pct < 10 ? 1 : 0)}%`)
  );
}
function Locked({ title, description, onSignIn, children }) {
  return (0, import_react.createElement)(
    "div",
    { className: "rp-card" },
    (0, import_react.createElement)(
      "div",
      { className: "rp-locked" },
      (0, import_react.createElement)("div", { className: "rp-locked-icon" }, (0, import_react.createElement)(Icon, { name: "lock", size: 20 })),
      (0, import_react.createElement)("h3", null, title),
      (0, import_react.createElement)("p", null, description),
      (0, import_react.createElement)(
        "div",
        { className: "rp-row", style: { justifyContent: "center" } },
        (0, import_react.createElement)(Btn, { variant: "primary", icon: "user", onClick: onSignIn }, "Sign in to RouterPlus"),
        children
      )
    )
  );
}
function HeroPass({ pass, compact = false }) {
  const used = pass.usedUsd ?? 0;
  const allowance = pass.allowanceUsd ?? 0;
  const pct = pass.usedPercent ?? (allowance ? used / allowance * 100 : 0);
  return (0, import_react.createElement)(
    "div",
    { className: "rp-hero" },
    (0, import_react.createElement)(
      "div",
      { className: "rp-hero-top" },
      (0, import_react.createElement)("span", { className: "rp-hero-name" }, pass.planName || "RouterPlus Pass"),
      (0, import_react.createElement)("span", { className: "rp-hero-pill" }, `${Math.round(pct)}% used`)
    ),
    (0, import_react.createElement)("div", { className: "rp-hero-used" }, formatUsd(used, { precise: false }), (0, import_react.createElement)("small", null, `of ${formatUsd(allowance, { precise: false })} used`)),
    (0, import_react.createElement)("div", { className: "rp-hero-bar" }, (0, import_react.createElement)("i", { style: { width: `${Math.min(100, Math.max(0, pct))}%` } })),
    (0, import_react.createElement)(
      "div",
      { className: "rp-hero-facts" },
      pass.renews ? (0, import_react.createElement)("span", null, pass.renews) : null,
      allowance ? (0, import_react.createElement)("span", null, `${formatUsd(Math.max(0, allowance - used), { precise: false })} remaining`) : null,
      pass.balanceUsd !== null && pass.balanceUsd !== void 0 ? (0, import_react.createElement)("span", null, `Credit balance ${formatUsd(pass.balanceUsd)}`) : null
    )
  );
}

// plugin-src/client/models.jsx
var import_jsx_runtime = require("react/jsx-runtime");
function draftFromDetail(detail) {
  const ids = detail.model.providers.map((provider) => provider.id);
  if (detail.override) {
    const order = [...detail.override.order.filter((id) => ids.includes(id))];
    for (const id of ids) if (!order.includes(id)) order.push(id);
    return {
      order,
      enabled: detail.override.enabled.filter((id) => ids.includes(id)),
      failover: detail.override.failover !== false,
      auto: false
    };
  }
  return { order: ids, enabled: ids, failover: true, auto: true };
}
function ProviderRow({ provider, index, total, enabled, onToggle, onMove, onDragStart, onDragOver, onDrop, onDragEnd, dragging, dragOver, busy, readOnly = false }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "div",
    {
      className: `rp-provider${enabled ? "" : " is-off"}${dragging ? " is-dragging" : ""}${dragOver ? " is-over" : ""}`,
      draggable: !readOnly,
      onDragStart: (event) => !readOnly && onDragStart(event, provider.id),
      onDragOver: (event) => !readOnly && onDragOver(event, provider.id),
      onDrop: (event) => !readOnly && onDrop(event, provider.id),
      onDragEnd,
      "data-provider": provider.id,
      children: [
        readOnly ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "rp-drag-handle", "aria-label": `Drag ${provider.name}`, title: "Drag to reorder", children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "12", height: "16", viewBox: "0 0 12 16", "aria-hidden": "true", fill: "currentColor", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "3", cy: "3", r: "1.3" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "9", cy: "3", r: "1.3" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "3", cy: "8", r: "1.3" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "9", cy: "8", r: "1.3" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "3", cy: "13", r: "1.3" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "9", cy: "13", r: "1.3" })
        ] }) }),
        readOnly ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Switch, { checked: enabled, onChange: (value) => onToggle(provider.id, value), label: `Use ${provider.name}`, disabled: busy }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-provider-name", title: `${provider.name} (${provider.id})`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-truncate", children: provider.name }),
          provider.retention === "retained" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-badge is-warn", title: "Provider retains prompts", children: "retained" }) : null,
          provider.retention === "none" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-badge is-ok", title: "Zero data retention", children: "ZDR" }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-provider-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: formatPrice(provider.prompt) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "in /1M" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-provider-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: formatPrice(provider.completion) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "out /1M" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-provider-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: formatMs(provider.ttfbMs) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "TTFB p50" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-provider-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: provider.uptime === null || provider.uptime === void 0 ? "\u2014" : formatPercent(provider.uptime, 2) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "uptime 24h" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-provider-actions", children: readOnly ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Btn, { size: "sm", variant: "ghost", icon: "up", "aria-label": `Move ${provider.name} up`, disabled: busy || index === 0, onClick: () => onMove(provider.id, -1) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Btn, { size: "sm", variant: "ghost", icon: "down", "aria-label": `Move ${provider.name} down`, disabled: busy || index === total - 1, onClick: () => onMove(provider.id, 1) })
        ] }) })
      ]
    }
  );
}
function ModelsTab({ state, onState, refreshTick }) {
  const [catalog, setCatalog] = (0, import_react2.useState)(null);
  const [loading, setLoading] = (0, import_react2.useState)(true);
  const [error, setError] = (0, import_react2.useState)(null);
  const [query, setQuery] = (0, import_react2.useState)("");
  const [onlyEnabled, setOnlyEnabled] = (0, import_react2.useState)(false);
  const [selected, setSelected] = (0, import_react2.useState)(null);
  const [detail, setDetail] = (0, import_react2.useState)(null);
  const [detailLoading, setDetailLoading] = (0, import_react2.useState)(false);
  const [detailError, setDetailError] = (0, import_react2.useState)(null);
  const [draft, setDraft] = (0, import_react2.useState)(null);
  const [saving, setSaving] = (0, import_react2.useState)(false);
  const [savedAt, setSavedAt] = (0, import_react2.useState)(0);
  const [route, setRoute] = (0, import_react2.useState)(null);
  const [dragId, setDragId] = (0, import_react2.useState)(null);
  const [dragOverId, setDragOverId] = (0, import_react2.useState)(null);
  const [bulkBusy, setBulkBusy] = (0, import_react2.useState)(false);
  const detailRef = (0, import_react2.useRef)(null);
  const loadCatalog = (0, import_react2.useCallback)(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.catalog();
      setCatalog(data.models);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);
  (0, import_react2.useEffect)(() => {
    loadCatalog();
  }, [loadCatalog, refreshTick]);
  const loadDetail = (0, import_react2.useCallback)(async (modelId) => {
    setDetailLoading(true);
    setDetailError(null);
    setRoute(null);
    try {
      const data = await api.model(modelId);
      setDetail(data);
      setDraft(draftFromDetail(data));
      setRoute(data.route || null);
      if (state.apiKey.configured && !data.passOnly) {
        api.route(modelId).then((value) => setRoute(value)).catch(() => setRoute(null));
      }
    } catch (err) {
      setDetailError(err);
      setDetail(null);
      setDraft(null);
    } finally {
      setDetailLoading(false);
    }
  }, [state.apiKey.configured]);
  const selectModel = (modelId) => {
    setSelected(modelId);
    loadDetail(modelId);
    if (typeof window !== "undefined" && window.innerWidth < 920) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const patchModel = (modelId, patch) => {
    setCatalog((models) => models ? models.map((model) => model.id === modelId ? { ...model, ...patch } : model) : models);
  };
  const toggleModel = async (modelId, enabled) => {
    const current = state.enabledModels;
    const next = enabled ? [.../* @__PURE__ */ new Set([...current, modelId])] : current.filter((id) => id !== modelId);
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
    setBulkBusy(true);
    setError(null);
    const ids = enable ? catalog.map((model) => model.id) : [];
    try {
      const nextState = await api.saveSettings({ enabledModels: ids });
      await onState(nextState);
      setCatalog((models) => models.map((model) => ({ ...model, enabled: enable })));
      setDetail((value) => value ? { ...value, enabled: enable } : value);
    } catch (err) {
      setError(err);
    } finally {
      setBulkBusy(false);
    }
  };
  const persistDraft = async (next) => {
    if (!detail || detail.passOnly) return;
    const modelId = detail.model.id;
    setDraft(next);
    setSaving(true);
    setError(null);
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
    } finally {
      setSaving(false);
    }
  };
  const toggleProvider = (providerId, value) => {
    if (!draft) return;
    let enabled;
    let order;
    if (value) {
      enabled = [.../* @__PURE__ */ new Set([...draft.enabled, providerId])];
      order = draft.order.includes(providerId) ? draft.order : [...draft.order, providerId];
    } else {
      if (draft.enabled.length <= 1) {
        setError(new Error("Keep at least one provider enabled, or reset to automatic routing."));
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
    setSaving(true);
    setError(null);
    api.saveProviders(modelId, { reset: true }).then((result) => {
      setDetail((value) => value ? { ...value, override: null } : value);
      patchModel(modelId, { hasOverride: false, override: null });
      setDraft(draftFromDetail({ ...detail, override: null }));
      setSavedAt(Date.now());
      if (state.apiKey.configured) api.route(modelId).then(setRoute).catch(() => setRoute(null));
    }).catch(setError).finally(() => setSaving(false));
  };
  const filtered = (0, import_react2.useMemo)(() => {
    const list = catalog || [];
    const needle = query.trim().toLowerCase();
    return list.filter((model) => {
      if (onlyEnabled && !state.enabledModels.includes(model.id)) return false;
      if (!needle) return true;
      return `${model.name} ${model.id} ${model.lab}`.toLowerCase().includes(needle);
    });
  }, [catalog, query, onlyEnabled, state.enabledModels]);
  const providerById = (0, import_react2.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    for (const provider of detail?.model?.providers || []) map.set(provider.id, provider);
    return map;
  }, [detail]);
  const orderedProviders = draft ? draft.order.map((id) => providerById.get(id)).filter(Boolean) : [];
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-inner", children: [
    error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErrorBanner, { error }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-models", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `rp-model-list${selected ? " has-selection" : ""}`, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        Card,
        {
          title: "Models",
          subtitle: catalog ? `${state.enabledModels.length} of ${catalog.length} chat models enabled` : "Loading catalog\u2026",
          actions: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Btn, { size: "sm", variant: "ghost", disabled: bulkBusy || !catalog, onClick: () => bulk(true), children: "Enable all" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Btn, { size: "sm", variant: "ghost", disabled: bulkBusy || !state.enabledModels.length, onClick: () => bulk(false), children: "Disable all" })
          ] }),
          flat: true,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-toolbar", style: { marginBottom: 8 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-search", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-search-icon", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "search", size: 13 }) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                  "input",
                  {
                    className: "rp-input",
                    type: "search",
                    placeholder: "Search model, id or lab",
                    value: query,
                    onChange: (event) => setQuery(event.target.value),
                    "aria-label": "Search models"
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "rp-row rp-small rp-muted", style: { gap: 6, cursor: "pointer" }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: onlyEnabled, onChange: (event) => setOnlyEnabled(event.target.checked) }),
                "Enabled only"
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-model-list-box", children: [
              loading && !catalog ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-empty", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Spinner, {}),
                " Loading models\u2026"
              ] }) : null,
              !loading && filtered.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Empty, { children: "No models match." }) : null,
              filtered.map((model) => {
                const enabled = state.enabledModels.includes(model.id);
                return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-model-row", "aria-current": selected === model.id ? "true" : "false", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Switch, { checked: enabled, onChange: (value) => toggleModel(model.id, value), label: `Enable ${model.name}` }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "rp-model-row-main", onClick: () => selectModel(model.id), children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-model-row-name", children: model.name }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-model-row-sub", children: [
                      model.lab || model.id,
                      " \xB7 ",
                      formatContext(model.contextLength),
                      " \xB7 ",
                      formatPrice(model.prompt),
                      " in / ",
                      formatPrice(model.completion),
                      " out"
                    ] })
                  ] }),
                  model.hasOverride ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-badge is-accent", title: "Custom provider routing saved for this model", children: "custom" }) : null
                ] }, model.id);
              })
            ] })
          ]
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `rp-model-detail${!selected ? " is-hidden" : ""}`, ref: detailRef, children: [
        !selected ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, { flat: true, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-empty", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { marginBottom: 6, fontWeight: 600, color: "var(--rp-text)" }, children: "Select a model" }),
          "Enable models for the DSH picker and choose which providers serve each model, in order."
        ] }) }) : null,
        selected && detailLoading ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Spinner, {}),
          " Loading model\u2026"
        ] }) : null,
        selected && detailError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErrorBanner, { error: detailError, onRetry: () => loadDetail(selected) }) : null,
        selected && detail && draft ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-model-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { minWidth: 0 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-model-title", children: detail.model.name }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-model-id", children: detail.model.id }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-chips", style: { marginTop: 8 }, children: [
                  detail.model.lab ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Lab" }),
                    " ",
                    detail.model.lab
                  ] }) : null,
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Context" }),
                    " ",
                    formatContext(detail.model.contextLength)
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Max out" }),
                    " ",
                    formatContext(detail.model.maxOutputTokens)
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Input" }),
                    " ",
                    (detail.model.inputModalities || []).join(", ")
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Reasoning" }),
                    " ",
                    detail.model.reasoning ? detail.model.reasoning.efforts.map((effort) => effort.name).join(" \xB7 ") : "none"
                  ] }),
                  detail.model.released ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Released" }),
                    " ",
                    detail.model.released
                  ] }) : null,
                  detail.model.weights ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-chip", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Weights" }),
                    " ",
                    detail.model.weights
                  ] }) : null
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Btn, { size: "sm", variant: "ghost", icon: "arrowLeft", onClick: () => setSelected(null), children: "Back" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-small rp-muted", children: "DSH picker" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Switch, { checked: state.enabledModels.includes(detail.model.id), onChange: (value) => toggleModel(detail.model.id, value), label: `Enable ${detail.model.name}` })
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stats", style: { marginTop: 12 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stat", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-k", children: "Input / 1M" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-v", children: formatPrice(detail.model.prompt) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stat-s", children: [
                  "cached ",
                  formatPrice(detail.model.cached)
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stat", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-k", children: "Output / 1M" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-v", children: formatPrice(detail.model.completion) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stat-s", children: [
                  detail.model.providers.length,
                  " provider",
                  detail.model.providers.length === 1 ? "" : "s"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stat", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-k", children: "Cheapest" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-v", children: formatPrice(Math.min(...detail.model.providers.map((provider) => provider.prompt ?? Infinity), Infinity) === Infinity ? null : Math.min(...detail.model.providers.map((provider) => provider.prompt ?? Infinity))) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-s", children: "input / 1M across providers" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-stat", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-k", children: "Fastest TTFB" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-v", children: formatMs(Math.min(...detail.model.providers.map((provider) => provider.ttfbMs ?? Infinity), Infinity) === Infinity ? null : Math.min(...detail.model.providers.map((provider) => provider.ttfbMs ?? Infinity))) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-stat-s", children: "24h p50 from RouterPlus" })
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
            Card,
            {
              title: "Providers",
              subtitle: detail.passOnly ? "Served by RouterPlus Pass \u2014 provider order does not apply on your account" : draft.auto ? "Automatic routing \u2014 RouterPlus picks the cheapest healthy route" : `${draft.enabled.length} enabled \xB7 custom order saved`,
              actions: detail.passOnly ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Badge, { tone: "accent", children: "RouterPlus Pass" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-row", children: [
                savedAt && Date.now() - savedAt < 4e3 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Badge, { tone: "ok", children: "Saved" }) : null,
                saving ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Spinner, {}) : null,
                !draft.auto ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Btn, { size: "sm", variant: "ghost", onClick: resetProviders, disabled: saving, children: "Reset to auto" }) : null
              ] }),
              children: [
                detail.passOnly ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-notice", style: { marginBottom: 8 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
                  "This model is served by RouterPlus Pass through the ",
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-mono", children: "routerplus" }),
                  " deployment on your account. Provider pricing below is catalog information; per-model ordering is disabled for this model."
                ] }) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-row is-between", style: { marginBottom: 8 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-small rp-muted", children: [
                  "Drag the handle or use the arrows to order providers. Disabled providers are excluded with ",
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-mono", children: "provider.only" }),
                  "; order is sent as ",
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-mono", children: "provider.order" }),
                  "."
                ] }) }),
                detail.model.providers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Empty, { children: "No provider information for this model." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-provider-head", "aria-hidden": "true", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {}),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {}),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Provider" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "In /1M" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Out /1M" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "TTFB p50" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Uptime" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {})
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rp-providers", role: "list", "aria-label": "Providers in routing order", children: orderedProviders.map((provider, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                    ProviderRow,
                    {
                      provider,
                      index,
                      total: orderedProviders.length,
                      enabled: detail.passOnly ? true : draft.enabled.includes(provider.id),
                      busy: saving,
                      readOnly: detail.passOnly,
                      dragging: dragId === provider.id,
                      dragOver: dragOverId === provider.id && dragId !== provider.id,
                      onToggle: toggleProvider,
                      onMove: moveProvider,
                      onDragStart: (event, id) => {
                        setDragId(id);
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", id);
                      },
                      onDragOver: (event, id) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        setDragOverId(id);
                      },
                      onDrop: (event, id) => {
                        event.preventDefault();
                        reorder(dragId || event.dataTransfer.getData("text/plain"), id);
                        setDragId(null);
                        setDragOverId(null);
                      },
                      onDragEnd: () => {
                        setDragId(null);
                        setDragOverId(null);
                      }
                    },
                    provider.id
                  )) })
                ] }),
                detail.passOnly ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-row is-between", style: { marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--rp-border-2)" }, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { fontWeight: 600 }, children: "Fail over to the next provider" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-small rp-muted", children: [
                      "Sends ",
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-mono", children: [
                        "allow_fallbacks: ",
                        draft.failover ? "true" : "false"
                      ] }),
                      ". When off, only the first enabled provider is tried."
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                    Switch,
                    {
                      checked: draft.failover,
                      disabled: saving,
                      label: "Allow fallbacks",
                      onChange: (value) => persistDraft({ ...draft, failover: value, auto: false })
                    }
                  )
                ] }),
                detail.model.statsError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-small rp-muted", style: { marginTop: 8 }, children: [
                  "Latency and uptime are unavailable right now (",
                  detail.model.statsError,
                  ")."
                ] }) : null
              ]
            }
          ),
          route ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { title: "Route preview", subtitle: `Advisory \xB7 ${route.candidates?.length || 0} candidate${(route.candidates?.length || 0) === 1 ? "" : "s"} \xB7 ${route.signal_source || "local health"}`, children: [
            route.candidates?.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-list", children: [
              route.candidates.slice(0, 6).map((candidate, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-row is-between", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "rp-row", style: { gap: 8 }, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-badge is-accent", dot: false, children: index + 1 }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { fontWeight: 550 }, children: candidate.deployment_id }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-muted rp-small", children: candidate.provider })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "rp-row", style: { gap: 6 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Badge, { tone: candidate.funding === "house" ? "" : "ok", dot: false, children: candidate.funding }) })
              ] }, candidate.deployment_id + index)),
              (route.candidates?.length || 0) > 6 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-small rp-muted", children: [
                "+",
                route.candidates.length - 6,
                " more candidates"
              ] }) : null
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Empty, { children: "No route is available for the current selection." }),
            route.excluded?.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "rp-small rp-muted", style: { marginTop: 8 }, children: [
              "Excluded: ",
              route.excluded.slice(0, 6).map((item) => `${item.deployment_id || item.provider} (${item.reason})`).join(", "),
              route.excluded.length > 6 ? ` +${route.excluded.length - 6} more` : ""
            ] }) : null
          ] }) : null
        ] }) : null
      ] })
    ] })
  ] });
}

// plugin-src/client/usage.jsx
var import_react3 = require("react");
var import_jsx_runtime2 = require("react/jsx-runtime");
function figureValue(figure) {
  if (!figure) return "\u2014";
  if (figure.kind === "usd") return formatUsd(figure.number, { precise: false });
  if (figure.kind === "ms") return formatMs(figure.number);
  return figure.value || "\u2014";
}
function UsageTab({ state, refreshTick, onGoTo }) {
  const [group, setGroup] = (0, import_react3.useState)("model");
  const [range, setRange] = (0, import_react3.useState)("mtd");
  const [data, setData] = (0, import_react3.useState)(null);
  const [loading, setLoading] = (0, import_react3.useState)(false);
  const [error, setError] = (0, import_react3.useState)(null);
  const [reloadTick, setReloadTick] = (0, import_react3.useState)(0);
  (0, import_react3.useEffect)(() => {
    if (!state.session.signedIn) return void 0;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api.consoleUsage(group, range).then((value) => {
      if (!cancelled) setData(value);
    }).catch((err) => {
      if (!cancelled) setError(err);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [state.session.signedIn, group, range, refreshTick, reloadTick]);
  if (!state.session.signedIn) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-inner", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      Locked,
      {
        title: "Usage needs a signed-in RouterPlus account",
        description: "Usage grouped by model, provider or key \u2014 with TTFB p50, success rate and spend \u2014 comes from your RouterPlus Pass console session.",
        onSignIn: () => onGoTo("settings")
      }
    ) });
  }
  const groupLabel = group === "model" ? "Model" : group === "provider" ? "Provider" : "Key";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-inner", children: [
    error ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ErrorBanner, { error, onRetry: () => setReloadTick((value) => value + 1) }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      Card,
      {
        title: "Usage",
        subtitle: data?.email ? `Signed in as ${data.email}` : "Signed-in console usage",
        actions: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            Seg,
            {
              label: "Group by",
              value: group,
              onChange: setGroup,
              options: [{ value: "model", label: "Model" }, { value: "provider", label: "Provider" }, { value: "key", label: "Key" }]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            Seg,
            {
              label: "Range",
              value: range,
              onChange: setRange,
              options: [{ value: "24h", label: "24h" }, { value: "7d", label: "7d" }, { value: "mtd", label: "MTD" }]
            }
          )
        ] }),
        children: [
          loading && !data ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-empty", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Spinner, {}),
            " Loading usage\u2026"
          ] }) : null,
          data ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-stats", children: data.figures.map((figure) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Stat, { label: figure.key, value: figureValue(figure), sub: figure.detail }, figure.key)) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { marginTop: 12 }, children: data.rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Empty, { children: "No usage for this range." }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-table-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("table", { className: "rp-table", children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { children: groupLabel }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "Requests" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "Input tok" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "Output tok" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "TTFB p50" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "Success" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "Spend" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { children: "Share" })
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("tbody", { children: data.rows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "rp-truncate", style: { maxWidth: 280, fontWeight: 550 }, title: row.name, children: row.name }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: formatNumber(row.requests) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: formatCompact(row.inputTokens) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: formatCompact(row.outputTokens) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: formatMs(row.ttfbMs) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: row.success === null ? "\u2014" : formatPercent(row.success) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: formatUsd(row.spend, { precise: false }) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Share, { value: row.share }) })
              ] }, row.name)) })
            ] }) }) }),
            data.notes?.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-small rp-muted", style: { marginTop: 8 }, children: data.notes.join(" ") }) : null
          ] }) : null
        ]
      }
    )
  ] });
}
function LogDetail({ detail, onClose }) {
  if (!detail) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("aside", { className: "rp-detail", "aria-label": "Request details", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    Card,
    {
      title: "Request details",
      subtitle: detail.id,
      actions: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Btn, { size: "sm", variant: "ghost", onClick: onClose, children: "Close" }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("dl", { className: "rp-kv", children: [
          detail.model ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: "Model" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: detail.model })
          ] }) : null,
          detail.surface ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: "Surface" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: detail.surface })
          ] }) : null,
          detail.key ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: "Key" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: detail.key })
          ] }) : null,
          detail.provider ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: "Provider" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: detail.provider })
          ] }) : null,
          detail.tokens ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: "Tokens" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: detail.tokens })
          ] }) : null,
          detail.ttfbMs !== null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: "TTFB" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: formatMs(detail.ttfbMs) })
          ] }) : null
        ] }),
        detail.attempts?.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-field-label", style: { marginBottom: 4 }, children: "Attempts" }),
          detail.attempts.map((attempt, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-attempt", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "rp-attempt-dot" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontWeight: 600 }, children: attempt.title }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-small rp-muted", children: attempt.detail })
            ] })
          ] }, index))
        ] }) : null,
        detail.costLines?.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-field-label", style: { marginBottom: 4 }, children: "Cost" }),
          detail.costLines.map((line, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `rp-cost-line${/total|charged/.test(line.label) ? " is-total" : ""}`, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: line.label }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "rp-num", children: line.value })
          ] }, index))
        ] }) : null,
        detail.note ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-small rp-muted", children: detail.note }) : null
      ]
    }
  ) });
}
function LogsTab({ state, refreshTick, onGoTo, focusReq, onFocusHandled }) {
  const [outcome, setOutcome] = (0, import_react3.useState)("");
  const [page, setPage] = (0, import_react3.useState)(1);
  const [queryInput, setQueryInput] = (0, import_react3.useState)("");
  const [query, setQuery] = (0, import_react3.useState)("");
  const [detailReq, setDetailReq] = (0, import_react3.useState)(null);
  const [data, setData] = (0, import_react3.useState)(null);
  const [loading, setLoading] = (0, import_react3.useState)(false);
  const [error, setError] = (0, import_react3.useState)(null);
  (0, import_react3.useEffect)(() => {
    if (focusReq) {
      setDetailReq(focusReq);
      setOutcome("");
      setPage(1);
      setQuery("");
      setQueryInput("");
      onFocusHandled?.();
    }
  }, [focusReq, onFocusHandled]);
  const load = (0, import_react3.useCallback)(async () => {
    setLoading(true);
    setError(null);
    try {
      const value = await api.consoleLogs({
        outcome: outcome || void 0,
        page: page > 1 ? page : void 0,
        q: query || void 0,
        req: detailReq || void 0
      });
      setData(value);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [outcome, page, query, detailReq]);
  (0, import_react3.useEffect)(() => {
    if (!state.session.signedIn) return;
    load();
  }, [state.session.signedIn, load, refreshTick]);
  if (!state.session.signedIn) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-inner", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      Locked,
      {
        title: "Logs need a signed-in RouterPlus account",
        description: "Request logs for the last 30 days \u2014 with provider, outcome, tokens, TTFB and cost \u2014 come from your RouterPlus Pass console session.",
        onSignIn: () => onGoTo("settings")
      }
    ) });
  }
  const counts = data?.counts || {};
  const pills = [
    { value: "", label: "All", count: counts.all },
    { value: "completed", label: "Completed", count: counts.completed },
    { value: "failed-over", label: "Failed over", count: counts["failed over"] ?? counts["failed-over"] },
    { value: "errors", label: "Errors", count: counts.errors }
  ];
  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery(queryInput.trim());
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-inner", children: [
    error ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ErrorBanner, { error, onRetry: load }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      Card,
      {
        title: "Logs",
        subtitle: data?.email ? `Last 30 days \xB7 signed in as ${data.email}` : "Last 30 days",
        actions: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("form", { className: "rp-search", onSubmit: submitSearch, style: { flex: "0 1 260px" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "rp-search-icon", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon, { name: "search", size: 13 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              className: "rp-input",
              type: "search",
              placeholder: "Filter by model or request id",
              value: queryInput,
              onChange: (event) => setQueryInput(event.target.value),
              "aria-label": "Filter logs by model or request id",
              maxLength: 80
            }
          )
        ] }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-row is-between", style: { marginBottom: 10 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-seg", role: "group", "aria-label": "Outcome filter", children: pills.map((pill) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "button",
              {
                type: "button",
                "aria-pressed": outcome === pill.value ? "true" : "false",
                onClick: () => {
                  setOutcome(pill.value);
                  setPage(1);
                },
                children: [
                  pill.label,
                  pill.count !== void 0 ? ` \xB7 ${formatNumber(pill.count)}` : ""
                ]
              },
              pill.value || "all"
            )) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-row", children: [
              loading ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Spinner, {}) : null,
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Btn, { size: "sm", variant: "ghost", icon: "refresh", onClick: load, children: "Reload" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `rp-logs-layout${detailReq ? " has-detail" : ""}`, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { minWidth: 0 }, children: [
              data?.rows?.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rp-table-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("table", { className: "rp-table", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("tr", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { children: "Time (UTC)" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { children: "Model" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { children: "Provider" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { children: "Outcome" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "In / out" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "TTFB" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("th", { className: "is-right", children: "Cost" })
                ] }) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("tbody", { children: data.rows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("tr", { className: "is-clickable", onClick: () => setDetailReq(row.id), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "rp-num rp-muted", children: row.time }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "rp-truncate", style: { maxWidth: 250 }, title: row.model, children: row.model }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { children: row.provider || "\u2014" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Badge, { tone: row.outcome === "completed" ? "ok" : /in flight|pending/i.test(row.outcome) ? "" : row.outcome === "failed over" ? "warn" : "err", children: row.outcome }) }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: row.inputTokens === null ? "\u2014" : `${formatCompact(row.inputTokens)} / ${formatCompact(row.outputTokens)}` }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("td", { className: "is-right rp-num", children: formatMs(row.ttfbMs) }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("td", { className: "is-right rp-num", children: [
                    row.paidByPass ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "rp-pass-tag", children: "PASS" }) : null,
                    row.cost === null ? "\u2014" : formatUsd(row.cost)
                  ] })
                ] }, row.id)) })
              ] }) }) : loading ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-empty", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Spinner, {}),
                " Loading logs\u2026"
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Empty, { children: "No requests match this filter." }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "rp-pagination", style: { marginTop: 10 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: data?.from && data?.to && data?.total ? `${formatNumber(data.from)}\u2013${formatNumber(data.to)} of ${formatNumber(data.total)} requests \xB7 last 30 days` : " " }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "rp-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Btn, { size: "sm", disabled: page <= 1 || loading, onClick: () => setPage((value) => Math.max(1, value - 1)), children: "\u2190 Newer" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Btn, { size: "sm", disabled: !data?.hasNext || loading, onClick: () => setPage((value) => data?.nextPage || value + 1), children: "Older \u2192" })
                ] })
              ] })
            ] }),
            detailReq ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(LogDetail, { detail: data?.detail, onClose: () => setDetailReq(null) }) : null
          ] })
        ]
      }
    )
  ] });
}

// plugin-src/client/signin.jsx
var import_react4 = require("react");
function SignInCard({ state, onChanged, compact = false }) {
  const [busy, setBusy] = (0, import_react4.useState)(null);
  const [error, setError] = (0, import_react4.useState)(null);
  const [message, setMessage] = (0, import_react4.useState)(null);
  const [cookie, setCookie] = (0, import_react4.useState)("");
  const [showPaste, setShowPaste] = (0, import_react4.useState)(false);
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
  const openSignin = () => run("open", async () => {
    await api.openSignin();
    setMessage("Sign in at app.routerplus.com in your browser, then click \u201CUse browser session\u201D.");
  });
  const importBrowser = () => run("import", async () => {
    const result = await api.importBrowserSession();
    setMessage(`Signed in as ${result.email || "your RouterPlus account"}.`);
    return result;
  });
  const paste = () => run("paste", async () => {
    if (!cookie.trim()) throw new Error("Paste the tm_s cookie first");
    const result = await api.pasteSession(cookie.trim());
    setCookie("");
    setShowPaste(false);
    setMessage(`Signed in as ${result.email || "your RouterPlus account"}.`);
    return result;
  });
  const signOut = () => run("out", async () => {
    await api.signOut();
    setMessage("Signed out.");
  });
  if (signedIn) {
    return (0, import_react4.createElement)(
      Card,
      {
        title: "RouterPlus Pass",
        subtitle: "Signed-in console access",
        actions: (0, import_react4.createElement)(Btn, { size: "sm", variant: "ghost", onClick: signOut, disabled: busy !== null }, busy === "out" ? "Signing out\u2026" : "Sign out")
      },
      (0, import_react4.createElement)(
        "div",
        { className: "rp-row is-between" },
        (0, import_react4.createElement)(
          "div",
          { className: "rp-row" },
          (0, import_react4.createElement)("span", { className: "rp-badge is-ok" }, (0, import_react4.createElement)("span", { className: "rp-dot" }), "Signed in"),
          (0, import_react4.createElement)("span", { className: "rp-truncate", style: { fontWeight: 600 } }, state.session.email || "RouterPlus account")
        ),
        state.session.importedAt ? (0, import_react4.createElement)("span", { className: "rp-small rp-muted" }, `Imported ${new Date(state.session.importedAt).toLocaleString()}`) : null
      ),
      message ? (0, import_react4.createElement)("div", { className: "rp-small rp-muted" }, message) : null,
      error ? (0, import_react4.createElement)(ErrorBanner, { error }) : null
    );
  }
  return (0, import_react4.createElement)(
    Card,
    {
      title: "RouterPlus Pass sign-in",
      subtitle: "Billing, Pass allowance, logs, TTFB and usage need a signed-in console session"
    },
    compact ? null : (0, import_react4.createElement)(
      "ol",
      { className: "rp-steps" },
      (0, import_react4.createElement)("li", null, "Click \u201COpen RouterPlus sign-in\u201D and sign in at app.routerplus.com in your browser."),
      (0, import_react4.createElement)("li", null, "Return here and click \u201CUse browser session\u201D \u2014 the plugin imports the session cookie from Zen/Firefox/Chrome."),
      (0, import_react4.createElement)("li", null, "Or paste the tm_s cookie from browser devtools if automatic import is not available.")
    ),
    (0, import_react4.createElement)(
      "div",
      { className: "rp-row" },
      (0, import_react4.createElement)(Btn, { variant: "primary", icon: "external", onClick: openSignin, disabled: busy !== null }, busy === "open" ? "Opening\u2026" : "Open RouterPlus sign-in"),
      (0, import_react4.createElement)(Btn, { icon: "user", onClick: importBrowser, disabled: busy !== null }, busy === "import" ? "Importing\u2026" : "Use browser session"),
      (0, import_react4.createElement)(Btn, { variant: "ghost", onClick: () => setShowPaste((value) => !value) }, showPaste ? "Hide cookie paste" : "Paste cookie")
    ),
    showPaste ? (0, import_react4.createElement)(
      "div",
      { className: "rp-field" },
      (0, import_react4.createElement)("label", { className: "rp-field-label", htmlFor: "rp-cookie-paste" }, "Cookie (tm_s=...)"),
      (0, import_react4.createElement)("textarea", {
        id: "rp-cookie-paste",
        className: "rp-textarea",
        value: cookie,
        onChange: (event) => setCookie(event.target.value),
        placeholder: "tm_s=...; __session=...",
        spellCheck: false
      }),
      (0, import_react4.createElement)(
        "div",
        { className: "rp-row" },
        (0, import_react4.createElement)(Btn, { variant: "primary", onClick: paste, disabled: busy !== null || !cookie.trim() }, busy === "paste" ? "Checking\u2026" : "Use cookie")
      )
    ) : null,
    message ? (0, import_react4.createElement)("div", { className: "rp-notice" }, (0, import_react4.createElement)("span", null, message)) : null,
    error ? (0, import_react4.createElement)(ErrorBanner, { error }) : null
  );
}

// plugin-src/client/page.jsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var TABS = [
  { id: "overview", label: "Overview" },
  { id: "models", label: "Models" },
  { id: "usage", label: "Usage" },
  { id: "logs", label: "Logs" },
  { id: "pass", label: "Pass" },
  { id: "settings", label: "Settings" }
];
function figureValue2(figure) {
  if (!figure) return "\u2014";
  if (figure.kind === "usd") return formatUsd(figure.number, { precise: false });
  if (figure.kind === "ms") return formatMs(figure.number);
  return figure.value || "\u2014";
}
function RequestsTable({ rows, onOpen }) {
  if (!rows?.length) return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { children: "No requests yet." });
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-table-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("table", { className: "rp-table", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("tr", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Time (UTC)" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Model" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Provider" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Outcome" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { className: "is-right", children: "In / out" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { className: "is-right", children: "TTFB" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { className: "is-right", children: "Cost" })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("tbody", { children: rows.map((row, index) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("tr", { className: onOpen && row.id ? "is-clickable" : "", onClick: () => row.id && onOpen?.(row.id), children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "rp-num rp-muted", children: row.time }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "rp-truncate", style: { maxWidth: 260 }, title: row.model, children: row.model }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { children: row.provider || "\u2014" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: row.outcome === "completed" ? "ok" : /in flight|pending/i.test(row.outcome) ? "" : row.outcome === "failed over" ? "warn" : "err", children: row.outcome }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "is-right rp-num", children: row.inputTokens === null ? "\u2014" : `${formatCompact(row.inputTokens)} / ${formatCompact(row.outputTokens)}` }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "is-right rp-num", children: formatMs(row.ttfbMs) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("td", { className: "is-right rp-num", children: [
        row.paidByPass ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-pass-tag", children: "PASS" }) : null,
        row.cost === null ? "\u2014" : formatUsd(row.cost)
      ] })
    ] }, row.id || index)) })
  ] }) });
}
function SpendBars({ bars }) {
  if (!bars?.length) return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { children: "No spend data for this month yet." });
  const max = Math.max(...bars.map((bar) => bar.value || 0), 0);
  if (max === 0) return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { children: "No credit spend this month \u2014 RouterPlus Pass requests are tracked on the Pass page." });
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-bars", role: "img", "aria-label": "Spend per day this month", children: bars.map((bar, index) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-bar-col", title: `${bar.label}: ${formatUsd(bar.value)}`, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-bar", style: { height: `${Math.max(2, (bar.value || 0) / max * 100)}%` } }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-bar-label", children: index === 0 || index === bars.length - 1 || (index + 1) % 7 === 0 ? (bar.label || "").split(" ")[1] || bar.label : "" })
  ] }, bar.label || index)) });
}
function ApiKeyForm({ state, onState }) {
  const [value, setValue] = (0, import_react5.useState)("");
  const [busy, setBusy] = (0, import_react5.useState)(false);
  const [error, setError] = (0, import_react5.useState)(null);
  const [message, setMessage] = (0, import_react5.useState)(null);
  const configured = state?.apiKey?.configured;
  const save = async (event) => {
    event.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const next = await api.saveApiKey(value.trim());
      setValue("");
      setMessage("API key saved to credentials (ROUTERPLUS_API_KEY).");
      await onState(next);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const next = await api.removeApiKey();
      setMessage("API key removed.");
      await onState(next);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
    Card,
    {
      title: "API key",
      subtitle: configured ? "Used for model requests, model catalog and API-key usage" : "Enter your RouterPlus API key (tm_vk_\u2026)",
      actions: configured ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: "ok", children: "Configured" }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: "warn", children: "Missing" }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("form", { className: "rp-row", onSubmit: save, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              className: "rp-input rp-grow",
              type: "password",
              autoComplete: "off",
              spellCheck: false,
              placeholder: configured ? `Replace key${state.apiKey.masked ? ` (${state.apiKey.masked})` : ""}` : "tm_vk_...",
              value,
              onChange: (event) => setValue(event.target.value),
              "aria-label": "RouterPlus API key"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", type: "submit", disabled: busy || !value.trim(), children: busy ? "Saving\u2026" : configured ? "Replace" : "Save key" }),
          configured ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "ghost", onClick: remove, disabled: busy, children: "Remove" }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-small rp-muted", children: [
          "Stored in DSH credentials as ",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-mono", children: "ROUTERPLUS_API_KEY" }),
          ". It is never written to plugin state, logs or the UI."
        ] }),
        message ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-notice", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: message }) }) : null,
        error ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ErrorBanner, { error }) : null
      ]
    }
  );
}
function OverviewTab({ state, refreshTick, onGoTo, onOpenLog, onState }) {
  const [usage, setUsage] = (0, import_react5.useState)(null);
  const [overview, setOverview] = (0, import_react5.useState)(null);
  const [pass, setPass] = (0, import_react5.useState)(null);
  const [loading, setLoading] = (0, import_react5.useState)(false);
  const [error, setError] = (0, import_react5.useState)(null);
  const signedIn = state.session.signedIn;
  const hasKey = state.apiKey.configured;
  (0, import_react5.useEffect)(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const tasks = [];
    if (hasKey) tasks.push(api.usage().then((data) => {
      if (!cancelled) setUsage(data);
    }));
    if (signedIn) {
      tasks.push(api.consoleOverview().then((data) => {
        if (!cancelled) setOverview(data);
      }));
      tasks.push(api.consolePass().then((data) => {
        if (!cancelled) setPass(data);
      }));
    }
    Promise.allSettled(tasks).then((results) => {
      if (cancelled) return;
      const failed = results.find((result) => result.status === "rejected");
      if (failed) setError(failed.reason);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [hasKey, signedIn, refreshTick]);
  if (!hasKey && !signedIn) {
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-inner", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Card, { title: "Welcome to RouterPlus", subtitle: "One API key for many model providers", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "rp-muted", style: { margin: "0 0 6px" }, children: "Add your RouterPlus API key to enable models in the DSH model picker. Optionally sign in to RouterPlus Pass to see billing, logs, TTFB and usage in this dashboard." }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ApiKeyForm, { state, onState: async (next) => {
          await onState(next);
          onGoTo("settings");
        } })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Card, { title: "Get started", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("ol", { className: "rp-steps", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("li", { children: [
            "Paste your ",
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-mono", children: "ROUTERPLUS_API_KEY" }),
            " in Settings (or keep the one already in DSH credentials)."
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("li", { children: "Open Models and enable the models you want to appear in the DSH model picker." }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("li", { children: "Per model, toggle providers and drag them into the order you prefer." }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("li", { children: "Sign in with RouterPlus Pass to unlock Usage, Logs, TTFB and billing." })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-row", style: { marginTop: 10 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", onClick: () => onGoTo("settings"), children: "Open settings" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { onClick: () => onGoTo("models"), children: "Choose models" })
        ] })
      ] })
    ] });
  }
  const figures = overview?.figures || [];
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-inner", children: [
    error ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ErrorBanner, { error }) : null,
    signedIn && pass?.hasPass ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HeroPass, { pass }) : null,
    signedIn ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      loading && !overview ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Spinner, {}),
        " Loading overview\u2026"
      ] }) : null,
      overview ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-stats", children: figures.map((figure) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: figure.key, value: figureValue2(figure), sub: figure.detail }, figure.key)) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-overview-panels", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "Spend per day", subtitle: overview.eyebrow ? `${overview.eyebrow.replace("Console \xB7 ", "")} \xB7 USD` : "This month \xB7 USD", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SpendBars, { bars: overview.spendBars }) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "Where it went", subtitle: overview.whereFoot || null, actions: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { size: "sm", variant: "ghost", onClick: () => onGoTo("usage"), children: "Usage \u2192" }), children: overview.where?.length ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-list", children: overview.where.map((row) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-row is-between", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-truncate", style: { fontWeight: 550 }, title: row.name, children: row.name }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "rp-row", style: { gap: 10 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Share, { value: row.share }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-num", style: { width: 64, textAlign: "right" }, children: formatUsd(row.spend, { precise: false }) })
            ] })
          ] }, row.name)) }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { children: "No model spend yet." }) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Card,
          {
            title: "Recent requests",
            subtitle: "Metadata only \xB7 click a row for details",
            actions: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { size: "sm", variant: "ghost", onClick: () => onGoTo("logs"), children: "All logs \u2192" }),
            className: "rp-overview-recent",
            children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(RequestsTable, { rows: overview.recent, onOpen: onOpenLog })
          }
        )
      ] }) : null
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Card,
        {
          title: "Pass console",
          subtitle: "Sign in to see Pass allowance, TTFB, logs and usage",
          actions: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", icon: "user", onClick: () => onGoTo("settings"), children: "Sign in" }),
          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "rp-muted", style: { margin: 0 }, children: [
            "Without a Pass session this dashboard still shows API-key usage from ",
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-mono", children: "GET /v1/usage" }),
            " below."
          ] })
        }
      ),
      hasKey ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
        loading && !usage ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Spinner, {}),
          " Loading API usage\u2026"
        ] }) : null,
        usage ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-stats", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Balance", value: formatUsd(usage.balanceUsd, { precise: false }), sub: `${formatUsd(usage.creditedUsd, { precise: false })} credited \xB7 ${formatUsd(usage.spentUsd, { precise: false })} spent` }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Recent attempts", value: formatNumber(usage.recentAttempts?.length || 0), sub: "Latest 20 from the API key" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Key", value: usage.key?.label || "API key", sub: usage.key?.limit ? `${formatUsd(usage.key.usage, { precise: false })} of ${formatUsd(usage.key.limit, { precise: false })}` : usage.key?.rateLimit ? `${usage.key.rateLimit.requests} req / ${usage.key.rateLimit.interval}` : "No spend cap" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Pass", value: "Signed out", sub: "Pass usage needs sign-in", tone: "muted" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "Recent API attempts", subtitle: "From GET /v1/usage \xB7 newest first", children: usage.recentAttempts?.length ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-table-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("table", { className: "rp-table", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Time" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Model" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Deployment" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { children: "Outcome" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { className: "is-right", children: "In / out" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { className: "is-right", children: "Cost" })
            ] }) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("tbody", { children: usage.recentAttempts.map((attempt) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "rp-muted rp-num", children: formatDate(attempt.at) }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "rp-truncate", style: { maxWidth: 260 }, title: attempt.model, children: attempt.model }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { children: attempt.deployment || "\u2014" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: attempt.outcome === "completed" ? "ok" : attempt.outcome === "failed" ? "err" : "", children: attempt.outcome || "pending" }) }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("td", { className: "is-right rp-num", children: [
                formatCompact(attempt.inputTokens),
                " / ",
                formatCompact(attempt.outputTokens)
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { className: "is-right rp-num", children: attempt.billingSource === "house" && attempt.costUsd === 0 && attempt.inferenceCostUsd ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { title: "Paid by RouterPlus Pass at list price", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-pass-tag", children: "PASS" }),
                formatUsd(attempt.inferenceCostUsd)
              ] }) : attempt.costUsd === null ? "\u2014" : formatUsd(attempt.costUsd) })
            ] }, attempt.requestId + (attempt.at || ""))) })
          ] }) }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { children: "No recent attempts." }) })
        ] }) : null
      ] }) : null
    ] })
  ] });
}
function PassTab({ state, refreshTick, onGoTo }) {
  const [pass, setPass] = (0, import_react5.useState)(null);
  const [loading, setLoading] = (0, import_react5.useState)(false);
  const [error, setError] = (0, import_react5.useState)(null);
  (0, import_react5.useEffect)(() => {
    if (!state.session.signedIn) return void 0;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api.consolePass().then((data) => {
      if (!cancelled) setPass(data);
    }).catch((err) => {
      if (!cancelled) setError(err);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [state.session.signedIn, refreshTick]);
  if (!state.session.signedIn) {
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-inner", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Locked, { title: "RouterPlus Pass is signed out", description: "Sign in to see your Pass allowance, renewal date, payment method and credit balance.", onSignIn: () => onGoTo("settings") }) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-inner", children: [
    error ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ErrorBanner, { error }) : null,
    loading && !pass ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Spinner, {}),
      " Loading Pass details\u2026"
    ] }) : null,
    pass ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      pass.hasPass ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HeroPass, { pass }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "RouterPlus Pass", subtitle: "No active Pass on this account", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "rp-muted", style: { margin: 0 }, children: "This account does not have an active RouterPlus Pass. Requests are billed to credit instead." }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-stats", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Credit balance", value: formatUsd(pass.balanceUsd, { precise: false }), sub: pass.balanceDetail }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Used", value: pass.hasPass ? formatUsd(pass.usedUsd, { precise: false }) : "\u2014", sub: pass.hasPass ? `of ${formatUsd(pass.allowanceUsd, { precise: false })} allowance` : null }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Remaining", value: pass.hasPass ? formatUsd(Math.max(0, (pass.allowanceUsd || 0) - (pass.usedUsd || 0)), { precise: false }) : "\u2014", sub: pass.renews }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Stat, { label: "Plan", value: pass.planName || "Pass", sub: pass.tiers?.find((tier) => tier.active)?.price || null })
      ] }),
      pass.hasPass ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Card, { title: "Allowance", subtitle: pass.renews, children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Progress, { value: pass.usedPercent }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-row is-between rp-small rp-muted", style: { marginTop: 6 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { children: [
            formatUsd(pass.usedUsd, { precise: false }),
            " used"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { children: [
            pass.usedPercent,
            "% of ",
            formatUsd(pass.allowanceUsd, { precise: false })
          ] })
        ] })
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "Pay as you go", subtitle: "After the Pass allowance is used", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "rp-muted", style: { margin: 0 }, children: pass.payAsYouGo || "No pay-as-you-go information." }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "Payment method", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "rp-muted", style: { margin: 0 }, children: pass.paymentMethod || "No payment method on file." }) })
      ] }),
      pass.tiers?.length ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Card, { title: "Plans", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-tiers", children: pass.tiers.map((tier) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: `rp-tier${tier.active ? " is-active" : ""}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "rp-tier-name", children: [
          tier.name,
          " ",
          tier.active ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: "accent", dot: false, children: "Current" }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "rp-tier-meta", children: [
          tier.usage,
          " \xB7 ",
          tier.price
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-tier-meta", children: tier.status })
      ] }, tier.name)) }) }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-row", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { icon: "external", onClick: () => window.open("https://app.routerplus.com/console/pass", "_blank", "noopener,noreferrer"), children: "Open Pass in RouterPlus console" }) })
    ] }) : null
  ] });
}
function SettingsTab({ state, onState, refreshTick }) {
  const [protocol, setProtocol] = (0, import_react5.useState)(state.protocol || "chat");
  const [busy, setBusy] = (0, import_react5.useState)(false);
  const [message, setMessage] = (0, import_react5.useState)(null);
  const [error, setError] = (0, import_react5.useState)(null);
  (0, import_react5.useEffect)(() => {
    setProtocol(state.protocol || "chat");
  }, [state.protocol]);
  const changeProtocol = async (value) => {
    setProtocol(value);
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const next = await api.saveSettings({ protocol: value });
      await onState(next);
      setMessage("Protocol saved.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const refresh = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.refresh();
      await onState(await api.state());
      setMessage("Caches cleared.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-inner", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-settings-grid", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ApiKeyForm, { state, onState }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SignInCard, { state, onChanged: async () => {
      await onState(await api.state());
    } }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Card, { title: "API protocol", subtitle: "Wire format for DSH model requests (global)", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("label", { className: "rp-field-label", htmlFor: "rp-protocol", children: "Protocol" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("select", { id: "rp-protocol", className: "rp-select", value: protocol, disabled: busy, onChange: (event) => changeProtocol(event.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "chat", children: "Chat Completions (default)" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "responses", children: "Responses" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "messages", children: "Anthropic Messages" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-small rp-muted", children: "Chat Completions works for every catalog chat model; RouterPlus translates Claude and other dialects. Responses and Messages use the native-compatible endpoints." }),
      message ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-notice", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: message }) }) : null,
      error ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ErrorBanner, { error }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Card, { title: "About", subtitle: `RouterPlus plugin ${state.version || ""}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dt", { children: "Provider route" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dd", { children: state.providerId || "routerplus" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dt", { children: "Credential" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dd", { children: "ROUTERPLUS_API_KEY" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dt", { children: "Session" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dd", { children: "ROUTERPLUS_SESSION" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { icon: "refresh", onClick: refresh, disabled: busy, children: "Clear caches" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { icon: "external", onClick: () => window.open("https://github.com/xiryuudev/dsh-routerplus", "_blank", "noopener,noreferrer"), children: "GitHub" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-small rp-muted", children: [
        "Provider ordering is sent per request as ",
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-mono", children: "provider.only" }),
        ", ",
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-mono", children: "provider.order" }),
        " and ",
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-mono", children: "allow_fallbacks" }),
        ". Models without an override use RouterPlus automatic routing."
      ] })
    ] })
  ] }) });
}
function Dashboard({ embedded = false }) {
  const [state, setState] = (0, import_react5.useState)(null);
  const [stateError, setStateError] = (0, import_react5.useState)(null);
  const [tab, setTab] = (0, import_react5.useState)("overview");
  const [refreshTick, setRefreshTick] = (0, import_react5.useState)(0);
  const [focusReq, setFocusReq] = (0, import_react5.useState)(null);
  const [refreshing, setRefreshing] = (0, import_react5.useState)(false);
  const tabRefs = (0, import_react5.useRef)({});
  const loadState = (0, import_react5.useCallback)(async () => {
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
  (0, import_react5.useEffect)(() => {
    loadState();
  }, [loadState]);
  (0, import_react5.useEffect)(() => {
    const onFocus = () => {
      loadState();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadState]);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await api.refresh();
      await loadState();
      setRefreshTick((value) => value + 1);
    } catch (error) {
      setStateError(error);
    } finally {
      setRefreshing(false);
    }
  };
  const onKeyDown = (event) => {
    const index = TABS.findIndex((item) => item.id === tab);
    let next = null;
    if (event.key === "ArrowRight") next = TABS[(index + 1) % TABS.length];
    else if (event.key === "ArrowLeft") next = TABS[(index - 1 + TABS.length) % TABS.length];
    else if (event.key === "Home") next = TABS[0];
    else if (event.key === "End") next = TABS[TABS.length - 1];
    if (next) {
      event.preventDefault();
      setTab(next.id);
      tabRefs.current[next.id]?.focus();
    }
  };
  const openLog = (id) => {
    setFocusReq(id);
    setTab("logs");
  };
  if (!state) {
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: `rp-page${embedded ? " rp-embedded" : ""}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-topbar", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-brand-mark", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon, { name: "route", size: 18 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-brand-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-brand-title", children: "RouterPlus" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-brand-sub", children: "One API key for many model providers" })
        ] })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-content", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-inner", children: stateError ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ErrorBanner, { error: stateError, onRetry: loadState }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Spinner, {}),
        " Loading RouterPlus\u2026"
      ] }) }) })
    ] });
  }
  const onState = async (next) => {
    setState(next);
    setRefreshTick((value) => value + 1);
  };
  const renderTab = () => {
    if (tab === "models") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ModelsTab, { state, onState, refreshTick });
    if (tab === "usage") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(UsageTab, { state, refreshTick, onGoTo: setTab });
    if (tab === "logs") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(LogsTab, { state, refreshTick, onGoTo: setTab, focusReq, onFocusHandled: () => setFocusReq(null) });
    if (tab === "pass") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PassTab, { state, refreshTick, onGoTo: setTab });
    if (tab === "settings") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SettingsTab, { state, onState, refreshTick });
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(OverviewTab, { state, refreshTick, onGoTo: setTab, onOpenLog: openLog, onState });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: `rp-page${embedded ? " rp-embedded" : ""}`, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-topbar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-brand-mark", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon, { name: "route", size: 18 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-brand-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-brand-title", children: [
            "RouterPlus",
            state.apiKey.configured ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: "ok", children: "API key" }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { tone: "warn", children: "No API key" }),
            state.session.signedIn ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Badge, { tone: "accent", dot: false, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon, { name: "user", size: 11 }),
              " ",
              state.session.email || "Pass signed in"
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Badge, { children: "Pass signed out" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-brand-sub", children: "One API key for many model providers" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-topbar-right", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { icon: "refresh", size: "sm", onClick: refresh, disabled: refreshing, children: refreshing ? "Refreshing\u2026" : "Refresh" }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-tabs", role: "tablist", "aria-label": "RouterPlus sections", onKeyDown, children: TABS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
      "button",
      {
        ref: (node) => {
          tabRefs.current[item.id] = node;
        },
        type: "button",
        role: "tab",
        id: `rp-tab-${item.id}`,
        "aria-selected": tab === item.id ? "true" : "false",
        "aria-controls": "rp-tabpanel",
        tabIndex: tab === item.id ? 0 : -1,
        className: "rp-tab",
        onClick: () => setTab(item.id),
        children: [
          item.label,
          item.id === "models" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "rp-tab-count", children: state.enabledModels.length }) : null
        ]
      },
      item.id
    )) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "rp-content", id: "rp-tabpanel", role: "tabpanel", "aria-labelledby": `rp-tab-${tab}`, children: [
      stateError ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rp-inner", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ErrorBanner, { error: stateError, onRetry: loadState }) }) : null,
      renderTab()
    ] })
  ] });
}

// plugin-src/client/locale.js
var NS = "settings.routerplus";
var PANEL_ID = "routerplus";
var SETTINGS_SECTION_ID = "routerplus";
var SIDEBAR_ORDER = 13;
var en = {
  title: "RouterPlus",
  nav: "RouterPlus",
  navLabel: "RouterPlus",
  subtitle: "One API key for many model providers",
  tabs: {
    overview: "Overview",
    models: "Models",
    usage: "Usage",
    logs: "Logs",
    pass: "Pass",
    settings: "Settings"
  },
  common: {
    refresh: "Refresh",
    loading: "Loading\u2026",
    retry: "Retry",
    cancel: "Cancel",
    close: "Close",
    save: "Save",
    saved: "Saved",
    reset: "Reset to auto",
    auto: "Auto",
    signIn: "Sign in",
    openSignIn: "Open RouterPlus sign-in",
    importBrowser: "Use browser session",
    signOut: "Sign out",
    search: "Search",
    all: "All",
    enabled: "Enabled",
    disabled: "Disabled",
    none: "\u2014",
    copy: "Copy"
  }
};

// plugin-src/client/styles.js
var STYLE_ID = "dsh-routerplus-styles";
var CSS = String.raw`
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
function installStyles() {
  if (typeof document === "undefined") return () => {
  };
  const existing = document.getElementById(STYLE_ID);
  if (existing) return () => {
  };
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.dataset.plugin = "dsh-routerplus";
  style.textContent = CSS;
  document.head.appendChild(style);
  return () => {
    style.remove();
  };
}

// plugin-src/client/index.jsx
var name = "routerplus-client";
var inject = ["slots", "locale"];
function RouterPlusIcon({ size = 16 }) {
  return (0, import_react6.createElement)(
    "svg",
    {
      "aria-hidden": true,
      focusable: false,
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.4,
      strokeLinecap: "round",
      strokeLinejoin: "round"
    },
    (0, import_react6.createElement)("path", { d: "M2 5.5h3.2l2.2 5h6.4" }),
    (0, import_react6.createElement)("path", { d: "M10.4 5.5h3.4" }),
    (0, import_react6.createElement)("path", { d: "m12 3.5 2 2-2 2" }),
    (0, import_react6.createElement)("circle", { cx: 2.4, cy: 5.5, r: 0.9, fill: "currentColor", stroke: "none" })
  );
}
function RouterPlusPage() {
  return (0, import_react6.createElement)(Dashboard, { embedded: false });
}
function RouterPlusSettings() {
  return (0, import_react6.createElement)(Dashboard, { embedded: true });
}
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh: en, en }), "dsh-routerplus: locale");
  ctx.effect(() => installStyles(), "dsh-routerplus: styles");
  const mount = (pageCtx) => {
    const t = pageCtx.locale.bind(NS);
    pageCtx.slots.inject("main", () => pageCtx.slots.register({
      name: "main",
      key: PANEL_ID,
      locale: NS
    }, RouterPlusPage));
    pageCtx.slots.inject("sidebar.panellist", () => pageCtx.slots.register({
      name: "sidebar.panellist",
      id: PANEL_ID,
      order: SIDEBAR_ORDER,
      label: () => t("navLabel"),
      locale: NS
    }, RouterPlusIcon));
    pageCtx.slots.inject("settings.section", () => pageCtx.slots.register({
      name: "settings.section",
      id: SETTINGS_SECTION_ID,
      order: 22,
      label: () => t("nav"),
      locale: NS
    }, RouterPlusSettings));
  };
  if (typeof ctx.inject === "function") ctx.inject(["layout"], mount);
  else mount(ctx);
}

    return module.exports;
  }
});
