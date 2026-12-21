import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  extensionApi: 'chrome',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'CF Game Review',
    short_name: 'CF Review',
    description:
      'Chess.com-style post-AC AI Game Review for Codeforces — 100% local & private via Ollama / LM Studio.',
    permissions: ['storage'],
    host_permissions: [
      'https://codeforces.com/*',
      'http://localhost/*',
      'http://127.0.0.1/*',
    ],
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    action: {
      default_title: 'CF Game Review',
    },
  },
});
