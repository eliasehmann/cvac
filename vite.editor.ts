import { defineConfig } from 'vite';
// Bundles the editor for the browser. The server puts it into the page.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: { entry: 'src/editor/app.tsx', formats: ['iife'], name: 'cvac', fileName: () => 'editor.js' },
  },
});
