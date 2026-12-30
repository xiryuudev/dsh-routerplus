/** Per-model provider override helpers and request-body provider controls. */

export const PROTOCOLS = ['chat', 'responses', 'messages'];

export function normalizeOverride(value) {
  if (!value || typeof value !== 'object') return undefined;
  const enabled = Array.isArray(value.enabled)
    ? [...new Set(value.enabled.filter((id) => typeof id === 'string' && id.length > 0))]
    : [];
  const orderInput = Array.isArray(value.order)
    ? [...new Set(value.order.filter((id) => typeof id === 'string' && id.length > 0))]
    : [];
  const order = [...orderInput];
  for (const id of enabled) if (!order.includes(id)) order.push(id);
  if (enabled.length === 0) return undefined;
  return { enabled, order, failover: value.failover !== false };
}

/**
 * Build the RouterPlus request `provider` object for one model.
 * Returns undefined when the model uses RouterPlus automatic routing.
 */
export function providerControls(state, modelId) {
  const override = normalizeOverride(state?.providers?.[modelId]);
  if (!override) return undefined;
  const active = override.order.filter((id) => override.enabled.includes(id));
  return {
    only: active,
    order: active,
    allow_fallbacks: override.failover !== false,
  };
}
