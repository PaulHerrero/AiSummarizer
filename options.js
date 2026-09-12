let settings = { ...Security.DEFAULT_SETTINGS };
let selectedPreset = -1;
let statusTimer = null;

const statusEl = document.getElementById('status');
const presetList = document.getElementById('presetList');
const shortcutForm = document.getElementById('shortcutForm');
const shortcutEmpty = document.getElementById('shortcutEmpty');
const presetLabel = document.getElementById('presetLabel');
const presetPrompt = document.getElementById('presetPrompt');

const sectionCopy = {
  connection: ['模型连接', '默认连接 DeepSeek，也可换成其他 OpenAI 兼容服务。'],
  context: ['上下文处理', '控制长网页如何发送给模型。'],
  privacy: ['隐私与安全', '管理网络权限和配置导出。'],
  appearance: ['外观', '选择适合你的阅读强调色。'],
  shortcuts: ['快捷指令', '管理侧边栏中的常用操作。']
};

document.getElementById('settingsNav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-section]');
  if (!button) return;
  document.querySelectorAll('.tab').forEach((item) => {
    const active = item === button;
    item.classList.toggle('active', active);
    item.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.settings-section').forEach((panel) => panel.classList.toggle('active', panel.dataset.panel === button.dataset.section));
  document.getElementById('sectionTitle').textContent = sectionCopy[button.dataset.section][0];
  document.getElementById('sectionDescription').textContent = sectionCopy[button.dataset.section][1];
  document.body.dataset.activeSection = button.dataset.section;
});
document.getElementById('settingsNav').addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const tabs = [...document.querySelectorAll('.tab')];
  const current = tabs.indexOf(document.activeElement);
  if (current < 0) return;
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  tabs[(current + direction + tabs.length) % tabs.length].click();
  tabs[(current + direction + tabs.length) % tabs.length].focus();
});

document.getElementById('saveBtn').addEventListener('click', saveOptions);
document.getElementById('testBtn').addEventListener('click', testConfig);
document.getElementById('toggleApiKeyBtn').addEventListener('click', toggleApiKey);
document.getElementById('exportBtn').addEventListener('click', exportOptions);
document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', importOptions);
document.getElementById('addPresetBtn').addEventListener('click', addPreset);
document.getElementById('deletePresetBtn').addEventListener('click', deletePreset);
document.getElementById('movePresetUpBtn').addEventListener('click', () => movePreset(-1));
document.getElementById('movePresetDownBtn').addEventListener('click', () => movePreset(1));
document.getElementById('backBtn').addEventListener('click', () => window.close());
presetLabel.addEventListener('input', syncSelectedPreset);
presetPrompt.addEventListener('input', syncSelectedPreset);
document.querySelectorAll('input[name="theme"]').forEach((input) => input.addEventListener('change', (event) => {
  document.documentElement.dataset.theme = event.target.value;
}));
document.querySelectorAll('input[name="fontSize"]').forEach((input) => input.addEventListener('change', (event) => {
  document.documentElement.dataset.fontSize = event.target.value;
  settings.fontSize = event.target.value;
}));

let draggedPreset = -1;
let holdTimer = null;

function showStatus(message, error = false) {
  clearTimeout(statusTimer);
  statusEl.textContent = message;
  statusEl.classList.toggle('error', error);
  statusEl.hidden = !message;
  if (message) statusTimer = setTimeout(() => { statusEl.hidden = true; }, error ? 5000 : 2600);
}

function renderPresetList() {
  presetList.replaceChildren();
  settings.presets.forEach((preset, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `preset-row${index === selectedPreset ? ' selected' : ''}`;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(index === selectedPreset));
    const copy = document.createElement('span');
    copy.className = 'preset-copy';
    const label = document.createElement('b');
    label.textContent = preset.label || '未命名指令';
    copy.append(label);
    button.append(copy);
    button.addEventListener('click', () => selectPreset(index));
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      holdTimer = setTimeout(() => {
        draggedPreset = index;
        button.draggable = true;
        button.classList.add('drag-ready');
      }, 280);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => button.addEventListener(type, () => clearTimeout(holdTimer)));
    button.addEventListener('dragstart', (event) => {
      if (draggedPreset < 0) return event.preventDefault();
      event.dataTransfer.effectAllowed = 'move';
      button.classList.add('dragging');
    });
    button.addEventListener('dragover', (event) => {
      if (draggedPreset < 0) return;
      event.preventDefault();
      button.classList.add('drag-over');
    });
    button.addEventListener('dragleave', () => button.classList.remove('drag-over'));
    button.addEventListener('drop', (event) => {
      event.preventDefault();
      const moved = settings.presets.splice(draggedPreset, 1)[0];
      settings.presets.splice(index, 0, moved);
      selectedPreset = index;
      draggedPreset = -1;
      renderPresetList();
    });
    button.addEventListener('dragend', () => {
      draggedPreset = -1;
      renderPresetList();
    });
    presetList.appendChild(button);
  });
}

function selectPreset(index) {
  selectedPreset = index;
  const preset = settings.presets[index];
  shortcutEmpty.hidden = Boolean(preset);
  shortcutForm.hidden = !preset;
  if (preset) {
    presetLabel.value = preset.label;
    presetPrompt.value = preset.prompt;
  }
  renderPresetList();
}

function syncSelectedPreset() {
  if (selectedPreset < 0) return;
  settings.presets[selectedPreset] = { label: presetLabel.value.slice(0, 40), prompt: presetPrompt.value.slice(0, 4000) };
  renderPresetList();
}

function addPreset() {
  settings.presets.push({ label: '新快捷指令', prompt: '' });
  selectPreset(settings.presets.length - 1);
  presetLabel.focus();
  presetLabel.select();
}

function deletePreset() {
  if (selectedPreset < 0) return;
  settings.presets.splice(selectedPreset, 1);
  selectPreset(Math.min(selectedPreset, settings.presets.length - 1));
}

function movePreset(direction) {
  const target = selectedPreset + direction;
  if (selectedPreset < 0 || target < 0 || target >= settings.presets.length) return;
  [settings.presets[selectedPreset], settings.presets[target]] = [settings.presets[target], settings.presets[selectedPreset]];
  selectPreset(target);
}

function collectOptions() {
  const selectedContext = document.querySelector('input[name="contextWindowTokens"]:checked');
  return Security.sanitizeImportedSettings({
    ...settings,
    apiUrl: document.getElementById('apiUrl').value,
    apiKey: document.getElementById('apiKey').value,
    apiModel: document.getElementById('apiModel').value,
    contextWindowTokens: Number(selectedContext?.value || 1048576),
    theme: document.querySelector('input[name="theme"]:checked')?.value || 'pine',
    fontSize: document.querySelector('input[name="fontSize"]:checked')?.value || 'standard',
    allowThirdPartyExtraction: document.getElementById('allowThirdPartyExtraction').checked,
    includeApiKeyInExport: document.getElementById('includeApiKeyInExport').checked
  });
}

function permissionPattern(apiUrl) {
  const url = new URL(apiUrl);
  return `${url.protocol}//${url.host}/*`;
}

async function saveOptions() {
  const validation = Security.validateApiUrl(document.getElementById('apiUrl').value);
  if (!validation.valid) return showStatus(validation.message, true);
  try {
    settings = collectOptions();
    const origins = [permissionPattern(settings.apiUrl)];
    if (settings.allowThirdPartyExtraction) origins.push('https://defuddle.md/*');
    if (!await chrome.permissions.request({ origins })) return showStatus('未授予所需的网络访问权限。', true);
    await chrome.storage.local.set(settings);
    showStatus('已保存');
  } catch (error) {
    showStatus(`保存失败：${error.message}`, true);
  }
}

async function testConfig() {
  const config = collectOptions();
  const validation = Security.validateApiUrl(config.apiUrl);
  if (!validation.valid) return showStatus(validation.message, true);
  if (!config.apiKey) return showStatus('请先输入 API Key。', true);
  const button = document.getElementById('testBtn');
  button.disabled = true;
  showStatus('正在测试连接…');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    if (!await chrome.permissions.request({ origins: [permissionPattern(config.apiUrl)] })) throw new Error('未授予 API 地址访问权限');
    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
      // 思考模式下的推理 token 会占用输出预算，max_tokens 过小会拿到空正文
      body: JSON.stringify({ model: config.apiModel, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 200 }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    showStatus('连接成功');
  } catch (error) {
    showStatus(error.name === 'AbortError' ? '连接超时，请检查地址与网络。' : `连接失败：${error.message}`, true);
  } finally {
    clearTimeout(timeout);
    button.disabled = false;
  }
}

function toggleApiKey() {
  const input = document.getElementById('apiKey');
  input.type = input.type === 'password' ? 'text' : 'password';
  const button = document.getElementById('toggleApiKeyBtn');
  button.classList.toggle('visible', input.type === 'text');
  button.setAttribute('aria-label', input.type === 'password' ? '显示 API Key' : '隐藏 API Key');
  button.title = button.getAttribute('aria-label');
}

async function exportOptions() {
  const saved = await chrome.storage.local.get(Security.DEFAULT_SETTINGS);
  const includeKey = Boolean(saved.includeApiKeyInExport);
  if (includeKey && !confirm('导出的文件将包含 API Key。请勿公开分享。继续导出吗？')) return;
  const blob = new Blob([JSON.stringify(Security.settingsForExport(saved, includeKey), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'yedu-settings.json';
  anchor.click();
  URL.revokeObjectURL(url);
  showStatus(includeKey ? '已导出，包含密钥' : '已安全导出，不包含密钥');
}

function importOptions(event) {
  const file = event.target.files[0];
  if (!file || file.size > 1024 * 1024) return showStatus('导入文件无效或超过 1 MB。', true);
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      settings = Security.sanitizeImportedSettings(JSON.parse(reader.result));
      await chrome.storage.local.set(settings);
      renderOptions();
      showStatus('已导入，请保存以授权 API 地址');
    } catch {
      showStatus('导入失败：文件不是有效配置。', true);
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function renderOptions() {
  document.getElementById('apiUrl').value = settings.apiUrl;
  document.getElementById('apiKey').value = settings.apiKey;
  document.getElementById('apiModel').value = settings.apiModel;
  document.querySelector(`input[name="contextWindowTokens"][value="${settings.contextWindowTokens}"]`).checked = true;
  document.querySelector(`input[name="theme"][value="${settings.theme}"]`).checked = true;
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.fontSize = settings.fontSize || 'standard';
  document.querySelector(`input[name="fontSize"][value="${settings.fontSize || 'standard'}"]`).checked = true;
  document.getElementById('allowThirdPartyExtraction').checked = settings.allowThirdPartyExtraction;
  document.getElementById('includeApiKeyInExport').checked = settings.includeApiKeyInExport;
  selectPreset(settings.presets.length ? 0 : -1);
}

document.addEventListener('DOMContentLoaded', () => {
  document.body.dataset.activeSection = 'connection';
  chrome.storage.local.get(Security.DEFAULT_SETTINGS, (items) => {
    settings = Security.sanitizeImportedSettings(items);
    renderOptions();
  });
});
