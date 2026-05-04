import type { ExtractedMessage } from '../../shared/types';

export const COMMON_REMOVALS = [
  'button', '.action-buttons', '.copy-button', '.sr-only',
  '.v-tooltip', '.code-block-decoration', '.text-xs', "[aria-hidden='true']",
];

export interface Strategy {
  id: string;
  messageSelectors: string[];
  contentSelectors: string[];
}

export interface PlatformAdapter {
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

export function addMessage(
  messages: ExtractedMessage[],
  seen: Set<string>,
  role: 'user' | 'assistant',
  content: string,
  timestamp?: string,
): void {
  if (!content) return;
  const key = `${role}::${content.slice(0, 160)}`;
  if (seen.has(key)) return;
  seen.add(key);
  const msg: ExtractedMessage = { role, content };
  if (timestamp) msg.timestamp = timestamp;
  messages.push(msg);
}
