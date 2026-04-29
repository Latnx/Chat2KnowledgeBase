import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS } from './types';
import { normalizeWhitespace, getCookieValue } from '../utils';

export const claudeAdapter: PlatformAdapter = {
  id: 'claude',
  hostPatterns: ['claude.ai'],
  displayName: 'Claude',
  userLabel: 'user',
  assistantLabel: 'assistant',
  preferApiExtraction: true,
  removableSelectors: COMMON_REMOVALS,
  headerCleanupPatterns: [/^(Claude|You)\s*/i],
  preferredScrollSelectors: ['main', "[role='main']", "[data-testid='chat-message']"],
  excludedScrollSelectors: ['nav', 'aside', "[class*='sidebar']"],
  strategies: [
    {
      id: 'testid-selectors',
      messageSelectors: [
        "[data-testid='user-message']", "[data-testid='assistant-message']",
        "[data-testid='chat-message']", "[data-is-streaming='true']", '.font-claude-message',
      ],
      contentSelectors: [
        '.grid-cols-1', '.prose', '.whitespace-pre-wrap',
        "[data-testid='message-content']", "[data-is-streaming]", '.font-claude-message',
      ],
    },
    {
      id: 'claude-layout',
      messageSelectors: [
        '.font-claude-message', "[data-testid='chat-message']",
        "[data-is-streaming='true']", 'main article',
      ],
      contentSelectors: [
        '.grid-cols-1', '.prose', '.whitespace-pre-wrap',
        "[data-testid='message-content']", '.font-claude-message',
      ],
    },
    {
      id: 'generic-articles',
      messageSelectors: ['article', "[role='article']"],
      contentSelectors: ['.prose', 'article', "[role='article']"],
    },
  ],
  async fetchConversation(globalObject) {
    const pathSegments = globalObject.location.pathname.split('/').filter(Boolean);
    const chatId = pathSegments[pathSegments.length - 1];
    const orgId = getCookieValue('lastActiveOrg');
    if (!orgId || !chatId) throw new Error('Claude identifiers not available');

    const res = await globalObject.fetch(
      `https://claude.ai/api/organizations/${orgId}/chat_conversations/${chatId}?tree=True&rendering_mode=messages&render_all_tools=true`,
      { credentials: 'include' },
    );
    if (!res.ok) throw new Error(`Claude API failed with status ${res.status}`);

    const data = await res.json();
    const messages: ExtractedMessage[] = [];

    for (const msg of data.chat_messages || []) {
      const role = msg.sender === 'assistant' ? 'assistant' as const : 'user' as const;
      const blocks = msg.content || [];
      const parts: string[] = [];

      for (const block of blocks) {
        if (!block || !block.type) continue;
        if (block.type === 'text') parts.push(block.text || '');
        else if (block.type === 'thinking') parts.push(`<think>\n${block.thinking || ''}\n</think>`);
        else if (block.type === 'tool_use') {
          const lang = block.input?.language || '';
          const code = block.input?.content;
          if (typeof code === 'string' && code.trim()) parts.push(`\`\`\`${lang}\n${code}\n\`\`\``);
          else parts.push(`\`\`\`json\n${JSON.stringify(block.input || {}, null, 2)}\n\`\`\``);
        } else if (block.type === 'tool_result') {
          const rc = Array.isArray(block.content)
            ? block.content.map((c: { text?: string }) => c.text || JSON.stringify(c)).join('\n')
            : typeof block.content === 'string' ? block.content : JSON.stringify(block.content || {}, null, 2);
          parts.push(`<${block.name || 'tool_result'}>\n${rc}\n</${block.name || 'tool_result'}>`);
        }
      }

      const content = normalizeWhitespace(parts.join('\n\n'));
      if (content) messages.push({ role, content });
    }

    return { messages, strategyId: 'claude-api' };
  },
  inferAuthor(messageNode, _authorElement, textContent) {
    const testId = messageNode.getAttribute('data-testid') || '';
    if (testId === 'user-message') return 'user';
    if (testId === 'assistant-message') return 'assistant';
    if (messageNode.closest("[data-testid='user-message']")) return 'user';
    if (messageNode.matches("[data-testid='chat-message'], [data-is-streaming='true'], .font-claude-message")) return 'assistant';
    if (/^you\b/i.test(textContent)) return 'user';
    if (/claude/i.test(textContent)) return 'assistant';
    return null;
  },
};
