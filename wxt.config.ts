import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'ChatToNote - LLM 对话知识库',
    description: '一键将 ChatGPT/Claude/Gemini/DeepSeek/Qwen 对话总结为 Obsidian 知识库文章',
    version: '0.3.0',
    permissions: ['activeTab', 'storage', 'clipboardWrite'],
    host_permissions: [
      'https://chatgpt.com/*',
      'https://claude.ai/*',
      'https://tongyi.aliyun.com/*',
      'https://qwenlm.com/*',
      'https://chat.deepseek.com/*',
      'https://gemini.google.com/*',
    ],
    optional_permissions: ['downloads'],
    action: {
      default_icon: {
        '16': 'icon/16.png',
        '32': 'icon/32.png',
        '48': 'icon/48.png',
        '128': 'icon/128.png',
      },
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
