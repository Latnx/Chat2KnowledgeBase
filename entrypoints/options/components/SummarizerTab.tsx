import { useState, useRef } from 'react';
import type { SummarizerConfig, AppSettings, SummaryMode } from '@/src/shared/types';
import { STRUCTURED_PROMPT_TPL, CONDENSED_PROMPT_TPL, KNOWLEDGE_PROMPT_TPL } from '@/src/summarizer/prompts';

interface SummarizerTabProps {
  settings: AppSettings;
  handleSave: (partial?: Partial<AppSettings>) => Promise<void>;
  updateSummarizer: (partial: Partial<SummarizerConfig>) => void;
  showKey: boolean;
  setShowKey: (v: boolean) => void;
}

const providers = [
  { key: 'openai' as const, label: 'OpenAI', letter: 'O', color: 'bg-emerald-500 dark:bg-emerald-600', ringColor: 'ring-emerald-400/50' },
  { key: 'anthropic' as const, label: 'Anthropic', letter: 'A', color: 'bg-amber-500 dark:bg-amber-600', ringColor: 'ring-amber-400/50' },
  { key: 'deepseek' as const, label: 'DeepSeek', letter: 'D', color: 'bg-blue-500 dark:bg-blue-600', ringColor: 'ring-blue-400/50' },
  { key: 'local' as const, label: 'Ollama', letter: 'L', color: 'bg-violet-500 dark:bg-violet-600', ringColor: 'ring-violet-400/50' },
  { key: 'custom' as const, label: '自定义', letter: 'C', color: 'bg-slate-400 dark:bg-slate-500', ringColor: 'ring-slate-400/50' },
];

const promptModes: { mode: SummaryMode; label: string; tpl: string }[] = [
  { mode: 'structured', label: '结构化总结', tpl: STRUCTURED_PROMPT_TPL },
  { mode: 'condensed', label: '原文精简', tpl: CONDENSED_PROMPT_TPL },
  { mode: 'knowledge', label: '知识提炼', tpl: KNOWLEDGE_PROMPT_TPL },
];

export default function SummarizerTab({ settings, handleSave, updateSummarizer, showKey, setShowKey }: SummarizerTabProps) {
  const [activePromptMode, setActivePromptMode] = useState<SummaryMode>('structured');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const provider = settings.summarizer.provider;
  const needsApiKey = provider === 'openai' || provider === 'anthropic' || provider === 'deepseek' || provider === 'custom';
  const needsBaseUrl = provider === 'local' || provider === 'custom';

  function handleResetPrompt(mode: SummaryMode): void {
    handleSave({ modePrompts: { ...settings.modePrompts, [mode]: '' } });
  }

  const currentPrompt = settings.modePrompts[activePromptMode] || promptModes.find(m => m.mode === activePromptMode)!.tpl;

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">AI 提供商</h2>
        <div className="flex flex-wrap gap-2">
          {providers.map((p) => {
            const isSelected = provider === p.key;
            return (
              <button
                key={p.key}
                onClick={() => updateSummarizer({ provider: p.key })}
                className={`
                  flex-1 min-w-[80px] flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all duration-150
                  ${isSelected
                    ? `border-indigo-500 dark:border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 shadow-[0_0_0_2px_rgba(99,102,241,0.15)]`
                    : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-500'
                  }
                `}
              >
                <span className={`
                  w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0
                  ${p.color}
                `}>
                  {p.letter}
                </span>
                <span className={`
                  text-xs font-medium leading-tight text-center
                  ${isSelected ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-400'}
                `}>
                  {p.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">模型配置</h2>

        <div className="space-y-3">
          {needsApiKey && (
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">API Key</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={settings.summarizer.apiKey ?? ''}
                    onChange={(e) => updateSummarizer({ apiKey: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                      bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                      placeholder-slate-400 dark:placeholder-slate-500
                      focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                      transition-colors"
                    placeholder={
                      provider === 'openai' ? 'sk-...' :
                      provider === 'deepseek' ? 'sk-...' :
                      provider === 'anthropic' ? 'sk-ant-...' : '输入 API Key'
                    }
                  />
                </div>
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600
                    text-xs font-medium text-slate-600 dark:text-slate-400
                    hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  {showKey ? (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          )}

          {needsBaseUrl && (
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">API 地址</label>
              <input
                type="text"
                value={settings.summarizer.baseUrl ?? ''}
                onChange={(e) => updateSummarizer({ baseUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                  bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                  placeholder-slate-400 dark:placeholder-slate-500
                  focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                  transition-colors"
                placeholder={provider === 'local' ? 'http://localhost:11434' : 'https://api.example.com'}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">模型</label>
              <input
                type="text"
                value={settings.summarizer.model ?? ''}
                onChange={(e) => updateSummarizer({ model: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                  bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                  placeholder-slate-400 dark:placeholder-slate-500
                  focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                  transition-colors"
                placeholder={
                  provider === 'openai' ? 'gpt-4o-mini' :
                  provider === 'anthropic' ? 'claude-sonnet-4-20250514' :
                  provider === 'deepseek' ? 'deepseek-chat' : 'llama3'
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">最大 Token 数</label>
              <input
                type="number"
                value={settings.summarizer.maxTokens ?? 4096}
                onChange={(e) => updateSummarizer({ maxTokens: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                  bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                  placeholder-slate-400 dark:placeholder-slate-500
                  focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                  transition-colors"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">Prompt 模板</h2>
        <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">
          直接编辑模板，使用 {'{{'}conversation{'}}'} 作为对话内容占位符
        </p>

        <div className="flex gap-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg p-1 mb-4">
          {promptModes.map((m) => (
            <button
              key={m.mode}
              onClick={() => setActivePromptMode(m.mode)}
              className={`
                flex-1 py-1.5 px-3 rounded-md text-xs font-medium transition-all duration-200
                ${activePromptMode === m.mode
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                }
              `}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-indigo-400 dark:bg-indigo-500" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {promptModes.find(m => m.mode === activePromptMode)?.label}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
              {currentPrompt.length} 字
            </span>
            <button
              onClick={() => handleResetPrompt(activePromptMode)}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300
                transition-colors flex items-center gap-1"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" />
                <polyline points="23 20 23 14 17 14" />
                <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
              </svg>
              恢复默认
            </button>
          </div>
        </div>

        <textarea
          ref={textareaRef}
          value={currentPrompt}
          onChange={(e) => handleSave({
            modePrompts: { ...settings.modePrompts, [activePromptMode]: e.target.value }
          })}
          rows={10}
          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600
            text-xs font-mono leading-relaxed resize-y
            bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200
            placeholder-slate-400 dark:placeholder-slate-500
            focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
            transition-colors"
          spellCheck={false}
        />
      </div>
    </div>
  );
}
