import { create } from 'zustand';
import type { ExtractedConversation, SummaryResult, AppSettings, SummaryMode } from './types';
import { DEFAULT_SETTINGS } from './types';
import { loadSettings, saveSettings } from './storage';
import { deepMerge } from './utils';

interface AppState {
  settings: AppSettings;
  currentPlatform: string | null;
  conversation: ExtractedConversation | null;
  summary: SummaryResult | null;
  isExtracting: boolean;
  isSummarizing: boolean;
  isExporting: boolean;
  error: string | null;

  initSettings: () => Promise<void>;
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;
  setConversation: (conv: ExtractedConversation | null) => void;
  setSummary: (summary: SummaryResult | null) => void;
  setExtracting: (v: boolean) => void;
  setSummarizing: (v: boolean) => void;
  setExporting: (v: boolean) => void;
  setError: (err: string | null) => void;
  setCurrentPlatform: (p: string | null) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  currentPlatform: null,
  conversation: null,
  summary: null,
  isExtracting: false,
  isSummarizing: false,
  isExporting: false,
  error: null,

  initSettings: async () => {
    const settings = await loadSettings();
    set({ settings });
  },

  updateSettings: async (partial) => {
    const current = get().settings;
    const updated = deepMerge(current, partial);
    set({ settings: updated });
    await saveSettings(updated);
  },

  setConversation: (conv) => set({ conversation: conv }),
  setSummary: (summary) => set({ summary }),
  setExtracting: (v) => set({ isExtracting: v }),
  setSummarizing: (v) => set({ isSummarizing: v }),
  setExporting: (v) => set({ isExporting: v }),
  setError: (err) => set({ error: err }),
  setCurrentPlatform: (p) => set({ currentPlatform: p }),
}));
