import type { AppSettings, Platform } from '@/src/shared/types';
import { PLATFORM_CONFIG } from '@/src/shared/types';

interface PlatformsTabProps {
  settings: AppSettings;
  handleSave: (partial?: Partial<AppSettings>) => Promise<void>;
}

const platformExtraction: Record<Platform, { methods: { label: string; color: string }[] }> = {
  chatgpt: {
    methods: [
      { label: 'API', color: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300' },
      { label: 'State', color: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
      { label: 'DOM', color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
    ],
  },
  claude: {
    methods: [
      { label: 'API', color: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300' },
      { label: 'DOM', color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
    ],
  },
  gemini: {
    methods: [
      { label: 'State', color: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
      { label: 'DOM', color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
    ],
  },
  deepseek: {
    methods: [
      { label: 'API', color: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300' },
      { label: 'DOM', color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
    ],
  },
  qwen: {
    methods: [
      { label: 'State', color: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
      { label: 'DOM', color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
    ],
  },
};

const platformIcons: Record<Platform, string> = {
  chatgpt: 'C',
  claude: 'A',
  gemini: 'G',
  deepseek: 'D',
  qwen: 'Q',
};

const platformIconColors: Record<Platform, string> = {
  chatgpt: 'bg-emerald-500',
  claude: 'bg-amber-500',
  gemini: 'bg-blue-500',
  deepseek: 'bg-indigo-500',
  qwen: 'bg-violet-500',
};

export default function PlatformsTab({ settings, handleSave }: PlatformsTabProps) {
  function togglePlatform(platform: Platform, enabled: boolean): void {
    const platforms = enabled
      ? [...settings.enabledPlatforms, platform]
      : settings.enabledPlatforms.filter((p) => p !== platform);
    handleSave({ enabledPlatforms: platforms });
  }

  const platforms = Object.keys(PLATFORM_CONFIG) as Platform[];

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">支持平台</h2>

        <div className="space-y-2">
          {platforms.map((platform) => {
            const cfg = PLATFORM_CONFIG[platform];
            const enabled = settings.enabledPlatforms.includes(platform);
            const extraction = platformExtraction[platform];
            const iconLetter = platformIcons[platform];
            const iconColor = platformIconColors[platform];

            return (
              <div
                key={platform}
                className={`
                  flex items-center gap-3 p-3 rounded-xl border transition-all duration-200
                  ${enabled
                    ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                    : 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 opacity-60'
                  }
                `}
              >
                <span className={`
                  w-9 h-9 rounded-lg flex items-center justify-center
                  text-white text-xs font-bold shrink-0
                  ${iconColor}
                `}>
                  {iconLetter}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`
                      text-sm font-medium
                      ${enabled ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500'}
                    `}>
                      {cfg.name}
                    </span>
                    {enabled && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full
                        bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400
                        text-[10px] font-semibold uppercase tracking-wide">
                        <span className="w-1 h-1 rounded-full bg-emerald-500" />
                        启用
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      {cfg.urlPattern.join(', ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mt-1.5">
                    {extraction.methods.map((method) => (
                      <span
                        key={method.label}
                        className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium ${method.color}`}
                      >
                        {method.label}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`${enabled ? '禁用' : '启用'} ${cfg.name}`}
                  onClick={() => togglePlatform(platform, !enabled)}
                  className={`
                    relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent
                    transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500/20
                    ${enabled ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-slate-300 dark:bg-slate-600'}
                  `}
                >
                  <span
                    className={`
                      pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-md
                      transform ring-0 transition-transform duration-200 ease-in-out
                      ${enabled ? 'translate-x-5' : 'translate-x-0'}
                    `}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border p-4
        bg-indigo-50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800
        text-indigo-800 dark:text-indigo-300 text-sm">
        <div className="flex items-center gap-2 mb-2">
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <strong className="text-sm">提取方式说明</strong>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs ml-6">
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium
              bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
              API
            </span>
            <span className="text-slate-500 dark:text-slate-400">网络拦截</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium
              bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
              State
            </span>
            <span className="text-slate-500 dark:text-slate-400">状态读取</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium
              bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
              DOM
            </span>
            <span className="text-slate-500 dark:text-slate-400">页面解析</span>
          </div>
        </div>
      </div>
    </div>
  );
}
