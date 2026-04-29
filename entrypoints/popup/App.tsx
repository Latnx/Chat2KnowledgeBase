import { useEffect, useState } from 'react';
import { useAppStore } from '@/src/shared/store';
import { detectPlatform, sanitizeFileName } from '@/src/shared/utils';
import { saveToVault } from '@/src/exporter';
import { isExported, addExportHistory } from '@/src/shared/storage';
import type { SummaryMode } from '@/src/shared/types';
import { PLATFORM_CONFIG } from '@/src/shared/types';

type Step = 'idle' | 'extracted' | 'summarized' | 'exported';

function App() {
  const {
    settings,
    conversation,
    summary,
    isExtracting,
    isSummarizing,
    isExporting,
    error,
    initSettings,
    setConversation,
    setSummary,
    setExtracting,
    setSummarizing,
    setExporting,
    setError,
  } = useAppStore();

  const [step, setStep] = useState<Step>('idle');
  const [exportMethod, setExportMethod] = useState<'rest-api' | 'download'>('download');
  const [selectedMode, setSelectedMode] = useState<SummaryMode>('structured');
  const [includeOriginal, setIncludeOriginal] = useState(false);
  const [diagnostics, setDiagnostics] = useState<{ source: string; strategy: string; count: number } | null>(null);
  const [alreadyExported, setAlreadyExported] = useState(false);

  useEffect(() => {
    initSettings();
    detectCurrentPlatform();
    checkExportHistory();
  }, []);

  async function checkExportHistory() {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      const exported = await isExported(tab.url);
      setAlreadyExported(exported);
    }
  }

  async function detectCurrentPlatform() {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      const platform = detectPlatform(tab.url);
      if (!platform) {
        setError('当前页面不是支持的 LLM 平台');
      }
    }
  }

  async function handleExtract() {
    setExtracting(true);
    setError(null);
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('无法获取当前标签页');

      const response = await browser.tabs.sendMessage(tab.id, { action: 'extract' });
      if (response?.success) {
        setConversation(response.data);
        if (response.diagnostics) {
          setDiagnostics({
            source: response.diagnostics.source,
            strategy: response.diagnostics.strategyId,
            count: response.diagnostics.messageCount,
          });
        }
        setStep('extracted');
      } else {
        throw new Error(response?.error || '提取失败');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setExtracting(false);
    }
  }

  async function executeExport(content: string, fileName: string, platform: string): Promise<'rest-api' | 'download'> {
    const { restApi, export: exp } = useAppStore.getState().settings;
    const safeName = sanitizeFileName(fileName);
    const folder = `${exp.folder}/${platform}`;

    if (restApi.enabled && restApi.apiKey) {
      try {
        await saveToVault(content, `${folder}/${safeName}.md`, restApi);
        return 'rest-api';
      } catch { }
    }

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `${safeName}.md`;
    a.href = url;
    a.click();
    URL.revokeObjectURL(url);
    return 'download';
  }

  async function handleSummarize() {
    if (!conversation) return;
    setSummarizing(true);
    setError(null);
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('无法获取当前标签页');

      const response = await browser.tabs.sendMessage(tab.id, {
        action: 'summarize',
        conversation,
        config: settings.summarizer,
        mode: selectedMode,
        customPrompt: settings.customPrompt,
      });
      if (response?.success) {
        setSummary(response.data);
        setStep('summarized');
      } else {
        throw new Error(response?.error || '总结失败');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSummarizing(false);
    }
  }

  async function handleExport() {
    if (!conversation || !summary) return;
    setExporting(true);
    setError(null);
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('无法获取当前标签页');

      const response = await browser.tabs.sendMessage(tab.id, {
        action: 'export',
        conversation,
        summary,
        exportConfig: settings.export,
      });
      if (response?.success) {
        const method = await executeExport(response.content, response.fileName, response.platform);
        setExportMethod(method);
        if (conversation?.url) { addExportHistory(conversation.url); setAlreadyExported(true); }
        setStep('exported');
      } else {
        throw new Error(response?.error || '导出失败');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  }

  async function handleDirectExport() {
    if (!conversation) return;
    setExporting(true);
    setError(null);
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('无法获取当前标签页');

      const response = await browser.tabs.sendMessage(tab.id, {
        action: 'directExport',
        conversation,
        exportConfig: settings.export,
        includeOriginal,
      });
      if (response?.success) {
        const method = await executeExport(response.content, response.fileName, response.platform);
        setExportMethod(method);
        if (conversation?.url) { addExportHistory(conversation.url); setAlreadyExported(true); }
        setStep('exported');
      } else {
        throw new Error(response?.error || '导出失败');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  }

  function handleReset() {
    setConversation(null);
    setSummary(null);
    setDiagnostics(null);
    setStep('idle');
    setError(null);
  }

  const platform = conversation ? PLATFORM_CONFIG[conversation.platform] : null;

  return (
    <div className="flex flex-col p-4 gap-3 min-h-[480px]">
      {/* Header */}
      <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-border)]">
        <span className="text-lg font-bold text-[var(--color-primary)]">ChatToNote</span>
        <span className="text-xs text-[var(--color-text-secondary)]">LLM 对话知识库</span>
      </div>

      {/* Error */}
      {error && (
        <div className="px-3 py-2 rounded text-sm bg-red-50 text-[var(--color-danger)] border border-red-200">
          {error}
        </div>
      )}

      {/* Idle: Show extract button */}
      {step === 'idle' && (
        <div className="flex flex-col gap-3 flex-1">
          <p className="text-sm text-[var(--color-text-secondary)]">
            点击下方按钮提取当前页面的对话内容
          </p>
          <div className="text-xs text-[var(--color-text-secondary)]">
            支持: ChatGPT / Claude / Gemini / DeepSeek / Qwen
          </div>
          <button
            onClick={handleExtract}
            disabled={isExtracting}
            className="mt-4 w-full py-2.5 rounded-lg text-white font-medium text-sm
              bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]
              disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isExtracting ? '提取中...' : '提取对话'}
          </button>
        </div>
      )}

      {/* Extracted: Show conversation info + summarize options */}
      {step === 'extracted' && conversation && (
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
                  onChange={(e) => setSelectedMode(e.target.value as SummaryMode)}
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
              onClick={handleReset}
              className="flex-1 py-2 rounded-lg text-sm border border-[var(--color-border)]
                text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              返回
            </button>
            <button
              onClick={handleSummarize}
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
              onChange={(e) => setIncludeOriginal(e.target.checked)}
              className="accent-[var(--color-primary)]"
            />
            <span>导出时包含原始对话</span>
          </label>

          <button
            onClick={handleDirectExport}
            disabled={isExporting}
            className="w-full py-2 rounded-lg text-sm border border-[var(--color-border)]
              text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]
              disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isExporting ? '导出中...' : '直接导出（不总结）'}
          </button>
        </div>
      )}

      {/* Summarized: Show summary preview + export */}
      {step === 'summarized' && summary && conversation && (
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
              {settings.export.folder}/{conversation?.platform ?? 'unknown'}
            </p>
          </div>

          <div className="flex gap-2 mt-auto">
            <button
              onClick={() => { setStep('extracted'); setSummary(null); }}
              className="flex-1 py-2 rounded-lg text-sm border border-[var(--color-border)]
                text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              重新总结
            </button>
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="flex-[2] py-2 rounded-lg text-white font-medium text-sm
                bg-[var(--color-success)] hover:opacity-90
                disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isExporting ? '导出中...' : '导入 Obsidian'}
            </button>
          </div>
        </div>
      )}

      {/* Exported: Success */}
      {step === 'exported' && (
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
            onClick={handleReset}
            className="mt-4 px-4 py-2 rounded-lg text-sm border border-[var(--color-border)]
              text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
          >
            继续提取
          </button>
        </div>
      )}

      {/* Footer */}
      <div className="pt-2 border-t border-[var(--color-border)] text-center">
        <a
          href="#"
          onClick={(e) => { e.preventDefault(); browser.runtime.openOptionsPage(); }}
          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
        >
          设置
        </a>
      </div>
    </div>
  );
}

export default App;
