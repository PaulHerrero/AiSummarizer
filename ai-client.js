(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AiClient = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  class EmptyResponseError extends Error {
    constructor() {
      super('模型未返回内容，请重试或检查模型配置。');
      this.name = 'EmptyResponseError';
    }
  }

  class SseParser {
    constructor(onEvent) {
      this.onEvent = onEvent;
      this.buffer = '';
    }
    push(chunk) {
      this.buffer += chunk.replace(/\r\n/g, '\n');
      let boundary;
      while ((boundary = this.buffer.indexOf('\n\n')) >= 0) {
        this.consume(this.buffer.slice(0, boundary));
        this.buffer = this.buffer.slice(boundary + 2);
      }
    }
    consume(block) {
      const data = block.split('\n').filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
      if (data) this.onEvent(data);
    }
    finish() {
      if (this.buffer.trim()) this.consume(this.buffer);
      this.buffer = '';
    }
  }

  function extractDeltaText(data) {
    if (!data || data === '[DONE]') return '';
    try {
      const json = JSON.parse(data);
      return json.choices?.[0]?.delta?.content || json.choices?.[0]?.message?.content || '';
    } catch {
      return '';
    }
  }

  function flattenReasoning(value) {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(flattenReasoning).join('');
    if (value && typeof value === 'object') return flattenReasoning(value.text || value.summary || value.content || '');
    return '';
  }

  // 兼容各家推理模型（DeepSeek / Qwen / GLM / OpenRouter 等）的思维链字段
  function extractReasoningText(data) {
    if (!data || data === '[DONE]') return '';
    try {
      const json = JSON.parse(data);
      const choice = json.choices?.[0] || {};
      const delta = choice.delta || {};
      const message = choice.message || {};
      const candidates = [
        delta.reasoning_content,
        delta.reasoning,
        delta.thinking,
        delta.reasoning_details,
        message.reasoning_content,
        message.reasoning,
        message.reasoning_details
      ];
      for (const candidate of candidates) {
        const text = flattenReasoning(candidate);
        if (text) return text;
      }
      return '';
    } catch {
      return '';
    }
  }

  async function streamChat(options) {
    const controller = new AbortController();
    const externalSignal = options.signal;
    const abort = () => controller.abort(externalSignal?.reason);
    externalSignal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => controller.abort(new DOMException('请求超时', 'TimeoutError')), options.timeoutMs || 90000);
    let text = '';
    let reasoning = '';
    try {
      const response = await fetch(options.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${options.apiKey}` },
        body: JSON.stringify({ model: options.model, messages: options.messages, stream: true }),
        signal: controller.signal
      });
      if (!response.ok) {
        let message = `${response.status} ${response.statusText}`;
        try { message = (await response.json()).error?.message || message; } catch {}
        throw new Error(message);
      }
      if (!response.body) throw new Error('服务未返回可读取的数据流。');
      const decoder = new TextDecoder();
      const reader = response.body.getReader();
      const parser = new SseParser((data) => {
        const reasoningDelta = extractReasoningText(data);
        if (reasoningDelta) {
          reasoning += reasoningDelta;
          options.onReasoning?.(reasoning, reasoningDelta);
        }
        const delta = extractDeltaText(data);
        if (delta) {
          text += delta;
          options.onText?.(text, delta);
        }
      });
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        parser.push(decoder.decode(value, { stream: true }));
      }
      parser.push(decoder.decode());
      parser.finish();
      if (!text.trim()) throw new EmptyResponseError();
      return text;
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener('abort', abort);
    }
  }

  return { EmptyResponseError, SseParser, extractDeltaText, extractReasoningText, streamChat };
});
