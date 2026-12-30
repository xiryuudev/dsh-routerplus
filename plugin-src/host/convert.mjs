/** Convert Harness messages/tools into OpenAI Chat, Responses and Anthropic Messages wire shapes. */

function blocksOf(message) {
  return Array.isArray(message.content) ? message.content : [];
}

function textOf(blocks) {
  return blocks.filter((block) => block.type === 'text').map((block) => block.text || '').join('');
}

function toolCallsOf(blocks) {
  return blocks.filter((block) => block.type === 'tool-call');
}

function imageDataUrl(block, readImage) {
  const ref = block.attachment;
  if (!ref) return undefined;
  try {
    const image = readImage?.(ref);
    if (!image) return undefined;
    return `data:${ref.mediaType || image.mediaType || 'image/png'};base64,${Buffer.from(image.data).toString('base64')}`;
  } catch {
    return undefined;
  }
}

function imagePlaceholder(ref) {
  return `[image attachment ${ref?.attachmentId || 'unknown'} (${ref?.width || '?'}x${ref?.height || '?'}px)]`;
}

function userParts(blocks, readImage) {
  const parts = [];
  for (const block of blocks) {
    if (block.type === 'text') {
      if (block.text) parts.push({ type: 'text', text: block.text });
    } else if (block.type === 'image') {
      const url = imageDataUrl(block, readImage);
      parts.push(url ? { type: 'image_url', image_url: { url } } : { type: 'text', text: imagePlaceholder(block.attachment) });
    } else if (block.type === 'file') {
      parts.push({ type: 'text', text: `[file: ${block.attachment?.name || 'attachment'}]` });
    }
  }
  return parts;
}

export function toolsToOpenAI(tools) {
  if (!Array.isArray(tools) || tools.length === 0) return undefined;
  return tools.map((tool) => ({
    type: 'function',
    function: { name: tool.name, description: tool.description || '', parameters: tool.parameters || { type: 'object', properties: {} } },
  }));
}

/** OpenAI Chat Completions messages. */
export function toChatMessages(options, readImage) {
  const messages = [];
  if (options.system) messages.push({ role: 'system', content: options.system });
  for (const message of options.messages || []) {
    const blocks = blocksOf(message);
    if (message.role === 'system' || message.role === 'developer') {
      const text = textOf(blocks);
      if (text) messages.push({ role: 'system', content: text });
    } else if (message.role === 'user') {
      const parts = userParts(blocks, readImage);
      if (parts.length === 0) continue;
      if (parts.every((part) => part.type === 'text')) {
        messages.push({ role: 'user', content: parts.map((part) => part.text).join('') });
      } else {
        messages.push({ role: 'user', content: parts });
      }
    } else if (message.role === 'assistant') {
      const text = textOf(blocks);
      const calls = toolCallsOf(blocks);
      const entry = { role: 'assistant', content: text || null };
      if (calls.length > 0) {
        entry.tool_calls = calls.map((call) => ({
          id: String(call.id),
          type: 'function',
          function: { name: call.name, arguments: call.arguments || '{}' },
        }));
      }
      if (entry.content === null && !entry.tool_calls) continue;
      messages.push(entry);
    } else if (message.role === 'tool') {
      const text = textOf(blocks);
      messages.push({
        role: 'tool',
        tool_call_id: String(message.toolCallId || message.source?.callId || ''),
        content: message.isError ? `[tool error] ${text}` : text,
      });
    }
  }
  return messages;
}

/** Anthropic Messages messages + system prompt. */
export function toAnthropicMessages(options, readImage) {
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
    if (message.role === 'system' || message.role === 'developer') {
      const text = textOf(blocks);
      if (text) systemParts.push(text);
    } else if (message.role === 'user') {
      const content = [];
      for (const block of blocks) {
        if (block.type === 'text') {
          if (block.text) content.push({ type: 'text', text: block.text });
        } else if (block.type === 'image') {
          const ref = block.attachment;
          try {
            const image = readImage?.(ref);
            if (image) {
              content.push({ type: 'image', source: { type: 'base64', media_type: ref.mediaType || image.mediaType || 'image/png', data: Buffer.from(image.data).toString('base64') } });
            } else {
              content.push({ type: 'text', text: imagePlaceholder(ref) });
            }
          } catch {
            content.push({ type: 'text', text: imagePlaceholder(ref) });
          }
        } else if (block.type === 'file') {
          content.push({ type: 'text', text: `[file: ${block.attachment?.name || 'attachment'}]` });
        }
      }
      push('user', content);
    } else if (message.role === 'assistant') {
      const content = [];
      const text = textOf(blocks);
      if (text) content.push({ type: 'text', text });
      for (const call of toolCallsOf(blocks)) {
        let input = {};
        try {
          const parsed = JSON.parse(call.arguments || '{}');
          input = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch { input = {}; }
        content.push({ type: 'tool_use', id: String(call.id), name: call.name, input });
      }
      push('assistant', content);
    } else if (message.role === 'tool') {
      const text = textOf(blocks);
      push('user', [{
        type: 'tool_result',
        tool_use_id: String(message.toolCallId || message.source?.callId || ''),
        content: text,
        ...(message.isError ? { is_error: true } : {}),
      }]);
    }
  }
  return { system: systemParts.join('\n\n'), messages };
}

/** OpenAI Responses input items. */
export function toResponsesInput(options, readImage) {
  const input = [];
  for (const message of options.messages || []) {
    const blocks = blocksOf(message);
    if (message.role === 'system' || message.role === 'developer') continue;
    if (message.role === 'user') {
      const content = [];
      for (const block of blocks) {
        if (block.type === 'text') {
          if (block.text) content.push({ type: 'input_text', text: block.text });
        } else if (block.type === 'image') {
          const url = imageDataUrl(block, readImage);
          content.push(url ? { type: 'input_image', image_url: url } : { type: 'input_text', text: imagePlaceholder(block.attachment) });
        } else if (block.type === 'file') {
          content.push({ type: 'input_text', text: `[file: ${block.attachment?.name || 'attachment'}]` });
        }
      }
      if (content.length > 0) input.push({ role: 'user', content });
    } else if (message.role === 'assistant') {
      const text = textOf(blocks);
      if (text) input.push({ role: 'assistant', content: [{ type: 'output_text', text }] });
      for (const call of toolCallsOf(blocks)) {
        input.push({ type: 'function_call', call_id: String(call.id), name: call.name, arguments: call.arguments || '{}' });
      }
    } else if (message.role === 'tool') {
      input.push({
        type: 'function_call_output',
        call_id: String(message.toolCallId || message.source?.callId || ''),
        output: textOf(blocks),
      });
    }
  }
  return input;
}

export function systemPromptOf(options) {
  const parts = [];
  if (options.system) parts.push(options.system);
  for (const message of options.messages || []) {
    if (message.role === 'system' || message.role === 'developer') {
      const text = textOf(blocksOf(message));
      if (text) parts.push(text);
    }
  }
  return parts.join('\n\n');
}

export function mapOpenAIUsage(usage) {
  if (!usage) return undefined;
  const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
  const cacheWrite = usage.prompt_tokens_details?.cache_write_tokens ?? 0;
  const prompt = usage.prompt_tokens ?? 0;
  const completion = usage.completion_tokens ?? 0;
  return {
    inputTokens: Math.max(0, prompt - cached - cacheWrite),
    outputTokens: completion,
    totalTokens: usage.total_tokens ?? prompt + completion,
    ...(cached ? { cacheReadTokens: cached } : {}),
    ...(cacheWrite ? { cacheWriteTokens: cacheWrite } : {}),
    ...(usage.completion_tokens_details?.reasoning_tokens ? { reasoningTokens: usage.completion_tokens_details.reasoning_tokens } : {}),
  };
}

export function mapAnthropicUsage(usage) {
  if (!usage) return undefined;
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  return {
    inputTokens: input,
    outputTokens: output,
    totalTokens: input + output + cacheRead + cacheWrite,
    ...(cacheRead ? { cacheReadTokens: cacheRead } : {}),
    ...(cacheWrite ? { cacheWriteTokens: cacheWrite } : {}),
  };
}

export function mapResponsesUsage(usage) {
  if (!usage) return undefined;
  const cached = usage.input_tokens_details?.cached_tokens ?? 0;
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  return {
    inputTokens: Math.max(0, input - cached),
    outputTokens: output,
    totalTokens: usage.total_tokens ?? input + output,
    ...(cached ? { cacheReadTokens: cached } : {}),
    ...(usage.output_tokens_details?.reasoning_tokens ? { reasoningTokens: usage.output_tokens_details.reasoning_tokens } : {}),
  };
}
