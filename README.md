# ChatToNote — LLM 对话知识库

一键将 ChatGPT / Claude / Gemini / DeepSeek / Qwen 对话总结为 Obsidian 知识库文章。

One-click summarization of ChatGPT / Claude / Gemini / DeepSeek / Qwen conversations into Obsidian knowledge base articles.

---

## 功能 | Features

- 🔌 **多平台提取** — 支持 5 大 LLM 平台，自动识别页面类型
- 🧠 **AI 总结** — 调用 OpenAI / Anthropic / DeepSeek 等兼容 API，3 种总结模式
- 📝 **自定义 Prompt** — 每种模式可独立编辑 Prompt 模板
- 📦 **Markdown 导出** — 浏览器下载 .md 文件，兼容 Obsidian / VS Code
- 🔗 **REST API 直写** — 通过 Obsidian Local REST API 直接写入 Vault
- 🌙 **暗色模式** — 跟随系统自动切换亮/暗主题
- ⚡ **WXT 框架** — TypeScript + React + Tailwind CSS，现代技术栈

## 支持的平台 | Supported Platforms

| 平台 | 提取方式 | 状态 |
|------|---------|------|
| **ChatGPT** | API + State + DOM | ✅ |
| **Claude** | API + DOM | ✅ |
| **Gemini** | State + DOM | ✅ |
| **DeepSeek** | API + DOM | ✅ |
| **Qwen** | State + DOM | ✅ |

## 总结模式 | Summary Modes

| 模式 | 说明 |
|------|------|
| **结构化总结** | 提取核心问题 + 关键结论，适合归档 |
| **原文精简** | 保留对话结构，按轮次精简冗余 |
| **知识提炼** | 提炼独立知识点，脱离对话上下文也能理解 |

## 项目结构 | Project Structure

```
chattonote/
├── entrypoints/
│   ├── popup/          # 弹出窗口 UI（主界面）
│   │   ├── App.tsx     # 状态编排
│   │   ├── components/ # Idle / Extracted / Summarized / Exported 步骤组件
│   │   └── hooks/      # useExport
│   ├── options/        # 设置页面
│   ├── content.ts      # 内容脚本（消息路由）
│   └── background.ts   # 后台脚本（初始化）
├── src/
│   ├── components/     # ErrorBoundary
│   ├── converter/      # HTML → Markdown（turndown）
│   ├── exporter/       # 导出（REST API / 文件下载 / YAML frontmatter）
│   ├── extractors/     # 平台提取器（per-platform adapters）
│   ├── shared/         # 类型 / Store / 工具 / HTTP 客户端
│   └── summarizer/     # Prompt 模板 + API 调用
├── wxt.config.ts       # WXT 配置
├── tsconfig.json       # TypeScript 配置
└── package.json        # 依赖与脚本
```

## 开发 | Development

### 前置要求 | Prerequisites

- **Node.js** ≥ 18
- **pnpm** ≥ 8

### 安装 | Install

```bash
pnpm install
```

### 开发模式 | Dev Mode

```bash
# Chrome
pnpm dev

# Firefox
pnpm dev:firefox
```

然后在 Chrome 地址栏输入 `chrome://extensions`，打开「开发者模式」，点击「加载已解压的扩展程序」，选择 `.output/chrome-mv3` 目录。

### 构建 | Build

```bash
# 生产构建
pnpm build

# 打包 zip
pnpm zip

# TypeScript 类型检查
pnpm compile
```

### 脚本 | Scripts

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 开发模式（Chrome，热更新） |
| `pnpm dev:firefox` | 开发模式（Firefox） |
| `pnpm build` | 生产构建 |
| `pnpm zip` | 打包 .zip |
| `pnpm compile` | TypeScript 类型检查 |
| `pnpm check` | 类型检查 + Lint |

## 配置 | Configuration

### 稳定扩展 ID

要在 zip 包中保持相同的扩展 ID（避免每次拖入都创建新扩展），生成固定密钥：

```bash
npx wxt key
```

将输出的 key 写入 `.env` 文件：

```
WXT_EXTENSION_KEY=<你的key>
```

### AI 总结设置

| 设置 | 说明 |
|------|------|
| **提供商** | OpenAI / Anthropic / DeepSeek / Ollama / 自定义 |
| **API Key** | 平台 API 密钥 |
| **模型** | 默认 `gpt-4o-mini`，支持自定义 |
| **最大 Token** | 默认 4096 |
| **Prompt 模板** | 三种模式各自可编辑，支持 `{{conversation}}` 占位符 |

### Obsidian 导出设置

| 设置 | 说明 |
|------|------|
| **输出目录** | 在 Vault 中的存放路径 |
| **包含原始对话** | 导出时附带完整原文 |
| **REST API** | 直接写入 Vault，无需下载 |

## 技术栈 | Tech Stack

| 技术 | 用途 |
|------|------|
| [WXT](https://wxt.dev) | 浏览器扩展框架 |
| [React 19](https://react.dev) | UI 框架 |
| [Tailwind CSS 4](https://tailwindcss.com) | 样式 |
| [Zustand](https://zustand-demo.pmnd.rs) | 状态管理 |
| [Turndown](https://github.com/mixmark-io/turndown) | HTML → Markdown |
| TypeScript 5 | 类型安全 |

## License

MIT
