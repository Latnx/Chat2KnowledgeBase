import { AppSettings, DEFAULT_SETTINGS } from './types';
import { deepMerge } from './utils';

const SETTINGS_KEY = 'chattonote-settings';
const HISTORY_KEY = 'chattonote-history';
const MAX_HISTORY_SIZE = 200;

export async function loadSettings(): Promise<AppSettings> {
  const result = await browser.storage.local.get(SETTINGS_KEY);
  if (result[SETTINGS_KEY]) {
    return deepMerge(DEFAULT_SETTINGS, result[SETTINGS_KEY]);
  }
  return DEFAULT_SETTINGS;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}

export async function getExportHistory(): Promise<string[]> {
  const result = await browser.storage.local.get(HISTORY_KEY);
  return Array.isArray(result[HISTORY_KEY]) ? result[HISTORY_KEY] as string[] : [];
}

export async function addExportHistory(url: string): Promise<void> {
  const history = await getExportHistory();
  if (history.includes(url)) return;
  history.push(url);
  if (history.length > MAX_HISTORY_SIZE) history.splice(0, history.length - MAX_HISTORY_SIZE);
  await browser.storage.local.set({ [HISTORY_KEY]: history });
}

export async function isExported(url: string): Promise<boolean> {
  const history = await getExportHistory();
  return history.includes(url);
}
