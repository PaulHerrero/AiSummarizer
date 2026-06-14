const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_SETTINGS, validateApiUrl, sanitizeImportedSettings, settingsForExport } = require('../security.js');

test('third-party extraction and key export are disabled by default', () => {
  assert.equal(DEFAULT_SETTINGS.allowThirdPartyExtraction, false);
  assert.equal(DEFAULT_SETTINGS.includeApiKeyInExport, false);
  assert.equal(DEFAULT_SETTINGS.contextWindowTokens, 131072);
  assert.equal(DEFAULT_SETTINGS.theme, 'pine');
  assert.equal('temperature' in DEFAULT_SETTINGS, false);
  assert.equal(DEFAULT_SETTINGS.fontSize, 'standard');
});

test('API URL accepts HTTPS and local development HTTP only', () => {
  assert.equal(validateApiUrl('https://api.openai.com/v1/chat/completions').valid, true);
  assert.equal(validateApiUrl('http://localhost:11434/v1/chat/completions').valid, true);
  assert.equal(validateApiUrl('http://example.com/v1/chat/completions').valid, false);
  assert.equal(validateApiUrl('javascript:alert(1)').valid, false);
});

test('import only keeps known valid settings', () => {
  const result = sanitizeImportedSettings({
    apiUrl: 'https://example.com/v1/chat/completions',
    apiKey: 'secret',
    temperature: 99,
    allowThirdPartyExtraction: true,
    unknown: 'drop-me'
  });
  assert.equal(result.apiUrl, 'https://example.com/v1/chat/completions');
  assert.equal(result.apiKey, 'secret');
  assert.equal(result.contextWindowTokens, DEFAULT_SETTINGS.contextWindowTokens);
  assert.equal(result.allowThirdPartyExtraction, true);
  assert.equal('unknown' in result, false);
});

test('import only accepts supported themes', () => {
  assert.equal(sanitizeImportedSettings({ theme: 'indigo' }).theme, 'indigo');
  assert.equal(sanitizeImportedSettings({ theme: 'amber' }).theme, 'amber');
  assert.equal(sanitizeImportedSettings({ theme: 'wisteria' }).theme, 'wisteria');
  assert.equal(sanitizeImportedSettings({ theme: 'neon-chaos' }).theme, 'pine');
});

test('import only accepts supported font sizes', () => {
  assert.equal(sanitizeImportedSettings({ fontSize: 'small' }).fontSize, 'small');
  assert.equal(sanitizeImportedSettings({ fontSize: 'large' }).fontSize, 'large');
  assert.equal(sanitizeImportedSettings({ fontSize: 'giant' }).fontSize, 'standard');
});

test('exports omit API key unless explicitly included', () => {
  const settings = { ...DEFAULT_SETTINGS, apiKey: 'secret' };
  assert.equal('apiKey' in settingsForExport(settings, false), false);
  assert.equal(settingsForExport(settings, true).apiKey, 'secret');
});
