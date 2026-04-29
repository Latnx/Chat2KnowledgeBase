import type { ExtractedConversation, SummarizerConfig, SummaryMode, SummaryResult } from '../shared/types';
import { structuredPrompt, condensedPrompt, knowledgePrompt, formatConversation } from './prompts';

function buildPrompt(conversation: ExtractedConversation, mode: SummaryMode, modePrompt?: string): string {
  const formatted = formatConversation(conversation);
  if (modePrompt && modePrompt.trim()) {
    return modePrompt.replace(/\{\{conversation\}\}/g, formatted);
  }
  switch (mode) {
    case 'structured':
      return structuredPrompt(conversation);
    case 'condensed':
      return condensedPrompt(conversation);
    case 'knowledge':
      return knowledgePrompt(conversation);
  }
}

function parseSummary(raw: string): SummaryResult {
  const titleMatch = raw.match(/---TITLE---\s*\n([\s\S]*?)\n\s*---TAGS---/);
  const tagsMatch = raw.match(/---TAGS---\s*\n([\s\S]*?)\n\s*---BODY---/);
  const bodyMatch = raw.match(/---BODY---\s*\n([\s\S]*)/);

  const title = titleMatch?.[1]?.trim() ?? '未命名总结';
  const tagsRaw = tagsMatch?.[1]?.trim() ?? '';
  const tags = tagsRaw
    .replace(/[\[\]]/g, '')
    .split(/[,，、]/)
    .map(t => t.trim())
    .filter(Boolean);
  const body = bodyMatch?.[1]?.trim() ?? raw;

  return { title, tags, body };
}

interface OpenAICompatibleDefaults {
  baseUrl: string;
  model: string;
  errorPrefix: string;
}

const PROVIDER_DEFAULTS: Record<string, OpenAICompatibleDefaults> = {
  openai: { baseUrl: 'https://api.openai.com', model: 'gpt-4o-mini', errorPrefix: 'OpenAI API' },
  deepseek: { baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', errorPrefix: 'DeepSeek API' },
  local: { baseUrl: 'http://localhost:11434', model: 'llama3', errorPrefix: 'Local API' },
  custom: { baseUrl: '', model: 'llama3', errorPrefix: 'Custom API' },
};

const DEFAULT_TIMEOUT_MS = 60_000;

async function callOpenAICompatible(
  prompt: string,
  config: SummarizerConfig,
  defaults: OpenAICompatibleDefaults,
): Promise<string> {
  const baseUrl = (config.baseUrl || defaults.baseUrl).replace(/\/+$/, '');
  const url = `${baseUrl}/v1/chat/completions`;
  const model = config.model || defaults.model;

  const body: Record<string, unknown> = {
    model,
    messages: [{ role: 'user', content: prompt }],
  };
  if (config.maxTokens) body['max_tokens'] = config.maxTokens;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers['Authorization'] = `Bearer ${config.apiKey}`;

  const timeoutMs = config.timeoutMs || DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`${defaults.errorPrefix} error ${res.status}: ${text || res.statusText}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      throw new Error(`${defaults.errorPrefix} returned unexpected response format`);
    }
    return content;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`${defaults.errorPrefix} request timed out after ${timeoutMs / 1000}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callAnthropic(prompt: string, config: SummarizerConfig): Promise<string> {
  const baseUrl = config.baseUrl?.replace(/\/+$/, '') ?? 'https://api.anthropic.com';
  const url = `${baseUrl}/v1/messages`;
  const model = config.model || 'claude-sonnet-4-20250514';
  const maxTokens = config.maxTokens || 4096;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': config.apiKey ?? '',
    'anthropic-version': '2023-06-01',
  };

  const body = {
    model,
    max_tokens: maxTokens,
    messages: [{ role: 'user', content: prompt }],
  };

  const timeoutMs = config.timeoutMs || DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Anthropic API error ${res.status}: ${text || res.statusText}`);
    }

    const data = await res.json();
    const content = data?.content?.[0]?.text;
    if (typeof content !== 'string') {
      throw new Error('Anthropic API returned unexpected response format');
    }
    return content;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`Anthropic API request timed out after ${timeoutMs / 1000}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function summarize(
  conversation: ExtractedConversation,
  config: SummarizerConfig,
  mode: SummaryMode,
  modePrompt?: string,
): Promise<SummaryResult> {
  const prompt = buildPrompt(conversation, mode, modePrompt);

  let raw: string;
  try {
    switch (config.provider) {
      case 'anthropic':
        raw = await callAnthropic(prompt, config);
        break;
      case 'openai':
      case 'deepseek':
      case 'local':
      case 'custom': {
        const defaults = PROVIDER_DEFAULTS[config.provider];
        if (!defaults) throw new Error(`Unknown provider: ${config.provider}`);
        raw = await callOpenAICompatible(prompt, config, defaults);
        break;
      }
      default:
        throw new Error(`Unknown provider: ${config.provider}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('429')) {
      throw new Error('请求过于频繁，请稍后重试');
    }
    if (message.includes('401') || message.includes('403')) {
      throw new Error('API 密钥无效或无权限，请检查配置');
    }
    if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
      throw new Error('网络连接失败，请检查网络或 API 地址');
    }
    throw new Error(`总结失败: ${message}`);
  }

  return parseSummary(raw);
}
