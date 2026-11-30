import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

const src = (p) => fileURLToPath(new URL(`../../packages/${p}/src/index.ts`, import.meta.url));

export default defineConfig({
  site: 'https://www.talewalkhabits.app',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  vite: {
    resolve: {
      alias: { '@talewalk/shared': src('shared'), '@talewalk/game-art': src('game-art') },
    },
  },
});
