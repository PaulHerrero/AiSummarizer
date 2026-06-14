# 页读

页读是一款基于 Chrome Manifest V3 的 AI 网页阅读助手。它在浏览器侧边栏中提取当前网页正文，并通过用户配置的 OpenAI 兼容 API 完成摘要、笔记整理和页面问答。

## 主要功能

- 自动检测当前活动网页和页面切换
- 一键总结、整理笔记和自由提问
- 流式回复、主动停止、超时处理和错误重试
- 长网页自动分块处理并汇总结果
- 支持自定义 OpenAI 兼容 API、模型和上下文长度
- 支持主题、字号和快捷指令配置

## 安装使用

1. 下载或克隆此仓库。
2. 打开 Chrome 的 `chrome://extensions/`。
3. 开启右上角的“开发者模式”。
4. 点击“加载已解压的扩展程序”，选择仓库目录。
5. 打开扩展设置，填写 API 地址、API Key 和模型名称。

## 安全与隐私

- API Key 仅保存在 Chrome 扩展本地存储中。
- 配置导出默认不包含 API Key。
- API 地址必须使用 HTTPS，仅本地开发地址允许 HTTP。
- 扩展通过 `activeTab` 权限提取用户当前打开的页面。
- 第三方网页提取默认关闭，开启后仅在本地提取失败时发送当前网页 URL。

请勿将包含真实 API Key 的配置文件、截图或日志提交到仓库。

## 开发

项目使用原生 HTML、CSS 和 JavaScript，无需构建步骤。

```powershell
npm test
```

加载扩展后，可在普通文章、长网页、受限页面和标签切换场景中进行手动验证。

## 项目结构

- `manifest.json`：Chrome 扩展清单
- `popup.*`：侧边栏界面与交互
- `options.*`：设置页面
- `content.js`：网页正文提取
- `ai-client.js`：OpenAI 兼容流式请求
- `context-planner.js`：长文本上下文规划
- `security.js`：设置校验与安全策略
- `tests/`：Node.js 测试
