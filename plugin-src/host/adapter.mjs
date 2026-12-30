import { LlmAdapter, LlmError, attributionHeaders } from '@deepseek-ai/dsh-llm';

import { API_BASE, DISPLAY_NAME } from './paths.mjs';
import { ApiError, readError } from './routerplus-api.mjs';
import { providerControls } from './providers.mjs';
import { wireReasoning } from './reasoning.mjs';
import { readSse } from './sse.mjs';
import {
  mapAnthropicUsage,
  mapOpenAIUsage,
  mapResponsesUsage,
  systemPromptOf,
  toAnthropicMessages,
  toChatMessages,
  toResponsesInput,
  toolsToOpenAI,
} from './convert.mjs';

const FALLBACK_MAX_TOKENS = 32768;

function dshInputModalities(model) {
  const list = (model?.inputModalities || ['text']).filter((item) => item === 'text' || item === 'image');
  return list.length > 0 ? list : ['text'];
}

function requestMaxTokens(options, model) {
  const modelMax = model?.maxOutputTokens || undefined;
  if (options.maxTokens === undefined) return modelMax;
  return modelMax ? Math.min(options.maxTokens, modelMax) : options.maxTokens;
}

function mapStatusError(error, signal) {
  if (error instanceof LlmError) return error;
  if (signal?.aborted) return new LlmError('RouterPlus request aborted', 'ABORTED', { cause: error });
  if (error instanceof ApiError) {
    const { status, code } = error;
    let llmCode = `HTTP_${status || 500}`;
    if (status === 401 || status === 403) llmCode = 'AUTH';
    else if (code === 'insufficient_quota') llmCode = 'QUOTA';
    else if (status === 429) llmCode = 'RATE_LIMIT';
    else if (code === 'context_length_exceeded' || /context length|context window/i.test(error.message)) llmCode = 'CONTEXT_WINDOW_EXCEEDED';
    else if (code === 'model_unavailable') llmCode = 'MODEL_UNSUPPORTED';
    else if (status === 404) llmCode = 'UNKNOWN_MODEL';
    else if (status === 400 || status === 422) llmCode = 'INVALID_REQUEST';
    else if (status === 408 || status === 504) llmCode = 'TIMEOUT';
    else if (status >= 500) llmCode = 'SERVER';
    return new LlmError(`RouterPlus: ${error.message}`, llmCode, {
      status: status || undefined,
      requestId: error.requestId,
      providerRetryAfterMs: error.retryAfterMs,
      cause: error,
    });
  }
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return new LlmError('RouterPlus request timed out', 'TIMEOUT', { cause: error });
  }
  return new LlmError(`RouterPlus transport failed: ${error?.message || String(error)}`, 'TRANSPORT', { cause: error });
}

function failureOf(message, code = 'SERVER', extra = {}) {
  return { kind: 'error', failure: { message: String(message || 'RouterPlus request failed'), code, ...extra } };
}

function chatFinish(reason, error) {
  if (reason === 'stop') return { kind: 'stop' };
  if (reason === 'length') return { kind: 'max-tokens' };
  if (reason === 'tool_calls' || reason === 'function_call') return { kind: 'tool-calls' };
  if (reason === 'content_filter') return failureOf('RouterPlus content filter refused the response', 'CONTENT_REFUSED');
  if (reason === 'error') return failureOf(error?.message || 'RouterPlus stream error', error?.code || 'SERVER');
  return { kind: 'stop' };
}

function anthropicFinish(reason) {
  if (reason === 'end_turn' || reason === 'stop_sequence' || reason === 'pause_turn') return { kind: 'stop' };
  if (reason === 'tool_use') return { kind: 'tool-calls' };
  if (reason === 'max_tokens') return { kind: 'max-tokens' };
  if (reason === 'refusal') return failureOf('RouterPlus refused the response', 'CONTENT_REFUSED');
  return { kind: 'stop' };
}

export class RouterPlusAdapter extends LlmAdapter {
  constructor({ state, credentials, catalog, readImage, fetchImpl = fetch, baseUrl = API_BASE, logger = console }) {
    super();
    this.state = state;
    this.credentials = credentials;
    this.catalog = catalog;
    this.readImage = readImage;
    this.fetchImpl = fetchImpl;
    this.baseUrl = baseUrl;
    this.logger = logger;
    this.passOnly = new Set();
  }

  providerInfo(provider) {
    return { id: provider, name: DISPLAY_NAME };
  }

  async listModels(provider) {
    let models = [];
    try { models = await this.catalog.list(); } catch (error) {
      this.logger?.warn?.(`dsh-routerplus: could not load model catalog: ${error.message}`);
    }
    const enabled = new Set(this.state.read().enabledModels);
    return models.filter((model) => enabled.has(model.id)).map((model) => ({
      provider,
      id: model.id,
      name: model.name,
      description: model.lab ? `${model.lab} · ${model.id}` : model.id,
      inputModalities: dshInputModalities(model),
    }));
  }

  async resolveModel(provider, modelId) {
    const model = await this.catalog.get(modelId).catch(() => undefined);
    return {
      provider,
      id: modelId,
      name: model?.name || modelId,
      ...(model?.lab ? { description: `${model.lab} · ${modelId}` } : {}),
      inputModalities: dshInputModalities(model),
      ...(model?.contextLength ? { context: { contextWindow: model.contextLength } } : {}),
      ...(model?.maxOutputTokens ? { defaultMaxTokens: model.maxOutputTokens } : {}),
      ...(model?.reasoning ? { reasoning: model.reasoning } : {}),
    };
  }

  async *stream(options) {
    const apiKey = await this.credentials.apiKey();
    if (!apiKey) {
      throw new LlmError('RouterPlus API key is not configured; set ROUTERPLUS_API_KEY in the RouterPlus dashboard.', 'MISSING_CREDENTIAL');
    }
    const protocol = this.state.read().protocol;
    const configured = providerControls(this.state.read(), options.model);
    const controls = this.passOnly.has(options.model) ? undefined : configured;
    let emitted = false;
    try {
      for await (const chunk of this.dispatch(protocol, options, apiKey, controls)) {
        emitted = true;
        yield chunk;
      }
    } catch (error) {
      // Pass-only models are served by the `routerplus` deployment; a provider filter must not exclude it.
      if (!emitted && controls && error instanceof ApiError && error.status === 400 && /provider filter|add routerplus|routerplus/i.test(error.message)) {
        this.passOnly.add(options.model);
        for await (const chunk of this.dispatch(protocol, options, apiKey, undefined)) yield chunk;
        return;
      }
      throw mapStatusError(error, options.signal);
    }
  }

  async *dispatch(protocol, options, apiKey, controls) {
    if (protocol === 'responses') return yield* this.streamResponses(options, apiKey, controls);
    if (protocol === 'messages') return yield* this.streamMessages(options, apiKey, controls);
    return yield* this.streamChat(options, apiKey, controls);
  }

  async request(path, body, apiKey, signal) {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        ...attributionHeaders(),
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
        accept: 'text/event-stream',
      },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(600000)]) : AbortSignal.timeout(600000),
    });
    if (!response.ok) throw await readError(response);
    return response;
  }

  async *streamChat(options, apiKey, controls) {
    const model = await this.catalog.get(options.model).catch(() => undefined);
    const maxTokens = requestMaxTokens(options, model);
    const body = {
      model: options.model,
      messages: toChatMessages(options, this.readImage),
      stream: true,
      stream_options: { include_usage: true },
      ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(Array.isArray(options.stop) && options.stop.length > 0 ? { stop: options.stop } : {}),
      ...(wireReasoning(options.reasoningEffort, 'chat') || {}),
      ...(options.sessionId !== undefined ? { session_id: String(options.sessionId) } : {}),
      ...(controls ? { provider: controls } : {}),
    };
    const tools = toolsToOpenAI(options.tools);
    if (tools) body.tools = tools;

    const response = await this.request('/v1/chat/completions', body, apiKey, options.signal);
    const requestId = response.headers.get('x-request-id') || undefined;
    let nextIndex = 0;
    let textBlock;
    let reasoningBlock;
    const toolBlocks = new Map();
    let finishReason = null;
    let usage;
    let streamError = null;

    for await (const event of readSse(response)) {
      const chunk = event.data;
      if (!chunk || typeof chunk !== 'object') continue;
      if (chunk.error) {
        streamError = chunk.error;
        break;
      }
      if (chunk.usage) usage = mapOpenAIUsage(chunk.usage);
      const choice = Array.isArray(chunk.choices) ? chunk.choices[0] : undefined;
      if (!choice) continue;
      const delta = choice.delta || {};
      if (typeof delta.reasoning_content === 'string' && delta.reasoning_content) {
        if (!reasoningBlock) {
          reasoningBlock = { index: nextIndex++, text: '' };
          yield { type: 'block-start', index: reasoningBlock.index, blockType: 'reasoning' };
        }
        reasoningBlock.text += delta.reasoning_content;
        yield { type: 'reasoning-delta', index: reasoningBlock.index, text: delta.reasoning_content };
      }
      if (typeof delta.content === 'string' && delta.content) {
        if (!textBlock) {
          textBlock = { index: nextIndex++, text: '' };
          yield { type: 'block-start', index: textBlock.index, blockType: 'text' };
        }
        textBlock.text += delta.content;
        yield { type: 'text-delta', index: textBlock.index, text: delta.content };
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const call of delta.tool_calls) {
          const key = Number.isInteger(call.index) ? call.index : 0;
          let block = toolBlocks.get(key);
          const argumentsDelta = typeof call.function?.arguments === 'string' ? call.function.arguments : '';
          if (!block) {
            block = {
              index: nextIndex++,
              id: String(call.id || `call_${key}`),
              name: call.function?.name || '',
              arguments: '',
            };
            toolBlocks.set(key, block);
            yield { type: 'block-start', index: block.index, blockType: 'tool-call' };
            yield { type: 'tool-call-delta', index: block.index, id: block.id, ...(block.name ? { name: block.name } : {}), argumentsDelta };
          } else {
            const nameArrived = !block.name && call.function?.name;
            if (nameArrived) block.name = call.function.name;
            yield { type: 'tool-call-delta', index: block.index, id: block.id, ...(nameArrived ? { name: block.name } : {}), argumentsDelta };
          }
          block.arguments += argumentsDelta;
        }
      }
      if (choice.finish_reason) finishReason = choice.finish_reason;
    }

    for (const block of [reasoningBlock, textBlock].filter(Boolean)) {
      yield { type: 'block-end', index: block.index, block: { type: block === textBlock ? 'text' : 'reasoning', text: block.text } };
    }
    for (const block of toolBlocks.values()) {
      yield { type: 'block-end', index: block.index, block: { type: 'tool-call', id: block.id, name: block.name, arguments: block.arguments || '{}' } };
    }
    if (usage) yield { type: 'usage', usage };
    if (streamError) {
      yield { type: 'finish', reason: failureOf(streamError.message, streamError.code || 'SERVER') };
      return;
    }
    if (finishReason === null) throw new LlmError('RouterPlus stream ended before a finish reason', 'STREAM_CLOSED');
    if (!reasoningBlock && !textBlock && toolBlocks.size === 0 && finishReason !== 'content_filter') {
      throw new LlmError('RouterPlus returned no content', 'EMPTY_RESPONSE');
    }
    yield { type: 'finish', reason: chatFinish(finishReason, streamError), ...(requestId ? { requestId } : {}) };
  }

  async *streamMessages(options, apiKey, controls) {
    const converted = toAnthropicMessages(options, this.readImage);
    const model = await this.catalog.get(options.model).catch(() => undefined);
    const maxTokens = requestMaxTokens(options, model) ?? FALLBACK_MAX_TOKENS;
    const body = {
      model: options.model,
      messages: converted.messages,
      ...(converted.system ? { system: converted.system } : {}),
      max_tokens: maxTokens,
      stream: true,
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(Array.isArray(options.stop) && options.stop.length > 0 ? { stop_sequences: options.stop } : {}),
      ...(wireReasoning(options.reasoningEffort, 'messages') || {}),
      ...(options.sessionId !== undefined ? { metadata: { user_id: String(options.sessionId) } } : {}),
      ...(controls ? { provider: controls } : {}),
    };
    if (Array.isArray(options.tools) && options.tools.length > 0) {
      body.tools = options.tools.map((tool) => ({
        name: tool.name,
        description: tool.description || '',
        input_schema: tool.parameters || { type: 'object', properties: {} },
      }));
    }

    const response = await this.request('/v1/messages', body, apiKey, options.signal);
    const requestId = response.headers.get('x-request-id') || undefined;
    const blocks = new Map();
    let nextIndex = 0;
    let rawUsage = {};
    let stopReason = null;
    let streamError = null;

    for await (const event of readSse(response)) {
      const data = event.data;
      if (!data || typeof data !== 'object') continue;
      const type = data.type || event.event;
      if (type === 'error') {
        streamError = data.error || { message: 'RouterPlus stream error' };
        break;
      }
      if (type === 'message_start') {
        rawUsage = { ...rawUsage, ...(data.message?.usage || {}) };
        continue;
      }
      if (type === 'content_block_start') {
        const wireIndex = data.index;
        const native = data.content_block || {};
        let block;
        if (native.type === 'text') block = { index: nextIndex++, type: 'text', text: native.text || '' };
        else if (native.type === 'thinking') block = { index: nextIndex++, type: 'reasoning', text: native.thinking || '' };
        else if (native.type === 'tool_use') block = { index: nextIndex++, type: 'tool-call', id: String(native.id || `call_${wireIndex}`), name: native.name || '', arguments: '' };
        else continue;
        blocks.set(wireIndex, block);
        yield { type: 'block-start', index: block.index, blockType: block.type };
        if (block.type === 'text' && block.text) yield { type: 'text-delta', index: block.index, text: block.text };
        if (block.type === 'reasoning' && block.text) yield { type: 'reasoning-delta', index: block.index, text: block.text };
        if (block.type === 'tool-call') yield { type: 'tool-call-delta', index: block.index, id: block.id, ...(block.name ? { name: block.name } : {}), argumentsDelta: '' };
        continue;
      }
      if (type === 'content_block_delta') {
        const block = blocks.get(data.index);
        if (!block) continue;
        const delta = data.delta || {};
        if (delta.type === 'text_delta' && block.type === 'text') {
          block.text += delta.text || '';
          yield { type: 'text-delta', index: block.index, text: delta.text || '' };
        } else if (delta.type === 'thinking_delta' && block.type === 'reasoning') {
          block.text += delta.thinking || '';
          yield { type: 'reasoning-delta', index: block.index, text: delta.thinking || '' };
        } else if (delta.type === 'input_json_delta' && block.type === 'tool-call') {
          const argumentsDelta = delta.partial_json || '';
          block.arguments += argumentsDelta;
          yield { type: 'tool-call-delta', index: block.index, id: block.id, argumentsDelta };
        }
        continue;
      }
      if (type === 'content_block_stop') {
        const block = blocks.get(data.index);
        if (!block) continue;
        blocks.delete(data.index);
        if (block.type === 'text') yield { type: 'block-end', index: block.index, block: { type: 'text', text: block.text } };
        else if (block.type === 'reasoning') yield { type: 'block-end', index: block.index, block: { type: 'reasoning', text: block.text } };
        else yield { type: 'block-end', index: block.index, block: { type: 'tool-call', id: block.id, name: block.name, arguments: block.arguments || '{}' } };
        continue;
      }
      if (type === 'message_delta') {
        if (data.delta?.stop_reason) stopReason = data.delta.stop_reason;
        rawUsage = { ...rawUsage, ...(data.usage || {}) };
        continue;
      }
      if (type === 'message_stop') break;
    }

    for (const block of blocks.values()) {
      if (block.type === 'text') yield { type: 'block-end', index: block.index, block: { type: 'text', text: block.text } };
      else if (block.type === 'reasoning') yield { type: 'block-end', index: block.index, block: { type: 'reasoning', text: block.text } };
      else yield { type: 'block-end', index: block.index, block: { type: 'tool-call', id: block.id, name: block.name, arguments: block.arguments || '{}' } };
    }
    yield { type: 'usage', usage: mapAnthropicUsage(rawUsage) || { inputTokens: 0, outputTokens: 0 } };
    if (streamError) {
      yield { type: 'finish', reason: failureOf(streamError.message, streamError.code || 'SERVER') };
      return;
    }
    if (stopReason === null) throw new LlmError('RouterPlus Messages stream ended before message_stop', 'STREAM_CLOSED');
    yield { type: 'finish', reason: anthropicFinish(stopReason), ...(requestId ? { requestId } : {}) };
  }

  async *streamResponses(options, apiKey, controls) {
    if (Array.isArray(options.stop) && options.stop.length > 0) {
      throw new LlmError('The Responses protocol does not support stop sequences', 'UNSUPPORTED_OPTION');
    }
    const model = await this.catalog.get(options.model).catch(() => undefined);
    const maxTokens = requestMaxTokens(options, model) ?? FALLBACK_MAX_TOKENS;
    const body = {
      model: options.model,
      input: toResponsesInput(options, this.readImage),
      stream: true,
      max_output_tokens: maxTokens,
      ...(systemPromptOf(options) ? { instructions: systemPromptOf(options) } : {}),
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(wireReasoning(options.reasoningEffort, 'responses') || {}),
      ...(controls ? { provider: controls } : {}),
    };
    if (Array.isArray(options.tools) && options.tools.length > 0) {
      body.tools = options.tools.map((tool) => ({
        type: 'function',
        name: tool.name,
        description: tool.description || '',
        parameters: tool.parameters || { type: 'object', properties: {} },
      }));
    }

    const response = await this.request('/v1/responses', body, apiKey, options.signal);
    const requestId = response.headers.get('x-request-id') || undefined;
    const blocks = new Map();
    let nextIndex = 0;
    let usage;
    let finishReason = null;
    let streamError = null;
    let sawToolCall = false;

    const ensureBlock = (key, type, init = {}) => {
      let block = blocks.get(key);
      if (block) return block;
      block = { index: nextIndex++, type, closed: false, ...init };
      blocks.set(key, block);
      return block;
    };
    const startBlock = function* (block, wireIndex) {
      yield { type: 'block-start', index: block.index, blockType: block.type };
      if (block.type === 'text' && block.text) yield { type: 'text-delta', index: block.index, text: block.text };
      if (block.type === 'reasoning' && block.text) yield { type: 'reasoning-delta', index: block.index, text: block.text };
      if (block.type === 'tool-call') yield { type: 'tool-call-delta', index: block.index, id: block.id, ...(block.name ? { name: block.name } : {}), argumentsDelta: block.arguments || '' };
    };
    const closeBlock = function* (block) {
      if (block.closed) return;
      block.closed = true;
      if (block.type === 'text') yield { type: 'block-end', index: block.index, block: { type: 'text', text: block.text || '' } };
      else if (block.type === 'reasoning') yield { type: 'block-end', index: block.index, block: { type: 'reasoning', text: block.text || '' } };
      else yield { type: 'block-end', index: block.index, block: { type: 'tool-call', id: block.id, name: block.name, arguments: block.arguments || '{}' } };
    };

    for await (const event of readSse(response)) {
      const data = event.data;
      if (!data || typeof data !== 'object') continue;
      const type = data.type || event.event;
      if (type === 'response.output_item.added') {
        const item = data.item || {};
        const key = item.id || `item_${data.output_index ?? nextIndex}`;
        if (item.type === 'message') {
          const block = ensureBlock(key, 'text', { text: '' });
          yield* startBlock(block, data.output_index);
        } else if (item.type === 'reasoning') {
          const block = ensureBlock(key, 'reasoning', { text: '' });
          yield* startBlock(block, data.output_index);
        } else if (item.type === 'function_call') {
          sawToolCall = true;
          const block = ensureBlock(key, 'tool-call', { id: String(item.call_id || item.id || `call_${data.output_index}`), name: item.name || '', arguments: '' });
          yield* startBlock(block, data.output_index);
        }
        continue;
      }
      if (type === 'response.output_text.delta') {
        const key = data.item_id || `item_${data.output_index ?? 0}`;
        const block = ensureBlock(key, 'text', { text: '' });
        if (block.closed) continue;
        block.text += data.delta || '';
        yield { type: 'text-delta', index: block.index, text: data.delta || '' };
        continue;
      }
      if (type === 'response.reasoning_summary_text.delta' || type === 'response.reasoning_text.delta') {
        const key = data.item_id || `item_${data.output_index ?? 0}`;
        const block = ensureBlock(key, 'reasoning', { text: '' });
        if (block.closed) continue;
        block.text += data.delta || '';
        yield { type: 'reasoning-delta', index: block.index, text: data.delta || '' };
        continue;
      }
      if (type === 'response.function_call_arguments.delta') {
        const key = data.item_id || `item_${data.output_index ?? 0}`;
        let block = blocks.get(key);
        if (!block) {
          sawToolCall = true;
          block = ensureBlock(key, 'tool-call', { id: String(data.call_id || `call_${data.output_index ?? 0}`), name: data.name || '', arguments: '' });
          yield* startBlock(block, data.output_index);
        }
        block.arguments += data.delta || '';
        yield { type: 'tool-call-delta', index: block.index, id: block.id, argumentsDelta: data.delta || '' };
        continue;
      }
      if (type === 'response.output_item.done') {
        const item = data.item || {};
        const key = item.id || `item_${data.output_index ?? 0}`;
        let block = blocks.get(key);
        if (!block && item.type === 'function_call') {
          sawToolCall = true;
          block = ensureBlock(key, 'tool-call', { id: String(item.call_id || item.id), name: item.name || '', arguments: '' });
          yield* startBlock(block, data.output_index);
        }
        if (block) {
          if (block.type === 'tool-call' && typeof item.arguments === 'string' && item.arguments.length >= block.arguments.length) {
            const extra = item.arguments.slice(block.arguments.length);
            if (extra) yield { type: 'tool-call-delta', index: block.index, id: block.id, argumentsDelta: extra };
            block.arguments = item.arguments;
          }
          yield* closeBlock(block);
        }
        continue;
      }
      if (type === 'response.completed' || type === 'response.incomplete') {
        const payload = data.response || {};
        usage = mapResponsesUsage(payload.usage);
        const status = payload.status || (type === 'response.incomplete' ? 'incomplete' : 'completed');
        if (status === 'incomplete' && /max_output_tokens|max_tokens/i.test(payload.incomplete_details?.reason || '')) finishReason = { kind: 'max-tokens' };
        else if (sawToolCall) finishReason = { kind: 'tool-calls' };
        else finishReason = { kind: 'stop' };
        continue;
      }
      if (type === 'response.failed' || type === 'error') {
        streamError = data.response?.error || data.error || { message: 'RouterPlus Responses error' };
        continue;
      }
    }

    for (const block of blocks.values()) yield* closeBlock(block);
    if (usage) yield { type: 'usage', usage };
    if (streamError) {
      yield { type: 'finish', reason: failureOf(streamError.message, streamError.code || 'SERVER') };
      return;
    }
    if (!finishReason) throw new LlmError('RouterPlus Responses stream ended before completion', 'STREAM_CLOSED');
    if (blocks.size === 0) throw new LlmError('RouterPlus returned no content', 'EMPTY_RESPONSE');
    yield { type: 'finish', reason: finishReason, ...(requestId ? { requestId } : {}) };
  }
}

export function createAdapter(options) {
  return new RouterPlusAdapter(options);
}

export { FALLBACK_MAX_TOKENS };
