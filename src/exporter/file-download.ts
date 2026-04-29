import { sanitizeFileName } from '../shared/utils';

export function downloadMarkdownFile(content: string, fileName: string): void {
  const safeName = sanitizeFileName(fileName);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.md`;
  anchor.click();

  URL.revokeObjectURL(url);
}
