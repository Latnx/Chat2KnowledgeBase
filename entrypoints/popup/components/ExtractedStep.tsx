import type { ExtractedConversation, SummaryMode } from '@/src/shared/types';
import type { PLATFORM_CONFIG } from '@/src/shared/types';

interface ExtractedStepProps {
  conversation: ExtractedConversation;
  platform: typeof PLATFORM_CONFIG[keyof typeof PLATFORM_CONFIG] | null;
  diagnostics: { source: string; strategy: string; count: number } | null;
  alreadyExported: boolean;
  selectedMode: SummaryMode;
  includeOriginal: boolean;
  isSummarizing: boolean;
  isExporting: boolean;
  onModeChange: (mode: SummaryMode) => void;
  onIncludeOriginalChange: (checked: boolean) => void;
  onReset: () => void;
  onSummarize: () => void;
  onDirectExport: () => void;
}

export function ExtractedStep({
  conversation,
  platform,
  diagnostics,
  alreadyExported,
  selectedMode,
  includeOriginal,
  isSummarizing,
  isExporting,
  onModeChange,
  onIncludeOriginalChange,
  onReset,
  onSummarize,
  onDirectExport,
}: ExtractedStepProps) {
  return (
    <div className="flex flex-col gap-3 flex-1">
      <div className="px-3 py-2 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium">{platform?.name}</span>
          <span className="px-1.5 py-0.5 rounded text-xs bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
            已提取
          </span>
          {alreadyExported && (
            <span className="px-1.5 py-0.5 rounded text-xs bg-amber-100 text-amber-700">
              已导出
            </span>
          )}
        </div>
        <p className="text-sm text-[var(--color-text)] truncate">{conversation.title}</p>
        <p className="text-xs text-[var(--color-text-secondary)]">{conversation.messages.length} 条消息</p>
        {diagnostics && (
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            {diagnostics.source === 'api' && '🔌 API'}
            {diagnostics.source === 'state' && '📦 State'}
            {diagnostics.source === 'dom' && '🌐 DOM'}
            {' '}· {diagnostics.strategy}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-[var(--color-text-secondary)]">总结模式</label>
        {(['structured', 'condensed', 'knowledge'] as SummaryMode[]).map((mode) => (
          <label key={mode} className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="mode"
              value={mode}
              checked={selectedMode === mode}
              onChange={(e) => onModeChange(e.target.value as SummaryMode)}
              className="accent-[var(--color-primary)]"
            />
            <span>
              {mode === 'structured' && '结构化总结'}
              {mode === 'condensed' && '原文精简'}
              {mode === 'knowledge' && '知识提炼'}
            </span>
            {mode === 'structured' && (
              <span className="text-xs text-[var(--color-primary)]">(推荐)</span>
            )}
          </label>
        ))}
      </div>

      <div className="flex gap-2 mt-auto">
        <button
          onClick={onReset}
          className="flex-1 py-2 rounded-lg text-sm border border-[var(--color-border)]
            text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
        >
          返回
        </button>
        <button
          onClick={onSummarize}
          disabled={isSummarizing}
          className="flex-[2] py-2 rounded-lg text-white font-medium text-sm
            bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]
            disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSummarizing ? '总结中...' : 'AI 总结'}
        </button>
      </div>

      <label className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
        <input
          type="checkbox"
          checked={includeOriginal}
          onChange={(e) => onIncludeOriginalChange(e.target.checked)}
          className="accent-[var(--color-primary)]"
        />
        <span>导出时包含原始对话</span>
      </label>

      <button
        onClick={onDirectExport}
        disabled={isExporting}
        className="w-full py-2 rounded-lg text-sm border border-[var(--color-border)]
          text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]
          disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isExporting ? '导出中...' : '直接导出（不总结）'}
      </button>
    </div>
  );
}
