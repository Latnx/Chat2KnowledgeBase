import { describe, it, expect, vi } from 'vitest';
import {
  stableMessageKey,
  dedupeMessages,
  normalizeWhitespace,
  getCleanText,
  inferAlternatingAuthor,
  flattenStateText,
} from '../utils';

// =============================================================================
// stableMessageKey
// =============================================================================

describe('stableMessageKey', () => {
  it('returns a key in the format author::hash', () => {
    const key = stableMessageKey('user', 'hello');
    expect(key).toBe('user::hello');
  });

  it('uses full content as hash when content length <= 160', () => {
    const content = 'short message';
    expect(content.length).toBeLessThanOrEqual(160);
    const key = stableMessageKey('author', content);
    expect(key).toBe('author::short message');
  });

  it('uses full content as hash for exactly 160 chars', () => {
    const content = 'x'.repeat(160);
    expect(content.length).toBe(160);
    const key = stableMessageKey('author', content);
    expect(key).toBe(`author::${content}`);
  });

  it('uses slice(0,80)+len+slice(-80) hash when content > 160 chars', () => {
    const prefix = 'a'.repeat(100);
    const suffix = 'b'.repeat(100);
    const content = prefix + suffix;
    expect(content.length).toBe(200);

    const key = stableMessageKey('author', content);
    const expectedHash = `${content.slice(0, 80)}|${content.length}|${content.slice(-80)}`;
    expect(key).toBe(`author::${expectedHash}`);
  });

  it('produces the same key for identical author and content', () => {
    const k1 = stableMessageKey('Alice', 'Hello world');
    const k2 = stableMessageKey('Alice', 'Hello world');
    expect(k1).toBe(k2);
  });

  it('produces different keys for different content with same author', () => {
    const k1 = stableMessageKey('Alice', 'Hello');
    const k2 = stableMessageKey('Alice', 'Goodbye');
    expect(k1).not.toBe(k2);
  });

  it('produces different keys for same content with different author', () => {
    const k1 = stableMessageKey('Alice', 'Hello');
    const k2 = stableMessageKey('Bob', 'Hello');
    expect(k1).not.toBe(k2);
  });

  it('distinguishes messages >160 chars with same prefix but different suffix', () => {
    // Both have same first 80 chars, same length, but different last 80 chars
    const prefix = 'A'.repeat(100);
    const msg1 = prefix + 'X'.repeat(50) + 'Hello at the end____AAAA';
    const msg2 = prefix + 'X'.repeat(50) + 'Goodbye at the end__BBBB';
    expect(msg1.length).toBeGreaterThan(160);
    expect(msg2.length).toBeGreaterThan(160);
    expect(msg1.length).toBe(msg2.length);

    const k1 = stableMessageKey('user', msg1);
    const k2 = stableMessageKey('user', msg2);

    // first 80 chars are identical (all 'A's), but last 80 differ
    expect(msg1.slice(0, 80)).toBe(msg2.slice(0, 80));
    expect(msg1.slice(-80)).not.toBe(msg2.slice(-80));
    expect(k1).not.toBe(k2);
  });

  it('distinguishes messages >160 chars with same first and last 80 but different middle (length differs)', () => {
    // first 80 and last 80 identical, but different total length → different keys
    const head = 'a'.repeat(80);
    const tail = 'b'.repeat(80);
    const msg1 = head + 'X' + tail;          // 161 chars
    const msg2 = head + 'MIDDLE12345' + tail; // 170 chars (different length)

    const k1 = stableMessageKey('user', msg1);
    const k2 = stableMessageKey('user', msg2);

    // same head and tail, but length differs → different keys
    expect(msg1.slice(0, 80)).toBe(msg2.slice(0, 80));
    expect(msg1.slice(-80)).toBe(msg2.slice(-80));
    expect(msg1.length).not.toBe(msg2.length);
    expect(k1).not.toBe(k2);
  });

  it('note: same head(80) + same tail(80) + same length → same key (known trade-off)', () => {
    // This is a deliberate design trade-off: if two messages have the
    // same first 80, same last 80, AND same total length, they collide.
    const head = 'x'.repeat(80);
    const tail = 'y'.repeat(80);
    const msg1 = head + 'Z' + tail; // 161 chars
    const msg2 = head + 'W' + tail; // 161 chars, same head+tail+length

    expect(msg1.length).toBe(161);
    expect(msg2.length).toBe(161);
    expect(msg1).not.toBe(msg2);

    const k1 = stableMessageKey('user', msg1);
    const k2 = stableMessageKey('user', msg2);

    // Known collision: the middle char is not captured
    expect(k1).toBe(k2);
  });

  it('handles empty content', () => {
    const key = stableMessageKey('author', '');
    // content.length = 0 ≤ 160, so hash = '' (empty content)
    expect(key).toBe('author::');
  });

  it('handles empty author', () => {
    const key = stableMessageKey('', 'hello');
    expect(key).toBe('::hello');
  });

  it('handles content with special characters', () => {
    const key = stableMessageKey('user', 'hello\nworld\twith::colons');
    expect(key).toBe('user::hello\nworld\twith::colons');
  });

  it('handles short content exactly at boundary (160 and 161 chars)', () => {
    const exactly160 = 'a'.repeat(160);
    const exactly161 = 'a'.repeat(161);

    const k160 = stableMessageKey('user', exactly160);
    const k161 = stableMessageKey('user', exactly161);

    // 160: uses full content (no pipe separator)
    expect(k160).toBe(`user::${exactly160}`);
    expect(k160).not.toContain('|');

    // 161: uses hash format with pipe separator
    expect(k161).toContain('|');
    expect(k161).toContain(`${exactly161.length}`);
  });

  it('is deterministic across multiple calls', () => {
    const content = 'The quick brown fox jumps over the lazy dog. '.repeat(8); // > 160
    const keys = Array.from({ length: 100 }, () => stableMessageKey('user', content));
    const uniqueKeys = new Set(keys);
    expect(uniqueKeys.size).toBe(1);
  });
});

// =============================================================================
// dedupeMessages
// =============================================================================

describe('dedupeMessages', () => {
  const makeMsg = (author: string, content: string) => ({ author, content });
  const makeMsgWithRole = (role: string, content: string) => ({ role, content });
  const makeMsgNoAuthor = (content: string) => ({ content });

  it('returns empty array for empty input', () => {
    expect(dedupeMessages([])).toEqual([]);
  });

  it('returns all messages when there are no duplicates', () => {
    const msgs = [
      makeMsg('Alice', 'Hello'),
      makeMsg('Bob', 'Hi there'),
      makeMsg('Alice', 'How are you?'),
    ];
    expect(dedupeMessages(msgs)).toEqual(msgs);
  });

  it('removes duplicate messages (same author and content)', () => {
    const msgs = [
      makeMsg('Alice', 'Hello'),
      makeMsg('Alice', 'Hello'),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(makeMsg('Alice', 'Hello'));
  });

  it('keeps the first occurrence of duplicates', () => {
    const msgs = [
      makeMsg('Alice', 'original'),
      makeMsg('Bob', 'msg'),
      makeMsg('Alice', 'original'),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(2);
    expect(result[0]?.content).toBe('original');
    expect(result[1]?.content).toBe('msg');
  });

  it('preserves message order', () => {
    const msgs = [
      makeMsg('A', 'first'),
      makeMsg('B', 'second'),
      makeMsg('A', 'first'),
      makeMsg('C', 'third'),
      makeMsg('B', 'second'),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(3);
    expect(result[0]?.content).toBe('first');
    expect(result[1]?.content).toBe('second');
    expect(result[2]?.content).toBe('third');
  });

  it('keeps messages with same content but different authors', () => {
    const msgs = [
      makeMsg('Alice', 'Hello'),
      makeMsg('Bob', 'Hello'),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(2);
  });

  it('uses role field when author is missing', () => {
    const msgs = [
      makeMsgWithRole('user', 'Hello'),
      makeMsgWithRole('user', 'Hello'),
      makeMsgWithRole('assistant', 'Hello'),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(2);
    expect(result[0]?.role).toBe('user');
    expect(result[1]?.role).toBe('assistant');
  });

  it('uses empty string when both author and role are missing', () => {
    const msgs = [
      makeMsgNoAuthor('Hello'),
      makeMsgNoAuthor('Hello'),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(1);
  });

  it('handles mixed messages with author and role', () => {
    const msgs = [
      { author: 'Alice', role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hi there' },
      { author: 'Alice', content: 'Hi' },
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(2);
  });

  it('author takes priority over role for dedup key', () => {
    const msgs = [
      { author: 'Alice', role: 'user', content: 'Hi' },
      { role: 'Alice', content: 'Hi' },
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(1);
  });

  it('handles long content >160 chars for dedup', () => {
    const longContent = 'A'.repeat(200);
    const msgs = [
      makeMsg('Alice', longContent),
      makeMsg('Alice', longContent),
    ];
    const result = dedupeMessages(msgs);
    expect(result).toHaveLength(1);
  });

  it('does not mutate the original array', () => {
    const msgs = [makeMsg('Alice', 'Hello'), makeMsg('Alice', 'Hello')];
    const original = [...msgs];
    dedupeMessages(msgs);
    expect(msgs).toEqual(original);
  });
});

// =============================================================================
// normalizeWhitespace
// =============================================================================

describe('normalizeWhitespace', () => {
  it('trims leading and trailing whitespace', () => {
    expect(normalizeWhitespace('  hello  ')).toBe('hello');
    expect(normalizeWhitespace('\nhello\n')).toBe('hello');
    expect(normalizeWhitespace('\t hello \t')).toBe('hello');
  });

  it('converts CRLF to LF', () => {
    expect(normalizeWhitespace('a\r\nb')).toBe('a\nb');
    expect(normalizeWhitespace('a\r\nb\r\nc')).toBe('a\nb\nc');
  });

  it('replaces non-breaking spaces (\\u00a0) with regular spaces', () => {
    expect(normalizeWhitespace('a\u00a0b')).toBe('a b');
    expect(normalizeWhitespace('\u00a0\u00a0\u00a0hello\u00a0')).toBe('hello');
  });

  it('removes trailing spaces/tabs before newlines', () => {
    expect(normalizeWhitespace('a   \nb')).toBe('a\nb');
    expect(normalizeWhitespace('a\t \nb')).toBe('a\nb');
    expect(normalizeWhitespace('a \t\nb')).toBe('a\nb');
  });

  it('collapses 3+ consecutive newlines to double newline', () => {
    expect(normalizeWhitespace('a\n\n\nb')).toBe('a\n\nb');
    expect(normalizeWhitespace('a\n\n\n\n\nb')).toBe('a\n\nb');
    expect(normalizeWhitespace('a\n\nb')).toBe('a\n\nb');
    expect(normalizeWhitespace('a\nb')).toBe('a\nb');
  });

  it('collapses 2+ consecutive spaces/tabs to single space', () => {
    expect(normalizeWhitespace('a   b')).toBe('a b');
    expect(normalizeWhitespace('a\t\tb')).toBe('a b');
    expect(normalizeWhitespace('a \t b')).toBe('a b');
  });

  it('handles tab characters', () => {
    // Single tab remains (only 2+ spaces/tabs are collapsed)
    expect(normalizeWhitespace('a\tb')).toBe('a\tb');
    // Multiple tabs collapsed to single space
    expect(normalizeWhitespace('a\t\tb')).toBe('a b');
    // Multiple leading tabs collapsed, single mid-word tab preserved
    expect(normalizeWhitespace('\t\thello\tworld')).toBe('hello\tworld');
  });

  it('handles null/undefined gracefully (returns empty string)', () => {
    expect(normalizeWhitespace(null as unknown as string)).toBe('');
    expect(normalizeWhitespace(undefined as unknown as string)).toBe('');
  });

  it('handles empty string', () => {
    expect(normalizeWhitespace('')).toBe('');
  });

  it('handles complex combination', () => {
    const input = '  Hello  \r\n\t \n\n\n  World  ';
    expect(normalizeWhitespace(input)).toBe('Hello\n\n World');
  });

  it('does not remove legitimate single spaces between words', () => {
    expect(normalizeWhitespace('hello world')).toBe('hello world');
    expect(normalizeWhitespace('a b c')).toBe('a b c');
  });

  it('handles mixed nbsp and regular spaces', () => {
    expect(normalizeWhitespace('a\u00a0 b\u00a0\u00a0c')).toBe('a b c');
  });
});

// =============================================================================
// inferAlternatingAuthor
// =============================================================================

describe('inferAlternatingAuthor', () => {
  const USER = 'Human';
  const ASSISTANT = 'AI';

  it('returns userLabel for even indices (0, 2, 4, ...)', () => {
    expect(inferAlternatingAuthor(0, USER, ASSISTANT)).toBe(USER);
    expect(inferAlternatingAuthor(2, USER, ASSISTANT)).toBe(USER);
    expect(inferAlternatingAuthor(4, USER, ASSISTANT)).toBe(USER);
    expect(inferAlternatingAuthor(100, USER, ASSISTANT)).toBe(USER);
  });

  it('returns assistantLabel for odd indices (1, 3, 5, ...)', () => {
    expect(inferAlternatingAuthor(1, USER, ASSISTANT)).toBe(ASSISTANT);
    expect(inferAlternatingAuthor(3, USER, ASSISTANT)).toBe(ASSISTANT);
    expect(inferAlternatingAuthor(5, USER, ASSISTANT)).toBe(ASSISTANT);
    expect(inferAlternatingAuthor(101, USER, ASSISTANT)).toBe(ASSISTANT);
  });

  it('works with different labels', () => {
    expect(inferAlternatingAuthor(0, 'Me', 'Bot')).toBe('Me');
    expect(inferAlternatingAuthor(1, 'Me', 'Bot')).toBe('Bot');
    expect(inferAlternatingAuthor(2, 'Me', 'Bot')).toBe('Me');
  });

  it('is consistent for alternating pattern', () => {
    const results = Array.from({ length: 6 }, (_, i) =>
      inferAlternatingAuthor(i, USER, ASSISTANT),
    );
    expect(results).toEqual([USER, ASSISTANT, USER, ASSISTANT, USER, ASSISTANT]);
  });
});

// =============================================================================
// flattenStateText
// =============================================================================

describe('flattenStateText', () => {
  it('returns the string itself for string input', () => {
    expect(flattenStateText('hello')).toBe('hello');
  });

  it('returns empty string for null', () => {
    expect(flattenStateText(null)).toBe('');
  });

  it('returns empty string for undefined', () => {
    expect(flattenStateText(undefined)).toBe('');
  });

  it('returns empty string for numbers', () => {
    expect(flattenStateText(42)).toBe('');
    expect(flattenStateText(0)).toBe('');
  });

  it('returns empty string for booleans', () => {
    expect(flattenStateText(true)).toBe('');
    expect(flattenStateText(false)).toBe('');
  });

  it('returns empty string for plain empty object', () => {
    expect(flattenStateText({})).toBe('');
  });

  it('joins array items with double newline', () => {
    expect(flattenStateText(['a', 'b', 'c'])).toBe('a\n\nb\n\nc');
  });

  it('filters out falsy items from array', () => {
    expect(flattenStateText(['a', '', 'b', null, 'c'])).toBe('a\n\nb\n\nc');
  });

  it('handles empty array', () => {
    expect(flattenStateText([])).toBe('');
  });

  it('extracts text from object using preferred key "text"', () => {
    expect(flattenStateText({ text: 'hello' })).toBe('hello');
  });

  it('extracts text from object using preferred key "content"', () => {
    expect(flattenStateText({ content: 'world' })).toBe('world');
    // Should find 'content' after 'text' and 'parts'
    expect(flattenStateText({ unknown: 'x', content: 'found' })).toBe('found');
  });

  it('prefers earlier keys when multiple preferred keys exist', () => {
    const obj = { text: 'text value', content: 'content value', message: 'msg value' };
    expect(flattenStateText(obj)).toBe('text value');
  });

  it('skips preferred keys with falsy values and tries next', () => {
    const obj = { text: '', content: 'found it' };
    expect(flattenStateText(obj)).toBe('found it');
  });

  it('skips preferred keys with null/undefined values', () => {
    const obj = { text: null, parts: undefined, content: 'found' };
    expect(flattenStateText(obj)).toBe('found');
  });

  it('recursively extracts from nested objects', () => {
    const nested = {
      text: {
        content: 'deeply nested text',
      },
    };
    expect(flattenStateText(nested)).toBe('deeply nested text');
  });

  it('extracts from array of objects using preferred keys', () => {
    const arr = [
      { text: 'first' },
      { content: 'second' },
      { message: 'third' },
    ];
    expect(flattenStateText(arr)).toBe('first\n\nsecond\n\nthird');
  });

  it('handles deeply nested arrays', () => {
    const deeply = [
      { parts: [{ text: 'hello' }, { text: 'world' }] },
      { content: 'third' },
    ];
    // First item: {parts: [...]} → parts key → array → 'hello' + '\n\n' + 'world' = 'hello\n\nworld'
    // Second item: {content: 'third'} → content key → 'third'
    // Result: 'hello\n\nworld\n\nthird'
    expect(flattenStateText(deeply)).toBe('hello\n\nworld\n\nthird');
  });

  it('returns empty string when no preferred keys match', () => {
    expect(flattenStateText({ foo: 'bar', baz: 123 })).toBe('');
  });

  it('handles the preferred key "parts"', () => {
    const obj = { parts: ['part1', 'part2'] };
    expect(flattenStateText(obj)).toBe('part1\n\npart2');
  });

  it('handles the preferred key "message"', () => {
    expect(flattenStateText({ message: 'msg text' })).toBe('msg text');
  });

  it('handles the preferred key "body"', () => {
    expect(flattenStateText({ body: 'body text' })).toBe('body text');
  });

  it('handles the preferred key "value"', () => {
    expect(flattenStateText({ value: 'some value' })).toBe('some value');
  });

  it('handles the preferred key "description"', () => {
    expect(flattenStateText({ description: 'desc text' })).toBe('desc text');
  });

  it('handles the preferred key "caption"', () => {
    expect(flattenStateText({ caption: 'caption text' })).toBe('caption text');
  });

  it('follows full preferred key precedence order', () => {
    // All keys present, should pick first non-falsy
    const obj = {
      text: '',              // falsy, skip
      parts: null,           // falsy, skip
      content: undefined,    // falsy, skip
      message: 'message val', // this should be picked
      body: 'body val',
      value: 'value val',
      description: 'desc val',
      caption: 'caption val',
    };
    expect(flattenStateText(obj)).toBe('message val');
  });
});

// =============================================================================
// getCleanText
// =============================================================================

describe('getCleanText', () => {
  /**
   * Helper: creates a minimal mock element tree that getCleanText can process.
   * Since jsdom is not available, we build a lightweight DOM-like structure.
   * Node types: 1 = ELEMENT, 3 = TEXT
   */
  function createMockElement(tagName: string, childNodes: any[] = []): any {
    const el: any = {
      nodeType: 1,
      tagName: tagName.toUpperCase(),
      childNodes,
      textContent: childNodes.map((c: any) => c.textContent || '').join(''),
      cloneNode(deep: boolean): any {
        if (!deep) return createMockElement(tagName);
        return createMockElement(
          tagName,
          childNodes.map((c: any) => (c.cloneNode ? c.cloneNode(true) : { ...c })),
        );
      },
      querySelectorAll(selector: string): any[] {
        const results: any[] = [];
        for (const child of childNodes) {
          if (child.nodeType !== 1) continue;
          const tag = child.tagName?.toLowerCase() || '';
          // Simple selector matching: tag name or class
          if (tag === selector || (selector.startsWith('.') && child.matches?.(selector))) {
            results.push(child);
          }
          if (child.querySelectorAll) {
            results.push(...child.querySelectorAll(selector));
          }
        }
        return results;
      },
      getAttribute(name: string): string | null {
        return null;
      },
      matches(selector: string): boolean {
        const tag = this.tagName?.toLowerCase() || '';
        if (tag === selector) return true;
        return false;
      },
      replaceWith(node: any): void {
        // In our mock, we can't properly replace in-place,
        // but getCleanText operates on a clone so this is fine
        Object.assign(this, node);
      },
      remove(): void {
        this.nodeType = 0;
        this.textContent = '';
      },
      compareDocumentPosition(other: any): number {
        return el === other ? 0
          : Node.DOCUMENT_POSITION_FOLLOWING;
      },
    };
    return el;
  }

  function createMockTextNode(text: string): any {
    return {
      nodeType: 3,
      textContent: text,
    };
  }

  // Stub globals needed by extractStructuredText and cloneWithoutUiNoise
  beforeAll(() => {
    // @ts-expect-error - stubbing globals for DOM-dependent functions
    globalThis.Node = {
      TEXT_NODE: 3,
      ELEMENT_NODE: 1,
      DOCUMENT_POSITION_FOLLOWING: 2,
      DOCUMENT_POSITION_PRECEDING: 4,
      DOCUMENT_POSITION_CONTAINS: 8,
      DOCUMENT_POSITION_CONTAINED_BY: 16,
    };
    // @ts-expect-error - stubbing global document for getCleanText tests
    globalThis.document = {
      createTextNode(text: string): any {
        return createMockTextNode(text);
      },
    };
  });

  afterAll(() => {
    // @ts-expect-error - cleanup
    delete (globalThis as any).Node;
    // @ts-expect-error - cleanup
    delete (globalThis as any).document;
  });

  it('extracts text from a simple paragraph element', () => {
    const p = createMockElement('p', [
      createMockTextNode('Hello world'),
    ]);
    const result = getCleanText(p, [], []);
    expect(result).toBe('Hello world');
  });

  it('preserves link formatting for <a> tags', () => {
    const a = createMockElement('a', [
      createMockTextNode('Click here'),
    ]);
    const originalCloneNode = a.cloneNode;
    a.cloneNode = function (deep: boolean) {
      const clone = originalCloneNode.call(this, deep);
      clone.getAttribute = (name: string) => name === 'href' ? 'https://example.com' : null;
      return clone;
    };
    a.getAttribute = (name: string) => name === 'href' ? 'https://example.com' : null;
    const result = getCleanText(a, [], []);
    expect(result).toBe('[Click here](https://example.com)');
  });

  it('formats list items with markdown bullet', () => {
    const li = createMockElement('li', [
      createMockTextNode('List item'),
    ]);
    const result = getCleanText(li, [], []);
    expect(result).toBe('- List item');
  });

  it('formats headings with markdown hash', () => {
    const h2 = createMockElement('h2', [
      createMockTextNode('Section Title'),
    ]);
    const result = getCleanText(h2, [], []);
    expect(result).toBe('## Section Title');
  });

  it('formats blockquotes with markdown > prefix', () => {
    const bq = createMockElement('blockquote', [
      createMockTextNode('Quoted text'),
    ]);
    const result = getCleanText(bq, [], []);
    expect(result).toBe('> Quoted text');
  });

  it('handles <br> as newline', () => {
    const div = createMockElement('div', [
      createMockTextNode('Line 1'),
      createMockElement('br'),
      createMockTextNode('Line 2'),
    ]);
    const result = getCleanText(div, [], []);
    expect(typeof result).toBe('string');
    expect(result.includes('Line 1')).toBe(true);
    expect(result.includes('Line 2')).toBe(true);
  });

  it('removes text matching header cleanup patterns', () => {
    const div = createMockElement('div', [
      createMockTextNode('Chat with AI - Conversation'),
    ]);
    const result = getCleanText(div, [], [/Chat with AI - /]);
    expect(result).toBe('Conversation');
  });

  it('handles multiple header cleanup patterns', () => {
    const div = createMockElement('div', [
      createMockTextNode('Prefix A: Some text - Suffix B'),
    ]);
    const result = getCleanText(div, [], [/^Prefix A: /, / - Suffix B$/]);
    expect(result).toBe('Some text');
  });

  it('skips script, style, and noscript tags', () => {
    const div = createMockElement('div', [
      createMockTextNode('visible'),
      createMockElement('script', [createMockTextNode('invisible code')]),
      createMockTextNode(' also visible'),
    ]);
    const result = getCleanText(div, [], []);
    expect(result.includes('visible')).toBe(true);
    expect(result.includes('invisible code')).toBe(false);
  });

  it('handles empty element gracefully', () => {
    const empty = createMockElement('div', []);
    const result = getCleanText(empty, [], []);
    expect(result).toBe('');
  });

  it('handles nested structures', () => {
    const div = createMockElement('div', [
      createMockElement('p', [createMockTextNode('Paragraph 1')]),
      createMockElement('p', [createMockTextNode('Paragraph 2')]),
    ]);
    const result = getCleanText(div, [], []);
    expect(result.includes('Paragraph 1')).toBe(true);
    expect(result.includes('Paragraph 2')).toBe(true);
  });

  it('removes elements matching removableSelectors from clone', () => {
    const toRemove = createMockElement('blockquote', [
      createMockTextNode('should not appear'),
    ]);
    const divWithRemovable = createMockElement('div', [
      createMockElement('p', [createMockTextNode('Keep this')]),
      toRemove,
    ]);

    const result = getCleanText(divWithRemovable, ['blockquote'], []);
    expect(result.includes('Keep this')).toBe(true);
    expect(result.includes('should not appear')).toBe(false);
  });
});
