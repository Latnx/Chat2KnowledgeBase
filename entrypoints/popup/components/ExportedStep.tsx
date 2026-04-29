interface ExportedStepProps {
  exportMethod: 'rest-api' | 'download';
  onReset: () => void;
}

export function ExportedStep({ exportMethod, onReset }: ExportedStepProps) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-3">
      <div className="w-12 h-12 rounded-full bg-[var(--color-success)]/10 flex items-center justify-center">
        <svg className="w-6 h-6 text-[var(--color-success)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <p className="text-sm font-medium">导出成功！</p>
      <p className="text-xs text-[var(--color-text-secondary)]">
        {exportMethod === 'rest-api'
          ? '已通过 REST API 直接保存到 Obsidian Vault'
          : '已通过浏览器下载 .md 文件'}
      </p>
      <button
        onClick={onReset}
        className="mt-4 px-4 py-2 rounded-lg text-sm border border-[var(--color-border)]
          text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
      >
        继续提取
      </button>
    </div>
  );
}
