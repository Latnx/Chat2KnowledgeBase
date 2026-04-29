import type { ExtractedConversation, ExportConfig, SummaryResult, Platform } from '../shared/types';
import { PLATFORM_CONFIG } from '../shared/types';
import { formatDateISO } from '../shared/utils';
import { generateFrontmatter, type FrontmatterData } from './frontmatter';

function buildMetadataCallout(
  platform: Platform,
  model: string | undefined,
  date: string,
  url: string,
): string {
  const source = PLATFORM_CONFIG[platform]?.name ?? platform;
  const modelLine = model ? ` · **模型**: ${model}` : '';
  return [
    `> [!info] 对话元数据`,
    `> **来源**: ${source}${modelLine} · **日期**: ${date}`,
    `> **链接**: [在 ${source} 中打开](${url})`,
  ].join('\n');
}

function buildOriginalSection(messages: ExtractedConversation['messages']): string {
  return messages
    .map((msg) => {
      const heading = msg.role === 'user' ? '### User' : '### Assistant';
      return `${heading}\n${msg.content}`;
    })
    .join('\n\n');
}

export function assembleMarkdown(
  conversation: ExtractedConversation,
  summary: SummaryResult,
  config: ExportConfig,
): string {
  const now = formatDateISO();

  const frontmatterData: FrontmatterData = {
    title: summary.title,
    date: now,
    source: PLATFORM_CONFIG[conversation.platform]?.name ?? conversation.platform,
    url: conversation.url,
    model: conversation.model,
    tags: summary.tags,
    created: now,
  };

  const frontmatter = generateFrontmatter(frontmatterData);
  const callout = buildMetadataCallout(
    conversation.platform,
    conversation.model,
    now,
    conversation.url,
  );

  const parts: string[] = [];

  if (frontmatter) {
    parts.push(frontmatter);
  }

  parts.push(`# ${summary.title}`);
  parts.push(callout);
  parts.push('---');
  parts.push(summary.body);

  if (config.includeOriginal) {
    parts.push('## 原始对话');
    parts.push(buildOriginalSection(conversation.messages));
  }

  return parts.join('\n\n');
}
