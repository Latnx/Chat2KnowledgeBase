import { useEffect, useState } from 'react';
import type { SummarizerConfig, RestApiConfig, AppSettings } from '@/src/shared/types';
import { useAppStore } from '@/src/shared/store';
import TabBar from './components/TabBar';
import SaveIndicator from './components/SaveIndicator';
import SummarizerTab from './components/SummarizerTab';
import ExportTab from './components/ExportTab';
import PlatformsTab from './components/PlatformsTab';

type Tab = 'summarizer' | 'export' | 'platforms';

function App() {
  const settings = useAppStore((s) => s.settings);
  const initSettings = useAppStore((s) => s.initSettings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [activeTab, setActiveTab] = useState<Tab>('summarizer');
  const [saved, setSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    initSettings();
  }, []);

  async function handleSave(partial?: Partial<AppSettings>): Promise<void> {
    await updateSettings(partial ?? {});
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function updateSummarizer(partial: Partial<SummarizerConfig>): void {
    const merged = { ...settings.summarizer, ...partial };
    handleSave({ summarizer: merged });
  }

  function updateRestApi(partial: Partial<RestApiConfig>): void {
    const merged = { ...settings.restApi, ...partial };
    handleSave({ restApi: merged });
  }

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold mb-1 text-slate-800 dark:text-slate-100">
        ChatToNote 设置
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        配置 AI 总结和 Obsidian 导出选项
      </p>

      <SaveIndicator visible={saved} />

      <div className="mb-6">
        <TabBar activeTab={activeTab} onTabChange={setActiveTab} />
      </div>

      {activeTab === 'summarizer' && (
        <SummarizerTab
          settings={settings}
          handleSave={handleSave}
          updateSummarizer={updateSummarizer}
          showKey={showKey}
          setShowKey={setShowKey}
        />
      )}
      {activeTab === 'export' && (
        <ExportTab
          settings={settings}
          handleSave={handleSave}
          updateRestApi={updateRestApi}
        />
      )}
      {activeTab === 'platforms' && (
        <PlatformsTab
          settings={settings}
          handleSave={handleSave}
        />
      )}
    </div>
  );
}

export default App;
