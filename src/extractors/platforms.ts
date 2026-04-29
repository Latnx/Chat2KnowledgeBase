import type { ExtractedMessage } from '../shared/types';
import {
  collectStatePayloads, walkStateObjects, flattenStateText, normalizeWhitespace,
  getCookieValue, firstMatch, queryAll, getCleanText,
} from './utils';

const COMMON_REMOVALS = [
  'button', '.action-buttons', '.copy-button', '.sr-only',
  '.v-tooltip', '.code-block-decoration', '.text-xs', "[aria-hidden='true']",
];

interface Strategy {
  id: string;
  messageSelectors: string[];
  contentSelectors: string[];
}

interface PlatformAdapter {
  id: string;
  hostPatterns: string[];
  displayName: string;
  userLabel: string;
  assistantLabel: string;
  preferApiExtraction?: boolean;
  preferStateExtraction?: boolean;
  removableSelectors: string[];
  headerCleanupPatterns: RegExp[];
  preferredScrollSelectors: string[];
  excludedScrollSelectors: string[];
  strategies: Strategy[];
  fetchConversation?: (globalObject: Window & typeof globalThis) => Promise<{ messages: ExtractedMessage[]; strategyId: string }>;
  extractFromState?: (globalObject: Window & typeof globalThis) => { messages: ExtractedMessage[]; strategyId: string };
  inferAuthor: (messageNode: Element, authorElement: Element | null, textContent: string) => string | null;
}

const adapters: PlatformAdapter[] = [
  {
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
          const msg: any = node['message'] && typeof node['message'] === 'object' ? node['message'] : node;
          const role = msg.author?.role || msg.role || '';
          if (role !== 'user' && role !== 'assistant') return;

          const content = normalizeWhitespace(
            flattenStateText(msg.content) ||
            flattenStateText(msg.parts) ||
            flattenStateText(msg),
          );
          if (!content) return;

          const key = `${msg.id || role}:${content.slice(0, 160)}`;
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
  },
  {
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
  },
  {
    id: 'deepseek',
    hostPatterns: ['chat.deepseek.com'],
    displayName: 'DeepSeek',
    userLabel: 'user',
    assistantLabel: 'assistant',
    preferApiExtraction: true,
    removableSelectors: COMMON_REMOVALS,
    headerCleanupPatterns: [/^(DeepSeek|You)\s*/i],
    preferredScrollSelectors: ['main', "[role='main']", "[class*='chat']", "[class*='message']"],
    excludedScrollSelectors: ['nav', 'aside', "[class*='sidebar']"],
    strategies: [
      {
        id: 'deepseek-generic',
        messageSelectors: [
          "[class*='message']", "[class*='conversation'] [class*='item']", "[role='article']", 'article',
        ],
        contentSelectors: ['.prose', '.markdown', "[class*='content']", "[class*='text']", 'article'],
      },
    ],
    async fetchConversation(globalObject) {
      const sessionId = (() => {
        const m = globalObject.location.pathname.match(/\/a\/chat\/s\/([^/?#]+)/);
        if (m?.[1]) return m[1];
        return new URLSearchParams(globalObject.location.search).get('chat_session_id') || '';
      })();

      const token = (() => {
        for (const key of ['userToken', 'token', 'authToken']) {
          const raw = globalObject.localStorage.getItem(key);
          if (!raw) continue;
          try {
            const parsed = JSON.parse(raw);
            if (parsed?.value && typeof parsed.value === 'string') return parsed.value;
          } catch { return raw; }
        }
        return getCookieValue('auth_token');
      })();

      if (!sessionId) throw new Error('DeepSeek session id not found');
      if (!token) throw new Error('DeepSeek auth token not available');

      const headers: Record<string, string> = {
        accept: '*/*',
        authorization: `Bearer ${token}`,
        'x-app-version': globalObject.localStorage.getItem('dscs_app_version') || '20241129.1',
        'x-client-locale': globalObject.localStorage.getItem('dscs_client_locale') || 'en_US',
        'x-client-platform': 'web',
        'x-client-version': globalObject.localStorage.getItem('dscs_client_version') || '1.3.0-auto-resume',
        'accept-language': globalObject.localStorage.getItem('dscs_accept_language') || 'en-US,en;q=0.9',
        'cache-control': 'no-cache',
        pragma: 'no-cache',
      };

      const res = await globalObject.fetch(
        `https://chat.deepseek.com/api/v0/chat/history_messages?chat_session_id=${encodeURIComponent(sessionId)}`,
        { method: 'GET', credentials: 'include', headers },
      );

      if (!res.ok) throw new Error(`DeepSeek API failed with status ${res.status}`);

      const data = await res.json();
      const rawMessages = data?.data?.biz_data?.chat_messages || [];

      const messages: ExtractedMessage[] = [];
      for (const msg of rawMessages) {
        const role = String(msg?.role || '').toUpperCase();
        const mappedRole = role === 'USER' ? 'user' as const : role === 'ASSISTANT' ? 'assistant' as const : null;
        if (!mappedRole) continue;

        let content = '';
        if (Array.isArray(msg.fragments)) {
          content = (msg.fragments as any[])
            .filter((f: any) => f.type === 'RESPONSE' || f.type === 'REQUEST')
            .map((f: any) => typeof f.content === 'string' ? f.content : '')
            .filter(Boolean)
            .join('\n');
        } else {
          content = normalizeWhitespace(
            flattenStateText(msg?.content) || flattenStateText(msg?.message) || flattenStateText(msg),
          );
        }

        if (content) messages.push({ role: mappedRole, content });
      }

      return { messages, strategyId: 'deepseek-api' };
    },
    inferAuthor(messageNode, _authorElement, textContent) {
      if (messageNode.matches("[data-role='user'], [data-author='user']")) return 'user';
      if (messageNode.matches("[data-role='assistant'], [data-author='assistant']")) return 'assistant';
      if (/^you\b/i.test(textContent)) return 'user';
      if (/deepseek/i.test(textContent)) return 'assistant';
      return null;
    },
  },
  {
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
              ? block.content.map((c: any) => c.text || JSON.stringify(c)).join('\n')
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
  },
  {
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
          const role = resolveRole(String(node['role'] || node['sender'] || node['type'] || ''));
          if (role) {
            const content = normalizeWhitespace(
              flattenStateText(node['content']) ||
              flattenStateText(node['text']) ||
              flattenStateText(node['message']),
            );
            addMessage(messages, seen, role, content);
          }

          if (typeof node['question'] === 'string' && String(node['question']).trim()) {
            addMessage(messages, seen, 'user', normalizeWhitespace(node['question'] as string));
          }
          if (typeof node['answer'] === 'string' && String(node['answer']).trim()) {
            addMessage(messages, seen, 'assistant', normalizeWhitespace(node['answer'] as string));
          }
        });
      });

      return { messages, strategyId: 'qwen-state' };
    },
    inferAuthor(messageNode, _authorElement, textContent) {
      const role = messageNode.getAttribute('data-role') || messageNode.getAttribute('data-author') || messageNode.getAttribute('data-type');
      if (role === 'user' || role === 'human') return 'user';
      if (role === 'assistant' || role === 'ai' || role === 'bot') return 'assistant';
      if (/^(你|我).*[?？]/.test(textContent)) return 'user';
      return null;
    },
  },
];

function addMessage(messages: ExtractedMessage[], seen: Set<string>, role: 'user' | 'assistant', content: string) {
  if (!content) return;
  const key = `${role}::${content.slice(0, 160)}`;
  if (seen.has(key)) return;
  seen.add(key);
  messages.push({ role, content });
}

export function findAdapter(hostname: string): PlatformAdapter | null {
  return adapters.find((a) => a.hostPatterns.some((p) => hostname.includes(p))) || null;
}

export function getAllAdapters(): PlatformAdapter[] {
  return adapters;
}

export type { PlatformAdapter, Strategy };
