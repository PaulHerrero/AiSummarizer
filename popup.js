let settings = { ...Security.DEFAULT_SETTINGS };
let pageContent = '';
let pageContext = null;
let activeRequest = null;
let detectionRun = 0;

const chatArea = document.getElementById('chatArea');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const presetBar = document.getElementById('presetBar');
const pageStrip = document.getElementById('pageStrip');
const pageLine = document.getElementById('pageLine');

document.getElementById('settingsBtn').addEventListener('click', () => chrome.runtime.openOptionsPage());
document.getElementById('clearBtn').addEventListener('click', showWelcome);
document.getElementById('refreshPageBtn').addEventListener('click', () => detectPage(true));
sendBtn.addEventListener('click', () => activeRequest ? activeRequest.abort() : handleSend());
userInput.addEventListener('input', resizeInput);
userInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    handleSend();
  }
});

const FONT_SIZES = ['small', 'medium', 'standard', 'large'];
function applyFontSize(size) {
  document.documentElement.dataset.fontSize = size;
  settings.fontSize = size;
  chrome.storage.local.set({ fontSize: size });
}
function zoomIn() {
  const current = FONT_SIZES.indexOf(settings.fontSize || 'standard');
  if (current < FONT_SIZES.length - 1) applyFontSize(FONT_SIZES[current + 1]);
}
function zoomOut() {
  const current = FONT_SIZES.indexOf(settings.fontSize || 'standard');
  if (current > 0) applyFontSize(FONT_SIZES[current - 1]);
}
document.getElementById('zoomInBtn').addEventListener('click', zoomIn);
document.getElementById('zoomOutBtn').addEventListener('click', zoomOut);

function resizeInput() {
  userInput.style.height = 'auto';
  userInput.style.height = `${Math.min(userInput.scrollHeight, 130)}px`;
}

function showWelcome() {
  chatArea.replaceChildren();
}

function setPageContext(context) {
  pageContext = context;
  pageStrip.dataset.status = context.status;
  pageLine.textContent = context.line;
  pageStrip.title = context.url ? `${context.title}\n${context.url}` : context.line;
}

function formatTokens(tokens) {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1000) return `${Math.round(tokens / 1000)}K`;
  return String(tokens);
}

function updatePagePlan() {
  if (!pageContent || !pageContext) return;
  const plan = ContextPlanner.createContextPlan(pageContent, settings.contextWindowTokens);
  const mode = plan.mode === 'single' ? '单次处理' : `自动分块 · 预计 ${plan.requestCount} 步`;
  pageLine.textContent = `${pageContext.statusLabel} · 约 ${formatTokens(plan.estimatedTokens)} tokens · ${mode} · ${pageContext.title}`;
}

function renderPresets() {
  presetBar.replaceChildren();
  settings.presets.slice(0, 3).forEach((preset) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset-btn';
    const label = document.createElement('strong');
    label.textContent = preset.label;
    button.append(label);
    button.title = preset.prompt;
    button.addEventListener('click', () => sendPrompt(preset.prompt, preset.label));
    presetBar.appendChild(button);
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderMarkdown(container, markdown) {
  container.innerHTML = marked.parse(escapeHtml(markdown));
  container.querySelectorAll('a').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (!/^https?:/i.test(href)) link.removeAttribute('href');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  });
}

function makeAction(label, handler, icon = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-btn';
  if (icon) {
    button.insertAdjacentHTML('beforeend', icon);
    const text = document.createElement('span');
    text.textContent = label;
    button.appendChild(text);
  } else {
    button.textContent = label;
  }
  button.addEventListener('click', handler);
  return button;
}

const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>';

function addMessage(role, text, retry) {
  chatArea.querySelector('.welcome')?.remove();
  const wrapper = document.createElement('article');
  wrapper.className = `message-wrap ${role}`;
  const message = document.createElement('div');
  message.className = 'message';
  if (role === 'assistant') renderMarkdown(message, text);
  else message.textContent = text;
  wrapper.appendChild(message);
  const actions = document.createElement('div');
  actions.className = 'message-actions';
  if (text) actions.appendChild(makeAction('复制', () => navigator.clipboard.writeText(message.textContent || ''), COPY_ICON));
  if (retry) actions.appendChild(makeAction('重试', retry));
  if (actions.childElementCount) wrapper.appendChild(actions);
  chatArea.appendChild(wrapper);
  chatArea.scrollTop = chatArea.scrollHeight;
  return message;
}

// 流式回答视图：思考过程实时打印，正式内容出现后自动折叠思考过程
function createAssistantStream() {
  chatArea.querySelector('.welcome')?.remove();

  const wrapper = document.createElement('article');
  wrapper.className = 'message-wrap assistant';
  const message = document.createElement('div');
  message.className = 'message';

  const thinking = document.createElement('details');
  thinking.className = 'thinking';
  thinking.dataset.state = 'streaming';
  thinking.open = true;
  const summary = document.createElement('summary');
  summary.className = 'thinking-summary';
  summary.textContent = '正在思考…';
  const body = document.createElement('div');
  body.className = 'thinking-body';
  const status = document.createElement('div');
  status.className = 'thinking-status';
  status.hidden = true;
  const stream = document.createElement('div');
  stream.className = 'thinking-stream';
  body.append(status, stream);
  thinking.append(summary, body);

  const answer = document.createElement('div');
  answer.className = 'answer';
  message.append(thinking, answer);
  wrapper.append(message);

  const actions = document.createElement('div');
  actions.className = 'message-actions';
  wrapper.append(actions);
  chatArea.append(wrapper);
  chatArea.scrollTop = chatArea.scrollHeight;

  let reasoning = '';
  let answerStarted = false;
  const scrollToBottom = () => { chatArea.scrollTop = chatArea.scrollHeight; };
  const settleThinking = () => {
    thinking.dataset.state = 'done';
    summary.textContent = '思考过程';
    thinking.open = false;
    if (!reasoning) thinking.hidden = true;
  };

  return {
    wrapper,
    // 长网页分块时的进度提示，与思考过程同处一个折叠面板
    setStatus(text, newRound = false) {
      if (newRound && reasoning && !answerStarted) reasoning += '\n\n';
      status.textContent = text;
      status.hidden = !text;
      scrollToBottom();
    },
    appendReasoning(delta) {
      if (!delta) return;
      reasoning += delta;
      stream.textContent = reasoning;
      status.hidden = true;
      body.scrollTop = body.scrollHeight;
      scrollToBottom();
    },
    renderAnswer(markdown) {
      if (!answerStarted) {
        answerStarted = true;
        settleThinking();
      }
      renderMarkdown(answer, markdown);
      scrollToBottom();
    },
    finish(text) {
      if (!answerStarted) {
        answerStarted = true;
        settleThinking();
        renderMarkdown(answer, text || '');
      }
      actions.appendChild(makeAction('复制', () => navigator.clipboard.writeText(answer.textContent || ''), COPY_ICON));
      scrollToBottom();
    },
    fail(text, { retry, tone = 'danger' } = {}) {
      settleThinking();
      answer.className = tone === 'danger' ? 'stream-failure' : 'stream-note';
      answer.textContent = text;
      if (retry) actions.appendChild(makeAction('重试', retry));
      scrollToBottom();
    }
  };
}

function setStreaming(streaming) {
  sendBtn.classList.toggle('streaming', streaming);
  sendBtn.setAttribute('aria-label', streaming ? '停止生成' : '发送');
  userInput.disabled = streaming;
}

async function sendPrompt(prompt, displayText = prompt) {
  if (activeRequest) return;
  if (!settings.apiKey) {
    addMessage('error', '请先在设置中配置 API Key。');
    return;
  }
  if (!pageContent) await detectPage(true);
  if (!pageContent) {
    addMessage('error', '当前网页没有可用正文。请重新检测，或切换到普通网页后重试。', () => detectPage(true));
    return;
  }

  addMessage('user', displayText);
  const view = createAssistantStream();
  activeRequest = new AbortController();
  setStreaming(true);
  try {
    const plan = ContextPlanner.createContextPlan(pageContent, settings.contextWindowTokens);
    let text;
    if (plan.mode === 'single') {
      text = await requestText(`${prompt}\n\n请仅基于以下网页内容回答：\n${pageContent}`, view);
    } else {
      const partials = [];
      for (let index = 0; index < plan.chunks.length; index++) {
        view.setStatus(`正在阅读长网页 ${index + 1}/${plan.chunks.length}…`, true);
        const partial = await requestText(
          `你正在处理长网页的第 ${index + 1}/${plan.chunks.length} 部分。请提取与用户请求最相关的事实、观点、结构与关键细节，保留必要上下文，不要写开场白。\n\n用户请求：${prompt}\n\n网页片段：\n${plan.chunks[index]}`,
          view,
          false
        );
        partials.push(`第 ${index + 1} 部分：\n${partial}`);
      }
      view.setStatus('正在汇总全部片段…', true);
      text = await requestText(
        `${prompt}\n\n以下是长网页各部分的忠实提炼。请合并重复信息、保留关键差异，生成完整最终回答：\n\n${partials.join('\n\n')}`,
        view
      );
    }
    view.finish(text);
  } catch (error) {
    const cancelled = error.name === 'AbortError';
    view.fail(cancelled ? '已停止生成。' : `生成失败：${error.message}`, { tone: cancelled ? 'muted' : 'danger' });
  } finally {
    activeRequest = null;
    setStreaming(false);
  }
}

function requestText(content, view, streamAnswer = true) {
  return AiClient.streamChat({
    apiUrl: settings.apiUrl,
    apiKey: settings.apiKey,
    model: settings.apiModel,
    signal: activeRequest.signal,
    timeoutMs: 180000,
    messages: [{ role: 'user', content }],
    onReasoning: view ? (_reasoning, delta) => view.appendReasoning(delta) : undefined,
    onText: view && streamAnswer ? (fullText) => view.renderAnswer(fullText) : undefined
  });
}

async function handleSend() {
  const text = userInput.value.trim();
  if (!text || activeRequest) return;
  userInput.value = '';
  resizeInput();
  await sendPrompt(text);
}

async function fetchFromDefuddle(url) {
  if (!settings.allowThirdPartyExtraction) return '';
  try {
    const allowed = await chrome.permissions.contains({ origins: ['https://defuddle.md/*'] });
    if (!allowed) return '';
    const response = await fetch(`https://defuddle.md/${encodeURIComponent(url)}`, { headers: { Accept: 'text/plain' } });
    if (!response.ok) return '';
    return (await response.text()).replace(/<[^>]*>/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4_000_000);
  } catch {
    return '';
  }
}

async function detectPage(manual = false) {
  const run = ++detectionRun;
  pageContent = '';
  setPageContext(PageContext.createPageContext({ status: 'detecting', title: '正在读取当前网页' }));
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (run !== detectionRun) return;
    if (!tab?.url || PageContext.isRestrictedUrl(tab.url)) {
      setPageContext(PageContext.createPageContext({ status: 'restricted', title: tab?.title || '此页面不可访问', url: tab?.url }));
      return;
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getContent' });
    if (run !== detectionRun) return;
    pageContent = response?.content || '';
    if ((!response?.valid || pageContent.length < 500) && settings.allowThirdPartyExtraction) {
      pageContent = await fetchFromDefuddle(tab.url) || pageContent;
      if (run !== detectionRun) return;
    }
    const valid = pageContent.length >= 200;
    setPageContext(PageContext.createPageContext({ status: valid ? 'ready' : 'short', title: response?.title || tab.title, url: response?.url || tab.url, valid }));
    updatePagePlan();
  } catch (error) {
    if (run !== detectionRun) return;
    setPageContext(PageContext.createPageContext({ status: 'error', title: manual ? '重新检测失败' : '网页检测失败' }));
  }
}

chrome.runtime.onMessage.addListener((request) => {
  if (request.action === 'activePageChanged') detectPage();
});

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(Security.DEFAULT_SETTINGS, (items) => {
    settings = Security.sanitizeImportedSettings(items);
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.fontSize = settings.fontSize || 'standard';
    renderPresets();
    showWelcome();
    detectPage();
  });
});
