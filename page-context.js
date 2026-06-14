(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PageContext = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STATUS_LABELS = {
    detecting: '检测中',
    ready: '已就绪',
    short: '内容较少',
    restricted: '无法访问',
    error: '检测失败'
  };

  function isRestrictedUrl(url) {
    const value = String(url || '');
    return /^(chrome|edge|about|devtools|chrome-extension):/i.test(value)
      || /^https:\/\/chromewebstore\.google\.com\//i.test(value);
  }

  function hostnameFromUrl(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '') || '当前页面';
    } catch {
      return '当前页面';
    }
  }

  function createPageContext(input = {}) {
    const status = input.status || (isRestrictedUrl(input.url) ? 'restricted' : input.valid ? 'ready' : 'short');
    const title = String(input.title || '未命名页面').trim();
    const hostname = hostnameFromUrl(input.url);
    const statusLabel = STATUS_LABELS[status] || STATUS_LABELS.error;
    return { status, statusLabel, title, url: input.url || '', hostname, valid: Boolean(input.valid), line: `${statusLabel} · ${title} · ${hostname}` };
  }

  function resetPageState() {
    return { content: '', context: null };
  }

  return { STATUS_LABELS, isRestrictedUrl, createPageContext, resetPageState };
});
