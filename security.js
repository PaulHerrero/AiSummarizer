(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Security = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEFAULT_SETTINGS = Object.freeze({
    apiUrl: 'https://api.deepseek.com/chat/completions',
    apiKey: '',
    apiModel: 'deepseek-flash',
    contextWindowTokens: 1048576,
    theme: 'pine',
    fontSize: 'standard',
    allowThirdPartyExtraction: false,
    includeApiKeyInExport: false,
    presets: [
      { label: '总结全文', prompt: '请简明扼要地总结以下网页内容，提取核心观点。' },
      { label: '整理笔记', prompt: '请将以下网页内容整理成结构清晰的笔记，包含标题、要点和总结。' }
    ]
  });

  function validateApiUrl(value) {
    try {
      const url = new URL(String(value || '').trim());
      const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (url.protocol !== 'https:' && !localHttp) {
        return { valid: false, message: 'API 地址必须使用 HTTPS；本地开发地址除外。' };
      }
      return { valid: true, value: url.href };
    } catch {
      return { valid: false, message: '请输入有效的 API 地址。' };
    }
  }

  function cleanPresets(value) {
    if (!Array.isArray(value)) return DEFAULT_SETTINGS.presets;
    return value.slice(0, 20).map((item) => ({
      label: String(item?.label || '').trim().slice(0, 40),
      prompt: String(item?.prompt || '').trim().slice(0, 4000)
    })).filter((item) => item.label && item.prompt);
  }

  function sanitizeImportedSettings(input) {
    const source = input && typeof input === 'object' ? input : {};
    const result = { ...DEFAULT_SETTINGS };
    const urlResult = validateApiUrl(source.apiUrl);
    if (urlResult.valid) result.apiUrl = String(source.apiUrl).trim();
    if (typeof source.apiKey === 'string') result.apiKey = source.apiKey.trim().slice(0, 1000);
    if (typeof source.apiModel === 'string' && source.apiModel.trim()) result.apiModel = source.apiModel.trim().slice(0, 100);
    if ([32768, 131072, 262144, 1048576].includes(Number(source.contextWindowTokens))) {
      result.contextWindowTokens = Number(source.contextWindowTokens);
    }
    if (['pine', 'indigo', 'amber', 'wisteria'].includes(source.theme)) result.theme = source.theme;
    if (['small', 'medium', 'standard', 'large'].includes(source.fontSize)) result.fontSize = source.fontSize;
    if (typeof source.allowThirdPartyExtraction === 'boolean') result.allowThirdPartyExtraction = source.allowThirdPartyExtraction;
    if (typeof source.includeApiKeyInExport === 'boolean') result.includeApiKeyInExport = source.includeApiKeyInExport;
    if (Array.isArray(source.presets)) result.presets = cleanPresets(source.presets);
    return result;
  }

  function settingsForExport(settings, includeApiKey) {
    const result = sanitizeImportedSettings(settings);
    if (!includeApiKey) delete result.apiKey;
    return result;
  }

  return { DEFAULT_SETTINGS, validateApiUrl, sanitizeImportedSettings, settingsForExport };
});
