# AI 阅读助手现代化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为浏览器扩展增加当前页面识别，修复永久 Loading，收紧安全边界，并统一重做侧边栏与设置页。

**Architecture:** 将当前集中在 `popup.js` 与 `options.js` 中的可测试逻辑拆分为 AI 流处理、页面上下文和安全校验三个小模块。浏览器页面仍使用原生 HTML/CSS/JS，后台服务负责标签页变化通知，UI 只协调状态与渲染。

**Tech Stack:** Chrome Extension Manifest V3、原生 JavaScript、HTML/CSS、Node.js 内置 `node:test`

---

### Task 1: 建立测试基线与安全配置模块

**Files:**
- Create: `package.json`
- Create: `security.js`
- Create: `tests/security.test.js`
- Modify: `manifest.json`

- [ ] **Step 1: 写 URL 校验、导入白名单和默认设置的失败测试**
- [ ] **Step 2: 运行 `npm test`，确认测试因缺少 `security.js` 实现失败**
- [ ] **Step 3: 实现 `validateApiUrl`、`sanitizeImportedSettings`、`DEFAULT_SETTINGS`**
- [ ] **Step 4: 将 Manifest 主机权限缩小为 `https://defuddle.md/*`，版本升级到 `3.0.0`**
- [ ] **Step 5: 运行 `npm test`，确认安全模块测试通过**

### Task 2: 实现可测试的页面上下文状态

**Files:**
- Create: `page-context.js`
- Create: `tests/page-context.test.js`
- Modify: `content.js`

- [ ] **Step 1: 写受限 URL、域名提取、单行提示和状态映射的失败测试**
- [ ] **Step 2: 运行 `npm test`，确认页面上下文测试失败**
- [ ] **Step 3: 实现页面上下文纯函数，并让 `content.js` 返回统一元数据**
- [ ] **Step 4: 运行 `npm test`，确认页面上下文测试通过**

### Task 3: 修复流式 AI 请求永久 Loading

**Files:**
- Create: `ai-client.js`
- Create: `tests/ai-client.test.js`
- Modify: `popup.js`

- [ ] **Step 1: 写 SSE 跨块、CRLF、结束残余数据、空响应、超时和取消的失败测试**
- [ ] **Step 2: 运行 `npm test`，确认 AI 客户端测试失败**
- [ ] **Step 3: 实现带首字节超时、整体超时和取消能力的流式客户端**
- [ ] **Step 4: 将 `popup.js` 接入 AI 客户端，并确保所有路径在 `finally` 恢复发送状态**
- [ ] **Step 5: 运行 `npm test`，确认 AI 客户端测试通过**

### Task 4: 增加当前页面自动检测与刷新

**Files:**
- Modify: `background.js`
- Modify: `popup.js`
- Modify: `popup.html`

- [ ] **Step 1: 写页面切换后旧正文必须清空的失败测试**
- [ ] **Step 2: 让后台监听 `tabs.onActivated` 和 `tabs.onUpdated` 并发送刷新消息**
- [ ] **Step 3: 在输入框上方加入单行页面提示和重新检测按钮**
- [ ] **Step 4: 接入检测中、已就绪、内容较少、受限与失败状态**
- [ ] **Step 5: 运行 `npm test`，确认页面切换状态测试通过**

### Task 5: 重做侧边栏 Editorial Calm UI

**Files:**
- Create: `popup.css`
- Modify: `popup.html`
- Modify: `popup.js`

- [ ] **Step 1: 将内联样式迁移到 `popup.css`，建立颜色、字号、间距和动效变量**
- [ ] **Step 2: 重构顶部栏、欢迎态、消息、快捷指令、单行页面提示与输入区**
- [ ] **Step 3: 将 Loading 按钮改为停止按钮，并加入可访问标签与可见焦点**
- [ ] **Step 4: 移除 emoji 结构图标，统一使用内联 SVG**
- [ ] **Step 5: 验证 320px 至 500px 宽度下无横向滚动**

### Task 6: 重做设置页并强化隐私交互

**Files:**
- Create: `options.css`
- Modify: `options.html`
- Modify: `options.js`
- Modify: `tests/security.test.js`

- [ ] **Step 1: 写第三方提取默认关闭、导出默认排除密钥和导入过滤的失败测试**
- [ ] **Step 2: 重构设置页为模型连接、隐私与安全、界面和快捷指令分区**
- [ ] **Step 3: 接入安全 URL 校验、授权开关、安全导入与默认脱敏导出**
- [ ] **Step 4: 为保存、测试、导入和导出实现明确的处理中及结果反馈**
- [ ] **Step 5: 运行 `npm test`，确认设置安全行为通过**

### Task 7: 安全渲染与错误恢复

**Files:**
- Modify: `popup.js`
- Modify: `marked.min.js` usage configuration in `popup.js`
- Create: `tests/rendering.test.js`

- [ ] **Step 1: 写错误文本和模型 HTML 不得直接注入 DOM 的失败测试**
- [ ] **Step 2: 使用 DOM API 渲染错误，配置 Markdown 禁止原始 HTML**
- [ ] **Step 3: 为网络错误、超时、取消、空响应加入恢复操作**
- [ ] **Step 4: 运行 `npm test`，确认安全渲染测试通过**

### Task 8: 文档与完整验证

**Files:**
- Modify: `README.md`

- [ ] **Step 1: 更新功能、权限、第三方数据发送、API Key 存储和 GitHub 发布说明**
- [ ] **Step 2: 运行 `npm test`，确认全部自动化测试通过**
- [ ] **Step 3: 运行 `node --check` 检查所有 JavaScript 文件语法**
- [ ] **Step 4: 在 Chrome 中重新加载扩展，验证普通页、受限页、标签切换、取消、超时和设置流程**
- [ ] **Step 5: 检查 Manifest、扩展控制台和页面控制台无警告或错误**

