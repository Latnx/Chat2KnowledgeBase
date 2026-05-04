import type { ExtractedConversation, ExtractedMessage, Platform } from '../shared/types';
import type { PlatformAdapter, Strategy } from './platforms';
import { findAdapter } from './platforms';
import {
  queryAll, firstMatch, getCleanText, dedupeMessages,
  stableMessageKey, inferAlternatingAuthor, getBestScroller, wait, withRetry,
} from './utils';

const SCROLL_MAGIC = { step: 1200, wait: 350, maxUnchanged: 8, minContentLength: 3, maxRoleLength: 30 } as const;

function collectMessagesForStrategy(
  root: Document | Element,
  adapter: PlatformAdapter,
  strategy: Strategy,
): ExtractedMessage[] {
  const messageMap = new Map<string, ExtractedMessage>();
  const nodes = queryAll(root as Element, strategy.messageSelectors);

  nodes.forEach((messageNode, index) => {
    const contentNode = firstMatch(messageNode, strategy.contentSelectors) || messageNode;
    const authorNode = firstMatch(messageNode, [
      "[data-message-author-role]", "[data-testid='user-message']",
      "[data-testid='assistant-message']", 'h2', 'h5', '.author-name', '.sr-only',
    ]);

    const textContent = contentNode.textContent || '';
    let content = getCleanText(
      contentNode,
      adapter.removableSelectors,
      adapter.headerCleanupPatterns,
    );

    if (!content || content.length < SCROLL_MAGIC.minContentLength) return;

    let role = adapter.inferAuthor(messageNode, authorNode, textContent);
    if (!role || role.length > SCROLL_MAGIC.maxRoleLength) {
      role = inferAlternatingAuthor(index, adapter.userLabel, adapter.assistantLabel);
    }

    const msg: ExtractedMessage = { role: role as 'user' | 'assistant', content };
    messageMap.set(stableMessageKey(role, content), msg);
  });

  return Array.from(messageMap.values());
}

function pickBestExtraction(
  root: Document | Element,
  adapter: PlatformAdapter,
): { messages: ExtractedMessage[]; strategyId: string } {
  const candidates = adapter.strategies.map((strategy) => {
    const messages = dedupeMessages(collectMessagesForStrategy(root, adapter, strategy));
    return { strategyId: strategy.id, messages };
  });

  const combinedMessages = dedupeMessages(candidates.flatMap((c) => c.messages));
  candidates.push({ strategyId: 'combined', messages: combinedMessages });

  return candidates.sort((a, b) => b.messages.length - a.messages.length)[0]
    || { strategyId: 'none', messages: [] };
}

async function scrollAndCollect(
  root: Document,
  adapter: PlatformAdapter,
  scroller: HTMLElement,
  messagesByStrategy: Map<string, Map<string, ExtractedMessage>>,
): Promise<void> {
  scroller.scrollTop = 0;
  await wait(500);

  let lastPosition = -1;
  let unchangedSteps = 0;

  while (unchangedSteps < SCROLL_MAGIC.maxUnchanged) {
    for (const strategy of adapter.strategies) {
      collectMessagesForStrategy(root, adapter, strategy).forEach((msg) => {
        messagesByStrategy.get(strategy.id)?.set(stableMessageKey(msg.role, msg.content), msg);
      });
    }

    scroller.scrollBy({ top: SCROLL_MAGIC.step, behavior: 'instant' as ScrollBehavior });
    await wait(SCROLL_MAGIC.wait);

    if (scroller.scrollTop === lastPosition) {
      unchangedSteps++;
    } else {
      unchangedSteps = 0;
      lastPosition = scroller.scrollTop;
    }
  }
}

async function captureWhileScrolling(
  root: Document,
  adapter: PlatformAdapter,
): Promise<{ messages: ExtractedMessage[]; strategyId: string }> {
  const allMessageSelectors = [...new Set(adapter.strategies.flatMap((s) => s.messageSelectors))];
  const scroller = getBestScroller(
    root, adapter.preferredScrollSelectors, adapter.excludedScrollSelectors, allMessageSelectors,
  );
  const messagesByStrategy = new Map<string, Map<string, ExtractedMessage>>(
    adapter.strategies.map((s) => [s.id, new Map()]),
  );

  await scrollAndCollect(root, adapter, scroller, messagesByStrategy);

  const candidates = adapter.strategies.map((strategy) => {
    const msgMap = messagesByStrategy.get(strategy.id);
    const messages = dedupeMessages(msgMap ? Array.from(msgMap.values()) : []);
    return { strategyId: strategy.id, messages };
  });
  const combinedMessages = dedupeMessages(candidates.flatMap((c) => c.messages));
  candidates.push({ strategyId: 'combined', messages: combinedMessages });

  return candidates.sort((a, b) => b.messages.length - a.messages.length)[0]
    || { strategyId: 'none', messages: [] };
}

function extractTitle(documentObj: Document, adapter: PlatformAdapter, platform: Platform): string {
  const docTitle = documentObj.querySelector('title')?.textContent?.trim();
  if (docTitle) {
    let cleaned = docTitle;
    for (const pattern of adapter.headerCleanupPatterns) {
      cleaned = cleaned.replace(pattern, '').trim();
    }
    if (cleaned) return cleaned;
  }

  const titleEl = documentObj.querySelector<HTMLElement>(
    platform === 'gemini' ? '[data-test-id="conversation-title"]' : 'h1, [class*="title"]',
  );
  if (titleEl?.textContent?.trim()) return titleEl.textContent.trim();

  return 'Untitled Conversation';
}

function extractModel(documentObj: Document): string | undefined {
  const badges = documentObj.querySelectorAll<HTMLElement>(
    '[class*="model"], [data-model], .model-label, .capability-tag, [class*="modelName"]',
  );
  for (const badge of badges) {
    const text = badge.textContent?.trim() ?? '';
    const match = text.match(/\b(GPT-[0-9.]+\s*\S*|Claude\s*\S+|Gemini\s*\S+|DeepSeek-\S+|Qwen\s*\S+|o[0-9]+(?:-\S+)?)\b/i);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

export interface ExtractionDiagnostics {
  strategyId: string;
  source: 'api' | 'state' | 'dom' | 'none';
  messageCount: number;
  adapterName: string;
}

export async function extractConversation(documentObj: Document, globalObject: Window & typeof globalThis): Promise<{ conversation: ExtractedConversation; diagnostics: ExtractionDiagnostics }> {
  const adapter = findAdapter(globalObject.location.hostname);
  if (!adapter) throw new Error('当前平台暂不支持');

  const platform = adapter.id as Platform;
  const url = globalObject.location.href;
  const title = extractTitle(documentObj, adapter, platform);
  const model = extractModel(documentObj);

  const makeResult = (messages: ExtractedMessage[], strategyId: string, source: ExtractionDiagnostics['source']): { conversation: ExtractedConversation; diagnostics: ExtractionDiagnostics } => {
    return {
      conversation: { title, url, platform, messages, model },
      diagnostics: { strategyId, source, messageCount: messages.length, adapterName: adapter.displayName },
    };
  };

  if (adapter.preferApiExtraction && adapter.fetchConversation) {
    try {
      const apiResult = await withRetry(
        () => adapter.fetchConversation!(globalObject),
        { maxRetries: 2, baseDelayMs: 1000 },
      );
      if (apiResult.messages.length > 0) {
        return makeResult(apiResult.messages, apiResult.strategyId, 'api');
      }
    } catch (err) {
      console.warn(`[ChatToNote] All retries exhausted for ${adapter.displayName} API extraction, falling back to DOM:`, err);
    }
  }

  if (adapter.preferStateExtraction && adapter.extractFromState) {
    const stateResult = adapter.extractFromState(globalObject);
    if (stateResult.messages.length > 0) {
      return makeResult(stateResult.messages, stateResult.strategyId, 'state');
    }
  }

  const domResult = await captureWhileScrolling(documentObj, adapter);
  if (domResult.messages.length > 0) {
    return makeResult(domResult.messages, domResult.strategyId, 'dom');
  }

  const fallback = pickBestExtraction(documentObj, adapter);
  return makeResult(fallback.messages, fallback.strategyId, 'dom');
}
