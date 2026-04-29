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
  timeoutMs?: number;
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
  modePrompts: Record<SummaryMode, string>;
}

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
  modePrompts: {
    structured: '',
    condensed: '',
    knowledge: '',
  },
};
