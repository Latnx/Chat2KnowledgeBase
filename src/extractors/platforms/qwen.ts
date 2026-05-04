import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS, addMessage } from './types';
import {
  collectStatePayloads, walkStateObjects, flattenStateText, normalizeWhitespace,
} from '../utils';

const TIMESTAMP_FIELDS = ['timestamp', 'time', 'createTime', 'created_at', 'date'];

function extractTimestamp(node: Record<string, unknown>): string | undefined {
  for (const field of TIMESTAMP_FIELDS) {
    const raw = node[field];
    if (raw == null || (typeof raw === 'string' && !raw.trim())) continue;
    const iso = toISOString(raw);
    if (iso) return iso;
  }
  return undefined;
}

function toISOString(raw: unknown): string | undefined {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return undefined;
    const ms = raw > 1e12 ? raw : raw * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const num = Number(trimmed);
    if (!Number.isNaN(num) && num > 0 && Number.isFinite(num)) {
      const ms = num > 1e12 ? num : num * 1000;
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
    }
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  return undefined;
}

export const qwenAdapter: PlatformAdapter = {
  id: 'qwen',
  hostPatterns: ['tongyi.aliyun.com', 'qwenlm.com'],
  displayName: 'Qwen',
  userLabel: 'user',
  assistantLabel: 'assistant',
  preferStateExtraction: true,
  removableSelectors: COMMON_REMOVALS,
  headerCleanupPatterns: [/\s*[-–—]\s*(通义千问|Qwen|通义|Tongyi)\s*$/i, /\|\s*(通义千问|Qwen|通义|Tongyi)/gi],
  preferredScrollSelectors: ['main', "[role='main']", "[class*='chat']", "[class*='conversation']"],
  excludedScrollSelectors: ['nav', 'aside', "[class*='sidebar']"],
  strategies: [
    {
      id: 'qwen-generic',
      messageSelectors: [
        "[class*='message-item']", "[class*='messageItem']",
        "[class*='chat-item']", "[role='article']", 'article',
      ],
      contentSelectors: ['.prose', '.markdown', "[class*='content']", "[class*='text']"],
    },
    {
      id: 'qwen-data',
      messageSelectors: ['[data-role]', '[data-author]', "[data-type]"],
      contentSelectors: ['.prose', '.markdown', "[class*='content']"],
    },
  ],
  extractFromState(globalObject) {
    const messages: ExtractedMessage[] = [];
    const seen = new Set<string>();

    const resolveRole = (raw: string): 'user' | 'assistant' | null => {
      const r = `${raw}`.toLowerCase();
      if (r === 'user' || r === 'human') return 'user';
      if (r === 'assistant' || r === 'ai' || r === 'bot' || r === 'model') return 'assistant';
      return null;
    };

    collectStatePayloads(globalObject).forEach(({ value }) => {
      walkStateObjects(value, (node) => {
        const ts = extractTimestamp(node);

        const role = resolveRole(String(node['role'] || node['sender'] || node['type'] || ''));
        if (role) {
          const content = normalizeWhitespace(
            flattenStateText(node['content']) ||
            flattenStateText(node['text']) ||
            flattenStateText(node['message']),
          );
          addMessage(messages, seen, role, content, ts);
        }

        if (typeof node['question'] === 'string' && String(node['question']).trim()) {
          addMessage(messages, seen, 'user', normalizeWhitespace(node['question'] as string), ts);
        }
        if (typeof node['answer'] === 'string' && String(node['answer']).trim()) {
          addMessage(messages, seen, 'assistant', normalizeWhitespace(node['answer'] as string), ts);
        }
      });
    });

    return { messages, strategyId: 'qwen-state' };
  },
  inferAuthor(messageNode, authorElement, textContent) {
    const role = messageNode.getAttribute('data-role') || messageNode.getAttribute('data-author') || messageNode.getAttribute('data-type')
      || authorElement?.getAttribute('data-role') || authorElement?.getAttribute('data-author') || authorElement?.getAttribute('data-type');
    if (role === 'user' || role === 'human') return 'user';
    if (role === 'assistant' || role === 'ai' || role === 'bot') return 'assistant';
    if (/^(你|我).*[?？]/.test(textContent)) return 'user';
    return null;
  },
};
