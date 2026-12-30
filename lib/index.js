import { createRequire as __dshCreateRequire } from 'node:module';
const require = __dshCreateRequire(import.meta.url);

// plugin-src/host/index.mjs
import { readFileSync as readFileSync3 } from "node:fs";

// plugin-src/host/adapter.mjs
import { LlmAdapter, LlmError, attributionHeaders } from "@deepseek-ai/dsh-llm";

// plugin-src/host/paths.mjs
import { homedir } from "node:os";
import { join } from "node:path";
var PACKAGE_NAME = "dsh-routerplus";
var PROVIDER_ID = "dsh-routerplus";
var DISPLAY_NAME = "RouterPlus";
var API_BASE = "https://api.routerplus.com";
var APP_BASE = "https://app.routerplus.com";
var API_KEY_REF = "ROUTERPLUS_API_KEY";
var SESSION_REF = "ROUTERPLUS_SESSION";
function resolveDataDir(env = process.env) {
  return env.ROUTERPLUS_DATA_DIR || join(homedir(), ".dsh", "integrations", PACKAGE_NAME);
}

// plugin-src/host/routerplus-api.mjs
var ApiError = class extends Error {
  constructor(message, { status = 0, code = "error", requestId, retryAfterMs: retryAfterMs2, body } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfterMs = retryAfterMs2;
    this.body = body;
  }
};
function retryAfterMs(headers) {
  const raw = headers?.get?.("retry-after");
  if (!raw) return void 0;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds * 1e3));
  const date = Date.parse(raw);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : void 0;
}
async function readError(response) {
  let payload;
  const text = await response.text().catch(() => "");
  try {
    payload = JSON.parse(text);
  } catch {
    payload = void 0;
  }
  const error = payload?.error ?? {};
  const message = typeof error === "string" ? error : error.message || payload?.message || text.slice(0, 200) || `HTTP ${response.status}`;
  const code = error.code || error.metadata?.error_type || `HTTP_${response.status}`;
  return new ApiError(message, {
    status: response.status,
    code,
    requestId: response.headers.get("x-request-id") || payload?.request_id,
    retryAfterMs: retryAfterMs(response.headers),
    body: payload
  });
}
function createApiClient({ apiKey, fetchImpl = fetch, baseUrl = API_BASE, timeoutMs = 3e4, signal } = {}) {
  async function call(path, { method = "GET", body, headers = {}, key = apiKey, timeout = timeoutMs, raw = false } = {}) {
    const signals = [AbortSignal.timeout(timeout)];
    if (signal) signals.push(signal);
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        accept: raw ? "*/*" : "application/json",
        ...key ? { authorization: `Bearer ${key}` } : {},
        ...body !== void 0 ? { "content-type": "application/json" } : {},
        ...headers
      },
      ...body !== void 0 ? { body: JSON.stringify(body) } : {},
      signal: signals.length > 1 ? AbortSignal.any(signals) : signals[0]
    });
    if (!response.ok) throw await readError(response);
    if (raw) return response;
    return response.json();
  }
  return {
    listModels: () => call("/v1/models"),
    usage: () => call("/v1/usage"),
    key: () => call("/v1/key"),
    limits: () => call("/v1/limits"),
    generation: (id) => call(`/v1/generation?id=${encodeURIComponent(id)}`),
    route: (model, provider) => call("/v1/route", { method: "POST", body: { model, ...provider ? { provider } : {} } })
  };
}
async function fetchPublicCatalog(fetchImpl = fetch, signal) {
  const response = await fetchImpl(`${APP_BASE}/api/models.json`, {
    headers: { accept: "application/json" },
    signal: signal ?? AbortSignal.timeout(3e4)
  });
  if (!response.ok) throw await readError(response);
  return response.json();
}

// plugin-src/host/providers.mjs
var PROTOCOLS = ["chat", "responses", "messages"];
function normalizeOverride(value) {
  if (!value || typeof value !== "object") return void 0;
  const enabled = Array.isArray(value.enabled) ? [...new Set(value.enabled.filter((id) => typeof id === "string" && id.length > 0))] : [];
  const orderInput = Array.isArray(value.order) ? [...new Set(value.order.filter((id) => typeof id === "string" && id.length > 0))] : [];
  const order = [...orderInput];
  for (const id of enabled) if (!order.includes(id)) order.push(id);
  if (enabled.length === 0) return void 0;
  return { enabled, order, failover: value.failover !== false };
}
function providerControls(state, modelId) {
  const override = normalizeOverride(state?.providers?.[modelId]);
  if (!override) return void 0;
  const active = override.order.filter((id) => override.enabled.includes(id));
  return {
    only: active,
    order: active,
    allow_fallbacks: override.failover !== false
  };
}

// plugin-src/host/reasoning.mjs
var REASONING_EFFORTS = [
  { id: "off", name: "Off" },
  { id: "minimal", name: "Minimal" },
  { id: "low", name: "Low" },
  { id: "medium", name: "Medium" },
  { id: "high", name: "High" },
  { id: "xhigh", name: "Extra high" },
  { id: "max", name: "Max" }
];
var NON_REASONING = [
  /^meta-llama\/llama-/,
  /^ibm-granite\//,
  /^google\/gemma-(?!4)/,
  /^mistral-/,
  /^ministral-/,
  /^codestral-/,
  /^morph\//,
  /^scaledown\//,
  /^inference-net\/schematron-/,
  /^(openai\/)?gpt-4/,
  /^claude-(sonnet|haiku)-4-5$/,
  /^qwen\/qwen3-vl-.*instruct$/
];
function supportsReasoning(modelId) {
  const id = String(modelId || "");
  return !NON_REASONING.some((pattern) => pattern.test(id));
}
function reasoningInfo(modelId) {
  if (!supportsReasoning(modelId)) return void 0;
  return { efforts: REASONING_EFFORTS.map((effort) => ({ ...effort })) };
}
function wireReasoning(effort, protocol = "chat") {
  if (effort === void 0 || effort === null || effort === "") return void 0;
  const value = String(effort);
  if (protocol === "messages") {
    if (value === "off" || value === "none") return { thinking: { type: "disabled" } };
    return { output_config: { effort: value === "minimal" ? "low" : value } };
  }
  if (protocol === "responses") {
    return { reasoning: { effort: value === "off" ? "none" : value } };
  }
  return { reasoning_effort: value === "off" ? "none" : value };
}

// plugin-src/host/sse.mjs
async function* readSse(response) {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let dataLines = [];
  let eventName = "";
  const flush = function* () {
    if (dataLines.length === 0) {
      eventName = "";
      return;
    }
    const raw = dataLines.join("\n");
    dataLines = [];
    const event = eventName;
    eventName = "";
    if (raw === "[DONE]") return;
    try {
      yield { event: event || void 0, data: JSON.parse(raw), raw };
    } catch {
      yield { event: event || void 0, data: raw, raw };
    }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        let line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        if (line.endsWith("\r")) line = line.slice(0, -1);
        if (line === "") {
          yield* flush();
          continue;
        }
        if (line.startsWith(":")) continue;
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) {
      const line = buffer.replace(/\r$/, "");
      if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
      else if (line.startsWith("event:")) eventName = line.slice(6).trim();
    }
    yield* flush();
  } finally {
    reader.releaseLock();
  }
}

// plugin-src/host/convert.mjs
function blocksOf(message) {
  return Array.isArray(message.content) ? message.content : [];
}
function textOf(blocks) {
  return blocks.filter((block) => block.type === "text").map((block) => block.text || "").join("");
}
function toolCallsOf(blocks) {
  return blocks.filter((block) => block.type === "tool-call");
}
function imageDataUrl(block, readImage) {
  const ref = block.attachment;
  if (!ref) return void 0;
  try {
    const image = readImage?.(ref);
    if (!image) return void 0;
    return `data:${ref.mediaType || image.mediaType || "image/png"};base64,${Buffer.from(image.data).toString("base64")}`;
  } catch {
    return void 0;
  }
}
function imagePlaceholder(ref) {
  return `[image attachment ${ref?.attachmentId || "unknown"} (${ref?.width || "?"}x${ref?.height || "?"}px)]`;
}
function userParts(blocks, readImage) {
  const parts = [];
  for (const block of blocks) {
    if (block.type === "text") {
      if (block.text) parts.push({ type: "text", text: block.text });
    } else if (block.type === "image") {
      const url = imageDataUrl(block, readImage);
      parts.push(url ? { type: "image_url", image_url: { url } } : { type: "text", text: imagePlaceholder(block.attachment) });
    } else if (block.type === "file") {
      parts.push({ type: "text", text: `[file: ${block.attachment?.name || "attachment"}]` });
    }
  }
  return parts;
}
function toolsToOpenAI(tools) {
  if (!Array.isArray(tools) || tools.length === 0) return void 0;
  return tools.map((tool) => ({
    type: "function",
    function: { name: tool.name, description: tool.description || "", parameters: tool.parameters || { type: "object", properties: {} } }
  }));
}
function toChatMessages(options, readImage) {
  const messages = [];
  if (options.system) messages.push({ role: "system", content: options.system });
  for (const message of options.messages || []) {
    const blocks = blocksOf(message);
    if (message.role === "system" || message.role === "developer") {
      const text = textOf(blocks);
      if (text) messages.push({ role: "system", content: text });
    } else if (message.role === "user") {
      const parts = userParts(blocks, readImage);
      if (parts.length === 0) continue;
      if (parts.every((part) => part.type === "text")) {
        messages.push({ role: "user", content: parts.map((part) => part.text).join("") });
      } else {
        messages.push({ role: "user", content: parts });
      }
    } else if (message.role === "assistant") {
      const text = textOf(blocks);
      const calls = toolCallsOf(blocks);
      const entry = { role: "assistant", content: text || null };
      if (calls.length > 0) {
        entry.tool_calls = calls.map((call) => ({
          id: String(call.id),
          type: "function",
          function: { name: call.name, arguments: call.arguments || "{}" }
        }));
      }
      if (entry.content === null && !entry.tool_calls) continue;
      messages.push(entry);
    } else if (message.role === "tool") {
      const text = textOf(blocks);
      messages.push({
        role: "tool",
        tool_call_id: String(message.toolCallId || message.source?.callId || ""),
        content: message.isError ? `[tool error] ${text}` : text
      });
    }
  }
  return messages;
}
function toAnthropicMessages(options, readImage) {
  const systemParts = [];
  if (options.system) systemParts.push(options.system);
  const messages = [];
  const push = (role, content) => {
    if (content.length === 0) return;
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content.push(...content);
    else messages.push({ role, content: [...content] });
  };
  for (const message of options.messages || []) {
    const blocks = blocksOf(message);
    if (message.role === "system" || message.role === "developer") {
      const text = textOf(blocks);
      if (text) systemParts.push(text);
    } else if (message.role === "user") {
      const content = [];
      for (const block of blocks) {
        if (block.type === "text") {
          if (block.text) content.push({ type: "text", text: block.text });
        } else if (block.type === "image") {
          const ref = block.attachment;
          try {
            const image = readImage?.(ref);
            if (image) {
              content.push({ type: "image", source: { type: "base64", media_type: ref.mediaType || image.mediaType || "image/png", data: Buffer.from(image.data).toString("base64") } });
            } else {
              content.push({ type: "text", text: imagePlaceholder(ref) });
            }
          } catch {
            content.push({ type: "text", text: imagePlaceholder(ref) });
          }
        } else if (block.type === "file") {
          content.push({ type: "text", text: `[file: ${block.attachment?.name || "attachment"}]` });
        }
      }
      push("user", content);
    } else if (message.role === "assistant") {
      const content = [];
      const text = textOf(blocks);
      if (text) content.push({ type: "text", text });
      for (const call of toolCallsOf(blocks)) {
        let input = {};
        try {
          const parsed = JSON.parse(call.arguments || "{}");
          input = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
        } catch {
          input = {};
        }
        content.push({ type: "tool_use", id: String(call.id), name: call.name, input });
      }
      push("assistant", content);
    } else if (message.role === "tool") {
      const text = textOf(blocks);
      push("user", [{
        type: "tool_result",
        tool_use_id: String(message.toolCallId || message.source?.callId || ""),
        content: text,
        ...message.isError ? { is_error: true } : {}
      }]);
    }
  }
  return { system: systemParts.join("\n\n"), messages };
}
function toResponsesInput(options, readImage) {
  const input = [];
  for (const message of options.messages || []) {
    const blocks = blocksOf(message);
    if (message.role === "system" || message.role === "developer") continue;
    if (message.role === "user") {
      const content = [];
      for (const block of blocks) {
        if (block.type === "text") {
          if (block.text) content.push({ type: "input_text", text: block.text });
        } else if (block.type === "image") {
          const url = imageDataUrl(block, readImage);
          content.push(url ? { type: "input_image", image_url: url } : { type: "input_text", text: imagePlaceholder(block.attachment) });
        } else if (block.type === "file") {
          content.push({ type: "input_text", text: `[file: ${block.attachment?.name || "attachment"}]` });
        }
      }
      if (content.length > 0) input.push({ role: "user", content });
    } else if (message.role === "assistant") {
      const text = textOf(blocks);
      if (text) input.push({ role: "assistant", content: [{ type: "output_text", text }] });
      for (const call of toolCallsOf(blocks)) {
        input.push({ type: "function_call", call_id: String(call.id), name: call.name, arguments: call.arguments || "{}" });
      }
    } else if (message.role === "tool") {
      input.push({
        type: "function_call_output",
        call_id: String(message.toolCallId || message.source?.callId || ""),
        output: textOf(blocks)
      });
    }
  }
  return input;
}
function systemPromptOf(options) {
  const parts = [];
  if (options.system) parts.push(options.system);
  for (const message of options.messages || []) {
    if (message.role === "system" || message.role === "developer") {
      const text = textOf(blocksOf(message));
      if (text) parts.push(text);
    }
  }
  return parts.join("\n\n");
}
function mapOpenAIUsage(usage) {
  if (!usage) return void 0;
  const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
  const cacheWrite = usage.prompt_tokens_details?.cache_write_tokens ?? 0;
  const prompt = usage.prompt_tokens ?? 0;
  const completion = usage.completion_tokens ?? 0;
  return {
    inputTokens: Math.max(0, prompt - cached - cacheWrite),
    outputTokens: completion,
    totalTokens: usage.total_tokens ?? prompt + completion,
    ...cached ? { cacheReadTokens: cached } : {},
    ...cacheWrite ? { cacheWriteTokens: cacheWrite } : {},
    ...usage.completion_tokens_details?.reasoning_tokens ? { reasoningTokens: usage.completion_tokens_details.reasoning_tokens } : {}
  };
}
function mapAnthropicUsage(usage) {
  if (!usage) return void 0;
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  return {
    inputTokens: input,
    outputTokens: output,
    totalTokens: input + output + cacheRead + cacheWrite,
    ...cacheRead ? { cacheReadTokens: cacheRead } : {},
    ...cacheWrite ? { cacheWriteTokens: cacheWrite } : {}
  };
}
function mapResponsesUsage(usage) {
  if (!usage) return void 0;
  const cached = usage.input_tokens_details?.cached_tokens ?? 0;
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  return {
    inputTokens: Math.max(0, input - cached),
    outputTokens: output,
    totalTokens: usage.total_tokens ?? input + output,
    ...cached ? { cacheReadTokens: cached } : {},
    ...usage.output_tokens_details?.reasoning_tokens ? { reasoningTokens: usage.output_tokens_details.reasoning_tokens } : {}
  };
}

// plugin-src/host/adapter.mjs
var FALLBACK_MAX_TOKENS = 32768;
function dshInputModalities(model) {
  const list = (model?.inputModalities || ["text"]).filter((item) => item === "text" || item === "image");
  return list.length > 0 ? list : ["text"];
}
function requestMaxTokens(options, model) {
  const modelMax = model?.maxOutputTokens || void 0;
  if (options.maxTokens === void 0) return modelMax;
  return modelMax ? Math.min(options.maxTokens, modelMax) : options.maxTokens;
}
function mapStatusError(error, signal) {
  if (error instanceof LlmError) return error;
  if (signal?.aborted) return new LlmError("RouterPlus request aborted", "ABORTED", { cause: error });
  if (error instanceof ApiError) {
    const { status, code } = error;
    let llmCode = `HTTP_${status || 500}`;
    if (status === 401 || status === 403) llmCode = "AUTH";
    else if (code === "insufficient_quota") llmCode = "QUOTA";
    else if (status === 429) llmCode = "RATE_LIMIT";
    else if (code === "context_length_exceeded" || /context length|context window/i.test(error.message)) llmCode = "CONTEXT_WINDOW_EXCEEDED";
    else if (code === "model_unavailable") llmCode = "MODEL_UNSUPPORTED";
    else if (status === 404) llmCode = "UNKNOWN_MODEL";
    else if (status === 400 || status === 422) llmCode = "INVALID_REQUEST";
    else if (status === 408 || status === 504) llmCode = "TIMEOUT";
    else if (status >= 500) llmCode = "SERVER";
    return new LlmError(`RouterPlus: ${error.message}`, llmCode, {
      status: status || void 0,
      requestId: error.requestId,
      providerRetryAfterMs: error.retryAfterMs,
      cause: error
    });
  }
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return new LlmError("RouterPlus request timed out", "TIMEOUT", { cause: error });
  }
  return new LlmError(`RouterPlus transport failed: ${error?.message || String(error)}`, "TRANSPORT", { cause: error });
}
function failureOf(message, code = "SERVER", extra = {}) {
  return { kind: "error", failure: { message: String(message || "RouterPlus request failed"), code, ...extra } };
}
function chatFinish(reason, error) {
  if (reason === "stop") return { kind: "stop" };
  if (reason === "length") return { kind: "max-tokens" };
  if (reason === "tool_calls" || reason === "function_call") return { kind: "tool-calls" };
  if (reason === "content_filter") return failureOf("RouterPlus content filter refused the response", "CONTENT_REFUSED");
  if (reason === "error") return failureOf(error?.message || "RouterPlus stream error", error?.code || "SERVER");
  return { kind: "stop" };
}
function anthropicFinish(reason) {
  if (reason === "end_turn" || reason === "stop_sequence" || reason === "pause_turn") return { kind: "stop" };
  if (reason === "tool_use") return { kind: "tool-calls" };
  if (reason === "max_tokens") return { kind: "max-tokens" };
  if (reason === "refusal") return failureOf("RouterPlus refused the response", "CONTENT_REFUSED");
  return { kind: "stop" };
}
var RouterPlusAdapter = class extends LlmAdapter {
  constructor({ state, credentials, catalog, readImage, fetchImpl = fetch, baseUrl = API_BASE, logger = console }) {
    super();
    this.state = state;
    this.credentials = credentials;
    this.catalog = catalog;
    this.readImage = readImage;
    this.fetchImpl = fetchImpl;
    this.baseUrl = baseUrl;
    this.logger = logger;
    this.passOnly = /* @__PURE__ */ new Set();
  }
  providerInfo(provider) {
    return { id: provider, name: DISPLAY_NAME };
  }
  async listModels(provider) {
    let models = [];
    try {
      models = await this.catalog.list();
    } catch (error) {
      this.logger?.warn?.(`dsh-routerplus: could not load model catalog: ${error.message}`);
    }
    const enabled = new Set(this.state.read().enabledModels);
    return models.filter((model) => enabled.has(model.id)).map((model) => ({
      provider,
      id: model.id,
      name: model.name,
      description: model.lab ? `${model.lab} \xB7 ${model.id}` : model.id,
      inputModalities: dshInputModalities(model)
    }));
  }
  async resolveModel(provider, modelId) {
    const model = await this.catalog.get(modelId).catch(() => void 0);
    return {
      provider,
      id: modelId,
      name: model?.name || modelId,
      ...model?.lab ? { description: `${model.lab} \xB7 ${modelId}` } : {},
      inputModalities: dshInputModalities(model),
      ...model?.contextLength ? { context: { contextWindow: model.contextLength } } : {},
      ...model?.maxOutputTokens ? { defaultMaxTokens: model.maxOutputTokens } : {},
      ...model?.reasoning ? { reasoning: model.reasoning } : {}
    };
  }
  async *stream(options) {
    const apiKey = await this.credentials.apiKey();
    if (!apiKey) {
      throw new LlmError("RouterPlus API key is not configured; set ROUTERPLUS_API_KEY in the RouterPlus dashboard.", "MISSING_CREDENTIAL");
    }
    const protocol = this.state.read().protocol;
    const configured = providerControls(this.state.read(), options.model);
    const controls = this.passOnly.has(options.model) ? void 0 : configured;
    let emitted = false;
    try {
      for await (const chunk of this.dispatch(protocol, options, apiKey, controls)) {
        emitted = true;
        yield chunk;
      }
    } catch (error) {
      if (!emitted && controls && error instanceof ApiError && error.status === 400 && /provider filter|add routerplus|routerplus/i.test(error.message)) {
        this.passOnly.add(options.model);
        for await (const chunk of this.dispatch(protocol, options, apiKey, void 0)) yield chunk;
        return;
      }
      throw mapStatusError(error, options.signal);
    }
  }
  async *dispatch(protocol, options, apiKey, controls) {
    if (protocol === "responses") return yield* this.streamResponses(options, apiKey, controls);
    if (protocol === "messages") return yield* this.streamMessages(options, apiKey, controls);
    return yield* this.streamChat(options, apiKey, controls);
  }
  async request(path, body, apiKey, signal) {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: {
        ...attributionHeaders(),
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        accept: "text/event-stream"
      },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(6e5)]) : AbortSignal.timeout(6e5)
    });
    if (!response.ok) throw await readError(response);
    return response;
  }
  async *streamChat(options, apiKey, controls) {
    const model = await this.catalog.get(options.model).catch(() => void 0);
    const maxTokens = requestMaxTokens(options, model);
    const body = {
      model: options.model,
      messages: toChatMessages(options, this.readImage),
      stream: true,
      stream_options: { include_usage: true },
      ...maxTokens !== void 0 ? { max_tokens: maxTokens } : {},
      ...options.temperature !== void 0 ? { temperature: options.temperature } : {},
      ...Array.isArray(options.stop) && options.stop.length > 0 ? { stop: options.stop } : {},
      ...wireReasoning(options.reasoningEffort, "chat") || {},
      ...options.sessionId !== void 0 ? { session_id: String(options.sessionId) } : {},
      ...controls ? { provider: controls } : {}
    };
    const tools = toolsToOpenAI(options.tools);
    if (tools) body.tools = tools;
    const response = await this.request("/v1/chat/completions", body, apiKey, options.signal);
    const requestId = response.headers.get("x-request-id") || void 0;
    let nextIndex = 0;
    let textBlock;
    let reasoningBlock;
    const toolBlocks = /* @__PURE__ */ new Map();
    let finishReason = null;
    let usage;
    let streamError = null;
    for await (const event of readSse(response)) {
      const chunk = event.data;
      if (!chunk || typeof chunk !== "object") continue;
      if (chunk.error) {
        streamError = chunk.error;
        break;
      }
      if (chunk.usage) usage = mapOpenAIUsage(chunk.usage);
      const choice = Array.isArray(chunk.choices) ? chunk.choices[0] : void 0;
      if (!choice) continue;
      const delta = choice.delta || {};
      if (typeof delta.reasoning_content === "string" && delta.reasoning_content) {
        if (!reasoningBlock) {
          reasoningBlock = { index: nextIndex++, text: "" };
          yield { type: "block-start", index: reasoningBlock.index, blockType: "reasoning" };
        }
        reasoningBlock.text += delta.reasoning_content;
        yield { type: "reasoning-delta", index: reasoningBlock.index, text: delta.reasoning_content };
      }
      if (typeof delta.content === "string" && delta.content) {
        if (!textBlock) {
          textBlock = { index: nextIndex++, text: "" };
          yield { type: "block-start", index: textBlock.index, blockType: "text" };
        }
        textBlock.text += delta.content;
        yield { type: "text-delta", index: textBlock.index, text: delta.content };
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const call of delta.tool_calls) {
          const key = Number.isInteger(call.index) ? call.index : 0;
          let block = toolBlocks.get(key);
          const argumentsDelta = typeof call.function?.arguments === "string" ? call.function.arguments : "";
          if (!block) {
            block = {
              index: nextIndex++,
              id: String(call.id || `call_${key}`),
              name: call.function?.name || "",
              arguments: ""
            };
            toolBlocks.set(key, block);
            yield { type: "block-start", index: block.index, blockType: "tool-call" };
            yield { type: "tool-call-delta", index: block.index, id: block.id, ...block.name ? { name: block.name } : {}, argumentsDelta };
          } else {
            const nameArrived = !block.name && call.function?.name;
            if (nameArrived) block.name = call.function.name;
            yield { type: "tool-call-delta", index: block.index, id: block.id, ...nameArrived ? { name: block.name } : {}, argumentsDelta };
          }
          block.arguments += argumentsDelta;
        }
      }
      if (choice.finish_reason) finishReason = choice.finish_reason;
    }
    for (const block of [reasoningBlock, textBlock].filter(Boolean)) {
      yield { type: "block-end", index: block.index, block: { type: block === textBlock ? "text" : "reasoning", text: block.text } };
    }
    for (const block of toolBlocks.values()) {
      yield { type: "block-end", index: block.index, block: { type: "tool-call", id: block.id, name: block.name, arguments: block.arguments || "{}" } };
    }
    if (usage) yield { type: "usage", usage };
    if (streamError) {
      yield { type: "finish", reason: failureOf(streamError.message, streamError.code || "SERVER") };
      return;
    }
    if (finishReason === null) throw new LlmError("RouterPlus stream ended before a finish reason", "STREAM_CLOSED");
    if (!reasoningBlock && !textBlock && toolBlocks.size === 0 && finishReason !== "content_filter") {
      throw new LlmError("RouterPlus returned no content", "EMPTY_RESPONSE");
    }
    yield { type: "finish", reason: chatFinish(finishReason, streamError), ...requestId ? { requestId } : {} };
  }
  async *streamMessages(options, apiKey, controls) {
    const converted = toAnthropicMessages(options, this.readImage);
    const model = await this.catalog.get(options.model).catch(() => void 0);
    const maxTokens = requestMaxTokens(options, model) ?? FALLBACK_MAX_TOKENS;
    const body = {
      model: options.model,
      messages: converted.messages,
      ...converted.system ? { system: converted.system } : {},
      max_tokens: maxTokens,
      stream: true,
      ...options.temperature !== void 0 ? { temperature: options.temperature } : {},
      ...Array.isArray(options.stop) && options.stop.length > 0 ? { stop_sequences: options.stop } : {},
      ...wireReasoning(options.reasoningEffort, "messages") || {},
      ...options.sessionId !== void 0 ? { metadata: { user_id: String(options.sessionId) } } : {},
      ...controls ? { provider: controls } : {}
    };
    if (Array.isArray(options.tools) && options.tools.length > 0) {
      body.tools = options.tools.map((tool) => ({
        name: tool.name,
        description: tool.description || "",
        input_schema: tool.parameters || { type: "object", properties: {} }
      }));
    }
    const response = await this.request("/v1/messages", body, apiKey, options.signal);
    const requestId = response.headers.get("x-request-id") || void 0;
    const blocks = /* @__PURE__ */ new Map();
    let nextIndex = 0;
    let rawUsage = {};
    let stopReason = null;
    let streamError = null;
    for await (const event of readSse(response)) {
      const data = event.data;
      if (!data || typeof data !== "object") continue;
      const type = data.type || event.event;
      if (type === "error") {
        streamError = data.error || { message: "RouterPlus stream error" };
        break;
      }
      if (type === "message_start") {
        rawUsage = { ...rawUsage, ...data.message?.usage || {} };
        continue;
      }
      if (type === "content_block_start") {
        const wireIndex = data.index;
        const native = data.content_block || {};
        let block;
        if (native.type === "text") block = { index: nextIndex++, type: "text", text: native.text || "" };
        else if (native.type === "thinking") block = { index: nextIndex++, type: "reasoning", text: native.thinking || "" };
        else if (native.type === "tool_use") block = { index: nextIndex++, type: "tool-call", id: String(native.id || `call_${wireIndex}`), name: native.name || "", arguments: "" };
        else continue;
        blocks.set(wireIndex, block);
        yield { type: "block-start", index: block.index, blockType: block.type };
        if (block.type === "text" && block.text) yield { type: "text-delta", index: block.index, text: block.text };
        if (block.type === "reasoning" && block.text) yield { type: "reasoning-delta", index: block.index, text: block.text };
        if (block.type === "tool-call") yield { type: "tool-call-delta", index: block.index, id: block.id, ...block.name ? { name: block.name } : {}, argumentsDelta: "" };
        continue;
      }
      if (type === "content_block_delta") {
        const block = blocks.get(data.index);
        if (!block) continue;
        const delta = data.delta || {};
        if (delta.type === "text_delta" && block.type === "text") {
          block.text += delta.text || "";
          yield { type: "text-delta", index: block.index, text: delta.text || "" };
        } else if (delta.type === "thinking_delta" && block.type === "reasoning") {
          block.text += delta.thinking || "";
          yield { type: "reasoning-delta", index: block.index, text: delta.thinking || "" };
        } else if (delta.type === "input_json_delta" && block.type === "tool-call") {
          const argumentsDelta = delta.partial_json || "";
          block.arguments += argumentsDelta;
          yield { type: "tool-call-delta", index: block.index, id: block.id, argumentsDelta };
        }
        continue;
      }
      if (type === "content_block_stop") {
        const block = blocks.get(data.index);
        if (!block) continue;
        blocks.delete(data.index);
        if (block.type === "text") yield { type: "block-end", index: block.index, block: { type: "text", text: block.text } };
        else if (block.type === "reasoning") yield { type: "block-end", index: block.index, block: { type: "reasoning", text: block.text } };
        else yield { type: "block-end", index: block.index, block: { type: "tool-call", id: block.id, name: block.name, arguments: block.arguments || "{}" } };
        continue;
      }
      if (type === "message_delta") {
        if (data.delta?.stop_reason) stopReason = data.delta.stop_reason;
        rawUsage = { ...rawUsage, ...data.usage || {} };
        continue;
      }
      if (type === "message_stop") break;
    }
    for (const block of blocks.values()) {
      if (block.type === "text") yield { type: "block-end", index: block.index, block: { type: "text", text: block.text } };
      else if (block.type === "reasoning") yield { type: "block-end", index: block.index, block: { type: "reasoning", text: block.text } };
      else yield { type: "block-end", index: block.index, block: { type: "tool-call", id: block.id, name: block.name, arguments: block.arguments || "{}" } };
    }
    yield { type: "usage", usage: mapAnthropicUsage(rawUsage) || { inputTokens: 0, outputTokens: 0 } };
    if (streamError) {
      yield { type: "finish", reason: failureOf(streamError.message, streamError.code || "SERVER") };
      return;
    }
    if (stopReason === null) throw new LlmError("RouterPlus Messages stream ended before message_stop", "STREAM_CLOSED");
    yield { type: "finish", reason: anthropicFinish(stopReason), ...requestId ? { requestId } : {} };
  }
  async *streamResponses(options, apiKey, controls) {
    if (Array.isArray(options.stop) && options.stop.length > 0) {
      throw new LlmError("The Responses protocol does not support stop sequences", "UNSUPPORTED_OPTION");
    }
    const model = await this.catalog.get(options.model).catch(() => void 0);
    const maxTokens = requestMaxTokens(options, model) ?? FALLBACK_MAX_TOKENS;
    const body = {
      model: options.model,
      input: toResponsesInput(options, this.readImage),
      stream: true,
      max_output_tokens: maxTokens,
      ...systemPromptOf(options) ? { instructions: systemPromptOf(options) } : {},
      ...options.temperature !== void 0 ? { temperature: options.temperature } : {},
      ...wireReasoning(options.reasoningEffort, "responses") || {},
      ...controls ? { provider: controls } : {}
    };
    if (Array.isArray(options.tools) && options.tools.length > 0) {
      body.tools = options.tools.map((tool) => ({
        type: "function",
        name: tool.name,
        description: tool.description || "",
        parameters: tool.parameters || { type: "object", properties: {} }
      }));
    }
    const response = await this.request("/v1/responses", body, apiKey, options.signal);
    const requestId = response.headers.get("x-request-id") || void 0;
    const blocks = /* @__PURE__ */ new Map();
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
      yield { type: "block-start", index: block.index, blockType: block.type };
      if (block.type === "text" && block.text) yield { type: "text-delta", index: block.index, text: block.text };
      if (block.type === "reasoning" && block.text) yield { type: "reasoning-delta", index: block.index, text: block.text };
      if (block.type === "tool-call") yield { type: "tool-call-delta", index: block.index, id: block.id, ...block.name ? { name: block.name } : {}, argumentsDelta: block.arguments || "" };
    };
    const closeBlock = function* (block) {
      if (block.closed) return;
      block.closed = true;
      if (block.type === "text") yield { type: "block-end", index: block.index, block: { type: "text", text: block.text || "" } };
      else if (block.type === "reasoning") yield { type: "block-end", index: block.index, block: { type: "reasoning", text: block.text || "" } };
      else yield { type: "block-end", index: block.index, block: { type: "tool-call", id: block.id, name: block.name, arguments: block.arguments || "{}" } };
    };
    for await (const event of readSse(response)) {
      const data = event.data;
      if (!data || typeof data !== "object") continue;
      const type = data.type || event.event;
      if (type === "response.output_item.added") {
        const item = data.item || {};
        const key = item.id || `item_${data.output_index ?? nextIndex}`;
        if (item.type === "message") {
          const block = ensureBlock(key, "text", { text: "" });
          yield* startBlock(block, data.output_index);
        } else if (item.type === "reasoning") {
          const block = ensureBlock(key, "reasoning", { text: "" });
          yield* startBlock(block, data.output_index);
        } else if (item.type === "function_call") {
          sawToolCall = true;
          const block = ensureBlock(key, "tool-call", { id: String(item.call_id || item.id || `call_${data.output_index}`), name: item.name || "", arguments: "" });
          yield* startBlock(block, data.output_index);
        }
        continue;
      }
      if (type === "response.output_text.delta") {
        const key = data.item_id || `item_${data.output_index ?? 0}`;
        const block = ensureBlock(key, "text", { text: "" });
        if (block.closed) continue;
        block.text += data.delta || "";
        yield { type: "text-delta", index: block.index, text: data.delta || "" };
        continue;
      }
      if (type === "response.reasoning_summary_text.delta" || type === "response.reasoning_text.delta") {
        const key = data.item_id || `item_${data.output_index ?? 0}`;
        const block = ensureBlock(key, "reasoning", { text: "" });
        if (block.closed) continue;
        block.text += data.delta || "";
        yield { type: "reasoning-delta", index: block.index, text: data.delta || "" };
        continue;
      }
      if (type === "response.function_call_arguments.delta") {
        const key = data.item_id || `item_${data.output_index ?? 0}`;
        let block = blocks.get(key);
        if (!block) {
          sawToolCall = true;
          block = ensureBlock(key, "tool-call", { id: String(data.call_id || `call_${data.output_index ?? 0}`), name: data.name || "", arguments: "" });
          yield* startBlock(block, data.output_index);
        }
        block.arguments += data.delta || "";
        yield { type: "tool-call-delta", index: block.index, id: block.id, argumentsDelta: data.delta || "" };
        continue;
      }
      if (type === "response.output_item.done") {
        const item = data.item || {};
        const key = item.id || `item_${data.output_index ?? 0}`;
        let block = blocks.get(key);
        if (!block && item.type === "function_call") {
          sawToolCall = true;
          block = ensureBlock(key, "tool-call", { id: String(item.call_id || item.id), name: item.name || "", arguments: "" });
          yield* startBlock(block, data.output_index);
        }
        if (block) {
          if (block.type === "tool-call" && typeof item.arguments === "string" && item.arguments.length >= block.arguments.length) {
            const extra = item.arguments.slice(block.arguments.length);
            if (extra) yield { type: "tool-call-delta", index: block.index, id: block.id, argumentsDelta: extra };
            block.arguments = item.arguments;
          }
          yield* closeBlock(block);
        }
        continue;
      }
      if (type === "response.completed" || type === "response.incomplete") {
        const payload = data.response || {};
        usage = mapResponsesUsage(payload.usage);
        const status = payload.status || (type === "response.incomplete" ? "incomplete" : "completed");
        if (status === "incomplete" && /max_output_tokens|max_tokens/i.test(payload.incomplete_details?.reason || "")) finishReason = { kind: "max-tokens" };
        else if (sawToolCall) finishReason = { kind: "tool-calls" };
        else finishReason = { kind: "stop" };
        continue;
      }
      if (type === "response.failed" || type === "error") {
        streamError = data.response?.error || data.error || { message: "RouterPlus Responses error" };
        continue;
      }
    }
    for (const block of blocks.values()) yield* closeBlock(block);
    if (usage) yield { type: "usage", usage };
    if (streamError) {
      yield { type: "finish", reason: failureOf(streamError.message, streamError.code || "SERVER") };
      return;
    }
    if (!finishReason) throw new LlmError("RouterPlus Responses stream ended before completion", "STREAM_CLOSED");
    if (blocks.size === 0) throw new LlmError("RouterPlus returned no content", "EMPTY_RESPONSE");
    yield { type: "finish", reason: finishReason, ...requestId ? { requestId } : {} };
  }
};
function createAdapter(options) {
  return new RouterPlusAdapter(options);
}

// plugin-src/host/catalog.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join as join2 } from "node:path";

// plugin-src/host/html.mjs
var NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
function decodeEntities(value) {
  return String(value).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, name2) => {
    if (name2[0] === "#") {
      const code = name2[1] === "x" || name2[1] === "X" ? parseInt(name2.slice(2), 16) : parseInt(name2.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED[name2] ?? match;
  });
}
function stripTags(value) {
  return decodeEntities(String(value).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
function textOf2(html, pattern) {
  const match = pattern.exec(html);
  return match ? stripTags(match[1]) : void 0;
}
function money(value) {
  if (value === null || value === void 0 || value === "") return null;
  const number = Number(String(value).replace(/[$,\s]/g, ""));
  return Number.isFinite(number) ? number : null;
}
function integer(value) {
  if (value === null || value === void 0 || value === "") return null;
  const text = String(value).replace(/,/g, "").trim();
  const match = /^(-?\d+(?:\.\d+)?)\s*([KMB])?$/i.exec(text);
  if (!match) return null;
  const base = Number(match[1]);
  const suffix = match[2]?.toUpperCase();
  const scale = suffix === "K" ? 1e3 : suffix === "M" ? 1e6 : suffix === "B" ? 1e9 : 1;
  return Number.isFinite(base) ? Math.round(base * scale) : null;
}
function percent(value) {
  if (value === null || value === void 0) return null;
  const match = /(-?\d+(?:\.\d+)?)\s*%/.exec(String(value));
  return match ? Number(match[1]) : null;
}
function ms(value) {
  if (value === null || value === void 0) return null;
  const match = /(-?[\d,]+(?:\.\d+)?)\s*ms\b/i.exec(String(value));
  if (match) return Number(match[1].replace(/,/g, ""));
  const sec = /(-?[\d,]+(?:\.\d+)?)\s*s\b/i.exec(String(value));
  return sec ? Math.round(Number(sec[1].replace(/,/g, "")) * 1e3) : null;
}

// plugin-src/host/catalog.mjs
var CATALOG_TTL_MS = 6 * 60 * 60 * 1e3;
var STATS_TTL_MS = 24 * 60 * 60 * 1e3;
function normName(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}
function num(value) {
  return value === null || value === void 0 ? null : money(value);
}
function normalizeModel(raw) {
  const pricing = raw.pricing_usd_per_million || {};
  const providers = Array.isArray(raw.providers) ? raw.providers.map((provider) => {
    const price = provider.pricing_usd_per_million || {};
    return {
      id: provider.id,
      name: provider.name || provider.id,
      dialect: provider.dialect || "openai",
      retention: provider.prompt_logging === "retained" ? "retained" : "none",
      prompt: num(price.prompt),
      cached: num(price.cached_prompt),
      cacheWrite: num(price.cache_write),
      completion: num(price.completion)
    };
  }) : [];
  return {
    id: raw.id,
    name: raw.display_name || raw.id,
    lab: typeof raw.lab === "string" ? raw.lab : raw.lab?.name || "",
    released: raw.released || null,
    weights: raw.weights || null,
    inputModalities: raw.input_modalities || ["text"],
    reasoning: reasoningInfo(raw.id) || null,
    outputModalities: raw.output_modalities || ["text"],
    contextLength: raw.context_length || null,
    maxOutputTokens: raw.max_output_tokens || null,
    prompt: num(pricing.prompt),
    cached: num(pricing.cached_prompt),
    completion: num(pricing.completion),
    providers,
    zdr: Array.isArray(raw.served_by) ? raw.served_by.filter((item) => item.zdr).map((item) => item.id) : [],
    freeUntil: raw.free_until || null,
    discountPercent: raw.discount_percent ?? null
  };
}
function isChatModel(model) {
  return model.outputModalities.includes("text");
}
function parseModelPage(html) {
  const stats = [];
  const blocks = String(html).split('<details class="pr"').slice(1);
  for (const rawBlock of blocks) {
    const block = rawBlock.split("</details>")[0];
    const name2 = stripTags(/<span class="nm">([\s\S]*?)<\/span>/.exec(block)?.[1] || "");
    if (!name2) continue;
    const summary = /<summary>([\s\S]*?)<\/summary>/.exec(block)?.[1] || block;
    const values = [...summary.matchAll(/<span class="nv[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => stripTags(match[1]));
    const titles = [...summary.matchAll(/<span class="nv[^"]*"[^>]*title="([^"]*)"/g)].map((match) => decodeEntities(match[1]));
    const detail = {};
    for (const match of block.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) {
      detail[stripTags(match[1])] = stripTags(match[2]);
    }
    stats.push({
      name: name2,
      prompt: num(titles[0] ?? values[0]),
      cached: num(titles[1] ?? values[1]),
      completion: num(titles[2] ?? values[2]),
      ttfbMs: ms(values[3]),
      uptime: percent(values[4]),
      context: detail.Context || null,
      maxOutput: detail["Max output"] || null,
      retention: /zero|none/i.test(detail["Data retention"] || "") ? "none" : detail["Data retention"] ? "retained" : null,
      zdr: /zero/i.test(detail["Data retention"] || "")
    });
  }
  return stats;
}
function readJsonCache(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return void 0;
  }
}
function writeJsonCache(file, value) {
  try {
    mkdirSync(join2(file, ".."), { recursive: true, mode: 448 });
    writeFileSync(file, JSON.stringify(value), { encoding: "utf8", mode: 384 });
  } catch {
  }
}
function createCatalog({ dataDir, fetchImpl = fetch, appBase = APP_BASE, apiBase = API_BASE, now = () => Date.now(), getApiKey }) {
  const cacheDir = join2(dataDir, "cache");
  const catalogFile = join2(cacheDir, "catalog.json");
  const authFile = join2(cacheDir, "auth-models.json");
  let catalog;
  let authCache;
  let loading;
  let forceNext = false;
  const detailCache = /* @__PURE__ */ new Map();
  async function loadAuthModels({ force = false } = {}) {
    if (!force) {
      if (authCache) return authCache;
      const cached = readJsonCache(authFile);
      if (cached && now() - cached.fetchedAt < CATALOG_TTL_MS && cached.models) {
        authCache = cached;
        return authCache;
      }
    }
    const key = await getApiKey?.().catch(() => void 0);
    if (!key) return authCache || readJsonCache(authFile);
    try {
      const response = await fetchImpl(`${apiBase}/v1/models`, {
        headers: { authorization: `Bearer ${key}`, accept: "application/json" },
        signal: AbortSignal.timeout(3e4)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const models = {};
      for (const row of payload.data || []) {
        models[row.id] = {
          inputModalities: row.architecture?.input_modalities || null,
          outputModalities: row.architecture?.output_modalities || null,
          ownedBy: row.owned_by || null
        };
      }
      authCache = { fetchedAt: now(), models };
      writeJsonCache(authFile, authCache);
      return authCache;
    } catch {
      return authCache || readJsonCache(authFile);
    }
  }
  function merged(loaded, auth) {
    return loaded.models.map((model) => {
      const base = { ...model, reasoning: reasoningInfo(model.id) || null };
      if (!auth?.models) return base;
      const info = auth.models[model.id];
      if (!info) return { ...base, available: false };
      return {
        ...base,
        inputModalities: info.inputModalities?.length ? info.inputModalities : model.inputModalities,
        outputModalities: info.outputModalities?.length ? info.outputModalities : model.outputModalities,
        available: true
      };
    });
  }
  async function load({ force = false } = {}) {
    if (forceNext) {
      force = true;
      forceNext = false;
    }
    if (!force) {
      if (catalog) {
        const auth = await loadAuthModels();
        return { ...catalog, models: merged(catalog, auth) };
      }
      const cached = readJsonCache(catalogFile);
      if (cached && now() - cached.fetchedAt < CATALOG_TTL_MS && Array.isArray(cached.models)) {
        catalog = { fetchedAt: cached.fetchedAt, gateway: cached.gateway, models: cached.models };
        const auth = await loadAuthModels();
        return { ...catalog, models: merged(catalog, auth) };
      }
    }
    if (loading && !force) return loading;
    loading = (async () => {
      const [raw, auth] = await Promise.all([fetchPublicCatalog(fetchImpl), loadAuthModels({ force })]);
      const models = (raw.models || []).map(normalizeModel);
      catalog = { fetchedAt: now(), gateway: raw.gateway || null, models };
      writeJsonCache(catalogFile, catalog);
      return { ...catalog, models: merged(catalog, auth) };
    })();
    try {
      return await loading;
    } finally {
      loading = void 0;
    }
  }
  async function list() {
    const loaded = await load();
    return loaded.models.filter(isChatModel);
  }
  async function get(modelId) {
    const loaded = await load();
    return loaded.models.find((model) => model.id === modelId);
  }
  async function stats(modelId, { force = false } = {}) {
    const file = join2(cacheDir, `stats-${modelId.replace(/[^a-zA-Z0-9._-]/g, "_")}.json`);
    if (!force) {
      const memory = detailCache.get(modelId);
      if (memory && now() - memory.fetchedAt < STATS_TTL_MS) return memory.stats;
      const cached = readJsonCache(file);
      if (cached && now() - cached.fetchedAt < STATS_TTL_MS && Array.isArray(cached.stats)) {
        detailCache.set(modelId, cached);
        return cached.stats;
      }
    }
    const response = await fetchImpl(`${appBase}/models/${encodeURIComponent(modelId)}`, {
      headers: { accept: "text/html" },
      signal: AbortSignal.timeout(2e4)
    });
    if (!response.ok) throw new Error(`Model page returned HTTP ${response.status}`);
    const parsed = parseModelPage(await response.text());
    const entry = { fetchedAt: now(), stats: parsed };
    detailCache.set(modelId, entry);
    writeJsonCache(file, entry);
    return parsed;
  }
  async function detail(modelId, { force = false } = {}) {
    const model = await get(modelId);
    if (!model) return void 0;
    let pageStats = [];
    let statsError = null;
    try {
      pageStats = await stats(modelId, { force });
    } catch (error) {
      statsError = error.message;
    }
    const byName = new Map(pageStats.map((stat) => [normName(stat.name), stat]));
    const providers = model.providers.map((provider) => {
      const stat = byName.get(normName(provider.name));
      return {
        ...provider,
        ttfbMs: stat?.ttfbMs ?? null,
        uptime: stat?.uptime ?? null,
        pageContext: stat?.context ?? null,
        pageMaxOutput: stat?.maxOutput ?? null,
        zdr: stat ? stat.zdr : null
      };
    });
    return { ...model, providers, statsFetchedAt: statsError ? null : now(), statsError };
  }
  function clear() {
    catalog = void 0;
    authCache = void 0;
    detailCache.clear();
    forceNext = true;
  }
  return { load, list, get, detail, stats, clear, parseModelPage };
}

// plugin-src/host/console.mjs
import { createHash } from "node:crypto";
var CACHE_TTL_MS = 30 * 1e3;
var SigninRequiredError = class extends Error {
  constructor() {
    super("Sign in to RouterPlus to view this page");
    this.name = "SigninRequiredError";
    this.code = "signin_required";
  }
};
function parseFigures(html) {
  const start = html.indexOf('class="figs"');
  if (start === -1) return [];
  const end = html.indexOf('class="ov-panels"', start);
  const section = html.slice(start, end === -1 ? start + 8e3 : end);
  const figures = [];
  const parts = section.split('<div class="fig">').slice(1);
  for (const part of parts) {
    const key = stripTags(/<div class="k">([\s\S]*?)<\/div>/.exec(part)?.[1] || "");
    const valueRaw = /<div class="v">([\s\S]*?)<\/div>/.exec(part)?.[1] || "";
    const full = /data-full="([^"]*)"/.exec(valueRaw)?.[1];
    const value = full ? stripTags(full) : stripTags(valueRaw);
    const detail = stripTags(/<div class="s">([\s\S]*?)<\/div>/.exec(part)?.[1] || "");
    const kind = value.startsWith("$") ? "usd" : /ms$/.test(value) ? "ms" : "text";
    if (key) figures.push({ key, value, detail, kind, number: kind === "usd" ? money(value) : kind === "ms" ? ms(value) : null });
  }
  return figures;
}
function parseRows(html, containerClass) {
  const marker = `<div class="rq ${containerClass}`;
  const start = html.indexOf(marker);
  if (start === -1) return [];
  let end = html.length;
  for (const stop of ['<div id="logFoot"', '<div data-replay="block">', "</main>", '<aside class="drawer"']) {
    const index = html.indexOf(stop, start);
    if (index !== -1 && index < end) end = index;
  }
  const section = html.slice(start, end);
  const rows = [];
  for (const part of section.split('<div class="tr row"').slice(1)) {
    const id = /id="r-([0-9a-f-]{36})"/.exec(part)?.[1] || /req=([0-9a-f-]{36})/.exec(part)?.[1];
    const time = stripTags(/<span class="t"[^>]*>([\s\S]*?)<\/a>/.exec(part)?.[1] || /<span class="t"[^>]*>([\s\S]*?)<\/span>/.exec(part)?.[1] || "");
    const model = stripTags(/<span class="m"[^>]*>([\s\S]*?)<\/span>/.exec(part)?.[1] || "");
    const provider = stripTags(/<span class="pn">([\s\S]*?)<\/span>/.exec(part)?.[1] || "");
    const outcomeRaw = /<span class="pill[^"]*">([\s\S]*?)<\/span>\s*<\/span>/.exec(part)?.[1] || /<span class="pill[^"]*">([\s\S]*?)<\/span>/.exec(part)?.[1] || "";
    const outcome = stripTags(outcomeRaw.replace(/<span class="d"><\/span>/, ""));
    const numeric = [...part.matchAll(/<span class="n"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => stripTags(match[1]));
    const tokenText = numeric[0] || "";
    const tokenMatch = /([\d.,]+[KMB]?)\s*\/\s*([\d.,]+[KMB]?)/i.exec(tokenText);
    const fullCost = /data-full="\$([\d.]+)"/.exec(part)?.[1];
    const costText = numeric[2] || "";
    const cost = fullCost !== void 0 ? money(fullCost) : /pending|–/i.test(costText) ? null : money(costText);
    if (!id && !model) continue;
    rows.push({
      id: id || null,
      time,
      model,
      provider,
      outcome: outcome || (numeric[2] ? "completed" : "in flight"),
      inputTokens: tokenMatch ? integer(tokenMatch[1]) : null,
      outputTokens: tokenMatch ? integer(tokenMatch[2]) : null,
      ttfbMs: ms(numeric[1] || ""),
      cost,
      paidByPass: /PASS|Paid by your RouterPlus Pass/i.test(part)
    });
  }
  return rows;
}
function parseLogDetail(html) {
  const start = html.indexOf('id="reqDrawer"');
  if (start === -1) return null;
  const section = html.slice(start);
  const id = stripTags(/<span class="dr-id"[^>]*>([\s\S]*?)<\/span>/.exec(section)?.[1] || "");
  const fields = {};
  for (const match of section.matchAll(/<dt>([\s\S]*?)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g)) {
    fields[stripTags(match[1])] = stripTags(match[2]);
  }
  const attempts = [...section.matchAll(/<li class="att">([\s\S]*?)<\/li>/g)].map((match) => {
    const title = stripTags(/<div class="at">([\s\S]*?)<\/div>/.exec(match[1])?.[1] || "");
    const detail = stripTags(/<div class="ad">([\s\S]*?)<\/div>/.exec(match[1])?.[1] || "");
    return { title, detail };
  });
  const costLines = [...section.matchAll(/<div class="cl[^"]*">([\s\S]*?)<\/div>/g)].map((match) => {
    const spans = [...match[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((span) => stripTags(span[1]));
    return { label: spans[0] || "", value: spans[1] || "" };
  });
  return {
    id,
    model: fields.Model || null,
    surface: fields.Surface || null,
    key: fields.Key || null,
    provider: fields.Provider || null,
    tokens: fields.Tokens || null,
    ttfbMs: ms(fields.TTFB || ""),
    attempts,
    costLines,
    note: stripTags(/<p class="dr-note">([\s\S]*?)<\/p>/.exec(section)?.[1] || "")
  };
}
function parseLogsPage(html) {
  const counts = {};
  for (const match of html.matchAll(/<a class="lpill[^"]*"[^>]*>([\s\S]*?)<span class="ct">([\s\S]*?)<\/span><\/a>/g)) {
    counts[stripTags(match[1]).toLowerCase()] = integer(match[2]);
  }
  const footer = stripTags(/<div class="lfoot">([\s\S]*?)<\/div>/.exec(html)?.[1] || "");
  const rangeMatch = /([\d,]+)\s*[–-]\s*([\d,]+)\s+of\s+([\d,]+)\s+requests/i.exec(footer);
  const nextPage = /href="\/console\/logs\?page=(\d+)"/.exec(html)?.[1];
  return {
    counts,
    total: rangeMatch ? integer(rangeMatch[3]) : null,
    from: rangeMatch ? integer(rangeMatch[1]) : null,
    to: rangeMatch ? integer(rangeMatch[2]) : null,
    hasNext: Boolean(nextPage),
    nextPage: nextPage ? Number(nextPage) : null,
    rows: parseRows(html, "logs"),
    detail: parseLogDetail(html)
  };
}
function parseUsagePage(html) {
  const figures = parseFigures(html);
  const group = /aria-label="Usage by ([^"]+)"/.exec(html)?.[1] || null;
  const rows = [];
  const tableStart = html.indexOf('class="tbox ug-box"');
  if (tableStart !== -1) {
    const section = html.slice(tableStart, html.indexOf("</main>", tableStart) === -1 ? void 0 : html.indexOf("</main>", tableStart));
    for (const part of section.split('<div class="tr"').slice(1)) {
      const name2 = stripTags(/<span class="t2">([\s\S]*?)<\/span>/.exec(part)?.[1] || /<span class="nm"[^>]*>([\s\S]*?)<\/span>/.exec(part)?.[1] || "");
      if (!name2) continue;
      const numeric = [...part.matchAll(/<span class="n(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => stripTags(match[1]));
      const full = /data-full="\$([\d.]+)"/.exec(part)?.[1];
      const pc = stripTags(/<span class="pc">([\s\S]*?)<\/span>/.exec(part)?.[1] || "");
      rows.push({
        name: name2,
        requests: integer(numeric[0] || ""),
        inputTokens: integer(numeric[1] || ""),
        outputTokens: integer(numeric[2] || ""),
        ttfbMs: ms(numeric[3] || ""),
        success: percent(numeric[4] || ""),
        spend: full !== void 0 ? money(full) : money(numeric[5] || ""),
        share: pc === "\u2014" ? null : percent(pc)
      });
    }
  }
  const active = [...html.matchAll(/<a class="[^"]*\bon\b[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => ({ href: decodeEntities(match[1]), label: stripTags(match[2]) }));
  return {
    figures,
    group,
    rows,
    controls: active,
    notes: [...html.matchAll(/<p class="ug-note">([\s\S]*?)<\/p>/g)].map((match) => stripTags(match[1]))
  };
}
function parseOverviewPage(html) {
  const figures = parseFigures(html);
  const bars = [...html.matchAll(/<div class="bar" data-t="([^"]*)"/g)].map((match) => {
    const text = decodeEntities(match[1]);
    const [label, value] = text.split("\xB7").map((part) => part.trim());
    return { label, value: money(value) };
  });
  const where = [];
  const whereStart = html.indexOf('class="wlist"');
  if (whereStart !== -1) {
    const section = html.slice(whereStart, html.indexOf("</ul>", whereStart));
    for (const match of section.matchAll(/<li class="wrow">([\s\S]*?)<\/li>/g)) {
      const name2 = stripTags(/<span class="nm"[^>]*>([\s\S]*?)<\/span>/.exec(match[1])?.[1] || "");
      const full = /data-full="\$([\d.]+)"/.exec(match[1])?.[1];
      const share = stripTags(/<span class="sh">([\s\S]*?)<\/span>/.exec(match[1])?.[1] || "");
      if (name2) where.push({ name: name2, spend: full !== void 0 ? money(full) : null, share: share === "\u2014" ? null : percent(share) });
    }
  }
  return {
    eyebrow: stripTags(/<div class="eyebrow">([\s\S]*?)<\/div>/.exec(html)?.[1] || ""),
    figures,
    spendBars: bars,
    where,
    whereFoot: stripTags(/<div class="wfoot">([\s\S]*?)<\/div>/.exec(html)?.[1] || ""),
    recent: parseRows(html, "recent")
  };
}
function parsePassPage(html) {
  const usedMatch = /<div class="ps-used">\$([\d.]+)\s*<small>of \$([\d.]+) used<\/small><\/div>/.exec(html);
  const bar = /<div class="ps-bar"[^>]*aria-label="(\d+)% used"/.exec(html);
  const renews = stripTags(/<div class="ps-facts">([\s\S]*?)<\/div>/.exec(html)?.[1] || "");
  const payment = stripTags(/<div class="ps-card ps-row ps-payment">[\s\S]*?<p>([\s\S]*?)<\/p>/.exec(html)?.[1] || "");
  const payg = stripTags(/<div class="ps-row ps-credit">([\s\S]*?)<\/div>/.exec(html)?.[1] || "");
  const tiers = [...html.matchAll(/<div class="ps-tier( on)?">([\s\S]*?)<\/div><\/div>/g)].map((match) => ({
    active: Boolean(match[1]),
    name: stripTags(/<b>([\s\S]*?)<\/b>/.exec(match[2])?.[1] || ""),
    usage: stripTags(/<b>[\s\S]*?<\/b><span>([\s\S]*?)<\/span>/.exec(match[2])?.[1] || ""),
    price: stripTags(/<span class="ps-tier-price">([\s\S]*?)<\/span>/.exec(match[2])?.[1] || ""),
    status: stripTags(/<span class="ps-tier-end">([\s\S]*?)<\/span>/.exec(match[2])?.[1] || "")
  }));
  const balanceBlock = /<a class="cx-bal"[^>]*>([\s\S]*?)<\/a>/.exec(html)?.[1] || "";
  const balanceValue = /data-full="\$([\d.]+)"/.exec(balanceBlock)?.[1];
  const balanceDetail = /<div class="s">([\s\S]*?)<\/div>/.exec(balanceBlock)?.[1];
  return {
    hasPass: Boolean(usedMatch),
    planName: textOf2(html, /<h2>([\s\S]*?)<\/h2>\s*<div class="ps-used">/) || (usedMatch ? "RouterPlus Pass" : null),
    usedUsd: usedMatch ? money(usedMatch[1]) : null,
    allowanceUsd: usedMatch ? money(usedMatch[2]) : null,
    usedPercent: bar ? Number(bar[1]) : null,
    renews: renews || null,
    paymentMethod: payment || null,
    payAsYouGo: payg || null,
    tiers,
    balanceUsd: balanceValue !== void 0 ? money(balanceValue) : null,
    balanceDetail: balanceDetail ? stripTags(balanceDetail) : null
  };
}
function createConsoleClient({ fetchImpl = fetch, appBase = APP_BASE, now = () => Date.now() } = {}) {
  const cache = /* @__PURE__ */ new Map();
  function keyFor(cookie, path) {
    return `${createHash("sha256").update(cookie).digest("hex").slice(0, 16)}:${path}`;
  }
  async function rawFetch(cookie, path, accept) {
    if (!cookie) throw new SigninRequiredError();
    const response = await fetchImpl(`${appBase}${path}`, {
      headers: {
        cookie,
        accept,
        "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
      },
      redirect: "manual",
      signal: AbortSignal.timeout(25e3)
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location") || "";
      if (/login|signin|sign-in/i.test(location)) throw new SigninRequiredError();
    }
    if (response.status === 401 || response.status === 403) throw new SigninRequiredError();
    if (!response.ok) throw await readError(response);
    return response;
  }
  async function me(cookie) {
    if (!cookie) return null;
    const response = await rawFetch(cookie, "/api/me", "application/json");
    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }
    if (!data || typeof data.email !== "string" || !data.email) return null;
    return { email: data.email, balanceUsd: money(data.balance_usd), passOffer: data.pass_offer === true };
  }
  async function page(cookie, path, { force = false } = {}) {
    const key = keyFor(cookie, path);
    const hit = cache.get(key);
    if (!force && hit && now() - hit.at < CACHE_TTL_MS) return hit.html;
    const response = await rawFetch(cookie, path, "text/html");
    const html = await response.text();
    if (!/data-auth="in"/.test(html) && /data-auth="out"/.test(html)) throw new SigninRequiredError();
    cache.set(key, { at: now(), html });
    return html;
  }
  async function overview(cookie, options) {
    return parseOverviewPage(await page(cookie, "/console", options));
  }
  async function usage(cookie, { group = "model", range = "mtd", force = false } = {}) {
    const allowedGroup = ["model", "provider", "key"].includes(group) ? group : "model";
    const allowedRange = ["24h", "7d", "mtd"].includes(range) ? range : "mtd";
    return parseUsagePage(await page(cookie, `/console/usage?group=${allowedGroup}&range=${allowedRange}`, { force }));
  }
  async function logs(cookie, { outcome, page: pageNumber, q, req, force = false } = {}) {
    const params = new URLSearchParams();
    if (["completed", "failed-over", "errors"].includes(outcome)) params.set("outcome", outcome);
    if (Number.isInteger(pageNumber) && pageNumber > 1) params.set("page", String(pageNumber));
    if (typeof q === "string" && q.trim()) params.set("q", q.trim().slice(0, 80));
    if (typeof req === "string" && /^[0-9a-f-]{36}$/i.test(req.trim())) params.set("req", req.trim());
    const query = params.toString();
    return parseLogsPage(await page(cookie, `/console/logs${query ? `?${query}` : ""}`, { force }));
  }
  async function pass(cookie, options) {
    return parsePassPage(await page(cookie, "/console/pass", options));
  }
  function clearCache() {
    cache.clear();
  }
  return { me, overview, usage, logs, pass, page, clearCache };
}

// plugin-src/host/credentials.mjs
import { credentialRef } from "@deepseek-ai/dsh-credentials";
import { launchEnvironmentOf } from "@deepseek-ai/dsh-launch-environment";
function createCredentialAccess(ctx) {
  const service = () => ctx.get?.("credentials");
  async function resolveRef(name2) {
    const credentials = service();
    if (credentials) return (await credentials.resolve(credentialRef(name2)))?.value;
    return launchEnvironmentOf(ctx).get(name2)?.value;
  }
  async function setRef(name2, value) {
    const credentials = service();
    if (!credentials) throw new Error("Credential service is not available");
    await credentials.set(credentialRef(name2), value);
  }
  async function unsetRef(name2) {
    const credentials = service();
    if (credentials) await credentials.unset(credentialRef(name2));
  }
  async function describeRef(name2) {
    const credentials = service();
    if (credentials) return credentials.describe(credentialRef(name2));
    return { configured: Boolean(launchEnvironmentOf(ctx).get(name2)?.value), writable: false };
  }
  return {
    async apiKey() {
      const value = await resolveRef(API_KEY_REF);
      return typeof value === "string" && value.trim() ? value.trim() : void 0;
    },
    async setApiKey(value) {
      await setRef(API_KEY_REF, value);
    },
    async unsetApiKey() {
      await unsetRef(API_KEY_REF);
    },
    describeApiKey() {
      return describeRef(API_KEY_REF);
    },
    async session() {
      const raw = await resolveRef(SESSION_REF);
      if (typeof raw !== "string" || !raw) return void 0;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.cookie === "string" && parsed.cookie) return parsed;
      } catch {
      }
      return { cookie: raw, email: null, importedAt: null };
    },
    async setSession(session) {
      await setRef(SESSION_REF, JSON.stringify(session));
    },
    async unsetSession() {
      await unsetRef(SESSION_REF);
    },
    describeSession() {
      return describeRef(SESSION_REF);
    }
  };
}

// plugin-src/host/http.mjs
import { spawn } from "node:child_process";

// plugin-src/host/browser-session.mjs
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { homedir as homedir2, tmpdir } from "node:os";
import { join as join3 } from "node:path";
import { DatabaseSync } from "node:sqlite";
var WANTED = [
  "tm_s",
  "__session",
  "__session__x4jk044",
  "__Host-rp_clerk_client",
  "__Host-rp_login_browser",
  "__client_uat",
  "__client_uat__x4jk044",
  "tm_in"
];
function listDirs(base) {
  try {
    return readdirSync(base, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => join3(base, entry.name));
  } catch {
    return [];
  }
}
function existing(path) {
  try {
    return existsSync(path) && statSync(path).isFile();
  } catch {
    return false;
  }
}
function copyDb(source) {
  const dir = mkdtempSync(join3(tmpdir(), "dsh-routerplus-cookies-"));
  const target = join3(dir, "cookies.sqlite");
  copyFileSync(source, target);
  for (const suffix of ["-wal", "-shm"]) {
    if (existing(`${source}${suffix}`)) copyFileSync(`${source}${suffix}`, `${target}${suffix}`);
  }
  return { dir, target };
}
function firefoxProfiles(home) {
  const roots = [
    join3(home, ".zen"),
    join3(home, ".config", "zen"),
    join3(home, ".mozilla", "firefox"),
    join3(home, ".var", "app", "app.zen_browser.zen", ".zen"),
    join3(home, "snap", "firefox", "common", ".mozilla", "firefox")
  ];
  const out = [];
  for (const root of roots) {
    for (const dir of listDirs(root)) {
      const db = join3(dir, "cookies.sqlite");
      if (existing(db)) out.push(db);
    }
  }
  return out;
}
function chromiumProfiles(home) {
  const roots = [
    join3(home, ".config", "google-chrome"),
    join3(home, ".config", "chromium"),
    join3(home, ".config", "BraveSoftware", "Brave-Browser"),
    join3(home, ".var", "app", "com.google.Chrome", "config", "google-chrome"),
    join3(home, ".var", "app", "org.chromium.Chromium", "config", "chromium")
  ];
  const out = [];
  for (const root of roots) {
    for (const dir of listDirs(root)) {
      const db = join3(dir, "Cookies");
      if (existing(db)) out.push(db);
    }
  }
  return out;
}
function readFirefox(dbPath) {
  const { dir, target } = copyDb(dbPath);
  let db;
  try {
    db = new DatabaseSync(target, { readOnly: true });
    const rows = db.prepare("SELECT name, value, host, expiry, lastAccessed FROM moz_cookies WHERE host LIKE ? ORDER BY lastAccessed DESC").all("%routerplus.com");
    return rows;
  } catch {
    return [];
  } finally {
    try {
      db?.close();
    } catch {
    }
    rmSync(dir, { recursive: true, force: true });
  }
}
function readChromium(dbPath) {
  const { dir, target } = copyDb(dbPath);
  let db;
  try {
    db = new DatabaseSync(target, { readOnly: true });
    const rows = db.prepare("SELECT name, value, host_key AS host, expires_utc AS expiry, last_access_utc AS lastAccessed FROM cookies WHERE host_key LIKE ? ORDER BY last_access_utc DESC").all("%routerplus.com");
    return rows.filter((row) => typeof row.value === "string" && !row.value.startsWith("v10") && !row.value.startsWith("v11"));
  } catch {
    return [];
  } finally {
    try {
      db?.close();
    } catch {
    }
    rmSync(dir, { recursive: true, force: true });
  }
}
function cookieHeaderFromRows(rows) {
  const byName = /* @__PURE__ */ new Map();
  for (const row of rows) {
    if (!WANTED.includes(row.name) || !row.value) continue;
    const current = byName.get(row.name);
    if (!current || (row.lastAccessed ?? 0) > (current.lastAccessed ?? 0)) byName.set(row.name, row);
  }
  if (!byName.has("tm_s")) return null;
  const order = ["tm_s", "__session", "__session__x4jk044", "__Host-rp_clerk_client", "__Host-rp_login_browser", "__client_uat", "__client_uat__x4jk044", "tm_in"];
  const parts = [];
  for (const name2 of order) {
    const row = byName.get(name2);
    if (row) parts.push(`${name2}=${row.value}`);
  }
  return parts.join("; ");
}
function normalizePastedCookie(raw) {
  let value = String(raw || "").trim();
  if (!value) return null;
  value = value.replace(/^cookie:\s*/i, "").replace(/[\r\n]+/g, "; ").trim();
  if (!value.includes("=")) {
    return `tm_s=${value}`;
  }
  const names = value.split(";").map((part) => part.trim().split("=")[0].trim()).filter(Boolean);
  if (!names.includes("tm_s") && names.length === 1) return `tm_s=${value.split("=").slice(1).join("=")}`;
  return value;
}
function findBrowserSession({ home = homedir2(), readFirefoxImpl = readFirefox, readChromiumImpl = readChromium } = {}) {
  const candidates = [];
  for (const dbPath of firefoxProfiles(home)) {
    const rows = readFirefoxImpl(dbPath);
    const cookie = cookieHeaderFromRows(rows);
    if (cookie) {
      const latest = Math.max(...rows.map((row) => row.lastAccessed ?? 0));
      candidates.push({ cookie, source: "firefox", profile: dbPath, latest });
    }
  }
  for (const dbPath of chromiumProfiles(home)) {
    const rows = readChromiumImpl(dbPath);
    const cookie = cookieHeaderFromRows(rows);
    if (cookie) {
      const latest = Math.max(...rows.map((row) => row.lastAccessed ?? 0));
      candidates.push({ cookie, source: "chromium", profile: dbPath, latest });
    }
  }
  candidates.sort((a, b) => b.latest - a.latest);
  if (candidates.length === 0) return null;
  const best = candidates[0];
  return { cookie: best.cookie, source: best.source, profile: best.profile };
}

// plugin-src/host/http.mjs
var V1_PREFIX = "/api/routerplus/v1";
var VERSION = "0.1.0";
var MAX_BODY_BYTES = 256 * 1024;
var HttpError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function sendJson(res, status, value) {
  if (res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(Buffer.byteLength(body)),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(body);
}
async function readJson(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += buffer.length;
    if (length > MAX_BODY_BYTES) throw new HttpError(413, "payload_too_large", "Request body is too large");
    chunks.push(buffer);
  }
  if (length === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks, length).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("not an object");
    return value;
  } catch {
    throw new HttpError(400, "invalid_json", "Request body must be a JSON object");
  }
}
function openExternal(url) {
  const command = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(command, args, { detached: true, stdio: "ignore" });
  child.unref();
}
function createHandler({ state, catalog, credentials, consoleClient, fetchImpl = fetch, logger = console, findBrowserSession: findSession = findBrowserSession }) {
  async function apiForCurrentKey() {
    const key = await credentials.apiKey();
    if (!key) throw new HttpError(409, "api_key_missing", "Add a RouterPlus API key first");
    return { key, client: createApiClient({ apiKey: key, fetchImpl }) };
  }
  async function sessionCookie() {
    const session = await credentials.session();
    if (!session?.cookie) throw new HttpError(401, "signin_required", "Sign in to RouterPlus to view this page");
    return session;
  }
  async function buildState() {
    const current = state.read();
    const [apiKeyInfo, session] = await Promise.all([
      credentials.describeApiKey().catch(() => ({ configured: false, writable: false })),
      credentials.session().catch(() => void 0)
    ]);
    return {
      version: VERSION,
      providerId: PROVIDER_ID,
      apiKey: {
        configured: Boolean(apiKeyInfo?.configured),
        writable: Boolean(apiKeyInfo?.writable),
        masked: apiKeyInfo?.masked || null,
        source: apiKeyInfo?.source || null
      },
      session: {
        signedIn: Boolean(session?.cookie),
        email: session?.email || null,
        importedAt: session?.importedAt || null
      },
      protocol: current.protocol,
      protocols: PROTOCOLS,
      enabledModels: current.enabledModels,
      providers: current.providers,
      updatedAt: current.updatedAt
    };
  }
  async function saveSession(cookie) {
    const me = await consoleClient.me(cookie).catch((error) => {
      if (error instanceof SigninRequiredError) return null;
      throw error;
    });
    if (!me) throw new HttpError(401, "session_invalid", "That browser session is not signed in to RouterPlus");
    await credentials.setSession({ cookie, email: me.email, importedAt: (/* @__PURE__ */ new Date()).toISOString() });
    consoleClient.clearCache();
    return me;
  }
  async function handle(req, res) {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const path = url.pathname.slice(V1_PREFIX.length) || "/";
    const method = req.method || "GET";
    const q = url.searchParams;
    if (path === "/state" && method === "GET") {
      sendJson(res, 200, await buildState());
      return;
    }
    if (path === "/apikey" && method === "PUT") {
      const body = await readJson(req);
      const key = typeof body.key === "string" ? body.key.trim() : "";
      if (!key || !/^[\x21-\x7e]+$/.test(key)) throw new HttpError(400, "invalid_key", "Enter a valid RouterPlus API key");
      try {
        await createApiClient({ apiKey: key, fetchImpl }).listModels();
      } catch (error) {
        throw new HttpError(400, "invalid_key", `RouterPlus rejected the key: ${error.message}`);
      }
      await credentials.setApiKey(key);
      sendJson(res, 200, await buildState());
      return;
    }
    if (path === "/apikey" && method === "DELETE") {
      await credentials.unsetApiKey();
      sendJson(res, 200, await buildState());
      return;
    }
    if (path === "/catalog" && method === "GET") {
      let models;
      try {
        models = await catalog.list();
      } catch (error) {
        throw new HttpError(502, "catalog_unavailable", `Could not load the RouterPlus model catalog: ${error.message}`);
      }
      const current = state.read();
      sendJson(res, 200, {
        fetchedAt: current.updatedAt,
        models: models.map((model) => ({
          ...model,
          enabled: current.enabledModels.includes(model.id),
          hasOverride: Boolean(current.providers[model.id]),
          override: current.providers[model.id] || null
        }))
      });
      return;
    }
    if (path === "/model" && method === "GET") {
      const modelId = q.get("model") || "";
      if (!modelId) throw new HttpError(400, "missing_model", "model is required");
      const detail = await catalog.detail(modelId, { force: q.get("force") === "1" }).catch((error) => {
        throw new HttpError(502, "model_unavailable", error.message);
      });
      if (!detail) throw new HttpError(404, "model_not_found", "Unknown model");
      const current = state.read();
      const override = normalizeOverride(current.providers[modelId]) || null;
      const controls = providerControls(current, modelId) || null;
      let route = null;
      let passOnly = false;
      const key = await credentials.apiKey().catch(() => void 0);
      if (key) {
        try {
          route = await createApiClient({ apiKey: key, fetchImpl }).route(modelId);
          passOnly = Array.isArray(route.candidates) && route.candidates.length > 0 && route.candidates.every((candidate) => candidate.provider === "routerplus");
        } catch {
        }
      }
      sendJson(res, 200, { model: detail, override, controls, enabled: current.enabledModels.includes(modelId), passOnly, route });
      return;
    }
    if (path === "/model/providers" && method === "PUT") {
      const body = await readJson(req);
      const modelId = typeof body.model === "string" ? body.model : "";
      if (!modelId) throw new HttpError(400, "missing_model", "model is required");
      const model = await catalog.get(modelId).catch(() => void 0);
      const valid = new Set((model?.providers || []).map((provider) => provider.id));
      const override = body.reset === true ? void 0 : normalizeOverride({
        enabled: body.enabled,
        order: body.order,
        failover: body.failover
      });
      if (override && valid.size > 0) {
        const unknown = override.order.filter((id) => !valid.has(id));
        if (unknown.length > 0) throw new HttpError(400, "unknown_provider", `Unknown provider for this model: ${unknown.join(", ")}`);
      }
      const next = await state.update((current) => {
        if (override) current.providers[modelId] = override;
        else delete current.providers[modelId];
        return current;
      });
      sendJson(res, 200, { state: await buildState(), override: normalizeOverride(next.providers[modelId]) || null });
      return;
    }
    if (path === "/settings" && method === "PUT") {
      const body = await readJson(req);
      let validIds;
      if (Array.isArray(body.enabledModels)) {
        const models = await catalog.list().catch(() => []);
        validIds = new Set(models.map((model) => model.id));
      }
      if (body.protocol !== void 0 && !PROTOCOLS.includes(body.protocol)) {
        throw new HttpError(400, "invalid_protocol", `protocol must be one of: ${PROTOCOLS.join(", ")}`);
      }
      await state.update((current) => {
        if (body.protocol !== void 0) current.protocol = body.protocol;
        if (Array.isArray(body.enabledModels)) {
          const next = body.enabledModels.filter((id) => typeof id === "string" && (validIds ? validIds.has(id) : true));
          current.enabledModels = [...new Set(next)];
        }
        return current;
      });
      sendJson(res, 200, await buildState());
      return;
    }
    if (path === "/usage" && method === "GET") {
      const { client } = await apiForCurrentKey();
      const [usage, key] = await Promise.all([client.usage(), client.key().catch(() => null)]);
      sendJson(res, 200, {
        balanceUsd: usage.balance_usd,
        creditedUsd: usage.credited_usd,
        spentUsd: usage.spent_usd,
        recentAttempts: (usage.recent_attempts || []).map((attempt) => ({
          requestId: attempt.request_id,
          deployment: attempt.deployment,
          model: attempt.model,
          outcome: attempt.outcome,
          inputTokens: attempt.input_tokens,
          outputTokens: attempt.output_tokens,
          costUsd: attempt.cost_usd,
          inferenceCostUsd: attempt.inference_cost_usd,
          billingSource: attempt.billing_source,
          at: attempt.at
        })),
        key: key?.data ? {
          label: key.data.label,
          usage: key.data.usage,
          limit: key.data.limit,
          limitRemaining: key.data.limit_remaining,
          expiresAt: key.data.expires_at,
          rateLimit: key.data.rate_limit
        } : null
      });
      return;
    }
    if (path === "/route" && method === "GET") {
      const modelId = q.get("model") || "";
      if (!modelId) throw new HttpError(400, "missing_model", "model is required");
      const { client } = await apiForCurrentKey();
      const controls = providerControls(state.read(), modelId);
      let route;
      try {
        route = await client.route(modelId, controls);
      } catch (error) {
        if (controls && error instanceof ApiError && error.status === 400 && /provider filter|routerplus/i.test(error.message)) {
          route = await client.route(modelId);
        } else {
          throw error;
        }
      }
      sendJson(res, 200, route);
      return;
    }
    if (path.startsWith("/console/")) {
      if (method !== "GET") throw new HttpError(405, "method_not_allowed", "Method not allowed");
      const session = await sessionCookie();
      try {
        if (path === "/console/overview") {
          sendJson(res, 200, { ...await consoleClient.overview(session.cookie), email: session.email });
          return;
        }
        if (path === "/console/usage") {
          sendJson(res, 200, { ...await consoleClient.usage(session.cookie, { group: q.get("group") || "model", range: q.get("range") || "mtd", force: q.get("force") === "1" }), email: session.email });
          return;
        }
        if (path === "/console/logs") {
          sendJson(res, 200, {
            ...await consoleClient.logs(session.cookie, {
              outcome: q.get("outcome") || void 0,
              page: q.get("page") ? Number(q.get("page")) : void 0,
              q: q.get("q") || void 0,
              req: q.get("req") || void 0,
              force: q.get("force") === "1"
            }),
            email: session.email
          });
          return;
        }
        if (path === "/console/pass") {
          sendJson(res, 200, { ...await consoleClient.pass(session.cookie, { force: q.get("force") === "1" }), email: session.email });
          return;
        }
      } catch (error) {
        if (error instanceof SigninRequiredError) throw new HttpError(401, "signin_required", "Your RouterPlus session expired; sign in again");
        throw error;
      }
      throw new HttpError(404, "not_found", "Unknown console page");
    }
    if (path === "/session/import" && method === "POST") {
      const found = findSession();
      if (!found) throw new HttpError(404, "session_not_found", "No RouterPlus session found in Zen/Firefox/Chrome. Sign in at app.routerplus.com in your browser, then try again.");
      const me = await saveSession(found.cookie);
      sendJson(res, 200, { state: await buildState(), source: found.source, email: me.email });
      return;
    }
    if (path === "/session/paste" && method === "POST") {
      const body = await readJson(req);
      const cookie = normalizePastedCookie(body.cookie);
      if (!cookie) throw new HttpError(400, "invalid_cookie", "Paste the RouterPlus cookie (tm_s=...) from your browser");
      const me = await saveSession(cookie);
      sendJson(res, 200, { state: await buildState(), email: me.email });
      return;
    }
    if (path === "/session/open" && method === "POST") {
      openExternal(`${APP_BASE}/login`);
      sendJson(res, 200, { opened: true, url: `${APP_BASE}/login` });
      return;
    }
    if (path === "/session" && method === "DELETE") {
      await credentials.unsetSession();
      consoleClient.clearCache();
      sendJson(res, 200, await buildState());
      return;
    }
    if (path === "/refresh" && method === "POST") {
      consoleClient.clearCache();
      catalog.clear();
      sendJson(res, 200, { ok: true });
      return;
    }
    throw new HttpError(404, "not_found", "Unknown endpoint");
  }
  return async function handler(req, res) {
    try {
      await handle(req, res);
    } catch (error) {
      if (res.writableEnded || res.destroyed) return;
      const status = Number.isInteger(error?.status) ? error.status : 500;
      const code = error?.code || "internal_error";
      const message = error?.message || "Internal error";
      if (status >= 500) logger?.warn?.(`dsh-routerplus: ${code}: ${message}`);
      sendJson(res, status, { error: { code, message } });
    }
  };
}
function installHttpRoutes(scope, deps) {
  const handler = createHandler(deps);
  return scope.webServer.register({
    kind: "prefix",
    path: V1_PREFIX,
    auth: "required",
    handler
  });
}

// plugin-src/host/state.mjs
import { mkdirSync as mkdirSync2, readFileSync as readFileSync2, renameSync, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join4 } from "node:path";
var EMPTY_STATE = {
  version: 1,
  protocol: "chat",
  enabledModels: [],
  providers: {},
  updatedAt: null
};
function normalizeState(value) {
  const source = value && typeof value === "object" ? value : {};
  const enabledModels = Array.isArray(source.enabledModels) ? [...new Set(source.enabledModels.filter((id) => typeof id === "string" && id.length > 0))] : [];
  const providers = {};
  if (source.providers && typeof source.providers === "object") {
    for (const [modelId, override] of Object.entries(source.providers)) {
      const normalized = normalizeOverride(override);
      if (normalized) providers[modelId] = normalized;
    }
  }
  return {
    version: 1,
    protocol: PROTOCOLS.includes(source.protocol) ? source.protocol : "chat",
    enabledModels,
    providers,
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : null
  };
}
function createStateStore(dataDir, { readFile = readFileSync2, writeFile = writeFileSync2, rename = renameSync } = {}) {
  const file = join4(dataDir, "state.json");
  let state = { ...EMPTY_STATE };
  let writing = Promise.resolve();
  const listeners = /* @__PURE__ */ new Set();
  function load() {
    try {
      state = normalizeState(JSON.parse(readFile(file, "utf8")));
    } catch (error) {
      if (error?.code !== "ENOENT") state = { ...EMPTY_STATE };
    }
    return state;
  }
  function read() {
    return structuredClone(state);
  }
  function persist(next) {
    const task = writing.then(() => {
      mkdirSync2(dataDir, { recursive: true, mode: 448 });
      const temp = `${file}.${process.pid}.tmp`;
      writeFile(temp, `${JSON.stringify(next, null, 2)}
`, { encoding: "utf8", mode: 384 });
      rename(temp, file);
    });
    writing = task.catch(() => {
    });
    return task;
  }
  async function update(mutator) {
    const next = normalizeState(mutator(structuredClone(state)));
    next.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    state = next;
    await persist(next);
    for (const listener of listeners) {
      try {
        listener(read());
      } catch {
      }
    }
    return read();
  }
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  load();
  return { file, load, read, update, subscribe };
}

// plugin-src/host/index.mjs
var name = "llm-routerplus";
var inject = ["llm"];
function apply(ctx, _config = {}) {
  const dataDir = resolveDataDir();
  const state = createStateStore(dataDir);
  const credentials = createCredentialAccess(ctx);
  const catalog = createCatalog({ dataDir, getApiKey: () => credentials.apiKey() });
  const consoleClient = createConsoleClient();
  const readImage = (ref) => {
    const attachments = ctx.get("attachments");
    const hostPath = attachments?.imageHostPath?.(ref);
    if (!hostPath) return void 0;
    return { data: readFileSync3(hostPath), mediaType: ref.mediaType };
  };
  const adapter = new RouterPlusAdapter({ state, credentials, catalog, readImage, logger: ctx.logger });
  let registration;
  ctx.effect(() => {
    registration = ctx.llm.registerAdapter([PROVIDER_ID], adapter);
    return () => {
      try {
        registration?.();
      } catch {
      }
      registration = void 0;
    };
  }, "dsh-routerplus: llm adapter");
  ctx.effect(() => state.subscribe(() => {
    try {
      registration?.replace([PROVIDER_ID]);
      ctx.emit?.("llm/models-updated", PROVIDER_ID);
    } catch (error) {
      ctx.logger?.warn?.(`dsh-routerplus: could not refresh model list: ${error.message}`);
    }
  }), "dsh-routerplus: model list refresh");
  catalog.load().catch((error) => {
    ctx.logger?.warn?.(`dsh-routerplus: catalog preload failed: ${error.message}`);
  });
  ctx.inject(["webServer"], (httpCtx) => {
    httpCtx.effect(() => installHttpRoutes(httpCtx, {
      state,
      catalog,
      credentials,
      consoleClient,
      logger: ctx.logger
    }), "dsh-routerplus: http routes");
  });
}
export {
  DISPLAY_NAME,
  PROVIDER_ID,
  RouterPlusAdapter,
  apply,
  createAdapter,
  inject,
  name
};
