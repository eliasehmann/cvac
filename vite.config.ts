import { defineConfig } from 'vite';
export default defineConfig({
  build: { ssr: 'src/cli.ts', outDir: 'dist', target: 'node22', rolldownOptions: { output: { entryFileNames: 'cli.js' } } },
});
