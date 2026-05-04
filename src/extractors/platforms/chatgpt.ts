import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS } from './types';
import {
  collectStatePayloads, walkStateObjects, flattenStateText, normalizeWhitespace,
} from '../utils';

const TIMESTAMP_KEYS = ['create_time', 'created_at', 'timestamp', 'time', 'createdAt'];

function tryExtractTimestamp(obj: Record<string, unknown>): string | undefined {
  for (const key of TIMESTAMP_KEYS) {
    const val = obj[key];
    if (val === undefined || val === null) continue;
    if (typeof val === 'number') {
      const dt = new Date(val > 1e12 ? val : val * 1000);
      if (!isNaN(dt.getTime())) return dt.toISOString();
    }
    if (typeof val === 'string') {
      const parsed = new Date(val);
      if (!isNaN(parsed.getTime())) return parsed.toISOString();
      const num = Number(val);
      if (!isNaN(num)) {
        const dt = new Date(num > 1e12 ? num : num * 1000);
        if (!isNaN(dt.getTime())) return dt.toISOString();
      }
    }
  }
  return undefined;
}

export const chatgptAdapter: PlatformAdapter = {
  id: 'chatgpt',
  hostPatterns: ['chatgpt.com'],
  displayName: 'ChatGPT',
  userLabel: 'user',
  assistantLabel: 'assistant',
  preferStateExtraction: true,
  removableSelectors: COMMON_REMOVALS,
  headerCleanupPatterns: [/^(ChatGPT|You)\s*/i],
  preferredScrollSelectors: ['main', "[role='main']", 'article', "[data-testid^='conversation-turn-']"],
  excludedScrollSelectors: ['nav', 'aside', "[data-testid*='history']", "[data-testid*='sidebar']", "[class*='sidebar']"],
  strategies: [
    {
      id: 'role-attributes',
      messageSelectors: ["[data-message-author-role]", "[data-testid^='conversation-turn-']"],
      contentSelectors: ['.prose', '[data-message-author-role]'],
    },
    {
      id: 'article-blocks',
      messageSelectors: ['article'],
      contentSelectors: ['.prose', 'article'],
    },
    {
      id: 'generic-articles',
      messageSelectors: ["[role='article']"],
      contentSelectors: ['.prose', "[role='article']"],
    },
  ],
  extractFromState(globalObject) {
    const messages: ExtractedMessage[] = [];
    const seen = new Set<string>();

    collectStatePayloads(globalObject).forEach(({ value }) => {
      walkStateObjects(value, (node) => {
        const msg = (node['message'] && typeof node['message'] === 'object' ? node['message'] : node) as Record<string, unknown>;
        const role = (msg as Record<string, unknown>)['author'] && typeof (msg as Record<string, unknown>)['author'] === 'object'
          ? ((msg as Record<string, unknown>)['author'] as Record<string, unknown>)['role']
          : msg['role'] || '';
        if (role !== 'user' && role !== 'assistant') return;

        const content = normalizeWhitespace(
          flattenStateText(msg['content']) ||
          flattenStateText(msg['parts']) ||
          flattenStateText(msg),
        );
        if (!content) return;

        const key = `${msg['id'] || role}:${content.slice(0, 160)}`;
        if (seen.has(key)) return;
        seen.add(key);

        const timestamp = tryExtractTimestamp(msg as Record<string, unknown>) || tryExtractTimestamp(node);
        messages.push({ role: role as 'user' | 'assistant', content, timestamp });
      });
    });

    return { messages, strategyId: 'chatgpt-state' };
  },
  inferAuthor(messageNode, authorElement, textContent) {
    const role = messageNode.getAttribute('data-message-author-role')
      || authorElement?.getAttribute('data-message-author-role');
    if (role === 'user' || role === 'assistant') return role;
    if (/^you\b/i.test(textContent)) return 'user';
    if (/chatgpt/i.test(textContent)) return 'assistant';
    return null;
  },
};
