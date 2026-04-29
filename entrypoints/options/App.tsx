import { useEffect, useState } from 'react';
import type { AppSettings, SummarizerConfig, Platform, RestApiConfig } from '@/src/shared/types';
import { DEFAULT_SETTINGS, PLATFORM_CONFIG } from '@/src/shared/types';
import { loadSettings, saveSettings } from '@/src/shared/storage';
import { deepMerge } from '@/src/shared/utils';

type Tab = 'summarizer' | 'export' | 'platforms';

function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<Tab>('summarizer');
  const [saved, setSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  async function handleSave(partial?: Partial<AppSettings>) {
    const updated = partial ? deepMerge(settings, partial) : settings;
    setSettings(updated);
    await saveSettings(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function updateSummarizer(partial: Partial<SummarizerConfig>) {
    const updated = { ...settings.summarizer, ...partial };
    handleSave({ summarizer: updated } as Partial<AppSettings>);
  }

  function updateRestApi(partial: Partial<RestApiConfig>) {
    const updated = { ...settings.restApi, ...partial };
    handleSave({ restApi: updated });
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'summarizer', label: 'AI 总结' },
    { key: 'export', label: 'Obsidian 导出' },
    { key: 'platforms', label: '平台管理' },
  ];

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold mb-1">ChatToNote 设置</h1>
      <p className="text-sm text-slate-500 mb-6">配置 AI 总结和 Obsidian 导出选项</p>

      <div className="flex gap-1 mb-6 bg-slate-100 rounded-lg p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {saved && (
        <div className="mb-4 px-3 py-2 rounded text-sm bg-green-50 text-green-700 border border-green-200">
          设置已保存
        </div>
      )}

      {activeTab === 'summarizer' && (
        <div className="flex flex-col gap-4">
          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold mb-3">API 提供商</h2>
            {(['openai', 'anthropic', 'deepseek', 'local', 'custom'] as const).map((provider) => (
              <label key={provider} className="flex items-center gap-2 text-sm mb-2 cursor-pointer">
                <input
                  type="radio"
                  name="provider"
                  value={provider}
                  checked={settings.summarizer.provider === provider}
                  onChange={(e) => updateSummarizer({ provider: e.target.value as SummarizerConfig['provider'] })}
                  className="accent-indigo-600"
                />
                <span>
                  {provider === 'openai' && 'OpenAI'}
                  {provider === 'anthropic' && 'Anthropic'}
                  {provider === 'deepseek' && 'DeepSeek'}
                  {provider === 'local' && '本地模型 (Ollama)'}
                  {provider === 'custom' && '自定义端点'}
                </span>
              </label>
            ))}
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold mb-3">API 配置</h2>

            {(settings.summarizer.provider === 'openai' ||
              settings.summarizer.provider === 'anthropic' ||
              settings.summarizer.provider === 'deepseek' ||
              settings.summarizer.provider === 'custom') && (
              <div className="mb-3">
                <label className="block text-xs text-slate-500 mb-1">API Key</label>
                <div className="flex gap-2">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={settings.summarizer.apiKey ?? ''}
                    onChange={(e) => updateSummarizer({ apiKey: e.target.value })}
                    className="flex-1 px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    placeholder={settings.summarizer.provider === 'openai' ? 'sk-...' : settings.summarizer.provider === 'deepseek' ? 'sk-...' : 'sk-ant-...'}
                  />
                  <button
                    onClick={() => setShowKey(!showKey)}
                    className="px-3 py-1.5 rounded text-xs border border-slate-300 text-slate-600 hover:bg-slate-50"
                  >
                    {showKey ? '隐藏' : '显示'}
                  </button>
                </div>
              </div>
            )}

            {(settings.summarizer.provider === 'local' || settings.summarizer.provider === 'custom') && (
              <div className="mb-3">
                <label className="block text-xs text-slate-500 mb-1">API 地址</label>
                <input
                  type="text"
                  value={settings.summarizer.baseUrl ?? ''}
                  onChange={(e) => updateSummarizer({ baseUrl: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                  placeholder={settings.summarizer.provider === 'local' ? 'http://localhost:11434' : 'https://api.example.com'}
                />
              </div>
            )}

            <div className="mb-3">
              <label className="block text-xs text-slate-500 mb-1">模型</label>
              <input
                type="text"
                value={settings.summarizer.model ?? ''}
                onChange={(e) => updateSummarizer({ model: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                placeholder={
                  settings.summarizer.provider === 'openai' ? 'gpt-4o-mini' :
                  settings.summarizer.provider === 'anthropic' ? 'claude-sonnet-4-20250514' :
                  settings.summarizer.provider === 'deepseek' ? 'deepseek-chat' :
                  'llama3'
                }
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">最大 Token 数</label>
              <input
                type="number"
                value={settings.summarizer.maxTokens ?? 4096}
                onChange={(e) => updateSummarizer({ maxTokens: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold mb-3">自定义 Prompt</h2>
            <p className="text-xs text-slate-400 mb-2">
              自定义 AI 总结的提示词。使用 {'{{'}conversation{'}}'} 作为对话内容的占位符。留空则使用默认 prompt。
            </p>
            <textarea
              value={settings.customPrompt}
              onChange={(e) => handleSave({ ...settings, customPrompt: e.target.value })}
              rows={12}
              className="w-full px-3 py-2 rounded border border-slate-300 text-sm font-mono focus:outline-none focus:border-indigo-500 resize-y"
              placeholder="留空使用默认 prompt..."
            />
            <div className="mt-2 flex justify-between">
              <button
                onClick={() => handleSave({ ...settings, customPrompt: '' })}
                className="text-xs text-indigo-600 hover:text-indigo-800"
              >
                重置为默认
              </button>
              <span className="text-xs text-slate-400">
                {'{{'}conversation{'}}'} = 对话内容
              </span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'export' && (
        <div className="flex flex-col gap-4">
          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold mb-3">导出设置</h2>

            <div className="mb-3">
              <label className="block text-xs text-slate-500 mb-1">文件名前缀（日期自动添加）</label>
              <input
                type="text"
                value={settings.export.folder}
                onChange={(e) =>
                  handleSave({ export: { ...settings.export, folder: e.target.value } })
                }
                className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                placeholder="Clippings/LLM Conversations"
              />
              <p className="text-xs text-slate-400 mt-1">
                文件名格式：YYYY-MM-DD 来源 - 标题.md
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={settings.export.includeOriginal}
                onChange={(e) =>
                  handleSave({ export: { ...settings.export, includeOriginal: e.target.checked } })
                }
                className="accent-indigo-600"
              />
              <span>导出时包含原始对话</span>
            </label>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold mb-3">
              Obsidian Local REST API（直接保存到 Vault）
            </h2>

            <label className="flex items-center gap-2 text-sm mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.restApi.enabled}
                onChange={(e) => updateRestApi({ enabled: e.target.checked })}
                className="accent-indigo-600"
              />
              <span>启用 REST API</span>
            </label>

            {settings.restApi.enabled && (
              <>
                <div className="mb-3">
                  <label className="block text-xs text-slate-500 mb-1">Vault 名称</label>
                  <input
                    type="text"
                    value={settings.restApi.vault}
                    onChange={(e) => updateRestApi({ vault: e.target.value })}
                    className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    placeholder="MyVault"
                  />
                </div>
                <div className="mb-3">
                  <label className="block text-xs text-slate-500 mb-1">API Key</label>
                  <input
                    type="password"
                    value={settings.restApi.apiKey}
                    onChange={(e) => updateRestApi({ apiKey: e.target.value })}
                    className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    placeholder="从 Obsidian Local REST API 插件设置中获取"
                  />
                </div>
                <div className="mb-3">
                  <label className="block text-xs text-slate-500 mb-1">服务地址</label>
                  <input
                    type="text"
                    value={settings.restApi.baseUrl}
                    onChange={(e) => updateRestApi({ baseUrl: e.target.value })}
                    className="w-full px-3 py-1.5 rounded border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    placeholder="http://127.0.0.1:27123"
                  />
                </div>
              </>
            )}

            <p className="text-xs text-slate-400">
              需安装 Obsidian 插件 Local REST API，在插件设置中获取 API Key。启用后导出直接写入 Vault，无需浏览器下载。
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
            <strong>导出方式：</strong>
            <ul className="mt-2 list-disc list-inside space-y-1 text-xs">
              <li>启用 REST API 后，文件直接写入 Obsidian Vault 对应目录</li>
              <li>未启用时，浏览器下载 .md 文件，兼容 Obsidian、VS Code 等编辑器</li>
            </ul>
          </div>
        </div>
      )}

      {activeTab === 'platforms' && (
        <div className="flex flex-col gap-4">
          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold mb-3">平台支持</h2>
            {(Object.keys(PLATFORM_CONFIG) as Platform[]).map((platform) => {
              const cfg = PLATFORM_CONFIG[platform];
              const enabled = settings.enabledPlatforms.includes(platform);
              return (
                <label
                  key={platform}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 cursor-pointer"
                >
                  <div>
                    <span className="text-sm font-medium">{cfg.name}</span>
                    <p className="text-xs text-slate-400">{cfg.urlPattern.join(', ')}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => {
                      const platforms = e.target.checked
                        ? [...settings.enabledPlatforms, platform]
                        : settings.enabledPlatforms.filter((p) => p !== platform);
                      handleSave({ enabledPlatforms: platforms });
                    }}
                    className="accent-indigo-600"
                  />
                </label>
              );
            })}
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
            <strong>平台状态：</strong>
            <ul className="mt-2 text-xs space-y-1">
              <li>ChatGPT - 已支持 (State + DOM 提取)</li>
              <li>Claude - 开发中</li>
              <li>Gemini - 开发中</li>
              <li>DeepSeek - 开发中</li>
              <li>Qwen - 开发中</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
