interface IdleStepProps {
  isExtracting: boolean;
  onExtract: () => void;
}

export function IdleStep({ isExtracting, onExtract }: IdleStepProps) {
  return (
    <div className="flex flex-col gap-3 flex-1">
      <p className="text-sm text-[var(--color-text-secondary)]">
        点击下方按钮提取当前页面的对话内容
      </p>
      <div className="text-xs text-[var(--color-text-secondary)]">
        支持: ChatGPT / Claude / Gemini / DeepSeek / Qwen
      </div>
      <button
        onClick={onExtract}
        disabled={isExtracting}
        className="mt-4 w-full py-2.5 rounded-lg text-white font-medium text-sm
          bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]
          disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isExtracting ? '提取中...' : '提取对话'}
      </button>
    </div>
  );
}
