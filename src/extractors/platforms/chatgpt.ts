import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS } from './types';
import {
  collectStatePayloads, walkStateObjects, flattenStateText, normalizeWhitespace,
} from '../utils';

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

        messages.push({ role: role as 'user' | 'assistant', content });
      });
    });

    return { messages, strategyId: 'chatgpt-state' };
  },
  inferAuthor(messageNode, _authorElement, textContent) {
    const role = messageNode.getAttribute('data-message-author-role');
    if (role === 'user' || role === 'assistant') return role;
    if (/^you\b/i.test(textContent)) return 'user';
    if (/chatgpt/i.test(textContent)) return 'assistant';
    return null;
  },
};
