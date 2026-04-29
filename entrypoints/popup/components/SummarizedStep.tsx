import type { SummaryResult } from '@/src/shared/types';

interface SummarizedStepProps {
  summary: SummaryResult;
  isExporting: boolean;
  exportFolder: string;
  onReSummarize: () => void;
  onExport: () => void;
}

export function SummarizedStep({
  summary,
  isExporting,
  exportFolder,
  onReSummarize,
  onExport,
}: SummarizedStepProps) {
  return (
    <div className="flex flex-col gap-3 flex-1">
      <div className="px-3 py-2 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
        <p className="text-sm font-medium truncate">{summary.title}</p>
        <div className="flex flex-wrap gap-1 mt-1">
          {summary.tags.map((tag) => (
            <span key={tag} className="px-1.5 py-0.5 rounded text-xs bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 rounded-lg border border-[var(--color-border)] text-xs leading-relaxed max-h-[200px]">
        {summary.body}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-[var(--color-text-secondary)]">导出文件夹</label>
        <p className="px-2 py-1 text-sm text-[var(--color-text-secondary)] bg-[var(--color-bg-secondary)] rounded">
          {exportFolder}
        </p>
      </div>

      <div className="flex gap-2 mt-auto">
        <button
          onClick={onReSummarize}
          className="flex-1 py-2 rounded-lg text-sm border border-[var(--color-border)]
            text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
        >
          重新总结
        </button>
        <button
          onClick={onExport}
          disabled={isExporting}
          className="flex-[2] py-2 rounded-lg text-white font-medium text-sm
            bg-[var(--color-success)] hover:opacity-90
            disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isExporting ? '导出中...' : '导入 Obsidian'}
        </button>
      </div>
    </div>
  );
}
