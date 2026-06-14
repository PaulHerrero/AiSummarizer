const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const popupHtml = fs.readFileSync(path.join(__dirname, '..', 'popup.html'), 'utf8');

const optionsHtml = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
const optionsJs = fs.readFileSync(path.join(__dirname, '..', 'options.js'), 'utf8');
const popupCss = fs.readFileSync(path.join(__dirname, '..', 'popup.css'), 'utf8');
const optionsCss = fs.readFileSync(path.join(__dirname, '..', 'options.css'), 'utf8');

test('side panel keeps quick actions above a page-tab composer', () => {
  assert.match(popupHtml, /id="presetBar" class="preset-bar"/);
  assert.match(popupHtml, /id="pageStrip" class="page-context"/);
  assert.match(popupHtml, /id="userInput"/);
  assert.match(popupHtml, /id="sendBtn"/);
});

test('settings page exposes side navigation, appearance controls, and toast feedback', () => {
  assert.match(optionsHtml, /role="tablist"/);
  assert.match(optionsHtml, /role="tab"/);
  assert.match(optionsHtml, /class="settings-sidebar"/);
  assert.match(optionsHtml, /name="fontSize"/);
  assert.match(optionsHtml, /class="status-banner"/);
  assert.match(optionsHtml, /aria-atomic="true"/);
  assert.match(optionsHtml, /class="icon-action"/);
  assert.match(optionsHtml, /class="settings-group"/);
  assert.match(optionsHtml, /class="font-preview"/);
  assert.match(optionsHtml, /class="switch"/);
  assert.match(optionsJs, /setTimeout\(\(\) => \{ statusEl\.hidden = true; \}/);
  assert.match(optionsJs, /settings\.fontSize = event\.target\.value/);
});

test('prototype layout constraints stay explicit in the stylesheets', () => {
  assert.match(popupCss, /\.preset-bar\{[^}]*flex-wrap:wrap/);
  assert.match(optionsCss, /--content-width: 820px/);
  assert.match(optionsCss, /\.settings-section\[data-panel="shortcuts"\]\.active/);
  assert.match(optionsCss, /grid-template-columns: 260px minmax\(0, 1fr\)/);
  assert.match(optionsCss, /min-height: 300px/);
  assert.match(optionsCss, /font-size: var\(--preview-size\)/);
  assert.match(optionsCss, /body\[data-active-section="shortcuts"\] #saveBtn/);
  assert.doesNotMatch(optionsJs, /preset-index/);
  assert.equal((optionsCss.split('@media')[0].match(/\.settings-main\s*\{/g) || []).length, 1);
});
