# 页读

页读是一款基于 Chrome Manifest V3 的 AI 网页阅读助手。它在浏览器侧边栏中提取当前网页正文，并通过用户配置的 OpenAI 兼容 API 完成摘要、笔记整理和页面问答。

## 主要功能

- 自动检测当前活动网页，基于页面内容直接进行 AI 对话
- 支持一键总结网页，也可针对当前页面自由提问
- 支持自定义快捷指令，将常用提示词配置为可重复使用的一键操作
- 自动分块处理长网页，并汇总生成完整结果
- 支持自定义 OpenAI 兼容 API、模型和上下文长度，默认使用 DeepSeek `deepseek-flash`（1M 上下文）

## 安装使用

### 方式一：下载 Release 安装包（推荐）

1. 前往 [Releases](https://github.com/tunggian/AiSummarizer/releases) 下载最新的 `AiSummarizer-v3.0.0.zip`。
2. 解压到任意固定目录，解压后是一个 `AiSummarizer` 文件夹，内含 `manifest.json`。
3. 打开 Chrome 的 `chrome://extensions/`，开启右上角的“开发者模式”。
4. 点击“加载已解压的扩展程序”，选择上一步解压出的 `AiSummarizer` 文件夹。
5. 打开扩展设置，API 地址与模型名称已预填 DeepSeek 默认值，只需在 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 申请 API Key 并填入，然后保存。

Release 包只包含扩展运行必需的文件，没有测试和开发文档。

### 方式二：克隆源码

1. `git clone https://github.com/tunggian/AiSummarizer.git`
2. 从上面的第 3 步起操作，加载时选择仓库目录。

## 安全与隐私

- API Key 仅保存在 Chrome 扩展本地存储中。
- 配置导出默认不包含 API Key。
- API 地址必须使用 HTTPS，仅本地开发地址允许 HTTP。
- 扩展通过 `activeTab` 权限提取用户当前打开的页面。
- 第三方网页提取默认关闭，开启后仅在本地提取失败时发送当前网页 URL。

请勿将包含真实 API Key 的配置文件、截图或日志提交到仓库。

## 开发

项目使用原生 HTML、CSS 和 JavaScript，无需构建步骤。加载扩展后，可在普通文章、长网页、受限页面和标签切换场景中进行手动验证。

## 项目结构

- `manifest.json`：Chrome 扩展清单
- `popup.*`：侧边栏界面与交互
- `options.*`：设置页面
- `content.js`：网页正文提取
- `ai-client.js`：OpenAI 兼容流式请求
- `context-planner.js`：长文本上下文规划
- `security.js`：设置校验与安全策略

## 更新日志

### 2026-09-12
- **变更**：取消"正在连接模型…"文字状态提示，改为在回答气泡内实时打印模型思考过程（`reasoning_content` / `reasoning` / `thinking` / `reasoning_details` 等字段）
- **新增**：思考过程以可折叠面板呈现，正式回答开始输出时自动折叠，用户可随时点击展开回看；模型未返回思维链时面板自动隐藏
- **变更**：长网页分块处理的进度提示（第 N/M 部分、汇总中）移入同一折叠面板，与思考过程排在一起
- **变更**：默认 API 与模型改为 DeepSeek 官方接口（`https://api.deepseek.com/chat/completions`）与 `deepseek-flash`，上下文长度默认 1M；DeepSeek 思考模式默认开启，思考面板开箱即用
- **变更**：设置页补充 DeepSeek 默认地址与可用模型提示，上下文长度推荐项由 128K 调整为 1M
- **发布**：新增 v3.0.0 Release，提供解压后可直接在 Chrome 加载的 zip 包（仅含扩展运行必需文件）

### 2026-07-26
- **修复**：流式生成中的复制按钮因闭包捕获初始占位文本（"正在连接模型…"），点击复制到的不是生成结果；改为动态读取 DOM 当前内容
- **新增**：header 区域增加缩小/放大字号按钮，支持 4 档切换（12px / 13px / 14px / 16px），缩放结果持久化到本地存储
