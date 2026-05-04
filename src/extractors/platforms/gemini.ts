import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS, addMessage } from './types';
import {
  collectStatePayloads, walkStateObjects, flattenStateText, normalizeWhitespace,
} from '../utils';

function toIsoString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    const epoch = Number(trimmed);
    if (!isNaN(epoch) && epoch > 1e9) {
      return epoch > 1e12
        ? new Date(epoch).toISOString()
        : new Date(epoch * 1000).toISOString();
    }
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d.toISOString();
    return undefined;
  }

  if (typeof value === 'number' && value > 1e9) {
    return value > 1e12
      ? new Date(value).toISOString()
      : new Date(value * 1000).toISOString();
  }

  return undefined;
}

function extractTimestamp(node: Record<string, unknown>): string | undefined {
  return toIsoString(
    node['timestamp'] ?? node['time'] ?? node['created_at'] ?? node['date'] ?? node['createdTime'],
  );
}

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
        const timestamp = extractTimestamp(node);

        if (typeof node['query'] === 'string' && String(node['query']).trim()) {
          addMessage(messages, seen, 'user', normalizeWhitespace(node['query'] as string), timestamp);
        }
        if (typeof node['response'] === 'string' && String(node['response']).trim()) {
          addMessage(messages, seen, 'assistant', normalizeWhitespace(node['response'] as string), timestamp);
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
        addMessage(messages, seen, role, content, timestamp);
      });
    });

    return { messages, strategyId: 'gemini-state' };
  },
  inferAuthor(messageNode, authorElement, textContent) {
    if (messageNode.tagName === 'USER-QUERY' || messageNode.classList.contains('query-content')) return 'user';
    if (authorElement?.tagName === 'USER-QUERY' || authorElement?.classList.contains('query-content')) return 'user';
    if (messageNode.tagName === 'MODEL-RESPONSE' || messageNode.classList.contains('model-response')) return 'assistant';
    if (authorElement?.tagName === 'MODEL-RESPONSE' || authorElement?.classList.contains('model-response')) return 'assistant';
    if (/you said/i.test(textContent)) return 'user';
    if (/gemini/i.test(textContent)) return 'assistant';
    return null;
  },
};
