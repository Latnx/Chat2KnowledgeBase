import { DEFAULT_SETTINGS } from '@/src/shared/types';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === 'install') {
      await browser.storage.local.set({
        'chattonote-settings': DEFAULT_SETTINGS,
      });
    }
  });
});
