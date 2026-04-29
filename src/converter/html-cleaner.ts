import type { Platform } from '../shared/types';

function removeElements(doc: Document, selector: string): void {
  doc.querySelectorAll(selector).forEach((el) => el.remove());
}

function removeAttributes(doc: Document, selector: string, attr: string): void {
  doc.querySelectorAll(selector).forEach((el) => el.removeAttribute(attr));
}

function removeEmptySpans(doc: Document): void {
  doc.querySelectorAll('span').forEach((span) => {
    if (!span.hasAttributes() && !span.textContent?.trim()) {
      span.remove();
    } else if (!span.hasAttributes()) {
      const parent = span.parentNode;
      while (span.firstChild) {
        parent?.insertBefore(span.firstChild, span);
      }
      span.remove();
    }
  });
}

function removeAllAriaAttributes(doc: Document): void {
  doc.querySelectorAll('*').forEach((el) => {
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      if (attr.name.startsWith('aria-')) {
        el.removeAttribute(attr.name);
      }
    }
  });
}

function cleanChatGpt(doc: Document): void {
  removeElements(doc, '[data-testid="webpage-citation-pill"]');
  removeElements(doc, 'button');
  doc.querySelectorAll('.cm-content').forEach((block) => {
    const langEl = block.closest('.cm-editor')?.querySelector('.cm-language');
    const lang = langEl?.textContent?.trim() ?? '';
    const code = block.textContent ?? '';
    const pre = doc.createElement('pre');
    const codeEl = doc.createElement('code');
    if (lang) codeEl.className = `language-${lang}`;
    codeEl.textContent = code;
    pre.appendChild(codeEl);
    const editor = block.closest('.cm-editor');
    if (editor) {
      editor.replaceWith(pre);
    } else {
      block.replaceWith(pre);
    }
  });
  removeElements(doc, '[class*="read-more"], [class*="ReadMore"]');
}

function cleanClaude(doc: Document): void {
  removeElements(doc, '.artifact-ui, [class*="artifact"], [data-testid="artifact"]');
  doc.querySelectorAll('.standard-markdown').forEach((block) => {
    const wrapper = doc.createElement('div');
    wrapper.className = 'standard-markdown-merged';
    let sibling = block.nextElementSibling;
    wrapper.appendChild(block.cloneNode(true));
    while (sibling?.classList.contains('standard-markdown')) {
      const next = sibling.nextElementSibling;
      wrapper.appendChild(sibling.cloneNode(true));
      sibling.remove();
      sibling = next;
    }
    block.replaceWith(wrapper);
  });
}

function cleanGemini(doc: Document): void {
  doc.querySelectorAll('pre').forEach((pre) => {
    const header = pre.previousElementSibling;
    if (header && header.querySelector('span')) {
      const lang = header.querySelector('span')?.textContent?.trim() ?? '';
      if (lang) {
        const code = pre.querySelector('code');
        if (code) {
          code.className = `language-${lang}`;
        } else {
          const codeEl = doc.createElement('code');
          codeEl.className = `language-${lang}`;
          codeEl.textContent = pre.textContent;
          pre.textContent = '';
          pre.appendChild(codeEl);
        }
      }
      header.remove();
    }
  });
}

function cleanDeepSeek(doc: Document): void {
  removeElements(doc, '[class*="copy-button"], [class*="toolbar"], [class*="action-bar"]');
}

function cleanQwen(doc: Document): void {
  removeElements(doc, '[class*="copy-btn"], [class*="action-bar"]');
}

export function cleanHtml(html: string, platform: Platform): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  removeElements(doc, 'button');
  removeAttributes(doc, '[contenteditable]', 'contenteditable');
  removeEmptySpans(doc);
  removeAllAriaAttributes(doc);

  switch (platform) {
    case 'chatgpt':
      cleanChatGpt(doc);
      break;
    case 'claude':
      cleanClaude(doc);
      break;
    case 'gemini':
      cleanGemini(doc);
      break;
    case 'deepseek':
      cleanDeepSeek(doc);
      break;
    case 'qwen':
      cleanQwen(doc);
      break;
  }

  return doc.body.innerHTML;
}
