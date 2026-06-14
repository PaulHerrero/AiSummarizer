(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ContextPlanner = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const RESERVED_TOKENS = 18432;

  function estimateTokens(text) {
    const value = String(text || '');
    let tokens = 0;
    let latinRun = 0;
    for (const char of value) {
      if (/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(char)) {
        tokens += Math.ceil(latinRun / 4);
        latinRun = 0;
        tokens += 1;
      } else if (/\s/.test(char)) {
        tokens += Math.ceil(latinRun / 4);
        latinRun = 0;
      } else {
        latinRun += 1;
      }
    }
    return tokens + Math.ceil(latinRun / 4);
  }

  function getInputTokenBudget(contextWindowTokens) {
    return Math.max(4096, Number(contextWindowTokens) - RESERVED_TOKENS);
  }

  function splitOversizedText(text, maxTokens) {
    const result = [];
    let start = 0;
    while (start < text.length) {
      let low = start + 1;
      let high = Math.min(text.length, start + maxTokens * 4);
      let best = low;
      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        if (estimateTokens(text.slice(start, middle)) <= maxTokens) {
          best = middle;
          low = middle + 1;
        } else {
          high = middle - 1;
        }
      }
      result.push(text.slice(start, best));
      start = best;
    }
    return result;
  }

  function splitTextIntoChunks(text, maxTokens) {
    const paragraphs = String(text || '').split(/\n{2,}/);
    const chunks = [];
    let current = '';
    const flush = () => {
      if (current) chunks.push(current);
      current = '';
    };
    for (const paragraph of paragraphs) {
      if (estimateTokens(paragraph) > maxTokens) {
        flush();
        chunks.push(...splitOversizedText(paragraph, maxTokens));
        continue;
      }
      const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
      if (current && estimateTokens(candidate) > maxTokens) flush();
      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }
    flush();
    return chunks.filter(Boolean);
  }

  function createContextPlan(text, contextWindowTokens) {
    const inputBudget = getInputTokenBudget(contextWindowTokens);
    const estimatedTokens = estimateTokens(text);
    const chunks = estimatedTokens <= inputBudget ? [text] : splitTextIntoChunks(text, Math.floor(inputBudget * 0.86));
    return { mode: chunks.length === 1 ? 'single' : 'chunked', chunks, estimatedTokens, inputBudget, requestCount: chunks.length === 1 ? 1 : chunks.length + 1 };
  }

  return { RESERVED_TOKENS, estimateTokens, getInputTokenBudget, splitTextIntoChunks, createContextPlan };
});
