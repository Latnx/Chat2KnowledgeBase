import { PLATFORM_CONFIG } from './types';
import type { Platform } from './types';

const INVALID_CHAR_REGEX = /[\u0000-\u001F"#\$%&\*\+,:;<=>?\[\]^`\{|\}\/\\]/g;
const MAX_FILENAME_LENGTH = 80;

export function sanitizeFileName(name: string): string {
  return name.replaceAll(INVALID_CHAR_REGEX, '_').trim().slice(0, MAX_FILENAME_LENGTH);
}

function extractHost(urlPattern: string): string {
  return urlPattern.replace(/^https?:\/\//, '').replace(/\/\*$/, '');
}

export function detectPlatform(url: string): Platform | null {
  for (const [key, cfg] of Object.entries(PLATFORM_CONFIG)) {
    if (cfg.urlPattern.some((pattern) => url.includes(extractHost(pattern)))) {
      return key as Platform;
    }
  }
  return null;
}

export function yamlEscape(s: string): string {
  return `"${s.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}

export function formatDateISO(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const mo = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const h = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const s = pad(date.getSeconds());
  const tzOffset = -date.getTimezoneOffset();
  const tzSign = tzOffset >= 0 ? '+' : '-';
  const tzH = pad(Math.floor(Math.abs(tzOffset) / 60));
  const tzM = pad(Math.abs(tzOffset) % 60);
  return `${y}-${mo}-${d}T${h}:${mi}:${s}${tzSign}${tzH}:${tzM}`;
}

export function formatDatePrefix(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function deepMerge<T extends object>(target: T, source: Partial<T>): T {
  const result = { ...target } as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    const srcVal = (source as Record<string, unknown>)[key];
    const tgtVal = (target as Record<string, unknown>)[key];
    if (
      srcVal && typeof srcVal === 'object' && !Array.isArray(srcVal) &&
      tgtVal && typeof tgtVal === 'object' && !Array.isArray(tgtVal)
    ) {
      result[key] = deepMerge(tgtVal, srcVal);
    } else if (srcVal !== undefined) {
      result[key] = srcVal;
    }
  }
  return result as T;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
