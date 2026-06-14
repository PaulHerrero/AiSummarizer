const test = require('node:test');
const assert = require('node:assert/strict');
const { SseParser, extractDeltaText, EmptyResponseError, streamChat } = require('../ai-client.js');

test('SSE parser handles CRLF and chunks split inside JSON', () => {
  const events = [];
  const parser = new SseParser((data) => events.push(data));
  parser.push('data: {"choices":[{"delta":{"cont');
  parser.push('ent":"Hello"}}]}\r\n\r\ndata: [DONE]\r\n\r\n');
  parser.finish();
  assert.deepEqual(events, ['{"choices":[{"delta":{"content":"Hello"}}]}', '[DONE]']);
});

test('SSE parser flushes a final event without trailing newline', () => {
  const events = [];
  const parser = new SseParser((data) => events.push(data));
  parser.push('data: final');
  parser.finish();
  assert.deepEqual(events, ['final']);
});

test('extracts OpenAI-compatible delta text', () => {
  assert.equal(extractDeltaText('{"choices":[{"delta":{"content":"Hi"}}]}'), 'Hi');
  assert.equal(extractDeltaText('[DONE]'), '');
});

test('empty response error has a recovery-oriented message', () => {
  assert.equal(new EmptyResponseError().message, '模型未返回内容，请重试或检查模型配置。');
});

test('streamChat rejects a completed empty stream', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response('');
  await assert.rejects(() => streamChat({
    apiUrl: 'https://example.com',
    apiKey: 'key',
    model: 'model',
    messages: [],
    timeoutMs: 100
  }), EmptyResponseError);
  global.fetch = originalFetch;
});

test('streamChat can be cancelled', async () => {
  const originalFetch = global.fetch;
  global.fetch = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('cancelled', 'AbortError')), { once: true });
  });
  const controller = new AbortController();
  const request = streamChat({ apiUrl: 'https://example.com', apiKey: 'key', model: 'model', messages: [], signal: controller.signal });
  controller.abort();
  await assert.rejects(() => request, { name: 'AbortError' });
  global.fetch = originalFetch;
});

test('streamChat times out stalled requests', async () => {
  const originalFetch = global.fetch;
  global.fetch = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
  });
  await assert.rejects(() => streamChat({
    apiUrl: 'https://example.com',
    apiKey: 'key',
    model: 'model',
    messages: [],
    timeoutMs: 5
  }));
  global.fetch = originalFetch;
});
