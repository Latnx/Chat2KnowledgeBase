import type { Platform } from '../shared/types';

type TextNode = { textContent: string | null };

export function normalizeWhitespace(text: string): string {
  return (text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function getCookieValue(name: string): string {
  const parts = (`; ${document.cookie}`).split(`; ${name}=`);
  if (parts.length !== 2) return '';
  const matched = parts[1]?.split(';')[0];
  return matched || '';
}

function parseJsonSafely(text: string): unknown {
  try { return JSON.parse(text); } catch { return null; }
}

export function collectStatePayloads(globalObject: Window & typeof globalThis): { source: string; value: unknown }[] {
  const payloads: { source: string; value: unknown }[] = [];
  const stateKeys = [
    '__NEXT_DATA__', '__NEXT_ROUTER_DATA__', '__INITIAL_STATE__',
    '__PRELOADED_STATE__', '__APOLLO_STATE__', '__DATA__', '__STATE__',
  ];

  for (const key of stateKeys) {
    const value = (globalObject as unknown as Record<string, unknown>)[key];
    if (value && typeof value === 'object') {
      payloads.push({ source: `window.${key}`, value });
    }
  }

  document.querySelectorAll('script').forEach((script, index) => {
    const text = script.textContent?.trim();
    if (!text) return;
    if (script.type === 'application/json' || script.id === '__NEXT_DATA__') {
      const parsed = parseJsonSafely(text);
      if (parsed && typeof parsed === 'object') {
        payloads.push({ source: script.id ? `script#${script.id}` : `script[${index}]`, value: parsed });
      }
    }
  });

  return payloads;
}

export function walkStateObjects(
  root: unknown,
  visitor: (node: Record<string, unknown>) => void,
  state: { seen: WeakSet<object>; depth: number } = { seen: new WeakSet(), depth: 0 },
): void {
  if (!root || typeof root !== 'object') return;
  if (state.seen.has(root as object) || state.depth > 14) return;

  state.seen.add(root as object);
  visitor(root as Record<string, unknown>);

  const next = { seen: state.seen, depth: state.depth + 1 };
  if (Array.isArray(root)) {
    root.forEach((item) => walkStateObjects(item, visitor, next));
    return;
  }
  Object.values(root as object).forEach((value) => walkStateObjects(value, visitor, next));
}

export function flattenStateText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.map((item) => flattenStateText(item)).filter(Boolean).join('\n\n');
  }
  if (!value || typeof value !== 'object') return '';

  const preferredKeys = ['text', 'parts', 'content', 'message', 'body', 'value', 'description', 'caption'];
  for (const key of preferredKeys) {
    if (key in (value as object)) {
      const text = flattenStateText((value as Record<string, unknown>)[key]);
      if (text) return text;
    }
  }
  return '';
}

export function queryAll(root: Element, selectors: string | string[]): HTMLElement[] {
  const arr = Array.isArray(selectors) ? selectors : [selectors];
  const uniqueNodes = new Set(arr.flatMap((s) => Array.from(root.querySelectorAll<HTMLElement>(s))));

  return Array.from(uniqueNodes).sort((a, b) => {
    if (a === b) return 0;
    return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
}

export function firstMatch(root: Element, selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = root.querySelector<HTMLElement>(sel);
    if (el) return el;
  }
  return null;
}

function joinTextSegments(segments: string[]): string {
  return segments.reduce((out, seg) => {
    if (!seg) return out;
    if (!out) return seg;
    const needsSpace =
      /[A-Za-z0-9)]$/.test(out) && /^[A-Za-z0-9(]/.test(seg) && !out.endsWith('\n') && !seg.startsWith('\n');
    return out + (needsSpace ? ' ' : '') + seg;
  }, '');
}

function extractStructuredText(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (['script', 'style', 'noscript'].includes(tag)) return '';
  if (tag === 'br') return '\n';

  const childText = joinTextSegments(Array.from(el.childNodes).map((c) => extractStructuredText(c)));

  if (tag === 'a') {
    const label = childText.trim();
    const href = el.getAttribute('href');
    return !href || !label ? label : `[${label}](${href})`;
  }
  if (tag === 'li') return `- ${childText.trim()}\n`;
  if (tag === 'blockquote') return childText.trim().split('\n').map((l) => `> ${l}`).join('\n') + '\n\n';
  if (['p', 'div', 'section', 'article'].includes(tag)) return `${childText.trim()}\n\n`;
  if (/^h[1-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${childText.trim()}\n\n`;
  return childText;
}

function normalizeMarkdownText(text: string): string {
  return text
    .split(/(```[\s\S]*?```)/g)
    .map((seg, i) => {
      if (i % 2 === 1) return `\n\n${seg.trim()}\n\n`;
      return seg
        .replace(/\r\n/g, '\n')
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    })
    .join('')
    .replace(/\n\n- /g, '\n- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cloneWithoutUiNoise(element: Element, removableSelectors: string[]): Element {
  const clone = element.cloneNode(true) as Element;
  queryAll(clone, removableSelectors).forEach((n) => n.remove());
  queryAll(clone, ['pre', 'code', "[class*='code']", '.code-block']).forEach((node) => {
    const content = normalizeWhitespace(node.textContent || '');
    if (!content) return;
    const marker = document.createTextNode(`\n\n\`\`\`\n${content}\n\`\`\`\n\n`);
    node.replaceWith(marker);
  });
  return clone;
}

export function getCleanText(element: Element, removableSelectors: string[], headerCleanupPatterns: RegExp[]): string {
  if (!element) return '';
  const clone = cloneWithoutUiNoise(element, removableSelectors);
  const rawText = extractStructuredText(clone as unknown as ChildNode)
    || (clone as HTMLElement).textContent?.trim() || '';
  let text = normalizeMarkdownText(rawText);
  for (const pattern of headerCleanupPatterns) {
    text = text.replace(pattern, '').trim();
  }
  return text;
}

export function stableMessageKey(author: string, content: string): string {
  const hash = content.length > 160
    ? `${content.slice(0, 80)}|${content.length}|${content.slice(-80)}`
    : content;
  return `${author}::${hash}`;
}

export function dedupeMessages<T extends { author?: string; role?: string; content: string }>(messages: T[]): T[] {
  const seen = new Set<string>();
  return messages.filter((m) => {
    const author = m.author || m.role || '';
    const key = stableMessageKey(author, m.content);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function inferAlternatingAuthor(index: number, userLabel: string, assistantLabel: string): string {
  return index % 2 === 0 ? userLabel : assistantLabel;
}

/**
 * Walks up from an element's parent to find the first ancestor that is actually
 * scrollable (overflow-y: auto/scroll AND scrollHeight > clientHeight).
 * Used by getBestScroller to find the chat scroll container starting from a
 * known message element — this naturally excludes sidebars since they are
 * never ancestors of chat messages.
 * 
 * Based on the approach used by scroll-minimap-for-chatgpt, light-session,
 * chatgpt-conversation-timeline, and Ophel (urzeye/ophel).
 */
function getScrollableAncestor(element: Element): HTMLElement | null {
  let el: Element | null = element.parentElement;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    if ((style.overflowY === 'auto' || style.overflowY === 'scroll')
        && el.scrollHeight > el.clientHeight) {
      return el as HTMLElement;
    }
    // Stop if we hit a known sidebar container
    if (el.matches('aside, nav, [role="navigation"], #history, #stage-slideover-sidebar')) {
      return null;
    }
    el = el.parentElement;
  }
  return null;
}

export function getBestScroller(
  root: Document | Element,
  _preferredScrollSelectors: string[],
  _excludedScrollSelectors: string[],
  messageSelectors: string[] = [],
): HTMLElement {
  const doc = (root as Document).querySelectorAll
    ? (root as Document)
    : document;

  // Step 1: Walk up from a known chat message element.
  // This is the proven approach used by scroll-minimap-for-chatgpt,
  // light-session, chatgpt-conversation-timeline, and Ophel.
  // Sidebars are NEVER ancestors of chat messages, so this naturally
  // excludes them without needing CSS class exclusion.
  for (const selector of messageSelectors) {
    const msg = doc.querySelector(selector);
    if (msg) {
      const scroller = getScrollableAncestor(msg);
      if (scroller) return scroller;
    }
  }

  // Step 2: Fall back to scoping within <main> or known chat root.
  // Used by light-session and steipete/oracle.
  const chatRoot = doc.querySelector('main')
    || doc.querySelector('[role="main"]')
    || doc.querySelector('[data-testid="chat-thread"]');

  if (chatRoot) {
    const scroller = getScrollableAncestor(chatRoot);
    if (scroller) return scroller;
    // If chatRoot itself is the scroll container
    const style = window.getComputedStyle(chatRoot);
    if ((style.overflowY === 'auto' || style.overflowY === 'scroll')
        && chatRoot.scrollHeight > chatRoot.clientHeight) {
      return chatRoot as HTMLElement;
    }
  }

  // Step 3: Last resort — document.scrollingElement.
  return doc.scrollingElement as HTMLElement
    || doc.documentElement as HTMLElement
    || document.body;
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: { maxRetries: number; baseDelayMs: number },
): Promise<T> {
  const { maxRetries, baseDelayMs } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        console.warn(
          `[ChatToNote] Retry attempt ${attempt + 1}/${maxRetries} for API extraction failed, retrying in ${delay}ms:`,
          err,
        );
        await wait(delay);
      }
    }
  }

  throw lastError;
}
