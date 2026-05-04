import { useEffect, useState } from 'react';
import { useAppStore } from '@/src/shared/store';
import { detectPlatform } from '@/src/shared/utils';
import { isExported, addExportHistory } from '@/src/shared/storage';
import type { SummaryMode } from '@/src/shared/types';
import { PLATFORM_CONFIG } from '@/src/shared/types';
import { IdleStep } from './components/IdleStep';
import { ExtractedStep } from './components/ExtractedStep';
import { SummarizedStep } from './components/SummarizedStep';
import { ExportedStep } from './components/ExportedStep';
import { useExport } from './hooks/useExport';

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

  const { executeExport } = useExport();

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
        modePrompt: settings.modePrompts[selectedMode] || undefined,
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

      {/* Step rendering */}
      {step === 'idle' && (
        <IdleStep isExtracting={isExtracting} onExtract={handleExtract} />
      )}

      {step === 'extracted' && conversation && (
        <ExtractedStep
          conversation={conversation}
          platform={platform}
          diagnostics={diagnostics}
          alreadyExported={alreadyExported}
          selectedMode={selectedMode}
          includeOriginal={includeOriginal}
          isSummarizing={isSummarizing}
          isExporting={isExporting}
          onModeChange={setSelectedMode}
          onIncludeOriginalChange={setIncludeOriginal}
          onReset={handleReset}
          onSummarize={handleSummarize}
          onDirectExport={handleDirectExport}
        />
      )}

      {step === 'summarized' && summary && conversation && (
        <SummarizedStep
          summary={summary}
          isExporting={isExporting}
          exportFolder={`${settings.export.folder}/${conversation.platform}`}
          onReSummarize={() => { setStep('extracted'); setSummary(null); }}
          onExport={handleExport}
        />
      )}

      {step === 'exported' && (
        <ExportedStep exportMethod={exportMethod} onReset={handleReset} />
      )}

      {/* Footer */}
      <div className="pt-2 border-t border-[var(--color-border)] text-center">
        <a
          href="#"
          onClick={async (e) => {
            e.preventDefault();
            await browser.windows.create({
              url: browser.runtime.getURL('/options.html'),
              type: 'popup',
              width: 560,
              height: 700,
            });
          }}
          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
        >
          设置
        </a>
      </div>
    </div>
  );
}

export default App;
