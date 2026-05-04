interface SaveIndicatorProps {
  visible: boolean;
}

export default function SaveIndicator({ visible }: SaveIndicatorProps) {
  if (!visible) return null;

  return (
    <div className="toast-enter fixed top-4 left-1/2 -translate-x-1/2 z-50
      flex items-center gap-2 px-4 py-2.5 rounded-xl
      bg-emerald-50 border border-emerald-200
      dark:bg-emerald-950/40 dark:border-emerald-800
      text-emerald-700 dark:text-emerald-300
      text-sm font-medium shadow-lg shadow-emerald-500/10">
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <span>设置已保存</span>
    </div>
  );
}
