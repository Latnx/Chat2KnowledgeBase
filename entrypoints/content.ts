import type { ExtractedConversation, SummaryMode, SummarizerConfig, ExportConfig, SummaryResult } from '@/src/shared/types';
import { extractConversation, type ExtractionDiagnostics } from '@/src/extractors';
import { summarize } from '@/src/summarizer';
import { assembleMarkdown } from '@/src/exporter';
import { formatDatePrefix, sanitizeFileName } from '@/src/shared/utils';

type MessageAction =
  | { action: 'extract' }
  | { action: 'summarize'; conversation: ExtractedConversation; config: SummarizerConfig; mode: SummaryMode; customPrompt?: string }
  | { action: 'export'; conversation: ExtractedConversation; summary: SummaryResult; exportConfig: ExportConfig }
  | { action: 'directExport'; conversation: ExtractedConversation; exportConfig: ExportConfig; includeOriginal: boolean };

async function handleExtract() {
  const result = await extractConversation(document, window);
  if (result.conversation.messages.length === 0) {
    return { success: false, error: '未找到对话内容，请确保页面已加载完成' };
  }
  return { success: true, data: result.conversation, diagnostics: result.diagnostics };
}

async function handleSummarize(
  conversation: ExtractedConversation,
  config: SummarizerConfig,
  mode: SummaryMode,
  customPrompt?: string,
) {
  const result = await summarize(conversation, config, mode, customPrompt);
  return { success: true, data: result };
}

async function handleExport(
  conversation: ExtractedConversation,
  summary: SummaryResult,
  config: ExportConfig,
) {
  const content = assembleMarkdown(conversation, summary, config);
  const fileName = `${formatDatePrefix()} ${summary.title}`;
  return { success: true, content, fileName, platform: conversation.platform };
}

async function handleDirectExport(
  conversation: ExtractedConversation,
  config: ExportConfig,
  includeOriginal: boolean,
) {
  const title = conversation.title || 'Untitled';
  const body = conversation.messages
    .map((m) => `### ${m.role === 'user' ? 'User' : 'Assistant'}\n${m.content}`)
    .join('\n\n');
  const content = assembleMarkdown(
    conversation,
    { title, tags: ['llm-export', conversation.platform], body: `# 原始对话\n\n${body}` },
    { ...config, includeOriginal },
  );
  const fileName = `${formatDatePrefix()} ${sanitizeFileName(title)}`;
  return { success: true, content, fileName, platform: conversation.platform };
}

export default defineContentScript({
  matches: [
    'https://chatgpt.com/*',
    'https://claude.ai/*',
    'https://tongyi.aliyun.com/*',
    'https://qwenlm.com/*',
    'https://chat.deepseek.com/*',
    'https://gemini.google.com/*',
  ],
  main() {
    browser.runtime.onMessage.addListener(
      (message: MessageAction, _sender, sendResponse) => {
        switch (message.action) {
          case 'extract':
            handleExtract()
              .then(sendResponse)
              .catch((e) => sendResponse({ success: false, error: e.message }));
            return true;
          case 'summarize':
            handleSummarize(message.conversation, message.config, message.mode, message.customPrompt)
              .then(sendResponse)
              .catch((e) => sendResponse({ success: false, error: e.message }));
            return true;
          case 'export':
            handleExport(message.conversation, message.summary, message.exportConfig)
              .then(sendResponse)
              .catch((e) => sendResponse({ success: false, error: e.message }));
            return true;
          case 'directExport':
            handleDirectExport(message.conversation, message.exportConfig, message.includeOriginal)
              .then(sendResponse)
              .catch((e) => sendResponse({ success: false, error: e.message }));
            return true;
        }
      },
    );
  },
});
