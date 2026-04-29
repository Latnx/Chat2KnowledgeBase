import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import type { Platform } from '../shared/types';
import { cleanHtml } from './html-cleaner';

function addChatGptRules(td: TurndownService): void {
  td.addRule('chatgpt-codemirror', {
    filter: (node) => {
      return node.nodeName === 'PRE' && !!node.querySelector('code');
    },
    replacement: (content, node) => {
      const codeEl = node.querySelector('code');
      const langMatch = codeEl?.className?.match(/language-(\S+)/);
      const lang = langMatch ? langMatch[1] : '';
      const text = codeEl?.textContent ?? node.textContent ?? '';
      return `\n\n\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
    },
  });

  td.addRule('chatgpt-citation-remnant', {
    filter: (node) => {
      return node.nodeName === 'SPAN' && !!node.querySelector('a[data-testid]');
    },
    replacement: () => '',
  });
}

function addClaudeRules(td: TurndownService): void {
  td.addRule('claude-markdown-block', {
    filter: (node) => {
      return (
        node.nodeName === 'DIV' &&
        (node.classList.contains('standard-markdown-merged') ||
          node.classList.contains('standard-markdown'))
      );
    },
    replacement: (content) => {
      return `\n\n${content}\n\n`;
    },
  });

  td.addRule('claude-thinking', {
    filter: (node) => {
      return (
        node.nodeName === 'DIV' &&
        (node.classList.contains('thinking') ||
          node.dataset['testid'] === 'thinking' ||
          !!node.querySelector('.thinking'))
      );
    },
    replacement: (content) => {
      const trimmed = content.trim();
      if (!trimmed) return '';
      return `\n\n> [!note] Thinking\n> ${trimmed.replace(/\n/g, '\n> ')}\n\n`;
    },
  });
}

function addGeminiRules(td: TurndownService): void {
  td.addRule('gemini-message-content', {
    filter: (node) => {
      return node.nodeName === 'DIV' && node.classList.contains('message-content');
    },
    replacement: (content) => {
      return `\n\n${content}\n\n`;
    },
  });

  td.addRule('gemini-code-block', {
    filter: (node) => {
      return node.nodeName === 'PRE' && !!node.querySelector('code');
    },
    replacement: (content, node) => {
      const codeEl = node.querySelector('code');
      const langMatch = codeEl?.className?.match(/language-(\S+)/);
      const lang = langMatch ? langMatch[1] : '';
      const text = codeEl?.textContent ?? node.textContent ?? '';
      return `\n\n\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
    },
  });
}

export function createTurndown(platform?: Platform): TurndownService {
  const td = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
  });

  td.use(gfm);

  switch (platform) {
    case 'chatgpt':
      addChatGptRules(td);
      break;
    case 'claude':
      addClaudeRules(td);
      break;
    case 'gemini':
      addGeminiRules(td);
      break;
  }

  return td;
}

export function convertHtmlToMarkdown(html: string, platform: Platform): string {
  const cleaned = cleanHtml(html, platform);
  const td = createTurndown(platform);
  return td.turndown(cleaned);
}
