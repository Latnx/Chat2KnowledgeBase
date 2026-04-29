import { sanitizeFileName } from '../shared/utils';

export interface ObsidianExportOptions {
  silent?: boolean;
}

function copyToClipboard(text: string): void {
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(area);
    area.focus();
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
  } catch {
    throw new Error('复制内容失败，请重试或使用文件下载方式');
  }
}

export async function exportToObsidian(
  content: string,
  fileName: string,
  folder: string,
  vaultName: string,
  options: ObsidianExportOptions = {},
): Promise<void> {
  const safeName = sanitizeFileName(fileName);
  const filePath = `${folder}/${safeName}.md`;

  try {
    await navigator.clipboard.writeText(content);
  } catch {
    copyToClipboard(content);
  }

  const params = new URLSearchParams({
    vault: vaultName,
    file: filePath,
    clipboard: '',
  });

  if (options.silent) {
    params.set('silent', 'true');
  }

  const uri = `obsidian://new?${params.toString()}`;
  window.open(uri);
}
