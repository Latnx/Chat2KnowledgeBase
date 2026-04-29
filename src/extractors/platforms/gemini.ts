import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS, addMessage } from './types';
import {
  collectStatePayloads, walkStateObjects, flattenStateText, normalizeWhitespace,
} from '../utils';

export const geminiAdapter: PlatformAdapter = {
  id: 'gemini',
  hostPatterns: ['gemini.google.com'],
  displayName: 'Gemini',
  userLabel: 'user',
  assistantLabel: 'assistant',
  preferStateExtraction: true,
  removableSelectors: COMMON_REMOVALS,
  headerCleanupPatterns: [/^(You said|Gemini said|Google Gemini|Draft \d+|View other drafts)\s*/gi],
  preferredScrollSelectors: ['main', "[role='main']", '.conversation-container'],
  excludedScrollSelectors: ['nav', 'aside', "[class*='sidebar']"],
  strategies: [
    {
      id: 'semantic-tags',
      messageSelectors: ['user-query', 'model-response'],
      contentSelectors: ['.query-text', '.message-content', '.markdown', '.model-response-text'],
    },
    {
      id: 'conversation-blocks',
      messageSelectors: ['.query-content', '.model-response', "[role='article']"],
      contentSelectors: ['.query-text', '.message-content', '.message-content-inner', '.markdown'],
    },
  ],
  extractFromState(globalObject) {
    const messages: ExtractedMessage[] = [];
    const seen = new Set<string>();

    collectStatePayloads(globalObject).forEach(({ value }) => {
      walkStateObjects(value, (node) => {
        if (typeof node['query'] === 'string' && String(node['query']).trim()) {
          addMessage(messages, seen, 'user', normalizeWhitespace(node['query'] as string));
        }
        if (typeof node['response'] === 'string' && String(node['response']).trim()) {
          addMessage(messages, seen, 'assistant', normalizeWhitespace(node['response'] as string));
        }

        const rawRole = `${node['author'] || node['role'] || node['sender'] || ''}`.toLowerCase();
        const role =
          rawRole === 'user' || rawRole === 'human' ? 'user' as const
          : rawRole === 'model' || rawRole === 'assistant' || rawRole === 'gemini' ? 'assistant' as const
          : null;
        if (!role) return;

        const content = normalizeWhitespace(
          flattenStateText(node['content']) ||
          flattenStateText(node['parts']) ||
          flattenStateText(node['text']) ||
          flattenStateText(node['message']),
        );
        addMessage(messages, seen, role, content);
      });
    });

    return { messages, strategyId: 'gemini-state' };
  },
  inferAuthor(messageNode, _authorElement, textContent) {
    if (messageNode.tagName === 'USER-QUERY' || messageNode.classList.contains('query-content')) return 'user';
    if (messageNode.tagName === 'MODEL-RESPONSE' || messageNode.classList.contains('model-response')) return 'assistant';
    if (/you said/i.test(textContent)) return 'user';
    if (/gemini/i.test(textContent)) return 'assistant';
    return null;
  },
};
