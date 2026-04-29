export type Platform = 'chatgpt' | 'claude' | 'gemini' | 'deepseek' | 'qwen';

export interface ExtractedMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
  model?: string;
  thinkingContent?: string;
  toolCalls?: ToolCall[];
}

export interface ToolCall {
  name: string;
  input: string;
  output?: string;
}

export interface ExtractedConversation {
  title: string;
  url: string;
  platform: Platform;
  messages: ExtractedMessage[];
  model?: string;
  createdAt?: string;
}

export type SummaryMode = 'structured' | 'condensed' | 'knowledge';

export interface SummaryResult {
  title: string;
  tags: string[];
  body: string;
}

export interface SummarizerConfig {
  provider: 'openai' | 'anthropic' | 'deepseek' | 'local' | 'custom';
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  maxTokens?: number;
}

export interface ExportConfig {
  folder: string;
  includeOriginal: boolean;
  summaryMode: SummaryMode;
}

export interface RestApiConfig {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  vault: string;
}

export interface AppSettings {
  summarizer: SummarizerConfig;
  export: ExportConfig;
  restApi: RestApiConfig;
  enabledPlatforms: Platform[];
  customPrompt: string;
}

export const DEFAULT_PROMPT = `你是一个知识管理助手。请将以下与大模型的对话总结为一篇结构化的知识库文章。

要求:
1. 生成一个简洁、描述性的标题
2. 提取核心问题和讨论要点
3. 保留关键的技术细节、代码片段和结论
4. 删除寒暄、重复、无效的交互
5. 添加3-5个适当的标签
6. 使用 Markdown 格式，结构清晰

输出格式 (严格遵循):
---TITLE---
[标题]

---TAGS---
[tag1, tag2, tag3]

---BODY---
## 核心问题
[提取的核心问题]

## 关键结论
[提取的关键结论和要点]

---

以下是对话内容:

{{conversation}}`;

export const PLATFORM_CONFIG: Record<Platform, { name: string; urlPattern: string[] }> = {
  chatgpt: { name: 'ChatGPT', urlPattern: ['https://chatgpt.com/*'] },
  claude: { name: 'Claude', urlPattern: ['https://claude.ai/*'] },
  gemini: { name: 'Gemini', urlPattern: ['https://gemini.google.com/*'] },
  deepseek: { name: 'DeepSeek', urlPattern: ['https://chat.deepseek.com/*'] },
  qwen: { name: 'Qwen', urlPattern: ['https://tongyi.aliyun.com/*', 'https://qwenlm.com/*'] },
};

export const DEFAULT_SETTINGS: AppSettings = {
  summarizer: {
    provider: 'openai',
    model: 'gpt-4o-mini',
    maxTokens: 4096,
  },
  export: {
    folder: 'Clippings/LLM Conversations',
    includeOriginal: true,
    summaryMode: 'structured',
  },
  restApi: {
    enabled: false,
    apiKey: '',
    baseUrl: 'http://127.0.0.1:27123',
    vault: '',
  },
  enabledPlatforms: ['chatgpt', 'claude', 'gemini', 'deepseek', 'qwen'],
  customPrompt: '',
};
