import { useAppStore } from '@/src/shared/store';
import { sanitizeFileName } from '@/src/shared/utils';
import { saveToVault, downloadMarkdownFile } from '@/src/exporter';

export function useExport() {
  async function executeExport(
    content: string,
    fileName: string,
    platform: string,
  ): Promise<'rest-api' | 'download'> {
    const { restApi, export: exp } = useAppStore.getState().settings;
    const safeName = sanitizeFileName(fileName);
    const folder = `${exp.folder}/${platform}`;

    if (restApi.enabled && restApi.apiKey) {
      try {
        await saveToVault(content, `${folder}/${safeName}.md`, restApi);
        return 'rest-api';
      } catch (err) {
        console.error('[ChatToNote] REST API export failed, falling back to download:', err);
      }
    }

    downloadMarkdownFile(content, safeName);
    return 'download';
  }

  return { executeExport };
}
