const test = require('node:test');
const assert = require('node:assert/strict');
const { estimateTokens, getInputTokenBudget, splitTextIntoChunks, createContextPlan } = require('../context-planner.js');

test('estimates mixed-language token usage conservatively', () => {
  assert.equal(estimateTokens('abcd'), 1);
  assert.equal(estimateTokens('中文测试'), 4);
});

test('128K context reserves room for prompt and output', () => {
  assert.equal(getInputTokenBudget(131072), 112640);
});

test('short content uses a single request', () => {
  const plan = createContextPlan('short article', 131072);
  assert.equal(plan.mode, 'single');
  assert.equal(plan.chunks.length, 1);
});

test('long content splits on paragraph boundaries within budget', () => {
  const content = ['第一段。'.repeat(50), '第二段。'.repeat(50), '第三段。'.repeat(50)].join('\n\n');
  const chunks = splitTextIntoChunks(content, 120);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => estimateTokens(chunk) <= 120));
  assert.equal(chunks.join('\n\n').replace(/\s/g, ''), content.replace(/\s/g, ''));
});

test('oversized paragraphs are split without truncating content', () => {
  const content = '长文本'.repeat(1000);
  const chunks = splitTextIntoChunks(content, 100);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(''), content);
});

test('large single paragraphs remain practical to split', () => {
  const content = '长文本'.repeat(100_000);
  const started = Date.now();
  const chunks = splitTextIntoChunks(content, 10_000);
  assert.equal(chunks.join(''), content);
  assert.ok(Date.now() - started < 2000);
});
