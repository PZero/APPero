import { defineConfig } from 'astro/config';

// Static site on GitHub Pages: https://pzero.github.io/APPero/
export default defineConfig({
  site: 'https://pzero.github.io',
  base: '/APPero',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
  vite: { build: { chunkSizeWarningLimit: 700 } },
});
