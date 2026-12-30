import assert from 'node:assert/strict';
import test from 'node:test';

import { RouterPlusAdapter } from '../plugin-src/host/adapter.mjs';

const model = {
  id: 'm1',
  name: 'Model One',
  lab: 'Lab',
  inputModalities: ['text', 'image'],
  outputModalities: ['text'],
  contextLength: 100000,
  maxOutputTokens: 8192,
  reasoning: { efforts: [{ id: 'off', name: 'Off' }, { id: 'low', name: 'Low' }, { id: 'max', name: 'Max' }] },
  providers: [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }],
};

function makeAdapter(protocol, fetchImpl, providers) {
  const state = {
    read: () => ({
      protocol,
      enabledModels: ['m1'],
      providers: providers || { m1: { enabled: ['p2', 'p1'], order: ['p2', 'p1'], failover: false } },
    }),
  };
  const credentials = { apiKey: async () => 'tm_vk_test' };
  const catalog = { get: async (id) => (id === 'm1' ? model : undefined), list: async () => [model] };
  return new RouterPlusAdapter({ state, credentials, catalog, fetchImpl, logger: { warn() {} } });
}

function sseResponse(lines, headers = {}) {
  const body = `${lines.map((line) => `data: ${typeof line === 'string' ? line : JSON.stringify(line)}\n\n`).join('')}`;
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream', 'x-request-id': 'req-1', ...headers } });
}

async function collect(adapter, options = {}) {
  const chunks = [];
  for await (const chunk of adapter.stream({ model: 'm1', messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }], ...options })) {
    chunks.push(chunk);
  }
  return chunks;
}

test('chat protocol streams reasoning, text, tool calls, usage and finish with provider controls', async () => {
  let captured;
  const adapter = makeAdapter('chat', async (url, init) => {
    captured = { url, body: JSON.parse(init.body), headers: init.headers };
    return sseResponse([
      { choices: [{ delta: { role: 'assistant', content: '' } }] },
      { choices: [{ delta: { reasoning_content: 'think' } }] },
      { choices: [{ delta: { content: 'Hello' } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_1', function: { name: 'get_weather', arguments: '{"city":' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"Paris"}' } }] } }] },
      { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
      { choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15, prompt_tokens_details: { cached_tokens: 2, cache_write_tokens: 1 }, completion_tokens_details: { reasoning_tokens: 2 } } },
      '[DONE]',
    ]);
  });
  const chunks = await collect(adapter);
  assert.equal(captured.url, 'https://api.routerplus.com/v1/chat/completions');
  assert.equal(captured.headers.authorization, 'Bearer tm_vk_test');
  assert.deepEqual(captured.body.provider, { only: ['p2', 'p1'], order: ['p2', 'p1'], allow_fallbacks: false });
  assert.equal(captured.body.stream, true);
  assert.equal(captured.body.max_tokens, 8192);
  assert.deepEqual(captured.body.stream_options, { include_usage: true });
  assert.deepEqual(captured.body.messages, [{ role: 'user', content: 'hi' }]);

  const types = chunks.map((chunk) => chunk.type);
  assert.deepEqual(types, [
    'block-start', 'reasoning-delta', 'block-start', 'text-delta',
    'block-start', 'tool-call-delta', 'tool-call-delta',
    'block-end', 'block-end', 'block-end', 'usage', 'finish',
  ]);
  assert.deepEqual(chunks[0], { type: 'block-start', index: 0, blockType: 'reasoning' });
  assert.deepEqual(chunks[2], { type: 'block-start', index: 1, blockType: 'text' });
  assert.equal(chunks[4].blockType, 'tool-call');
  assert.equal(chunks[5].name, 'get_weather');
  assert.equal(chunks[5].id, 'call_1');
  assert.deepEqual(chunks[7].block, { type: 'reasoning', text: 'think' });
  assert.deepEqual(chunks[8].block, { type: 'text', text: 'Hello' });
  assert.deepEqual(chunks[9].block, { type: 'tool-call', id: 'call_1', name: 'get_weather', arguments: '{"city":"Paris"}' });
  assert.deepEqual(chunks[10].usage, { inputTokens: 7, outputTokens: 5, totalTokens: 15, cacheReadTokens: 2, cacheWriteTokens: 1, reasoningTokens: 2 });
  assert.deepEqual(chunks[11], { type: 'finish', reason: { kind: 'tool-calls' }, requestId: 'req-1' });
});

test('messages protocol translates Anthropic events and body', async () => {
  let captured;
  const adapter = makeAdapter('messages', async (url, init) => {
    captured = { url, body: JSON.parse(init.body) };
    return sseResponse([
      { type: 'message_start', message: { usage: { input_tokens: 12, cache_read_input_tokens: 3 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Hi' } },
      { type: 'content_block_stop', index: 0 },
      { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 4 } },
      { type: 'message_stop' },
    ]);
  });
  const chunks = await collect(adapter, { maxTokens: 100, reasoningEffort: 'max' });
  assert.equal(captured.url, 'https://api.routerplus.com/v1/messages');
  assert.equal(captured.body.max_tokens, 100);
  assert.deepEqual(captured.body.output_config, { effort: 'max' });
  assert.deepEqual(captured.body.messages, [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }]);
  assert.deepEqual(captured.body.provider, { only: ['p2', 'p1'], order: ['p2', 'p1'], allow_fallbacks: false });
  assert.deepEqual(chunks.map((chunk) => chunk.type), ['block-start', 'text-delta', 'block-end', 'usage', 'finish']);
  assert.deepEqual(chunks[3].usage, { inputTokens: 12, outputTokens: 4, totalTokens: 19, cacheReadTokens: 3 });
  assert.deepEqual(chunks[4], { type: 'finish', reason: { kind: 'stop' }, requestId: 'req-1' });
});

test('responses protocol translates text deltas and completion usage', async () => {
  let captured;
  const adapter = makeAdapter('responses', async (url, init) => {
    captured = { url, body: JSON.parse(init.body) };
    return sseResponse([
      { type: 'response.output_item.added', output_index: 0, item: { id: 'msg_1', type: 'message', role: 'assistant' } },
      { type: 'response.output_text.delta', item_id: 'msg_1', output_index: 0, delta: 'Hello ' },
      { type: 'response.output_text.delta', item_id: 'msg_1', output_index: 0, delta: 'world' },
      { type: 'response.output_item.done', output_index: 0, item: { id: 'msg_1', type: 'message', content: [{ type: 'output_text', text: 'Hello world' }] } },
      { type: 'response.completed', response: { status: 'completed', usage: { input_tokens: 20, output_tokens: 6, total_tokens: 26, input_tokens_details: { cached_tokens: 5 } } } },
    ]);
  });
  const chunks = await collect(adapter, { reasoningEffort: 'off' });
  assert.equal(captured.url, 'https://api.routerplus.com/v1/responses');
  assert.equal(captured.body.stream, true);
  assert.equal(captured.body.max_output_tokens, 8192);
  assert.deepEqual(captured.body.reasoning, { effort: 'none' });
  assert.deepEqual(captured.body.provider, { only: ['p2', 'p1'], order: ['p2', 'p1'], allow_fallbacks: false });
  assert.deepEqual(chunks.map((chunk) => chunk.type), ['block-start', 'text-delta', 'text-delta', 'block-end', 'usage', 'finish']);
  assert.deepEqual(chunks[3].block, { type: 'text', text: 'Hello world' });
  assert.deepEqual(chunks[4].usage, { inputTokens: 15, outputTokens: 6, totalTokens: 26, cacheReadTokens: 5 });
  assert.deepEqual(chunks[5], { type: 'finish', reason: { kind: 'stop' }, requestId: 'req-1' });
});

test('HTTP failures become LlmError with stable codes', async () => {
  const adapter = makeAdapter('chat', async () => new Response(JSON.stringify({ error: { code: 'auth', message: 'missing or invalid API key' } }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  }));
  await assert.rejects(() => collect(adapter), (error) => {
    assert.equal(error.code, 'AUTH');
    assert.equal(error.failure.status, 401);
    assert.match(error.message, /invalid API key/);
    return true;
  });
});

test('listModels returns only enabled models with modalities', async () => {
  const adapter = makeAdapter('chat', async () => sseResponse([]));
  assert.deepEqual(await adapter.listModels('dsh-routerplus'), [{
    provider: 'dsh-routerplus',
    id: 'm1',
    name: 'Model One',
    description: 'Lab · m1',
    inputModalities: ['text', 'image'],
  }]);
  const resolved = await adapter.resolveModel('dsh-routerplus', 'm1');
  assert.equal(resolved.context.contextWindow, 100000);
  assert.equal(resolved.defaultMaxTokens, 8192);
  assert.deepEqual(resolved.inputModalities, ['text', 'image']);
  assert.deepEqual(resolved.reasoning.efforts.map((effort) => effort.id), ['off', 'low', 'max']);
});

test('chat protocol maps reasoning effort and caps max tokens to the model limit', async () => {
  let captured;
  const adapter = makeAdapter('chat', async (url, init) => {
    captured = { body: JSON.parse(init.body) };
    return sseResponse([
      { choices: [{ delta: { content: 'ok' } }] },
      { choices: [{ delta: {}, finish_reason: 'stop' }] },
      '[DONE]',
    ]);
  });
  await collect(adapter, { maxTokens: 100000, reasoningEffort: 'off' });
  assert.equal(captured.body.max_tokens, 8192);
  assert.equal(captured.body.reasoning_effort, 'none');
  await collect(adapter, { reasoningEffort: 'max' });
  assert.equal(captured.body.reasoning_effort, 'max');
});
