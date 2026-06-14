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

  async function streamChat(options) {
    const controller = new AbortController();
    const externalSignal = options.signal;
    const abort = () => controller.abort(externalSignal?.reason);
    externalSignal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => controller.abort(new DOMException('请求超时', 'TimeoutError')), options.timeoutMs || 90000);
    let text = '';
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

  return { EmptyResponseError, SseParser, extractDeltaText, streamChat };
});
