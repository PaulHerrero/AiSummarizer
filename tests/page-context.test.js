const test = require('node:test');
const assert = require('node:assert/strict');
const { isRestrictedUrl, createPageContext, resetPageState } = require('../page-context.js');

test('identifies browser pages that cannot be scripted', () => {
  assert.equal(isRestrictedUrl('chrome://settings'), true);
  assert.equal(isRestrictedUrl('https://chromewebstore.google.com/detail/example'), true);
  assert.equal(isRestrictedUrl('https://example.com/article'), false);
});

test('creates compact page context with hostname and title', () => {
  const context = createPageContext({
    status: 'ready',
    title: 'A very useful article',
    url: 'https://www.example.com/article',
    valid: true
  });
  assert.equal(context.hostname, 'example.com');
  assert.equal(context.statusLabel, '已就绪');
  assert.equal(context.line, '已就绪 · A very useful article · example.com');
});

test('reset page state removes stale page content', () => {
  assert.deepEqual(resetPageState(), { content: '', context: null });
});
