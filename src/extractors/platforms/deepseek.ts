import type { ExtractedMessage } from '../../shared/types';
import type { PlatformAdapter } from './types';
import { COMMON_REMOVALS } from './types';
import {
  normalizeWhitespace, flattenStateText, getCookieValue,
} from '../utils';

export const deepseekAdapter: PlatformAdapter = {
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
        } catch {
          return raw;
        }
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

      let timestamp: string | undefined;
      for (const field of ['created_at', 'timestamp', 'insert_time', 'create_time', 'ctime', 'time']) {
        const raw = (msg as Record<string, unknown>)[field];
        if (typeof raw === 'number' || typeof raw === 'string') {
          let ts = typeof raw === 'string' ? Number(raw) : raw;
          if (!Number.isFinite(ts) || ts <= 0) continue;
          if (ts < 1e10) ts *= 1000;
          timestamp = new Date(ts).toISOString();
          break;
        }
      }

      let content = '';
      if (Array.isArray(msg.fragments)) {
        content = (msg.fragments as Array<{ type: string; content?: string }>)
          .filter((f) => f.type === 'RESPONSE' || f.type === 'REQUEST')
          .map((f) => typeof f.content === 'string' ? f.content : '')
          .filter(Boolean)
          .join('\n');
      } else {
        content = normalizeWhitespace(
          flattenStateText(msg?.content) || flattenStateText(msg?.message) || flattenStateText(msg),
        );
      }

      if (content) messages.push({ role: mappedRole, content, timestamp });
    }

    return { messages, strategyId: 'deepseek-api' };
  },
  inferAuthor(messageNode, authorElement, textContent) {
    if (messageNode.matches("[data-role='user'], [data-author='user']")) return 'user';
    if (authorElement?.matches("[data-role='user'], [data-author='user']")) return 'user';
    if (messageNode.matches("[data-role='assistant'], [data-author='assistant']")) return 'assistant';
    if (authorElement?.matches("[data-role='assistant'], [data-author='assistant']")) return 'assistant';
    if (/^you\b/i.test(textContent)) return 'user';
    if (/deepseek/i.test(textContent)) return 'assistant';
    return null;
  },
};
