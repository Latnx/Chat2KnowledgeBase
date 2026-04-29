import type { ExtractedConversation } from '../shared/types';

const MAX_MESSAGE_CHARS = 4000;
const MAX_TOOL_OUTPUT_CHARS = 600;
const MAX_TOTAL_CHARS = 50_000;

export function formatConversation(conversation: ExtractedConversation): string {
  const parts: string[] = [];
  parts.push(`# 对话来源: ${conversation.platform.toUpperCase()}`);
  if (conversation.model) parts.push(`模型: ${conversation.model}`);
  if (conversation.createdAt) parts.push(`时间: ${conversation.createdAt}`);
  parts.push('');

  let totalChars = 0;

  for (const msg of conversation.messages) {
    const heading = msg.role === 'user' ? '## User' : '## Assistant';

    let msgContent = msg.content;
    if (msgContent.length > MAX_MESSAGE_CHARS) {
      msgContent = msgContent.slice(0, MAX_MESSAGE_CHARS) + '\n\n[...内容过长，已截断...]';
    }

    parts.push(heading);
    parts.push('');
    parts.push(msgContent);

    if (msg.toolCalls && msg.toolCalls.length > 0) {
      parts.push('');
      for (const tc of msg.toolCalls) {
        parts.push(`> 工具: ${tc.name}`);
        if (tc.output && tc.output.length > MAX_TOOL_OUTPUT_CHARS) {
          parts.push(`> 输出: ${tc.output.slice(0, MAX_TOOL_OUTPUT_CHARS)}...`);
        } else if (tc.output) {
          parts.push(`> 输出: ${tc.output}`);
        }
      }
    }
    parts.push('');

    totalChars += msgContent.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      parts.push('[后续对话已省略...]');
      break;
    }
  }

  return parts.join('\n');
}

export const STRUCTURED_PROMPT_TPL = `你是一个知识管理助手。请将以下与大模型的对话总结为一篇结构化的知识库文章。

要求:
1. 生成一个简洁、描述性的标题
2. 提取核心问题和讨论要点
3. 保留关键的技术细节、代码片段和结论
4. 删除寒暄、重复、无效的交互
5. 添加3-5个适当的标签
6. 使用 Markdown 格式，结构清晰

输出格式 (严格遵循):
---TITLE---
[标题]

---TAGS---
[tag1, tag2, tag3]

---BODY---
## 核心问题
[提取的核心问题]

## 关键结论
[提取的关键结论和要点]

---

以下是对话内容:

{{conversation}}`;

export function structuredPrompt(conversation: ExtractedConversation): string {
  return STRUCTURED_PROMPT_TPL.replace('{{conversation}}', formatConversation(conversation));
}

export const CONDENSED_PROMPT_TPL = `你是一个知识管理助手。请将以下与大模型的对话精简处理，保留对话结构但去除冗余内容。

要求:
1. 生成一个简洁、描述性的标题
2. 保留 User/Assistant 的对话结构，按轮次精简
3. 删除寒暄、客套、重复的交互
4. 保留所有实质性的问题、回答、代码片段和结论
5. 合并相似的问题和回答
6. 添加3-5个适当的标签
7. 使用 Markdown 格式

输出格式 (严格遵循):
---TITLE---
[标题]

---TAGS---
[tag1, tag2, tag3]

---BODY---
## User
[精简后的用户提问]

## Assistant
[精简后的助手回答]

---

以下是对话内容:

{{conversation}}`;

export function condensedPrompt(conversation: ExtractedConversation): string {
  return CONDENSED_PROMPT_TPL.replace('{{conversation}}', formatConversation(conversation));
}

export const KNOWLEDGE_PROMPT_TPL = `你是一个知识管理助手。请从以下与大模型的对话中提炼出独立的知识点。

要求:
1. 生成一个简洁、描述性的标题
2. 将对话内容提炼为独立的知识点，每个知识点脱离对话上下文也能被理解
3. 保留关键的技术细节、代码片段和结论
4. 删除所有对话过程、试错和无效交互
5. 知识点按主题归类，逻辑清晰
6. 添加3-5个适当的标签
7. 使用 Markdown 格式

输出格式 (严格遵循):
---TITLE---
[标题]

---TAGS---
[tag1, tag2, tag3]

---BODY---
## [主题1]
- [知识点1]
- [知识点2]

## [主题2]
- [知识点3]

---

以下是对话内容:

{{conversation}}`;

export function knowledgePrompt(conversation: ExtractedConversation): string {
  return KNOWLEDGE_PROMPT_TPL.replace('{{conversation}}', formatConversation(conversation));
}
