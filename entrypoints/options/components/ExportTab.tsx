import { useState } from 'react';
import type { AppSettings, RestApiConfig, ExportConfig } from '@/src/shared/types';

interface ExportTabProps {
  settings: AppSettings;
  handleSave: (partial?: Partial<AppSettings>) => Promise<void>;
  updateRestApi: (partial: Partial<RestApiConfig>) => void;
}

export default function ExportTab({ settings, handleSave, updateRestApi }: ExportTabProps) {
  const [restApiExpanded, setRestApiExpanded] = useState(settings.restApi.enabled);
  const [showRestKey, setShowRestKey] = useState(false);

  function handleToggleRestApi(enabled: boolean): void {
    updateRestApi({ enabled });
    setRestApiExpanded(enabled);
  }

  function updateExport(partial: Partial<ExportConfig>): void {
    handleSave({ export: { ...settings.export, ...partial } });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">导出设置</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Obsidian Vault 目录
            </label>
            <input
              type="text"
              value={settings.export.folder}
              onChange={(e) => updateExport({ folder: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                placeholder-slate-400 dark:placeholder-slate-500
                focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                transition-colors"
              placeholder="Clippings/LLM Conversations"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5 flex items-center gap-1">
              <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              文件名格式：YYYY-MM-DD 来源 - 标题.md
            </p>
          </div>

          <div className="flex items-center justify-between py-1">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">导出原始对话</span>
              <span className="text-xs text-slate-400 dark:text-slate-500">在导出的 Markdown 中包含完整对话原文</span>
            </div>
            <ToggleSwitch
              checked={settings.export.includeOriginal}
              onChange={(checked) => updateExport({ includeOriginal: checked })}
              label="导出原始对话"
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Obsidian Local REST API
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">直接保存到 Obsidian Vault，无需浏览器下载</p>
          </div>
          <ToggleSwitch
            checked={settings.restApi.enabled}
            onChange={handleToggleRestApi}
            label="启用 REST API"
          />
        </div>

        {restApiExpanded && (
          <div className="collapse-enter overflow-hidden">
            <div className="border-t border-slate-100 dark:border-slate-700 pt-4 mt-1 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Vault 名称</label>
                <input
                  type="text"
                  value={settings.restApi.vault}
                  onChange={(e) => updateRestApi({ vault: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                    bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                    placeholder-slate-400 dark:placeholder-slate-500
                    focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                    transition-colors"
                  placeholder="MyVault"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">API Key</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showRestKey ? 'text' : 'password'}
                      value={settings.restApi.apiKey}
                      onChange={(e) => updateRestApi({ apiKey: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                        bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                        placeholder-slate-400 dark:placeholder-slate-500
                        focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                        transition-colors"
                      placeholder="从 Obsidian Local REST API 插件设置中获取"
                    />
                  </div>
                  <button
                    onClick={() => setShowRestKey(!showRestKey)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600
                      text-xs font-medium text-slate-600 dark:text-slate-400
                      hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    {showRestKey ? (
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

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">服务地址</label>
                <input
                  type="text"
                  value={settings.restApi.baseUrl}
                  onChange={(e) => updateRestApi({ baseUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm
                    bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200
                    placeholder-slate-400 dark:placeholder-slate-500
                    focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/20
                    transition-colors"
                  placeholder="http://127.0.0.1:27123"
                />
              </div>
            </div>
          </div>
        )}

        {settings.restApi.enabled && (
          <div className="mt-4 flex items-start gap-2 px-3 py-2.5 rounded-lg
            bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800
            text-amber-800 dark:text-amber-300 text-xs">
            <svg className="w-3.5 h-3.5 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>需安装 Obsidian 插件 <strong>Local REST API</strong>，在插件设置中获取 API Key。启用后导出直接写入 Vault，无需浏览器下载。</span>
          </div>
        )}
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
          <strong className="text-sm">导出方式</strong>
        </div>
        <ul className="space-y-1.5 text-xs ml-6">
          <li className="flex items-start gap-1.5">
            <span className="shrink-0 mt-0.5 w-1 h-1 rounded-full bg-indigo-400 dark:bg-indigo-500" />
            <span>启用 REST API 后，文件直接写入 Obsidian Vault 对应目录</span>
          </li>
          <li className="flex items-start gap-1.5">
            <span className="shrink-0 mt-0.5 w-1 h-1 rounded-full bg-indigo-400 dark:bg-indigo-500" />
            <span>未启用时，浏览器下载 .md 文件，兼容 Obsidian、VS Code 等编辑器</span>
          </li>
        </ul>
      </div>
    </div>
  );
}

function ToggleSwitch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`
        relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent
        transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500/20
        ${checked ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-slate-300 dark:bg-slate-600'}
      `}
    >
      <span
        className={`
          pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-md
          transform ring-0 transition-transform duration-200 ease-in-out
          ${checked ? 'translate-x-5' : 'translate-x-0'}
        `}
      />
    </button>
  );
}
