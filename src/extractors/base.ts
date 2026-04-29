import type { ExtractedConversation, ExtractedMessage, Platform } from '../shared/types';
import { delay } from '../shared/utils';

/**
 * Interface that all extractor adapters implement.
 * Used by content scripts to interact with extractors.
 */
export interface IExtractor {
  extract(): Promise<ExtractedConversation>;
}

export function getWindowGlobal(key: string): unknown {
  return (window as unknown as Record<string, unknown>)[key];
}

export function getElementProperty(el: Element, key: string): unknown {
  return (el as unknown as Record<string, unknown>)[key];
}

/**
 * Abstract base class for all platform extractors.
 * Provides shared utilities and enforces a consistent interface.
 */
export abstract class BaseExtractor implements IExtractor {
  abstract readonly platform: Platform;
  abstract extract(): Promise<ExtractedConversation>;

  protected sanitizeText(text: string): string {
    return text.replace(/\u200B/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }

  protected readonly SCROLL_STEP = 1200;
  protected readonly SCROLL_DELAY = 350;
  protected readonly MAX_UNCHANGED = 8;

  protected async autoScroll(containerSelector = 'main'): Promise<void> {
    const container =
      document.querySelector<HTMLElement>(containerSelector)
      ?? document.scrollingElement as HTMLElement | null;
    if (!container) return;

    container.scrollTop = 0;
    await delay(500);

    let unchangedCount = 0;
    let prevHeight = 0;

    while (unchangedCount < this.MAX_UNCHANGED) {
      container.scrollBy({ top: this.SCROLL_STEP, behavior: 'instant' });
      await delay(this.SCROLL_DELAY);

      const currHeight = container.scrollHeight;
      if (currHeight === prevHeight) {
        unchangedCount++;
      } else {
        unchangedCount = 0;
        prevHeight = currHeight;
      }
    }
  }

  protected extractTitleFromDoc(platformPattern: RegExp, sidebarSelector?: string): string {
    const docTitle = document.querySelector('title')?.textContent?.trim();
    if (docTitle) {
      const cleaned = docTitle.replace(platformPattern, '').trim();
      if (cleaned) return cleaned;
    }

    if (sidebarSelector) {
      const sidebarTitle = document.querySelector<HTMLElement>(sidebarSelector);
      if (sidebarTitle?.textContent?.trim()) return sidebarTitle.textContent.trim();
    }

    return 'Untitled Conversation';
  }

  protected searchStateTree(node: unknown, depth: number, maxDepth: number): ExtractedMessage[] {
    if (depth > maxDepth || !node || typeof node !== 'object') return [];

    if (Array.isArray(node)) {
      const found: ExtractedMessage[] = [];
      for (const item of node) {
        found.push(...this.searchStateTree(item, depth + 1, maxDepth));
      }
      return found;
    }

    const obj = node as Record<string, unknown>;
    const msg = this.tryParseStateMessage(obj);
    if (msg) return [msg];

    const found: ExtractedMessage[] = [];
    for (const value of Object.values(obj)) {
      found.push(...this.searchStateTree(value, depth + 1, maxDepth));
    }
    return found;
  }

  /**
   * Override in subclasses to define platform-specific state message parsing.
   * Default implementation returns null (no match).
   */
  protected tryParseStateMessage(_obj: Record<string, unknown>): ExtractedMessage | null {
    return null;
  }

  protected extractModelFromSelectors(selectors: string[], pattern: RegExp): string | undefined {
    for (const selector of selectors) {
      const elements = document.querySelectorAll<HTMLElement>(selector);
      for (const el of elements) {
        const text = el.textContent?.trim() ?? '';
        const match = text.match(pattern);
        if (match) return match[1];
      }
    }
    return undefined;
  }
}
