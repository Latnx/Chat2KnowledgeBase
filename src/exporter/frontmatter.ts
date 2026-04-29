import { yamlEscape } from '../shared/utils';

export interface FrontmatterData {
  title: string;
  date: string;
  source: string;
  url: string;
  model?: string;
  tags: string[];
  created: string;
}

const YAML_RESERVED = new Set([
  'true',
  'false',
  'null',
  'yes',
  'no',
  'on',
  'off',
  'y',
  'n',
]);

function needsQuotedKey(key: string): boolean {
  if (YAML_RESERVED.has(key.toLowerCase())) return true;
  if (/^\d/.test(key)) return true;
  if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(key)) return true;
  return false;
}

function formatKey(key: string): string {
  return needsQuotedKey(key) ? `"${key}"` : key;
}

function formatEntry(key: string, value: string): string {
  return `${formatKey(key)}: ${yamlEscape(value)}`;
}

function formatTagList(tags: string[]): string {
  return tags.map((tag) => `  - ${yamlEscape(tag)}`).join('\n');
}

export function generateFrontmatter(data: FrontmatterData): string {
  const entries: string[] = [];

  entries.push(formatEntry('title', data.title));
  entries.push(formatEntry('date', data.date));
  entries.push(formatEntry('source', data.source));
  entries.push(formatEntry('url', data.url));

  if (data.model) {
    entries.push(formatEntry('model', data.model));
  }

  if (data.tags.length > 0) {
    entries.push(`${formatKey('tags')}:\n${formatTagList(data.tags)}`);
  }

  entries.push(formatEntry('created', data.created));

  if (entries.length === 0) {
    return '';
  }

  return `---\n${entries.join('\n')}\n---`;
}
