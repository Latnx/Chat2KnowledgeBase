import type { PlatformAdapter } from './types';
import { chatgptAdapter } from './chatgpt';
import { claudeAdapter } from './claude';
import { geminiAdapter } from './gemini';
import { deepseekAdapter } from './deepseek';
import { qwenAdapter } from './qwen';

const adapters: PlatformAdapter[] = [
  chatgptAdapter,
  geminiAdapter,
  deepseekAdapter,
  claudeAdapter,
  qwenAdapter,
];

export function findAdapter(hostname: string): PlatformAdapter | null {
  return adapters.find((a) => a.hostPatterns.some((p) => hostname.includes(p))) || null;
}

export type { PlatformAdapter, Strategy } from './types';
