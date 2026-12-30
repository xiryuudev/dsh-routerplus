/** Reasoning-effort capability and wire mapping for RouterPlus models. */

export const REASONING_EFFORTS = [
  { id: 'off', name: 'Off' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'low', name: 'Low' },
  { id: 'medium', name: 'Medium' },
  { id: 'high', name: 'High' },
  { id: 'xhigh', name: 'Extra high' },
  { id: 'max', name: 'Max' },
];

/**
 * Models that do not accept reasoning controls. RouterPlus drops or maps an
 * unsupported effort for most routes, so only families known not to reason are
 * excluded here; newer/unknown models keep the selector.
 */
const NON_REASONING = [
  /^meta-llama\/llama-/,
  /^ibm-granite\//,
  /^google\/gemma-(?!4)/,
  /^mistral-/, /^ministral-/, /^codestral-/,
  /^morph\//,
  /^scaledown\//,
  /^inference-net\/schematron-/,
  /^(openai\/)?gpt-4/,
  /^claude-(sonnet|haiku)-4-5$/,
  /^qwen\/qwen3-vl-.*instruct$/,
];

export function supportsReasoning(modelId) {
  const id = String(modelId || '');
  return !NON_REASONING.some((pattern) => pattern.test(id));
}

export function reasoningInfo(modelId) {
  if (!supportsReasoning(modelId)) return undefined;
  return { efforts: REASONING_EFFORTS.map((effort) => ({ ...effort })) };
}

/** Map a DSH effort id to the wire value RouterPlus expects for each protocol. */
export function wireReasoning(effort, protocol = 'chat') {
  if (effort === undefined || effort === null || effort === '') return undefined;
  const value = String(effort);
  if (protocol === 'messages') {
    if (value === 'off' || value === 'none') return { thinking: { type: 'disabled' } };
    return { output_config: { effort: value === 'minimal' ? 'low' : value } };
  }
  if (protocol === 'responses') {
    return { reasoning: { effort: value === 'off' ? 'none' : value } };
  }
  return { reasoning_effort: value === 'off' ? 'none' : value };
}
